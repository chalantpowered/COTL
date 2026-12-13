import mmap,bisect
W="engine.wasm"
f=open(W,"rb");d=mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ)
def leb(p):
    r=s=0
    while True:
        b=d[p];p+=1;r|=(b&0x7f)<<s;s+=7
        if not b&0x80:return r,p
def sleb(p):
    r=s=0
    while True:
        b=d[p];p+=1;r|=(b&0x7f)<<s;s+=7
        if not b&0x80:
            if b&0x40:r-=1<<s
            return r,p
secs={};p=8
while p<len(d):
    sid=d[p];st=p;p+=1;sz,p=leb(p);secs[sid]=(st,p,sz);p+=sz
# imports
b=secs[2][1];n,q=leb(b);nimp=0;imps=[]
for _ in range(n):
    l,q=leb(q);m=bytes(d[q:q+l]);q+=l;l,q=leb(q);nm=bytes(d[q:q+l]);q+=l;k=d[q];q+=1
    if k==0:
        t,q=leb(q);imps.append((m,nm,t));nimp+=1
    elif k==1:q+=1;fl=d[q];q+=1;_,q=leb(q);(_,q)=leb(q) if fl&1 else (0,q)
    elif k==2:
        fl=d[q];q+=1;_,q=leb(q);(_,q)=leb(q) if fl&1 else (0,q)
    elif k==3:q+=2
# function section types
b=secs[3][1];nf,q=leb(b);ftypes=[]
for _ in range(nf):
    t,q=leb(q);ftypes.append(t)
# code bodies
b=secs[10][1];nc,q=leb(b);bodies=[]
for _ in range(nc):
    sz,q2=leb(q);bodies.append((q2,sz));q=q2+sz
starts=[x[0] for x in bodies]
def body(i):return bodies[i-nimp]
def ftype(i):return ftypes[i-nimp]
def types():
    b=secs[1][1];n,q=leb(b);ts=[]
    for _ in range(n):
        assert d[q]==0x60;q+=1;np,q=leb(q);ps=list(d[q:q+np]);q+=np;nr,q=leb(q);rs=list(d[q:q+nr]);q+=nr;ts.append((ps,rs))
    return ts
NM={0x7f:"i32",0x7e:"i64",0x7d:"f32",0x7c:"f64"}
def memarg(p):
    a,p=leb(p)
    if a&0x40:_,p=leb(p)
    o,p=leb(p);return a&0x3f,o,p
def decode(i,limit=400):
    s,sz=body(i);p=s;end=s+sz;nl,p=leb(p);loc=[]
    for _ in range(nl):
        c,p=leb(p);t=d[p];p+=1;loc.append((c,NM.get(t,hex(t))))
    out=["locals "+str(loc)];dep=0
    while p<end and len(out)<limit:
        op=d[p];p+=1;o=None
        if op in(2,3,4):
            bt,p=sleb(p);o="block%d %s"%(op,bt)
        elif op in(0x0c,0x0d):
            v,p=leb(p);o="br%s %d"%("_if" if op==0x0d else "",v)
        elif op==0x0e:
            n,p=leb(p);vs=[]
            for _ in range(n+1):v,p=leb(p);vs.append(v)
            o="br_table "+str(vs)
        elif op==0x10:
            v,p=leb(p);o="call %d%s"%(v,(" <import %s.%s>"%(imps[v][0].decode(),imps[v][1].decode())) if v<nimp else "")
        elif op==0x11:
            t,p=leb(p);tb,p=leb(p);o="call_indirect type%d table%d"%(t,tb)
        elif op in(0x20,0x21,0x22,0x23,0x24):
            v,p=leb(p);o="%s %d"%({0x20:"local.get",0x21:"local.set",0x22:"local.tee",0x23:"global.get",0x24:"global.set"}[op],v)
        elif 0x28<=op<=0x3e:
            a,off,p=memarg(p);o="mem%02x align%d off%d"%(op,a,off)
        elif op in(0x3f,0x40):p+=1;o="memory.%s"%("size" if op==0x3f else "grow")
        elif op==0x41:v,p=sleb(p);o="i32.const %d"%v
        elif op==0x42:v,p=sleb(p);o="i64.const %d"%v
        elif op==0x43:p+=4;o="f32.const"
        elif op==0x44:p+=8;o="f64.const"
        elif op==0xd0:p+=1;o="ref.null"
        elif op==0xd2:v,p=leb(p);o="ref.func %d"%v
        elif op in(0x25,0x26):v,p=leb(p);o="table.%s %d"%("get" if op==0x25 else "set",v)
        elif op==0xfc:
            sub,p=leb(p)
            if sub<=7:o="trunc_sat%d"%sub
            elif sub==8:_,p=leb(p);p+=1;o="memory.init"
            elif sub==9:_,p=leb(p);o="data.drop"
            elif sub in(10,14):_,p=leb(p);_,p=leb(p);o="fc%d"%sub
            elif sub==11:p+=1;o="memory.fill"
            elif sub in(12,):_,p=leb(p);_,p=leb(p);o="table.init"
            else:_,p=leb(p);o="fc%d"%sub
        elif op==0xfe:
            sub,p=leb(p)
            if sub==3:p+=1;o="atomic.fence"
            else:a,off,p=memarg(p);o="ATOMIC %s"%{0:"notify",1:"wait32",2:"wait64"}.get(sub,"op%02x"%sub)
        else:o="op%02x"%op
        out.append(o)
    return out
