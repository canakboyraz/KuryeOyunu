import numpy as np
from scipy.signal import lfilter,butter,sosfilt,fftconvolve
SR=44100;R=np.random.default_rng(7);TAU=2*np.pi
hz=lambda m:440*2**((np.asarray(m,float)-69)/12)
def t_(d):return np.arange(int(d*SR))/SR
def filt(x,f,k='low',o=2):return sosfilt(butter(o,np.minimum(f,SR*.45),k,fs=SR,output='sos'),x)
def env(n,a,d,s,r,hold):
    t=np.arange(n)/SR;e=np.minimum(t/max(a,1e-4),1)*(s+(1-s)*np.exp(-np.maximum(t-a,0)/max(d,1e-4)))
    return e*np.where(t<hold,1,np.exp(-(t-hold)/max(r,1e-3)))
def memo(f):
    C={}
    def g(*a,**k):
        q=(a,tuple(sorted(k.items())))
        if q not in C:C[q]=f(*a,**k)
        return C[q]
    return g
# --- vurmalılar
@memo
def kick(f=48,d=.32,click=.5):
    t=t_(d+.1);p=TAU*np.cumsum(f+110*np.exp(-t/.022))/SR;x=np.sin(p)*np.exp(-t/(d*.42));x[:300]+=click*filt(R.standard_normal(300),4000)*np.exp(-np.arange(300)/60);return np.tanh(1.6*x)*.8
@memo
def snare(tone=190,d=.18,br=1.):
    t=t_(d+.12);n=filt(filt(R.standard_normal(len(t)),900,'high'),8500*br);return .5*n*np.exp(-t/(d*.42))+.5*np.sin(TAU*tone*t)*np.exp(-t/.05)+.25*np.sin(TAU*tone*1.6*t)*np.exp(-t/.03)
@memo
def rim():
    t=t_(.07);return (np.sin(TAU*1700*t)+.6*np.sin(TAU*820*t))*np.exp(-t/.011)*.5
@memo
def clap():
    t=t_(.25);n=filt(filt(R.standard_normal(len(t)),900,'high'),6000);e=sum(np.where(t>=o,np.exp(-(t-o)/.009),0) for o in(0,.011,.022))+np.where(t>=.03,np.exp(-(t-.03)/.07),0)*.8;return n*e*.32
@memo
def hat(d=.035,v=0):
    t=t_(d*5+.02);return filt(R.standard_normal(len(t)),7500,'high',3)*np.exp(-t/d)*.4
@memo
def shaker(v=0):
    t=t_(.1);return filt(filt(R.standard_normal(len(t)),4500,'high'),11000)*np.sin(np.pi*np.minimum(t/.07,1))**2*.3
@memo
def tom(f,d=.3):
    t=t_(d+.2);return np.sin(TAU*np.cumsum(f*(1+.5*np.exp(-t/.03)))/SR)*np.exp(-t/(d*.5))*.8
@memo
def dum(v=0):
    t=t_(.42);x=np.sin(TAU*np.cumsum(82*(1+.55*np.exp(-t/.014)))/SR)*np.exp(-t/.115)+.3*np.sin(TAU*168*t)*np.exp(-t/.05);x+=.25*filt(R.standard_normal(len(t)),1800)*np.exp(-t/.008);return np.tanh(1.4*x)*.85
@memo
def tek(v=0):
    t=t_(.16);x=sum(a*np.sin(TAU*f*t)*np.exp(-t/d) for f,a,d in((430,.35,.035),(905,.4,.028),(1510,.3,.02),(2380,.22,.013)));return x+.5*filt(filt(R.standard_normal(len(t)),2200,'high'),9000)*np.exp(-t/.012)
@memo
def ka(v=0):
    t=t_(.1);return .45*filt(filt(R.standard_normal(len(t)),1500,'high'),6000)*np.exp(-t/.011)+.25*np.sin(TAU*760*t)*np.exp(-t/.02)
@memo
def zil(v=0):
    t=t_(.5);return sum(np.sin(TAU*f*t+i) for i,f in enumerate((3120,4630,6210,7340,8890)))*np.exp(-t/.07)*.06
# --- ezgiler
@memo
def ep(m,d,v=.8):          # elektrikli piyano
    f=hz(m);n=int((d+.7)*SR);t=np.arange(n)/SR;x=np.sin(TAU*f*t+v*1.5*np.exp(-t/.5)*np.sin(TAU*f*t)+v*.45*np.exp(-t/.05)*np.sin(TAU*f*14*t))
    return x*env(n,.004,1.3,.0,.14,d)*v
@memo
def bass(m,d,v=.8,b=5.):   # yuvarlak bas
    f=hz(m);n=int((d+.12)*SR);t=np.arange(n)/SR;x=sum(np.sin(TAU*f*k*t)*np.exp(-(k-1)/b*(1+t*5))/k for k in range(1,12));return np.tanh(1.3*x)*env(n,.005,.6,.5,.03,d)*v
@memo
def slap(m,d,v=.8):
    f=hz(m);n=int((d+.08)*SR);t=np.arange(n)/SR;x=sum(np.sin(TAU*f*k*t+k*.3)*np.exp(-t*(2+k*2.2))/k**.75 for k in range(1,22));return np.tanh(1.5*x)*env(n,.002,.4,.35,.02,d)*v*.75
def saw(f,t,K=24,ph=0):
    K=int(min(K,15000/np.max(f)));p=TAU*np.cumsum(np.broadcast_to(f,t.shape))/SR+ph;return sum(np.sin(k*p)/k for k in range(1,K+1))*.6
@memo
def pad(ms,d,cut=1400,a=.5,r=.7):
    n=int((d+r*3)*SR);t=np.arange(n)/SR;L=np.zeros(n);Q=np.zeros(n)
    for m in ms:
        for i,c in enumerate((-.09,-.03,.04,.1)):
            s=saw(hz(m+c),t,16,i*1.7+m);L+=s*(.4+.2*i);Q+=s*(1-.2*i)
    e=env(n,a,9,.8,r,d)/len(ms)/2.4;return np.stack([filt(L,cut)*e,filt(Q,cut)*e])
@memo
def lead(m,d,v=.8,cut=3200,g=0):   # kaymalı testere
    n=int((d+.25)*SR);t=np.arange(n)/SR;f=hz(m+g*np.exp(-t/.035)+.13*np.sin(TAU*5.3*t)*np.clip((t-.18)*4,0,1));x=saw(f,t,20)+saw(f*1.006,t,20,1.);return filt(x,cut)*env(n,.01,.5,.7,.08,d)*v*.5
@memo
def arp(m,d,v=.8,cut=2400):
    n=int((d+.2)*SR);t=np.arange(n)/SR;x=saw(hz(m),t,18);return (filt(x,cut)*np.exp(-t/.09)+.4*filt(x,700))*env(n,.002,.16,.1,.05,d)*v*.8
@memo
def saz(m,d,v=.8,o=0):      # tel: çift telli Karplus-Strong
    n=int((d+.5)*SR);out=np.zeros(n)
    for j,(dt,am) in enumerate(((0,1),(.06,.8),(12.03,.4))):
        P=SR/hz(m+dt);N=int(P-.5);fr=P-.5-N;ex=np.zeros(n);b=filt(R.uniform(-1,1,N),5200);pk=max(2,int(N*.17));b=b-np.roll(b,pk);ex[:N]=b;a=np.zeros(N+3);a[0]=1;g=.9965 if m<62 else .994
        a[N]=-g*.5*(1-fr);a[N+1]=-g*.5;a[N+2]=-g*.5*fr;out+=am*lfilter([1.],a,ex)
    out=filt(out,140,'high')+.35*filt(out,2600,'high',1);return np.tanh(1.1*out)*np.where(np.arange(n)/SR<d,1,np.exp(-(np.arange(n)/SR-d)/.07))*v*.55
@memo
def klar(m,d,v=.8,g=0,tr=0):   # klarnet: tek katlar, nefes, kaydırma, çarpma
    n=int((d+.09)*SR);t=np.arange(n)/SR;vb=.22*np.sin(TAU*5.6*t)*np.clip((t-.16)*5,0,1);p=m+g*np.exp(-t/.05)+vb
    if tr:p=p+tr*(np.sin(TAU*11*t)>0)*(t<d*.8)
    ph=TAU*np.cumsum(hz(p))/SR;br=.8+.2*np.clip(t*6,0,1);x=sum(a*np.sin(k*ph)*(br if k>1 else 1) for k,a in((1,1),(2,.09),(3,.55),(4,.08),(5,.3),(6,.05),(7,.17),(9,.09),(11,.05)))
    x+=.05*filt(R.standard_normal(n),2500);return filt(x,5200)*env(n,.022,1.5,.85,.03,d)*v*.42
@memo
def organ(ms,d,v=.6):
    n=int((d+.08)*SR);t=np.arange(n)/SR;x=sum(sum(a*np.sin(TAU*hz(m)*k*t+.25*np.sin(TAU*6.4*t)) for k,a in((1,1),(2,.7),(3,.45),(4,.25),(6,.12))) for m in ms)/len(ms);return np.tanh(x)*env(n,.008,5,.9,.04,d)*v*.5
@memo
def gtr(ms,d,v=.7):         # kısık tel çırpması
    n=int((d+.05)*SR);t=np.arange(n)/SR;x=sum(sum(np.sin(TAU*hz(m)*k*t+k)*np.exp(-t*(6+k*3))/k**.8 for k in range(1,12)) for m in ms)/len(ms);w=1400+1800*np.exp(-t/.06);return filt(filt(x,350,'high'),4200)*env(n,.002,.2,.4,.02,d)*v
@memo
def brass(ms,d,v=.7):
    n=int((d+.12)*SR);t=np.arange(n)/SR;x=sum(saw(hz(m+.05*i-.8*np.exp(-t/.02)),t,14,i) for i,m in enumerate(ms))/len(ms);b=np.clip(t/.05,0,1);return (filt(x,900)*(1-b)+filt(x,3600)*b)*env(n,.02,.6,.7,.05,d)*v*.6
class Song:
    def __init__(s,bpm,beats,swing=0):
        s.bpm,s.beats,s.sw=bpm,beats,swing;s.n=int(round(beats*60/bpm*SR));s.bus={}
    def at(s,b):
        f=b%1
        if s.sw and abs(f%.5-.25)<.01:b+=s.sw*.25
        elif s.sw<0:pass
        return b*60/s.bpm
    def add(s,name,x,b,g=1.,pan=0.,hum=0):
        B=s.bus.setdefault(name,np.zeros((2,s.n)));i=int((s.at(b)+R.normal()*hum)*SR)%s.n
        x=np.stack([x*np.cos((pan+1)*np.pi/4)*1.2,x*np.sin((pan+1)*np.pi/4)*1.2]) if x.ndim==1 else x
        L=x.shape[1];j=0
        while j<L:                              # kuyruk başa sarar: kusursuz döngü
            k=min(L-j,s.n-i);B[:,i:i+k]+=x[:,j:j+k]*g;j+=k;i=0
    def d(s,beats):return beats*60/s.bpm
    def circ(s,x,ir):                           # döngüsel evrişim
        F=np.fft.rfft;m=x.shape[1];h=np.zeros(m);h[:min(m,len(ir))]=ir[:m];return np.fft.irfft(F(x)*F(h),m)
    def verb(s,name,wet,rt=1.6,hp=250,lp=5500):
        n=int(rt*SR);t=np.arange(n)/SR;o=np.zeros((2,s.n))
        for c in(0,1):
            ir=filt(filt(R.standard_normal(n),hp,'high'),lp)*np.exp(-t*6.9/rt)*np.clip((t-.012)*80,0,1);ir/=np.sqrt((ir**2).sum());o[c]=s.circ(s.bus[name][c:c+1],ir)[0]
        s.bus[name]=s.bus[name]+wet*o
    def echo(s,name,b,fb=.4,wet=.3,lp=3000):
        x=s.bus[name];D=int(s.d(b)*SR);w=np.zeros_like(x);y=filt(x,lp)
        for k in range(1,6):y=np.roll(y,D,axis=1);w+=(y if k%2 else y[::-1])*fb**(k-1)
        s.bus[name]=x+wet*w
    def duck(s,names,beats,amt=.5,rel=.16):
        g=np.ones(s.n);n=int(rel*3*SR);e=1-amt*np.exp(-np.arange(n)/SR/rel)
        for b in beats:
            i=int(s.at(b)*SR)%s.n;k=min(n,s.n-i);g[i:i+k]=np.minimum(g[i:i+k],e[:k])
        for q in names:s.bus[q]=s.bus[q]*g
    def out(s,mix,drive=1.2,lp=None):
        def lv(b):                              # çalgının çaldığı anlardaki seviyesi
            m=(b**2).mean(0);n=len(m)//4410;m=m[:n*4410].reshape(n,-1).mean(1);return np.sqrt(m[m>m.max()*.02].mean())
        x=sum(s.bus[k]*g/lv(s.bus[k]) for k,g in mix.items() if k in s.bus);x=filt(np.concatenate([x[:,-SR:],x],1),32,'high')[:,SR:]
        if lp:x=filt(np.concatenate([x[:,-SR:],x],1),lp)[:,SR:]
        x/=np.sqrt((x**2).mean())/.16;return np.tanh(x*drive)/drive
