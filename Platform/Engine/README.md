# Single-thread engine patch (work in progress)

The recompiled engine is built with pthreads and shared 64-bit memory. These files make it run on one thread:

- `Patch.py` rewrites `engine.wasm` (concatenate the six parts first): unshared memory import, two spare table slots, the futex wait and wake functions replaced by calls into JavaScript, and every mutable global exported as `__g<N>`.
- `Engine.patch` is the matching change to `engine.js`: JSPI coroutines stand in for threads, each with its own set of globals, futex waits suspend a coroutine, and mailbox notifications are delivered in-process.
- `Wasm.py` is a small decoder used to find the functions. `Probe.js` is the Playwright boot probe.

Status: boots Unity through runtime start-up and thread creation, then stops at "Graphics device is null". The unmodified threaded build also never renders in a software-GL container, so this needs checking in a browser with a real GPU.
