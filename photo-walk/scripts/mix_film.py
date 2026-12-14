#!/usr/bin/env python3
"""Render the film soundtrack offline at 48 kHz, 24-bit PCM stereo.

python3 mix_film.py events.json out.wav [duration]

Input is an array of events or an object with an events array. Times are
seconds on the full film timeline. Include {"t": 48.85, "type": "uiAlbum"}
only if the end of the film returns to the album. For a clean edit, omit
all UI events. In a 50-second export, a late shutter or uiAlbum preserves
the old cadence. The default ending follows the two-line signature. Use a
glassHold, glassMove/glassStop pair per transition and one glassRelease
for a continuous light slider. Mode events still control the wind colour.
"""
from pathlib import Path
from functools import lru_cache
import json,sys,os,subprocess,math,re
sys.dont_write_bytecode=True
try:
    import numpy as np
    import scipy.ndimage as ndi
    import scipy.signal as sig
    import soundfile as sf
except (ImportError,OSError) as e:
    raise SystemExit('请使用已安装 numpy、scipy、soundfile 的 Python 3 环境。'+str(e)) from e
DIR=Path(__file__).resolve().parent
FOLEY=DIR.parent/'assets'/'foley'
if not FOLEY.is_dir() and (DIR/'foley').is_dir():
    FOLEY=DIR/'foley'
FFMPEG=os.environ.get('FFMPEG_PATH') or 'ffmpeg'
UI={'uiAlbum','uiLift','uiDrag','uiDrop','uiTyping','uiMenu','uiSlider',
    'uiInfinity','uiSend','uiEnter','uiMesh'}
GLASS={'glassHold','glassMove','glassStop','glassRelease'}
EVENTS={'click','step','mode','shutter','fly'}|UI|GLASS
SR=48000
def gain(d):return 10**(d/20)
def sec(t):return int(round(t*SR))
def env(t,*pairs):return np.interp(t,pairs[::2],pairs[1::2])

def smooth(t,a,b):
    q=np.clip((t-a)/(b-a),0.,1.)
    return q*q*(3.-2.*q)

def to_rms(x,db):
    return x*(gain(db)/np.sqrt(np.mean(x*x)+1.e-20))

def glass_clip(name):
    """Single finger contact, moving surface and a pitched glass resonance."""
    rng=np.random.default_rng(845)
    def noise(t,low,high):
        filt=sig.butter(3,[low,high],fs=SR,btype='bandpass',output='sos')
        return to_rms(sig.sosfilt(filt,rng.standard_normal(len(t))),0.)
    if name=='glassMove':
        t=np.arange(sec(.91))/SR
        u=t/.91
        x=noise(t,500,2060)*np.sin(np.pi*smooth(u+.19*u*(1.-u),0.,1.))**.78
        amount=-52.
    elif name=='glassStop':
        t=np.arange(sec(.475))/SR
        p=2.*np.pi*587.33*t
        x=np.sin(p)*np.exp(-t/.114)+.16*np.sin(2.014*p)*np.exp(-t/.076)
        x+=.284*np.sin(1.499*p)*np.exp(-t/.151)+.084*np.sin(3.018*p)*np.exp(-t/.062)
        x*=smooth(t,0.,.024)*smooth(t,.475,.369)
        amount=-42.
    else:
        up=name=='glassRelease'
        t=np.arange(sec(.255))/SR
        x=(noise(t,90,420)+.22*noise(t,570,1690))*np.exp(-t/.032)*smooth(t,0.,.015)
        f=(186 if up else 139)+40*np.exp(-t/.019)
        x+=.41*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.042)*smooth(t,0.,.009)
        x*=smooth(t,.255,.20)
        amount=-47.5 if up else -45.5
    return to_rms(x,amount)[:,None]

def piano_tail():
    """Replacement for 42.5–50 s. Keep the original timbre but play through
    the old shutter rest. The guide in sound.js uses this same performance."""
    PI=math.pi
    samples=sec
    r=np.random.default_rng(1969).uniform
    noise_rng=np.random.default_rng(33063)
    def time(s):return np.arange(sec(s))/SR
    def sine(f,t,p=0):return np.sin(2*PI*f*t+p)
    def ramp(t,attack,release):return -np.expm1(-t/attack)*np.exp(-t/release)
    def rms(x):return np.sqrt(np.mean(x*x)+1.e-19)
    def norm(x):return x/rms(x)
    def fil(x,lo,hi):
        f=sig.butter(2,[lo,hi],fs=SR,btype='bandpass',output='sos')
        return sig.sosfilt(f,x,axis=0)
    def noise(t,lo,hi):return norm(fil(noise_rng.standard_normal(len(t)),lo,hi))
    def keytone(m,hold,velocity):
        # Two/three slightly detuned strings with inharmonic overtones.
        freq=440*2**((m-69)/12+(.004*(m-60)**2*np.sign(m-60))/1200)
        total=hold+1.65
        t=time(total)
        sigs=np.zeros_like(t)
        fall=t-min(hold+.03,total)
        noteoff=np.exp(-np.maximum(fall,0)/(.18+(80-m)*.0021))
        strength=velocity**.85
        strength*=.92+(60-m)*.003
        width=1.03+(m-57)*.004
        stiffness=.00015 if m<55 else .00019*2**((m-60)/14)
        hammerpos=r(.112,.138)
        register=.80+max(m-54,0)*.006
        for k in range(1,21):
            freq1=k*freq*np.sqrt(1+stiffness*(k*k-1))
            if freq1>7980:break
            harm=abs(np.sin(k*hammerpos*PI))**.92/(k**(1.45-.25*velocity))
            harm*=r(.87,1.14)*np.exp(-freq1/(2330*velocity+1270))
            if k==1:harm*=1.23 if m>=48 else .89
            if k==2:harm*=.87
            if k==3:harm*=.72
            if k==4:harm*=.68
            if k>=6:harm*=.78
            decay=(2.89*(260/freq)**.38)/(1+.24*k**1.35)
            n=min(len(t),samples(decay*6+.015))
            tt=t[:n]
            strike=(1-np.exp(-tt/(.0023*k**.22)))*(1-.005*np.exp(-tt/.015))
            amp=strike*(np.exp(-tt/decay)*.70 + np.exp(-tt/(.106+.34/k))*.30)
            phase=r(-.43,.43)
            cents=.00055+freq*.00000019
            beat=.5*sine(freq1,tt,phase)
            beat+=.23*sine(freq1*(1+cents*1.13),tt,phase+.17)
            beat+=.27*sine(freq1*(1-cents),tt,phase-.19)
            hammer=beat*strike*np.exp(-tt/(.115*(260/freq)**.21+.034))*.123*abs(np.sin(k*hammerpos*PI))*(1-np.exp(-k*.29))*np.exp(-freq1/(1150+velocity*2110))*r(.74,1.28)
            sigs[:n]+=beat*amp*harm+hammer
        sigs+=(noise(t,160,870)*.054+noise(t,1770,4310)*.015)*ramp(t,.0015,.016)*(.64+velocity)
        sigs+=ramp(t,.0014,.021)*(sine(89,t,.0)+.5*sine(196,t,.316)+.46*sine(430,t,.4))*.045
        sigs*=noteoff
        sigs+=ramp(np.maximum(fall,0),.006,.046)*noise(t,60,310)*.011
        return sigs*strength
    def spread(src,early=.16,tail=.45,width=.96,predelay=.012,ratio=1.0):
        t=time(tail)
        out=[]
        for k in range(2):
            ir=(noise(t,80,6300)*np.exp(-6.4*t/tail)+noise(t,40,1700)*np.exp(-4.4*t/tail)*.62)
            ir*=np.maximum(0,np.minimum(1,(t-predelay)/.035))
            ir=ir/(np.linalg.norm(ir)+1e-12)
            for j in [0.013,0.019,0.024,0.035,0.048,0.057,0.075,0.092]:
                ir[samples(j+noise_rng.uniform(-.004,.004)+predelay)]+=noise_rng.uniform(-.55,.55)*np.exp(-9*j)
            v=src if src.ndim==1 else src[:,k]*.6+src[:,1-k]*.4
            u=sig.fftconvolve(v,ir,mode='full')[:len(v)]
            out.append(norm(u)*rms(v))
        stereo=np.stack(out,axis=-1)
        return (src[:,None] if src.ndim==1 else src)*ratio+early*(stereo*width+np.mean(stereo,axis=1)[:,None]*(1-width))

    # Gmaj7 to A with a suspended fourth. The question rises at 44.55,
    # D major answers at 46.54 and D5 resolves at the 47.20 title reveal.
    passage=[
        (42.760,43,.445,1.08),(42.825,50,.32,.96),(42.898,59,.375,.91),
        (42.940,66,.465,1.41),(43.367,69,.228,1.18),
        (43.713,45,.354,2.87),(43.788,52,.268,2.65),(43.858,62,.325,.365),
        (44.308,61,.284,2.22),
        (44.546,69,.409,1.94),(45.028,73,.335,1.52),
        (45.603,64,.247,.96),
        (46.525,50,.449,3.61),(46.582,57,.306,3.49),(46.641,66,.385,3.27),
        (46.714,76,.345,.83),(47.192,74,.444,2.79),
        (48.079,62,.224,2.05)]

    t=time(7.5)+42.5
    y=np.zeros((len(t),2))
    pan_rng=np.random.default_rng(713)
    for stamp,midi,velocity,hold in passage:
        i=sec(stamp-42.5)
        v=keytone(midi,hold,velocity)[:len(t)-i]
        pan=np.clip((midi-62)/55,-.36,.32)+pan_rng.uniform(-.039,.039)
        y[i:i+len(v)]+=v[:,None]*np.sqrt([1.-pan,1.+pan])
    y=spread(fil(y,43,6830),.156,.54,predelay=.009)
    y=spread(y,.425,3.44,predelay=.025)
    y*=gain(-20.6)/rms(y[sec(.26):sec(1.63)])
    curve=env(t,42.76,0.,43.3,0.,44.1,.7,44.56,.48,45.46,.46,
                46.39,.43,46.55,-.78,47.23,.91,47.78,1.48,48.13,.19,49.35,-.26,50.,-.73)
    return y*gain(curve)[:,None]

def boot_shelf(backward):
    # Same 2.4 kHz high shelf as the browser's Web Audio biquad.
    a=10**((-4.8 if backward else -2.8)/40)
    w=2*math.pi*2400/SR;c=math.cos(w);d=math.sqrt(2*a)*math.sin(w)
    p=a+1;m=a-1
    return [a*(p+m*c+d),-2*a*(m+p*c),a*(p+m*c-d)],[p-m*c+d,2*(m-p*c),p-m*c-d]
@lru_cache(maxsize=16)
def audio(name):
    if name in GLASS:return glass_clip(name)
    # All clip IDs come from the fixed event vocabulary. Event data never
    # supplies a path. WAV is also accepted when re-synthesizing the stems.
    path=FOLEY/(name+'.flac')
    if not path.is_file():
        path=FOLEY/(name+'.wav')
    if not path.is_file():
        raise ValueError(f'缺少分轨 {name}，请检查素材目录 {FOLEY}')
    x,sr=sf.read(path,always_2d=True)
    if not len(x) or sr!=SR or x.shape[1] not in (1,2) or (name in ('music','wind') and x.shape[1]!=2):
        raise ValueError(f'{name} 分轨格式错误，请使用 48 kHz 音频，配乐和环境声应为立体声')
    return x
def lufs(x):
    # Integrated loudness of a floating-point premix, before transparent peak limiting.
    try:
        a=subprocess.run([FFMPEG,'-hide_banner','-loglevel','info','-f','f32le','-ar','48000','-ac','2','-i','pipe:0','-af','ebur128=framelog=verbose','-f','null','-'],
            input=np.ascontiguousarray(x,dtype='<f4').tobytes(),capture_output=True,check=True,timeout=180)
        return float(re.findall(r'I:\s*([-\d.]+)\s*LUFS',a.stderr.decode(errors='replace'))[-1])
    except (OSError,subprocess.SubprocessError,IndexError,ValueError) as e:
        raise ValueError('无法测量响度，请检查 FFmpeg 和 ebur128 滤镜。可用 FFMPEG_PATH 指定程序位置。') from e

def timeline(data,duration):
    if isinstance(data,dict):
        data=data.get('events')
    if not isinstance(data,list):
        raise ValueError('事件文件应为 JSON 数组，或含 events 数组的对象')
    events=[]
    for n,e in enumerate(data,1):
        if not isinstance(e,dict) or not isinstance(e.get('type'),str):
            raise ValueError(f'第 {n} 条事件缺少 type 字段')
        if e['type'] not in EVENTS:
            continue  # The frame renderer can include non-audio markers.
        event=e.copy()
        for key in ['t']+({'step':['depth'],'mode':['i']}.get(e['type'],[])):
            if key!='t' and key not in event:
                continue
            value=event.get(key)
            if type(value) not in (float,int) or not math.isfinite(value):
                raise ValueError(f'第 {n} 条事件的 {key} 应为有效数字')
        if 0<=event['t']<duration:
            events.append(event)
    return sorted(events,key=lambda e:e['t'])

def mix(events,path,duration=50.0):
    if not math.isfinite(duration) or duration<=0 or not sec(duration):
        raise ValueError('时长必须是以秒为单位的正数')
    events=timeline(events,duration)
    rng=np.random.default_rng(98004)
    r=rng.uniform
    choices={}
    def choose(base,n):
        recent=choices.setdefault(base,[])
        allowed=[i for i in range(n) if i not in recent]
        k=allowed[int(rng.integers(0,len(allowed)))]
        recent.append(k)
        if len(recent)>min(2,n-1):recent.pop(0)
        return base+str(k)
    t=np.arange(sec(duration))/SR
    def bed(name):
        y=audio(name)
        return np.tile(y,(math.ceil(len(t)/len(y)),1))[:len(t)]
    music=bed('music')
    # The old album ending needs space for a shutter, unlike the fixed signature.
    album=any(e['type'] in ('shutter','uiAlbum') and e['t']>=45 for e in events)
    signature=(sec(duration)==sec(50) and not album)
    if signature:
        start=sec(42.5)
        music[start:]*=smooth(t[start:],42.757,42.659)[:,None]
        music[start:]+=piano_tail()
    wind=bed('wind')
    fx=np.zeros_like(music)
    step=np.zeros_like(music)
    def play(name,time,vol=1,rate=1,pan=0,target=fx,backward=False):
        x=audio(name)
        if rate!=1:
            v=np.arange(0,len(x)-1,rate);u=np.arange(len(x))
            x=np.stack([np.interp(v,u,col) for col in x.T],axis=1)
        if target is step:
            b,a=boot_shelf(backward)
            x=sig.lfilter(b,a,x,axis=0)
        if x.shape[1]==1: x=x*np.sqrt([1-pan,1+pan])
        else: x=x*np.sqrt([1-.4*pan,1+.4*pan])
        n=sec(time);m=max(-n,0);n=max(0,n)
        if n>=len(t):return
        y=x[m:m+len(t)-n];target[n:n+len(y)]+=vol*y
    level=np.ones_like(t)*.85
    airvol=np.ones_like(t)*.86
    # The flight immediately follows the wireframe. The first boot arrives
    # after the descent, so its timestamp must not delay the valley wind.
    firstfly=next((float(e['t']) for e in events if e['type']=='fly'),4.8)
    entry=float(np.clip(firstfly-.56,3.3,5.1))
    gestures=sum(e['type']=='glassStop' for e in events)
    stop=0
    l=-1;last={}
    for e in events:
        time=float(e['t']); typ=e['type']
        if time-last.get(typ,-100)<{'step':.13,'click':.021,'mode':.07,'shutter':.174}.get(typ,.0):continue
        last[typ]=time
        if typ=='fly':
            play('fly',time)
            # As the near-field gusts arrive, gently lower the ground wind.
            airvol*=env(t,time,1,time+.42,.68,time+3.1,.48,time+3.53,.28,time+3.97,.48,
                        time+5.83,.43,time+7.04,.6,time+8.16,.42,time+9.58,.57,
                        time+10,.58,time+10.91,1)
        elif typ in GLASS:
            if typ=='glassHold':
                stop=0; play(typ,time,pan=-.38)
            elif typ=='glassRelease':
                play(typ,time,pan=.38)
            else:
                if typ=='glassStop':stop+=1
                position=(stop+(.5 if typ=='glassMove' else 0))/max(1,gestures)
                pan=np.clip(.76*(position-.5),-.38,.38)
                rate=1 if typ=='glassMove' else 2**([0,2,4,7,4][(stop-1)%5]/12)
                play(typ,time,rate=rate,pan=pan)
        elif typ in UI:
            play(typ,time)
        elif typ=='click':
            play(choose('tap',3),time,r(.60,.77),r(.95,1.12),r(-.08,.08))
        elif typ=='step':
            d=float(np.clip(e.get('depth',.5),0,1));run=bool(e.get('run',False))
            backward=bool(e.get('backward',False))
            l=e['leg'] if e.get('leg') in (-1,1) else -l
            rate=r(.922,1.069)*(1.138 if run else 1)*(1.047-.093*d)*(.963 if backward else 1)
            soft=d+r(-.13,.13)>(.36 if backward else .48)
            level_step=gain(-4.5)*r(.93,1.115)*(1.08 if run else 1)*(1.055 if soft else 1)*(.94 if backward else 1)
            play(choose('soft' if soft else 'hard',6),time,level_step,rate,l*r(.115,.24),step,backward)
        elif typ=='shutter':
            play('shutter',time,.86)
            level*=env(t,time-.21,1,time-.045,.31,time+.18,.27,time+.60,1)
            airvol*=env(t,time-.19,1,time,.15,time+.38,.15,time+.88,.64)
        elif typ=='mode':
            i=int(np.clip(round(e.get('i',0)),0,5))
            # Mode changes occur at a half stop. They carry no separate
            # tap when the film has explicit slider arrival markers.
            if not gestures:play('mode'+str(i),time,1,1,.098*(i-2))
            start=sec(time);w=min(sec(.93),len(t)-start)
            to=[.86,.78,1.0,1.07,.92,.70][i]
            if w>0:airvol[start:start+w]=np.linspace(airvol[start],to,w)
            airvol[start+w:]=to
    # A quiet stereo reflection preserves the direct sound of the boots.
    sh=sec(.064);step[sh:]+=step[:-sh,::-1]*.041
    x=music*level[:,None]
    if any(e['type']=='uiAlbum' and e['t']<1 for e in events):
        # Make room for the tactile transients, then open back up into the score.
        x*=env(t,0,.75,1.65,.82,1.88,1,3.74,.94,4.10,.82,4.65,.88,5.22,1)[:,None]
    # Keep the envelope in ascending time order even for short previews.
    if signature:
        airvol*=env(t,0,.05,entry-.86,.13,entry-.142,.86,entry+.16,1.85,
                    entry+1.12,1,46.3,.96,48.85,.81,49.35,.67,50,.55)
    elif duration>entry+3.97:
        airvol*=env(t,0,.05,entry-.86,.13,entry-.142,.86,entry+.16,1.85,entry+1.12,1,duration-2.85,.96,duration-.32,0)
    else:
        airvol*=env(t,0,.05,entry-.86,.13,entry-.142,.86,entry+.16,1.85,entry+1.12,1)
    x+=wind*airvol[:,None]+step+fx
    fade=min(1,duration/.8)
    if signature:
        x*=smooth(t,0.,.03)[:,None]
    else:
        x*=env(t,0,0,.03*fade,1,duration-.69*fade,1,duration-.046*fade,0)[:,None]
    x=sig.sosfilt(sig.butter(2,35,btype='highpass',fs=SR,output='sos'),x,axis=0)
    if signature:x*=smooth(t,49.979,49.35)[:,None]
    # Stereo-linked lookahead limiter. Hold the gain briefly until both channels clear each transient.
    x*=gain(np.clip(-15.45-lufs(x),-3,8.4))
    pk=np.max(np.abs(x),axis=1)
    gl=np.minimum(1,gain(-1.64)/np.maximum(ndi.maximum_filter1d(pk,size=sec(.012)),1e-6))
    a=np.exp(-1/(.052*SR))
    release=1-sig.lfilter([1-a],[1,-a],1-gl)
    correction=ndi.uniform_filter1d(np.minimum(gl,release),size=sec(.005))
    x*=correction[:,None]
    loud=lufs(x)
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    # Exclusive creation protects both previous mixes and the source assets.
    with path.open('xb') as output:
        try:
            sf.write(output,x,SR,subtype='PCM_24',format='WAV')
        except BaseException:
            output.close()
            path.unlink(missing_ok=True)
            raise
    print('duration %.3f s   audio events %d   loudness %.1f LUFS   peak %.2f dBFS   stereo 48 kHz PCM24'%(len(t)/SR,len(events),loud,20*np.log10(np.max(np.abs(x))+1e-12)))

if __name__=='__main__':
    if sys.argv[1:] in (['--help'],['-h']):
        print(__doc__)
        sys.exit(0)
    if len(sys.argv) not in (3,4):
        raise SystemExit('用法  python3 mix_film.py events.json out.wav [duration=50]')
    try:
        path=Path(sys.argv[2])
        if path.suffix.lower()!='.wav':
            raise ValueError('请指定 .wav 输出文件')
        if path.exists():
            raise ValueError('输出文件已存在，请使用新文件名')
        data=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
        mix(data,path,float(sys.argv[3]) if len(sys.argv)>3 else 50.)
    except (OSError,RuntimeError,ValueError,OverflowError) as e:
        raise SystemExit('混音失败。'+str(e)) from None
