const Runtime = (function () {
  const Boot = async function (Options) {
    const Release = Options.Release;
    if (!Release.Has("Boot.js")) throw new Error("This release has no Boot.js, so there is nothing to start.");
    const Text = await (await Release.Open("Boot.js")).text();
    const Address = URL.createObjectURL(new Blob([Text], { type: "text/javascript" }));
    try {
      const Module = await import(Address);
      return await Module.default(Options);
    } finally {
      URL.revokeObjectURL(Address);
    }
  };

  return { Boot: Boot };
})();

if (typeof module !== "undefined") module.exports = Runtime;
