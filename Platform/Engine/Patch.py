import sys,os
from Wasm import *
def L(v):
    o=bytearray()
    while True:
        b=v&0x7f;v>>=7
        if v:o.append(b|0x80)
        else:o.append(b);return bytes(o)
def S(v):
    o=bytearray()
    while True:
        b=v&0x7f;v>>=7
        if (v==0 and not b&0x40) or (v==-1 and b&0x40):o.append(b);return bytes(o)
        o.append(b|0x80)
data=bytes(d)
# table
ts=secs[4][1];assert data[ts:ts+3]==bytes([1,0x70,5])
q=ts+3;mn,q2=leb(q);mx,q3=leb(q2);assert mn==mx and q2-q==3 and q3-q2==3
TS=mn;NT=TS+16;nb=L(NT);assert len(nb)==3
data=data[:q]+nb+nb+data[q3:]
# exports (section grows; do after code section edits since later in file? export (7) is before code (10): edit code first)
def thunk(slot,typ,nparams):
    b=b"\x00"
    for i in range(nparams):b+=b"\x20"+L(i)
    b+=b"\x42"+S(slot)+b"\x11"+L(typ)+b"\x00\x0b"
    return L(len(b))+b
fw=379795;fk=379799
(sw,zw),(sk,zk)=body(fw),body(fk)
# body() offsets are of the start after size LEB; recompute full ranges
def full(fi):
    s,sz=body(fi);ls=len(L(sz));return s-ls,s+sz
a0,a1=full(fw);b0,b1=full(fk);assert a1<=b0
new=thunk(TS,296,3);newk=thunk(TS+1,1,2)
cs=secs[10]
out=data[:a0]+new+data[a1:b0]+newk+data[b1:]
delta=(len(new)-(a1-a0))+(len(newk)-(b1-b0))
oldsz=cs[2];newsz=oldsz+delta
hdr0=cs[0]+1;assert len(L(oldsz))==len(L(newsz))
out=out[:hdr0]+L(newsz)+out[hdr0+len(L(oldsz)):]
# exports
es=secs[7];eb=es[1];n,q=leb(eb)
ent=b""
MUT=[0,1,4,5,6,7,8,9,10,11,12]
for gi in MUT:
    nm=b"__g%d"%gi
    ent+=L(len(nm))+nm+b"\x03"+L(gi)
secbody=bytes(out[eb:eb+es[2]]);cnt,q=leb(eb)
cl=len(L(n))
newbody=L(n+len(MUT))+secbody[cl:]+ent
out=out[:es[0]]+b"\x07"+L(len(newbody))+newbody+out[es[1]+es[2]:]
open("/tmp/claude-0/s/815616507757/scratchpad/Work/engine.patched.wasm","wb").write(out)
print("table",TS,"->",NT,"slots",TS,TS+1,"size",len(out))
# report 2.5 GB of device memory so Unity sizes its pools for a 4 GB machine
_p="/tmp/claude-0/s/815616507757/scratchpad/Work/engine.patched.wasm"
_d=open(_p,"rb").read();pass
open(_p,"wb").write(_d.replace(b"6291456",b"2621440"))
_d=open(_p,"rb").read()
_d=_d.replace(b"MemFree:         4194304 kB",b"MemFree:         1572864 kB").replace(b"MemAvailable:    4194304 kB",b"MemAvailable:    1572864 kB")
open(_p,"wb").write(_d)

# Experimental compressed-texture patch (see README, "Compressed textures"); off by default because the game stalls before its first frame with it.
if os.environ.get("COTL_GFX")=="1":
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    import Gfx;Gfx.patch(_p)
