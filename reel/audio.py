import numpy as np, wave
SR=48000;B=.6;D=14.4;N=int(SR*D);L=np.zeros(N+SR*3);Rr=L.copy();rng=np.random.default_rng(7)
def put(x,t,g=1,pan=0):
    i=int(t*SR)
    if i<0:x=x[-i:];i=0
    x=x[:len(L)-i];L[i:i+len(x)]+=x*g*np.sqrt((1-pan)/2)*1.41;Rr[i:i+len(x)]+=x*g*np.sqrt((1+pan)/2)*1.41
T=lambda d:np.arange(int(SR*d))/SR
hz=lambda m:440*2**((m-69)/12)
def band(x,lo,hi):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);X*=1/(1+(f/hi)**4)*(1-1/(1+(f/lo)**4));return np.fft.irfft(X,len(x))
def mallet(m,d=.9,b=1):
    t=T(d);f=hz(m);return np.minimum(t/.002,1)*(np.sin(2*np.pi*f*t)*np.exp(-t*6)+.35*b*np.sin(2*np.pi*f*4*t)*np.exp(-t*22)+.12*b*np.sin(2*np.pi*f*9.2*t)*np.exp(-t*45))
def pluck(m,d=.5):
    t=T(d);f=hz(m);x=sum(np.sin(2*np.pi*f*k*t+k)/k*np.exp(-t*(6+3*k)) for k in range(1,7));return x*np.minimum(t/.004,1)
def bass(m,d=.5):
    t=T(d);f=hz(m);x=np.sin(2*np.pi*f*t)+.4*np.sin(4*np.pi*f*t)*np.exp(-t*8)+.15*np.sin(6*np.pi*f*t);return x*np.minimum(t/.006,1)*np.minimum((d-t)/.05,1)*np.exp(-t*1.5)
t=T(.3);kick=np.sin(2*np.pi*(48*t+ (150-48)/28*(1-np.exp(-28*t))))*np.exp(-t*13)
t=T(.09);hat=band(rng.standard_normal(len(t)),6500,15000)*np.exp(-t*55)
t=T(.22);clap=band(rng.standard_normal(len(t)),900,6000)*(np.exp(-t*24)+.6*np.exp(-np.abs(t-.012)*400))
def whoosh(d,lo=400,hi=3500):
    t=T(d);n=rng.standard_normal(len(t));a,b=band(n,lo,lo*2.5),band(n,hi/2,hi);k=t/d;return (a*(1-k)+b*k)*np.sin(np.pi*k)**2
def tick():
    t=T(.05);f=rng.uniform(1100,2300);return (np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*2.3*t))*np.exp(-t*rng.uniform(90,170))
# machine rattle
x=0
while x<7.75: put(tick(),x,.028*rng.uniform(.3,1),rng.uniform(-.6,.6)); x+=rng.exponential(.032)
chords=[(48,[60,64,67,71]),(45,[60,64,67,69]),(41,[60,65,69,72]),(43,[59,62,67,74])]
for b in range(24):
    bt=b*B;root,ch=chords[(b//4)%4] if b<20 else chords[0]
    drums=b>=3 and b not in(10,12)
    if b==23: continue
    if drums: put(kick,bt,.42)
    if b>=3 and b%2==1 and b!=11: put(clap,bt,.13)
    if b>=1: put(hat,bt+B/2,.10,.2)
    if b>=13: put(hat,bt+B/4,.04,-.3);put(hat,bt+B*.75,.05,-.3)
    if b!=12 or True:
        put(bass(root-12 if root>45 else root,B*.8),bt,.13)
        if b>=13: put(bass(root,B*.35),bt+B*.5,.08)
    for h,o in enumerate([0,.5]):
        for j,m in enumerate(ch): put(pluck(m),bt+o*B+j*.006,.10 if o==0 else .07,(j-1.5)*.35)
# balls: rising notes on every landing
land=[4,5,6,7,8,9,11]
for i,(b,m) in enumerate(zip(land,[72,74,76,79,81,84,88])):
    tt=b*B;put(whoosh(.42),tt-.95,.22);put(mallet(m),tt,.40,(i-2.5)*.15 if i<6 else 0);put(tick(),tt,.2);put(mallet(m,.6),tt+.24,.09)
put(mallet(91),11*B+.12,.25)
put(whoosh(.7,300,5000),7.35,.4)
for j,m in enumerate([72,76,79,83,84,88]): put(mallet(m,1.6),7.8+.1+j*.05,.22,(j-2.5)*.2)
for j in range(12): put(tick(),8.85+.7*(j/12)**1.4,.09)          # count up
for j,m in enumerate([84,88,91,96]): put(mallet(m,1.8),9.6+j*.045,.26,(j-1.5)*.4)
put(band(rng.standard_normal(int(SR*.5)),3000,12000)*np.exp(-T(.5)*9),9.6,.14)
put(whoosh(.6,300,5000),11.05,.35)
put(mallet(79),12.4,.3);put(mallet(84),12.5,.35)
for j,m in enumerate([60,64,67,72,76]): put(mallet(m,2.),13.2+j*.02,.2,(j-2)*.3)
# light room reverb
def rev(x,s):
    r=np.random.default_rng(s);t=T(1.1);ir=band(r.standard_normal(len(t))*np.exp(-t*6.5),250,7000);ir/=np.sqrt((ir**2).sum());n=len(x)+len(ir);return np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n)[:len(x)]
o=np.stack([L+.14*rev(L,1),Rr+.14*rev(Rr,2)],1)[:N];f=np.ones(N);f[-int(.35*SR):]=np.linspace(1,0,int(.35*SR))**1.5;o*=f[:,None]
o=np.tanh(o/np.abs(o).max()*1.5)*.8
w=wave.open('audio.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((o*32767).astype('<i2').tobytes());w.close()
