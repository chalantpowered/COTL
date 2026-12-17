# Single-thread engine patch (work in progress)

The recompiled engine is built with pthreads and shared 64-bit memory. These files make it run on one thread:

- `Patch.py` rewrites `engine.wasm` (concatenate the six parts first): unshared memory import, two spare table slots, the futex wait and wake functions replaced by calls into JavaScript, and every mutable global exported as `__g<N>`.
- `Engine.patch` is the matching change to `engine.js`: JSPI coroutines stand in for threads, each with its own set of globals, futex waits suspend a coroutine, and mailbox notifications are delivered in-process.
- `Wasm.py` is a small decoder used to find the functions. `Probe.js` is the Playwright boot probe.

Status: boots Unity through graphics start-up (Vulkan over WebGL2) and into managed game code. Two bugs were fixed on the way:

- Woken coroutines resumed in the same microtask turn could swap each other's globals (thread pointer, thread-local storage), so `GetGfxDevice` read another thread's slot and Unity reported "Graphics device is null". Wakes are now delivered one per macrotask.
- The Java adapter called `api.ints`, which the engine never provided; it now builds a Java `int[]` through the JNI table.

- Callbacks that the engine schedules (frame yield, timers, main loop) now restore the registering thread's globals, and the frame-yield callback runs on a suspendable (JSPI) stack. Before this, a Java call made from that callback could not wait and the engine aborted.
- The fake `/proc/meminfo` reports 2.5 GB so Unity sizes its pools for a 4 GB machine.

Status: the game presents frames ("first Vulkan image presented"). In a software-GL container it runs at 2 to 5 fps. Open: memory (about 2.5 GB resident), start-up time, and checking on real hardware.

## Compressed textures (finding, 26.12.10)

`arc::vkgl::Format(VkFormat)` is a table lookup that covers VkFormat 2..130 only (8-byte entries at 22884816 in the patched wasm). VkFormat 131..184 (BC, ETC2, ASTC) return null, so the engine reports no compressed-format support and Unity decodes those textures to RGBA8 on the CPU. The wasm has no compressed GL enum constants either, so vkgl has no compressed upload path. Supporting ASTC/ETC2 means adding table entries and a compressed copy path to vkgl; it is not a flag flip. This costs memory and load time, not per-frame speed.

### Compressed formats on demand (26.12.11)

Add `#astc`, `#etc` or `#bc` to the launcher address to report that format family to Unity (several can be combined, e.g. `#astc,etc`). Off by default. Only families the browser exposes (WEBGL_compressed_texture_astc / _etc / _s3tc / EXT_texture_compression_rgtc / _bptc) are reported; a Mali GPU normally has ASTC and ETC2, no BC.

How it works: `Gfx.py` patches the wasm (`Format(VkFormat)` asks `glGetString(0x7f000000+VkFormat)` for VkFormat 131..184, the feature queries ask `0x7e000000+k`); the matching block in `engine.js` (`cotlGfx*`) builds the entries and redirects `glTexSubImage2D/3D` with a compressed enum to `glCompressedTexSubImage2D/3D`.

Why it used to stall: Unity's job-runner thread polls the clock in a loop that never waits, so on our single JS thread the GL and main threads starved once Unity had real work to poll for. Fix: `ClockGettime` (the guest-facing clock only; the host side must stay synchronous because it also runs in static initializers off the JSPI stack) now calls the futex-wait slot with `ms = -12345`, which `waitFast` treats as "yield if 4 ms have passed since the last yield".

Also: the fake `MemTotal` is now 3328 MB so the game's own `GameSupportChecker` (needs 3100 MB+) stops complaining.

## Findings (memory and resolution), 26.12.11

- Boot grows the wasm heap to ~1.6 GB within 10 s (thread stacks are 16 MiB each, `FreshMapping` is `sbrk`, none of it touched), then ~100 MB steps as the game loads; it reaches the 4080 MB ceiling after about 90 s. Only about 400-650 MB of the heap holds non-zero data, while the renderer process reaches 1.5-1.8 GB by 20 s and ~3.5 GB by 110 s in a software-GL container. The gap is most likely V8's compiled code for the 564 MB module plus tier-up, which a page cannot control. Real numbers from the Chromebook (log viewer) are needed before more memory work.
- No `readPixels`, `finish` or `clientWaitSync` calls happen per frame, so there is no GL sync stall to remove.
- The 1280x720 size comes from the guest's `SDL_CreateWindow` (immediates in `RunBrowserEngine` at two sites, plus pointer scaling in `Window::PumpEvents`/`ReleasePointers`/`UpdateDesktopJoystick`), not from the page, `emscripten_set_canvas_element_size` or `emscripten_get_canvas_element_size`; scaling those two did not change the swapchain. A resolution knob means patching those immediates consistently.
