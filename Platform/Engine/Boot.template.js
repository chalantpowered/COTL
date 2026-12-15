const Sha = (function () {
  const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  const W = new Uint32Array(64);
  return function (Bytes) {
    const Length = Bytes.length;
    const Total = (Length + 9 + 63) & ~63;
    const Tail = new Uint8Array(Total - (Length & ~63));
    Tail.set(Bytes.subarray(Length & ~63));
    Tail[Length & 63] = 0x80;
    const View = new DataView(Tail.buffer);
    View.setUint32(Tail.length - 8, Math.floor(Length / 0x20000000));
    View.setUint32(Tail.length - 4, (Length << 3) >>> 0);
    const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const Run = function (Data, Offset, End) {
      const DV = new DataView(Data.buffer, Data.byteOffset);
      for (; Offset < End; Offset += 64) {
        for (let I = 0; I < 16; I++) W[I] = DV.getUint32(Offset + I * 4);
        for (let I = 16; I < 64; I++) {
          const A = W[I - 15], B = W[I - 2];
          W[I] = (W[I - 16] + (((A >>> 7) | (A << 25)) ^ ((A >>> 18) | (A << 14)) ^ (A >>> 3)) + W[I - 7] + (((B >>> 17) | (B << 15)) ^ ((B >>> 19) | (B << 13)) ^ (B >>> 10))) | 0;
        }
        let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (let I = 0; I < 64; I++) {
          const T1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[I] + W[I]) | 0;
          const T2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
          h = g; g = f; f = e; e = (d + T1) | 0; d = c; c = b; b = a; a = (T1 + T2) | 0;
        }
        H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
      }
    };
    Run(Bytes, 0, Length & ~63);
    Run(Tail, 0, Tail.length);
    let Hex = "";
    for (let I = 0; I < 8; I++) Hex += H[I].toString(16).padStart(8, "0");
    return Hex;
  };
})();

export default async function (Options) {
  const Marks = { Begin: performance.now() };
  const Release = Options.Release;
  const Settings = Options.Config;
  const Missing = [];
  if (typeof WebAssembly.Suspending !== "function" || typeof WebAssembly.promising !== "function") Missing.push("WebAssembly JSPI");
  if (!WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,5,3,1,4,1]))) Missing.push("WebAssembly memory64");
  const Probe = document.createElement("canvas").getContext("webgl2");
  if (!Probe) Missing.push("WebGL 2");
  if (Missing.length) throw new Error("This browser is missing: " + Missing.join(", ") + ".");

  Options.Report({ Phase: "Start", Fraction: 0.82 });
  const Apk = JSON.parse(await (await Release.Open("Apk.json")).text());
  const Source = Settings.Source;
  const Url = function (Path, Host) {
    return Host.Template.replace("{Repo}", function () { return Source.Repo; }).replace("{Ref}", function () { return Source.Branch; }).replace("{Path}", function () { return Path; });
  };
  const Heads = new Uint8Array(await (await Release.Open("Heads.bin")).arrayBuffer());
  const HeadAt = [];
  for (let At = 0; At < Heads.length;) {
    const View = new DataView(Heads.buffer, Heads.byteOffset + At, 6);
    HeadAt.push([View.getUint32(0, true), View.getUint16(4, true), At + 6]);
    At += 6 + View.getUint16(4, true);
  }
  const Head = function (Offset, Length) {
    let Low = 0, High = HeadAt.length - 1;
    while (Low <= High) {
      const Mid = (Low + High) >> 1;
      if (HeadAt[Mid][0] <= Offset) Low = Mid + 1; else High = Mid - 1;
    }
    const Row = HeadAt[High];
    if (!Row || Offset < Row[0] || Offset + Length > Row[0] + Row[1]) return null;
    return Heads.subarray(Row[2] + (Offset - Row[0]), Row[2] + (Offset - Row[0]) + Length);
  };
  const Stats = { Sync: 0, SyncMs: 0, Async: 0, Failed: 0 };
  const Dead = new Set();
  let Good = -1;
  const Order = function () {
    const Live = [];
    const Down = [];
    Source.Hosts.forEach(function (Host, At) { (Dead.has(At) ? Down : Live).push(At); });
    if (Good >= 0 && Live.indexOf(Good) > 0) { Live.splice(Live.indexOf(Good), 1); Live.unshift(Good); }
    return Live.concat(Down);
  };
  const Fetch = function (Index) {
    const Path = Apk.Folder + "/" + String(Index).padStart(5, "0") + ".bin";
    const Start = performance.now();
    let Last = null;
    for (const At of Order()) {
      try {
        const Request = new XMLHttpRequest();
        Request.open("GET", Url(Path, Source.Hosts[At]), false);
        Request.overrideMimeType("text/plain; charset=x-user-defined");
        Request.send(null);
        if (Request.status !== 200) throw new Error("HTTP " + Request.status);
        const Text = Request.responseText;
        const Bytes = new Uint8Array(Text.length);
        for (let I = 0; I < Bytes.length; I++) Bytes[I] = Text.charCodeAt(I) & 255;
        if (Sha(Bytes) !== Apk.Sha256[Index]) throw new Error("hash mismatch");
        Good = At;
        Dead.delete(At);
        Stats.Sync++;
        Stats.SyncMs += performance.now() - Start;
        return Bytes;
      } catch (Failure) {
        Last = Failure;
        Stats.Failed++;
        if (!/^HTTP 4/.test(Failure.message)) Dead.add(At);
      }
    }
    throw new Error("APK block " + Index + " is not reachable or damaged: " + (Last && Last.message));
  };
  const Ahead = async function (Index) {
    const Path = Apk.Folder + "/" + String(Index).padStart(5, "0") + ".bin";
    for (const At of Order()) {
      try {
        const Response = await fetch(Url(Path, Source.Hosts[At]));
        if (!Response.ok) continue;
        const Bytes = new Uint8Array(await Response.arrayBuffer());
        if (Sha(Bytes) === Apk.Sha256[Index]) { Good = At; Dead.delete(At); Stats.Async++; return Bytes; }
      } catch (Failure) {
        Dead.add(At);
      }
    }
    throw new Error("prefetch failed");
  };
  const Pre = new Map();
  const Warm = Apk.Warm || [];
  let Fetched = 0;
  let Next = 0;
  const Lane = async function () {
    while (Next < Warm.length) {
      const Index = Warm[Next++];
      try { Pre.set(Index, await Ahead(Index)); } catch (Failure) {}
      Fetched++;
      Options.Report({ Phase: "Start", Fraction: 0.82 + 0.15 * (Fetched / Warm.length) });
    }
  };
  await Promise.all([Lane(), Lane(), Lane(), Lane()]);
  Marks.Warmed = performance.now();
  Options.Report({ Phase: "Start", Fraction: 0.97, Stage: "Preparing engine" });
  const Names = { "libmain.so": 1, "libunity.so": 1, "libil2cpp.so": 1, "jni-types.txt": 1, "android-api-28.tsv": 1, "browser-java.js": 1 };
  window.__CotlBoot = {
    Block: Apk.Block,
    Blocks: Apk.Sha256.length,
    ApkSync: Fetch,
    ApkAsync: Ahead,
    Stats: Stats,
    Marks: Marks,
    Pre: Pre,
    Head: Head,
    File: async function (Name) {
      const Short = String(Name).split("/").pop();
      if (!Names[Short]) throw new Error("Unknown file " + Name);
      const Path = "Files/" + Short;
      const Blob = Release.Has(Path) ? await Release.Open(Path) : await Release.Join(Path + ".tar", "application/octet-stream");
      return new Uint8Array(await Blob.arrayBuffer());
    }
  };
  // Log viewer: backtick, or three taps on the corner text. Shows every engine line.
  const Times = [];
  const Born = performance.now();
  const Watch = (function () {
    const Lines = [];
    const Panel = document.createElement("div");
    Panel.style.cssText = "position:fixed;inset:0;z-index:50;display:none;flex-direction:column;background:rgba(0,0,0,.94);color:#cfd3d8;font:12px/16px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
    const Head = document.createElement("div");
    Head.style.cssText = "padding:8px 12px;border-bottom:1px solid #222;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
    const Info = document.createElement("span");
    Info.style.cssText = "flex:1;min-width:240px;color:#8a8f98";
    const Body = document.createElement("pre");
    Body.style.cssText = "flex:1;margin:0;padding:8px 12px;overflow:auto;white-space:pre-wrap;word-break:break-all";
    const Button = function (Text, Work) {
      const Item = document.createElement("button");
      Item.textContent = Text;
      Item.style.cssText = "font:inherit;color:#e8eaed;background:#151515;border:1px solid #2a2a2a;border-radius:6px;padding:3px 10px;cursor:pointer";
      Item.addEventListener("click", Work);
      Head.appendChild(Item);
      return Item;
    };
    let Open = false;
    let Frozen = false;
    const Stamp = function (Time) { return ((Time - Born) / 1000).toFixed(1).padStart(7, " ") + "s  "; };
    const Text = function (Last) { return Lines.slice(-Last).join("\n"); };
    const Refresh = function () {
      if (!Open || Frozen) return;
      const Stat = window.Module && window.Module.coroStats ? window.Module.coroStats : {};
      const Heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + " MB heap" : "heap n/a";
      Info.textContent = "t=" + ((performance.now() - Born) / 1000).toFixed(0) + "s  " + Heap + "  lines=" + Lines.length + "  threads=" + (Stat.spawned || 0) + "/" + (Stat.done || 0) + " done  waits=" + (Stat.waits || 0) + "  block reads=" + (window.__CotlBoot ? window.__CotlBoot.Stats.Sync + " sync" : "0");
      const Stick = Body.scrollTop + Body.clientHeight >= Body.scrollHeight - 40;
      Body.textContent = Text(400);
      if (Stick) Body.scrollTop = Body.scrollHeight;
    };
    Button("Copy log", function () {
      const All = Info.textContent + "\n" + Text(3000);
      if (navigator.clipboard) navigator.clipboard.writeText(All).catch(function () {});
    });
    const Pause = Button("Pause", function () { Frozen = !Frozen; Pause.textContent = Frozen ? "Resume" : "Pause"; });
    Button("Close", function () { Open = false; Panel.style.display = "none"; });
    Head.insertBefore(Info, Head.firstChild);
    Panel.append(Head, Body);
    document.body.appendChild(Panel);
    setInterval(Refresh, 500);
    const Place = function () { const Host = document.fullscreenElement || document.body; if (Panel.parentNode !== Host) Host.appendChild(Panel); };
    document.addEventListener("fullscreenchange", Place);
    const Toggle = function () { Open = !Open; if (Open) Place(); Panel.style.display = Open ? "flex" : "none"; Refresh(); };
    window.addEventListener("keydown", function (Event) { if (Event.key === "`" || Event.code === "Backquote") { Event.preventDefault(); Toggle(); } }, true);
    let Taps = [];
    document.addEventListener("click", function (Event) {
      const Corner = document.getElementById("Corner");
      if (!Corner || !Corner.contains(Event.target)) return;
      const Now = Date.now();
      Taps = Taps.filter(function (Time) { return Now - Time < 900; }).concat(Now);
      if (Taps.length >= 3) { Taps = []; Toggle(); }
    }, true);
    window.addEventListener("error", function (Event) { Lines.push(Stamp(performance.now()) + "ERROR " + Event.message); });
    window.addEventListener("unhandledrejection", function (Event) { Lines.push(Stamp(performance.now()) + "REJECTED " + String(Event.reason && (Event.reason.stack || Event.reason))); });
    if (/[#&?]log\b/.test(location.hash + location.search)) Toggle();
    return { Add: function (Line) { Lines.push(Stamp(performance.now()) + Line); if (Lines.length > 6000) Lines.splice(0, 1000); } };
  })();
  window.testLines = [];
  window.testLines.push = function () {
    for (const Line of arguments) Watch.Add(String(Line));
    return Array.prototype.push.apply(this, arguments);
  };
  window.testExit = null;
  window.testAbort = null;
  window.cotlVideo = { status: 0, play: function () { return false; }, stop: function () {} };

  (0, eval)(__PAGE__);
  const Module = window.Module;
  const Wasm = await Release.Join("Engine/core.wasm", "application/wasm");
  Marks.Joined = performance.now();
  Module.instantiateWasm = function (Imports, Done) {
    WebAssembly.instantiateStreaming(new Response(Wasm, { headers: { "Content-Type": "application/wasm" } }), Imports).then(function (Result) {
      Marks.Compiled = performance.now();
      Done(Result.instance, Result.module);
    }, function (Failure) {
      window.testAbort = "Engine failed to compile: " + Failure;
      console.error(Failure);
    });
    return {};
  };
  const Text = await (await Release.Open("Engine/engine.js")).text();
  const Address = URL.createObjectURL(new Blob([Text], { type: "text/javascript" }));
  Options.Report({ Phase: "Start", Fraction: 0.98, Stage: "Starting engine" });
  Marks.Engine = performance.now();
  await new Promise(function (Resolve, Reject) {
    const Tag = document.createElement("script");
    Tag.src = Address;
    Tag.onload = Resolve;
    Tag.onerror = function () { Reject(new Error("engine.js did not load")); };
    document.body.append(Tag);
  });
  await new Promise(function (Resolve, Reject) {
    let Mark = "";
    let Level = 0;
    const Timer = setInterval(function () {
      const Stat = window.Module && window.Module.coroStats ? window.Module.coroStats : {};
      const Now = String(window.testLines.length) + ":" + Stat.waits + ":" + Stat.wakes + ":" + Stat.spawned + ":" + Stat.done + ":" + document.title;
      if (Now !== Mark) {
        Mark = Now;
        const Lines = window.testLines.slice(-60).join("\n");
        if (/Unity:/.test(Lines)) Level = 2; else if (/facade ready/.test(Lines) && Level < 1) Level = 1;
        const Stage = Level === 2 ? "Loading game" : Level === 1 ? "Starting Unity" : "Starting engine";
        Options.Report({ Phase: "Start", Fraction: Stage === "Loading game" ? 0.995 : Stage === "Starting Unity" ? 0.99 : 0.98, Stage: Stage });
      }
      if (window.testAbort) {
        clearInterval(Timer);
        Reject(new Error(String(window.testAbort)));
      } else if (/fps:\s*[1-9]/.test(document.title)) {
        clearInterval(Timer);
        Marks.Opened = performance.now();
        Options.Report({ Phase: "Start", Fraction: 1, Stage: "" });
        Options.Opened();
        Resolve();
      }
    }, 250);
  });
}
