// Compressed texture support for vkgl (BC, ETC2/EAC, ASTC). The wasm Format() lookup calls glGetString(0x7f000000+VkFormat)
// for VkFormat 131..184 and the feature queries call glGetString(0x7e000000+k); texture uploads of compressed formats
// arrive at glTexSubImage2D/3D with the compressed GL enum in the "format" slot and are redirected here.
var cotlComp = {};
var cotlGfxBase = 0;
var cotlGfxExt = null;
var cotlGfxRows = (() => {
  const r = [];
  const add = (vk, gl, bw, bh, by, ext) => r.push([ vk, gl, bw, bh, by, ext ]);
  const bc = [ [ 131, 0x83F0, 8, "s3" ], [ 132, 0x8C4C, 8, "s3s" ], [ 133, 0x83F1, 8, "s3" ], [ 134, 0x8C4D, 8, "s3s" ], [ 135, 0x83F2, 16, "s3" ], [ 136, 0x8C4E, 16, "s3s" ], [ 137, 0x83F3, 16, "s3" ], [ 138, 0x8C4F, 16, "s3s" ], [ 139, 0x8DBB, 8, "rg" ], [ 140, 0x8DBC, 8, "rg" ], [ 141, 0x8DBD, 16, "rg" ], [ 142, 0x8DBE, 16, "rg" ], [ 143, 0x8E8F, 16, "bp" ], [ 144, 0x8E8E, 16, "bp" ], [ 145, 0x8E8C, 16, "bp" ], [ 146, 0x8E8D, 16, "bp" ] ];
  for (const b of bc) add(b[0], b[1], 4, 4, b[2], b[3]);
  const et = [ [ 147, 0x9274, 8 ], [ 148, 0x9275, 8 ], [ 149, 0x9276, 8 ], [ 150, 0x9277, 8 ], [ 151, 0x9278, 16 ], [ 152, 0x9279, 16 ], [ 153, 0x9270, 8 ], [ 154, 0x9271, 8 ], [ 155, 0x9272, 16 ], [ 156, 0x9273, 16 ] ];
  for (const e of et) add(e[0], e[1], 4, 4, e[2], "et");
  const as = [ [ 4, 4 ], [ 5, 4 ], [ 5, 5 ], [ 6, 5 ], [ 6, 6 ], [ 8, 5 ], [ 8, 6 ], [ 8, 8 ], [ 10, 5 ], [ 10, 6 ], [ 10, 8 ], [ 10, 10 ], [ 12, 10 ], [ 12, 12 ] ];
  as.forEach((d, i) => {
    add(157 + i * 2, 0x93B0 + i, d[0], d[1], 16, "as");
    add(158 + i * 2, 0x93D0 + i, d[0], d[1], 16, "as");
  });
  return r;
})();
function cotlGfxInit() {
  if (cotlGfxExt) return;
  const g = GLctx;
  const x = n => !!g.getExtension(n);
  cotlGfxExt = {
    et: x("WEBGL_compressed_texture_etc"),
    as: x("WEBGL_compressed_texture_astc"),
    s3: x("WEBGL_compressed_texture_s3tc"),
    s3s: x("WEBGL_compressed_texture_s3tc_srgb"),
    rg: x("EXT_texture_compression_rgtc"),
    bp: x("EXT_texture_compression_bptc")
  };
  if (Module.cotlNoCompressed) for (const k in cotlGfxExt) cotlGfxExt[k] = false;
  const n = cotlGfxRows.length;
  cotlGfxBase = Number(Module["_cotl_js_alloc"](BigInt(n * 24)));
  const dv = new DataView((growMemViews(), HEAPU8).buffer);
  cotlGfxRows.forEach((r, i) => {
    const a = cotlGfxBase + i * 24;
    const on = cotlGfxExt[r[5]];
    for (let k = 0; k < 24; k += 4) dv.setUint32(a + k, 0, true);
    dv.setUint32(a, r[1], true);
    dv.setUint32(a + 4, r[1], true);
    dv.setUint32(a + 12, 1, true);
    dv.setUint8(a + 19, 1);
    dv.setUint8(a + 20, 1);
    if (on) cotlComp[r[1]] = [ r[2], r[3], r[4] ];
  });
}
function cotlGfx(n) {
  try { return cotlGfx2(n); } catch (e) { console.error('[CG] ' + e + ' ' + (e && e.stack)); throw e; }
}
function cotlGfx2(n) {
  console.error('[CG] call ' + n.toString(16) + ' ctx=' + !!GLctx);
  if (!cotlGfxExt && !GLctx) return 0;
  cotlGfxInit();
  if (n >= 0x7f000000) {
    const i = n - 0x7f000000 - 131;
    const r = cotlGfxRows[i];
    return r && cotlGfxExt[r[5]] ? cotlGfxBase + i * 24 : 0;
  }
  if (Module.cotlNoFeat !== false) return 0;
  const e = cotlGfxExt;
  switch (n - 0x7e000000) {
   case 0: return e.et ? 1 : 0;
   case 1: return e.as ? 1 : 0;
   case 2: return e.s3 && e.rg && e.bp ? 1 : 0;
  }
  return 0;
}
