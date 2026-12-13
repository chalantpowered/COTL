# Single-thread engine patch (work in progress)

The recompiled engine is built with pthreads and shared 64-bit memory. These files make it run on one thread:

- `Patch.py` rewrites `engine.wasm` (concatenate the six parts first): unshared memory import, two spare table slots, the futex wait and wake functions replaced by calls into JavaScript, and every mutable global exported as `__g<N>`.
- `Engine.patch` is the matching change to `engine.js`: JSPI coroutines stand in for threads, each with its own set of globals, futex waits suspend a coroutine, and mailbox notifications are delivered in-process.
- `Wasm.py` is a small decoder used to find the functions. `Probe.js` is the Playwright boot probe.

Status: boots Unity through graphics start-up (Vulkan over WebGL2) and into managed game code. Two bugs were fixed on the way:

- Woken coroutines resumed in the same microtask turn could swap each other's globals (thread pointer, thread-local storage), so `GetGfxDevice` read another thread's slot and Unity reported "Graphics device is null". Wakes are now delivered one per macrotask.
- The Java adapter called `api.ints`, which the engine never provided; it now builds a Java `int[]` through the JNI table.

Open: after "Odin Serializer" no frame completes; the guest sits in a loop of `MediaRouter` queries with no futex, Vulkan or sleep calls.
