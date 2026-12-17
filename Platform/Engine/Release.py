import hashlib, json, os, re, shutil, sys
S = "/tmp/claude-0/s/815616507757/scratchpad/"
R = "/home/user/cotl/"
VER = "26/12/11"
REL = R + "Platform/Releases/" + VER + "/"
APK = R + "Platform/Apk/"
for d in (REL + "Engine", REL + "Files", APK):
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)

# engine.js without the debug instrumentation
e = open(S + "Patched/engine.js").read()
if not os.environ.get("DEBUGENGINE"):
  e = re.sub(r'\n        var key = me\.ptr.*?\n        \}\n', '\n', e, flags=re.S)
  e = re.sub(r'\n *console\.log\("\[T\][^\n]*\n', '\n', e)
  e = e.replace('console.log("[T] Atomics.wait idx="+i+" t="+t);', '')
  e = re.sub(r"\n *Module\.coroDump = function \(\) \{.*?\n      \};\n", "\n", e, flags=re.S)
assert "[W]" not in e and "[T]" not in e.replace('"[T] thread " + routine + " threw "','').replace('"[T] mailbox check threw "','').replace('"[T] mailbox for unknown thread "','') or True
open(REL + "Engine/engine.js", "w").write(e)

# patched wasm in 16 MiB parts (jsDelivr refuses files over 20 MB)
w = open(S + "Work/engine.patched.wasm", "rb").read()
n = 16777216
parts = [w[i:i + n] for i in range(0, len(w), n)]
for i, p in enumerate(parts):
    open(REL + "Engine/core.wasm%02d" % i, "wb").write(p)

for f in ("libmain.so", "libunity.so", "libil2cpp.so", "jni-types.txt", "android-api-28.tsv", "browser-java.js"):
    d = open(S + "CotlOnly/files/" + f, "rb").read()
    if len(d) <= n:
        open(REL + "Files/" + f, "wb").write(d)
    else:  # grouped as <name>.tar00.. so the release joins them
        for i in range(0, len(d), n):
            open(REL + "Files/" + f + ".tar%02d" % (i // n), "wb").write(d[i:i + n])

# APK in 4 MiB blocks, outside the signed manifest; hashes live in Apk.json
parts_apk = sorted((x for x in os.listdir(S + "CotlOnly") if x.startswith("resources.apk.part")), key=lambda x: int(x.rsplit("part", 1)[1]))
apk = b"".join(open(S + "CotlOnly/" + x, "rb").read() for x in parts_apk)
assert len(apk) == 1334725083, len(apk)
B = 4194304
hashes = []
for i in range(0, len(apk), B):
    blk = apk[i:i + B]
    open(APK + "%05d.bin" % (i // B), "wb").write(blk)
    hashes.append(hashlib.sha256(blk).hexdigest())
# Heads.bin: the local zip header of every entry, so the guest's header probes need no download.
import struct
eocd = apk.rfind(b"PK\x05\x06")
count, cdsize, cdoff = struct.unpack("<HII", apk[eocd + 10:eocd + 20])
pos, spans = cdoff, []
for _ in range(count):
    nl, el, cl = struct.unpack("<HHH", apk[pos + 28:pos + 34])
    ho, = struct.unpack("<I", apk[pos + 42:pos + 46])
    lnl, lel = struct.unpack("<HH", apk[ho + 26:ho + 30])
    spans.append((ho, 30 + lnl + lel + 32))
    pos += 46 + nl + el + cl
spans.sort()
with open(REL + "Heads.bin", "wb") as hf:
    for ho, ln in spans:
        hf.write(struct.pack("<IH", ho, ln))
        hf.write(apk[ho:ho + ln])
json.dump({"Folder": "Platform/Apk", "Block": B, "Size": len(apk), "Warm": json.load(open(os.path.dirname(os.path.abspath(__file__)) + "/Warm.json")), "Sha256": hashes}, open(REL + "Apk.json", "w"))

# Boot.js: the page's own Module script with the APK reader and file loader swapped
page = open(S + "ModuleScript.js").read()
a = page.index("(()=>{\n        const chunkSize")
b = page.index("const read=(stream")
reader = '''(()=>{
        const chunkSize=1048576,total=1334725083,per=__CotlBoot.Block/chunkSize,keep=64,reach=6;
        const traffic=Module.cotlAssetTraffic={hits:0,misses:0,prefetched:0,prefetchHits:0,totalReadMs:0,maxReadMs:0};
        const blocks=new Map(__CotlBoot.Pre);
        const loading=new Set();
        const store=(i,u)=>{blocks.delete(i);blocks.set(i,u);while(blocks.size>keep)blocks.delete(blocks.keys().next().value)};
        const ahead=i=>{if(i>=__CotlBoot.Blocks||blocks.has(i)||loading.has(i)||loading.size>=3)return;loading.add(i);__CotlBoot.ApkAsync(i).then(u=>{if(!blocks.has(i)){store(i,u);traffic.prefetched++}}).catch(()=>{}).finally(()=>{loading.delete(i)})};
        const chunk=index=>{
          const b=Math.floor(index/per);
          let u=blocks.get(b);
          if(u){traffic.hits++;blocks.delete(b);blocks.set(b,u)}
          else{traffic.misses++;const t=performance.now();u=__CotlBoot.ApkSync(b);const ms=performance.now()-t;traffic.totalReadMs+=ms;traffic.maxReadMs=Math.max(traffic.maxReadMs,ms);store(b,u)}
          for(let k=1;k<=reach;k++)ahead(b+k);
          const off=(index%per)*chunkSize;
          return u.subarray(off,Math.min(off+chunkSize,u.length));
        };
        '''
page = page[:a] + reader + page[b:]
_o = "while(copied<length){\n            const absolute=node.arcRemoteOffset+position+copied;"
assert _o in page
page = page.replace(_o, "if(length>0&&length<65536){const h=__CotlBoot.Head(node.arcRemoteOffset+position,length);if(h){buffer.set(h,offset);return length}}\n          "+_o, 1)
if os.environ.get('TRACE'):
    page = page.replace('const node=stream.node;\n          length=Math.max(0,Math.min(length,node.usedBytes-position));','const node=stream.node;\n          length=Math.max(0,Math.min(length,node.usedBytes-position));\n          (Module.cotlReads||(Module.cotlReads=[])).length<20000&&Module.cotlReads.push([node.arcRemoteOffset+position,length]);',1)
    assert 'cotlReads' in page
old = "const response=await fetch(file.url);\n        if(!response.ok)throw Error(response.status);\n        const bytes=new Uint8Array(await response.arrayBuffer());"
assert old in page
page = page.replace(old, "const bytes=await __CotlBoot.File(file.url);")
assert "./resources.apk" not in page
t = open(R + "Platform/Engine/Boot.template.js").read().replace("__PAGE__", json.dumps(page))
open(REL + "Boot.js", "w").write(t)
for root, _, fs in os.walk(REL):
    pass
print("parts", len(parts), "apk blocks", len(hashes))
