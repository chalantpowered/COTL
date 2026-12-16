# Post-pass over the patched wasm: compressed texture formats for vkgl.
#  - Format(VkFormat) (index FORMAT): VkFormat 131..184 -> glGetString(0x7f000000 + VkFormat), answered in engine.js
#  - GetPhysicalDeviceFeatures / ...2: set textureCompressionETC2/ASTC_LDR/BC from glGetString(0x7e000000 + k)
import sys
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
def rl(b,i):
    r=s=0
    while True:
        x=b[i];i+=1;r|=(x&127)<<s;s+=7
        if x<128:return r,i
GETSTRING=150
FORMAT,FEAT,FEAT2=375562,376118,376132
def patch(path):
    d=open(path,'rb').read()
    i=8;nimp=0
    while i<len(d):
        sid=d[i];sz,j=rl(d,i+1)
        if sid==2:
            body=d[j:j+sz];c,k=rl(body,0)
            for _ in range(c):
                l,k=rl(body,k);k+=l;l,k=rl(body,k);k+=l
                t=body[k];k+=1
                if t==0:_,k=rl(body,k);nimp+=1
                elif t==1:k+=1;f=body[k];k+=1;_,k=rl(body,k)
                elif t==2:
                    f=body[k];k+=1;_,k=rl(body,k)
                    if f&1:_,k=rl(body,k)
                elif t==3:k+=2
        if sid==10:break
        i=j+sz
    cs,csz=j,sz
    body=d[cs:cs+csz];cnt,k=rl(body,0)
    funcs=[];
    for n in range(cnt):
        l,k2=rl(body,k);funcs.append(body[k2:k2+l]);k=k2+l
    def split(fb):
        c,k=rl(fb,0)
        for _ in range(c):
            _,k=rl(fb,k);k+=1
        return fb[:k],fb[k:-1]
    # Format
    fb=funcs[FORMAT-nimp];loc,code=split(fb)
    pre=b"\x20\x00"+b"\x41"+S(131)+b"\x6b"+b"\x41"+S(54)+b"\x49"+b"\x04\x7e"+b"\x20\x00"+b"\x41"+S(0x7f000000)+b"\x6a"+b"\x10"+L(GETSTRING)+b"\x05"
    funcs[FORMAT-nimp]=loc+pre+code+b"\x0b\x0b"
    # features
    for fi,base in ((FEAT,80),(FEAT2,96)):
        fb=funcs[fi-nimp];loc,code=split(fb)
        add=b""
        for kx in range(3):
            add+=b"\x20\x01"+b"\x41"+S(0x7e000000+kx)+b"\x10"+L(GETSTRING)+b"\xa7"+b"\x36\x02"+L(base+4*kx)
        funcs[fi-nimp]=loc+code+add+b"\x0b"
    nb=bytearray(L(cnt))
    for f in funcs:nb+=L(len(f))+f
    assert len(L(len(nb)))==len(L(csz)),"code section size LEB changed"
    out=d[:cs-len(L(csz))]+L(len(nb))+bytes(nb)+d[cs+csz:]
    open(path,'wb').write(out)
    print("gfx patch ok",len(d),"->",len(out))
if __name__=="__main__":patch(sys.argv[1])
