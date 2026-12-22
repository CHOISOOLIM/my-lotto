import * as THREE from 'three';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';
const W=1080,H=1920,FPS=30,BEAT=0.6;
export const DUR=14.4;
const data=await (await fetch('data.json')).json();
await Promise.all(['900','800','600'].map(w=>document.fonts.load(`${w} 40px P`,'로또 0123')));
const out=document.getElementById('c'),g=out.getContext('2d');
const V=(x,y,z=0)=>new THREE.Vector3(x,y,z), px=(x,y,z=0)=>V((x-540)/100,(960-y)/100,z);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), prog=(t,a,b)=>clamp((t-a)/(b-a));
const outC=x=>1-Math.pow(1-x,3), outQ=x=>1-Math.pow(1-x,5), inC=x=>x*x*x, io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const back=x=>{const c=1.5;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const lerp=(a,b,k)=>a+(b-a)*k;
let seed=data.drawNo*7919;const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* ---------- three ---------- */
const R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
R.setPixelRatio(1);R.setSize(W,H);R.setClearColor(0,0);
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.0;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(20,W/H,10,120);cam.position.z=9.6/Math.tan(Math.PI/18);
scene.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.03).texture;scene.environmentIntensity=.7;scene.environmentRotation.x=-.3;
const key=new THREE.DirectionalLight(0xfff1dc,2.6);key.position.set(-7,14,16);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-8,right:8,top:11,bottom:-10,near:1,far:50});key.shadow.radius=5;key.shadow.bias=-.0006;key.shadow.normalBias=.02;scene.add(key);
const rim=new THREE.DirectionalLight(0x7fb4ff,1.6);rim.position.set(8,3,-10);scene.add(rim);

const COL=n=>n<=10?'#ffc800':n<=20?'#1f9bf5':n<=30?'#f5394f':n<=40?'#8b97a8':'#1fbf6b';
const sph=new THREE.SphereGeometry(1,64,48);
function ballMat(n){
  const S=512,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,S,S);x.fillStyle='#0c1220';x.textAlign='center';x.textBaseline='alphabetic';
  x.font=`900 ${n>9?290:330}px P`;x.letterSpacing='-10px';
  const m=x.measureText(n);x.fillText(n,S/2-5,S/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  if(n===6||n===9)x.fillRect(S/2-70,S/2+m.actualBoundingBoxAscent/2+22,140,20);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const mat=new THREE.MeshPhysicalMaterial({color:COL(n),roughness:.32,clearcoat:1,clearcoatRoughness:.07});mat.userData.solo={value:0};
  mat.onBeforeCompile=s=>{s.uniforms.lab={value:tex};s.uniforms.solo=mat.userData.solo;
    s.vertexShader='varying vec3 vO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
    s.fragmentShader='varying vec3 vO;uniform sampler2D lab;uniform float solo;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    {vec3 p=normalize(vO),a=abs(p);vec2 q;
     if(a.z>=a.x&&a.z>=a.y)q=vec2(p.z>0.?p.x:-p.x,p.y);
     else if(a.x>=a.y)q=vec2(p.x>0.?-p.z:p.z,p.y);
     else q=vec2(p.x,p.y>0.?-p.z:p.z);
     float r=length(q),w=max(fwidth(r),.004);if(w>.1)w=.02;
     float k=1.-smoothstep(.56-w,.56+w,r);if(solo>.5&&a.z<max(a.x,a.y))k=0.;
     vec3 L=texture2D(lab,q/1.12+.5).rgb;
     diffuseColor.rgb=mix(diffuseColor.rgb,L,k);lk=k;}`).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-.94*lk;material.specularColor*=1.-.8*lk;material.roughness=mix(material.roughness,.75,lk);').replace('void main() {','float lk=0.;\nvoid main() {');};
  mat.customProgramCacheKey=()=>'ball';
  return mat;
}
const balls=[];for(let n=1;n<=45;n++){const m=new THREE.Mesh(sph,ballMat(n));m.castShadow=m.receiveShadow=true;scene.add(m);balls.push(m)}

/* machine */
const MR=2.95,BR=.43,MC=px(540,762);
const mach=new THREE.Group();scene.add(mach);
const gold=new THREE.MeshPhysicalMaterial({color:'#ffcf5e',metalness:1,roughness:.22,clearcoat:.5});
const dark=new THREE.MeshPhysicalMaterial({color:'#16233d',metalness:.35,roughness:.3,clearcoat:1,clearcoatRoughness:.15});
const add=(geo,mat,x,y,z=0,par=mach)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;par.add(m);return m};
const lathe=(pts)=>new THREE.LatheGeometry(pts.reverse().map(p=>new THREE.Vector2(...p)),96);
add(lathe([[0,-2.5],[1.5,-2.5],[1.62,-2.6],[1.7,-3.1],[2.05,-3.45],[2.15,-3.6],[2.15,-3.75],[0,-3.75]]),dark,0,0);
add(new THREE.TorusGeometry(1.6,.085,24,96),gold,0,-2.5).rotation.x=Math.PI/2;
add(new THREE.TorusGeometry(2.14,.05,24,96),gold,0,-3.6).rotation.x=Math.PI/2;
add(new THREE.TorusGeometry(.62,.1,24,72),gold,0,2.9).rotation.x=Math.PI/2;
add(new THREE.CylinderGeometry(.6,.62,.5,64,1,true),gold,0,3.12).material=new THREE.MeshPhysicalMaterial({color:'#ffcf5e',metalness:1,roughness:.25,side:2});
add(new THREE.TorusGeometry(.62,.06,24,72),gold,0,3.37).rotation.x=Math.PI/2;
const glass=(side)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side,uniforms:{b:{value:side===THREE.BackSide?1:0}},
 vertexShader:`varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 n,v;uniform float b;
 float win(vec3 r,vec3 d,float a,float s){return smoothstep(a-s,a,dot(r,normalize(d)));}
 void main(){vec3 N=normalize(n)*(b>.5?-1.:1.);float f=1.-max(dot(N,normalize(v)),0.);
 float a=pow(f,3.2)*.75+.025;vec3 c=mix(vec3(.55,.75,1.),vec3(.92,.97,1.),f);
 if(b<.5){vec3 r=reflect(-normalize(v),N);
  float h=win(r,vec3(-.62,.72,.35),.955,.03)*.75;
  float bar=smoothstep(.02,.0,abs(r.x*.35+r.y+.55)-.07)*smoothstep(.0,.35,r.z)*smoothstep(.2,.5,r.x)*.16;
  a=max(a,max(h,bar));c=mix(c,vec3(1.),step(.05,max(h,bar)));}
 else a*=.55;
 gl_FragColor=vec4(c,clamp(a,0.,.95));}`});
const gs=new THREE.SphereGeometry(MR,96,64);
{const b=new THREE.Mesh(gs,glass(THREE.BackSide));b.renderOrder=-1;mach.add(b);const f=new THREE.Mesh(gs,glass(THREE.FrontSide));f.renderOrder=5;mach.add(f);}

mach.traverse(o=>{o.castShadow=false});
/* tray */
const tray=new THREE.Group();scene.add(tray);
const TY=1262,TR=.69,PITCH=1.47;
{const s=new THREE.Shape(),w=9.0,h=1.5,r=.42;s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
 const tm=new THREE.MeshPhysicalMaterial({color:'#1d3566',metalness:.1,roughness:.5,clearcoat:.35,clearcoatRoughness:.4,envMapIntensity:.5});const e=new THREE.ExtrudeGeometry(s,{depth:.22,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:6,curveSegments:24});
 const m=add(e,tm,0,-.98,.55,tray);m.rotation.x=-Math.PI/2+.16;
 const ring=new THREE.TorusGeometry(.42,.035,16,64);
 for(let i=0;i<6;i++){const q=add(ring,gold,(i-2.5)*PITCH,-.66,-.18,tray);q.rotation.x=Math.PI/2+.16;}
}
const slot=i=>px(540,TY).add(V((i-2.5)*PITCH,0,0));
const BSL=px(632,1449,2);

/* ---------- physics (deterministic, precomputed) ---------- */
const picks=[...data.numbers,data.bonus],LAND=[4,5,6,7,8,9,11].map(b=>b*BEAT);
const T0=i=>LAND[i]-1.02;
const NF=Math.round(DUR*FPS),SUB=8,dt=1/FPS/SUB;
const P=[],Vv=[],Q=[],Wv=[];
for(let i=0;i<45;i++){let p;do{p=V(rnd()*2-1,rnd()*2-1,rnd()*2-1).multiplyScalar(MR-BR-.05)}while(p.length()>MR-BR-.05);P.push(p);Vv.push(V((rnd()-.5)*8,(rnd()-.5)*8,(rnd()-.5)*8));Q.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd()*6,rnd()*6,rnd()*6)));Wv.push(V((rnd()-.5)*6,(rnd()-.5)*6,(rnd()-.5)*6))}
const track=[],gone=picks.map((n,i)=>Math.round(T0(i)*FPS)),alive=Array(45).fill(true),d=V(0,0),tq=new THREE.Quaternion();
const WARM=60;
for(let f=-WARM;f<NF;f++){
  if(f>=0){picks.forEach((n,i)=>{if(f===gone[i]+1)alive[n-1]=false});track.push(P.map((p,i)=>[p.clone(),Q[i].clone()]))}
  const T=f/FPS;
  for(let s=0;s<SUB;s++){
    for(let i=0;i<45;i++){if(!alive[i])continue;const p=P[i],v=Vv[i],r2=p.x*p.x+p.z*p.z;
      v.y-=13*dt; v.y+=(48*Math.exp(-r2/1.1)*clamp(1-(p.y+2)/5.2))*dt;
      v.x+=(-p.z*1.5+Math.sin(p.y*2+T*3+i)*5)*dt; v.z+=(p.x*1.5+Math.cos(p.x*2+T*2.6+i*2)*5)*dt;
      if(p.y<-1.4){v.x-=p.x*7*dt;v.z-=p.z*7*dt}
      v.multiplyScalar(1-.35*dt);const sp=v.length();if(sp>9)v.multiplyScalar(9/sp);
      p.addScaledVector(v,dt);
      const L=p.length(),lim=MR-BR-.04;if(L>lim){d.copy(p).divideScalar(L);p.copy(d).multiplyScalar(lim);const vn=v.dot(d);if(vn>0)v.addScaledVector(d,-1.72*vn);
        const w=d.clone().cross(v).multiplyScalar(-1/BR);Wv[i].lerp(w,.12)}
      const w=Wv[i],wl=w.length();if(wl>11)w.multiplyScalar(11/wl);if(wl>1e-4){tq.setFromAxisAngle(d.copy(w).normalize(),w.length()*dt);Q[i].premultiply(tq).normalize()}
    }
    for(let i=0;i<45;i++)if(alive[i])for(let j=i+1;j<45;j++)if(alive[j]){d.subVectors(P[j],P[i]);const L=d.length();if(L<2*BR&&L>1e-5){d.divideScalar(L);const o=(2*BR-L)/2;P[i].addScaledVector(d,-o);P[j].addScaledVector(d,o);const rv=(Vv[j].x-Vv[i].x)*d.x+(Vv[j].y-Vv[i].y)*d.y+(Vv[j].z-Vv[i].z)*d.z;if(rv<0){Vv[i].addScaledVector(d,rv*.92);Vv[j].addScaledVector(d,-rv*.92)}}}
  }
}

/* ---------- picked ball choreography ---------- */
const S2=7.8,S3=11.4;                       // scene cuts
const HERO=px(540,760,9);
// 통계 장면: 공을 묶음(group)별로 모아 보여 준다. 묶음 수에 따라 간격과 공 크기가 달라진다.
const GR=data.groups,GN=GR.length,GPITCH=[0,0,470,310,220,186][GN],GCOL=[1,3,3,2,1,1][GN],GBALL=GN>=4?.86:.72,GGAP=GN>=4?182:154;
const colX=i=>540+(i-(GN-1)/2)*GPITCH;
const groupPos=n=>{const b=GR.findIndex(x=>x.nums.includes(n)),k=GR[b].nums.indexOf(n),row=Math.floor(k/GCOL),inRow=Math.min(GCOL,GR[b].nums.length-row*GCOL);
  return px(colX(b)+(k%GCOL-(inRow-1)/2)*GGAP,1085+(GN>=4?0:12)-row*GGAP,2)};
const ID=new THREE.Quaternion();
function pickState(i,t){
  const n=picks[i],L=LAND[i],t0=T0(i);
  const g0=gone[i],s=track[g0][n-1];
  const port=MC.clone().add(V(0,3.0,0)),topP=MC.clone().add(V(0,4.35,2.5));
  const start=MC.clone().add(s[0]);
  let p,sc,q=new THREE.Quaternion();
  const a=t0+.2,b=t0+.52,c=L-.3;
  const bonus=i===6,dst=bonus?BSL:slot(i),dR=bonus?.53:TR;
  if(t<a){const k=io(prog(t,t0,a));p=start.clone().lerp(port,k);sc=BR;q.copy(s[1])}
  else if(t<b){const k=outC(prog(t,a,b));const A=port,B=topP,C=HERO;
    p=A.clone().multiplyScalar((1-k)**2).addScaledVector(B,2*k*(1-k)).addScaledVector(C,k*k);sc=lerp(BR,2.05,k*k);}
  else if(t<c){p=HERO.clone();sc=2.05+.06*prog(t,b,c)}
  else {const k=inC(prog(t,c,L))*.6+prog(t,c,L)*.4;p=HERO.clone().lerp(dst,k);sc=lerp(2.11,dR,Math.pow(prog(t,c,L),.8));
    if(t>=L){const u=t-L;p=dst.clone();p.y+=.34*Math.abs(Math.sin(u*Math.PI/.24))*Math.exp(-u*7);sc=dR}}
  if(t>=a){const k=outC(prog(t,a,b+.08));const spin=new THREE.Quaternion().setFromAxisAngle(V(.85,.5,.1).normalize(),(1-k)*Math.PI*2.2);
    q.copy(s[1]).slerp(ID,k).premultiply(spin);
    if(t>c){const z=prog(t,c,L+.1);const e=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),Math.sin(z*Math.PI)*.35);q.premultiply(e)}}
  // colour columns
  if(t>S2-.3){const st=S2-.15+i*.05;
    if(bonus){const k=inC(prog(t,S2-.3,S2+.1));p.y-=k*7;}
    else{const G=groupPos(n);const kk=prog(t,st,st+.6),k=back(kk);
      const from=slot(i);p=from.clone().lerp(G,kk<1?k:1);p.y+=Math.sin(kk*Math.PI)*.8;sc=lerp(TR,GBALL,outC(kk));
      const e=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),(1-outC(kk))*Math.PI*2*(kk>0?1:0));q=e;
      if(t>S2+1.9){const w=S2+1.95+(px(0,0).x*0)+i*.07;const u=prog(t,w,w+.42);p.y+=Math.sin(u*Math.PI)*.42;}
    }}
  if(t>S3-.3&&!bonus){const st=S3-.2+i*.04,k=io(prog(t,st,st+.65));const D=px(540+(i-2.5)*138,560,2);p.lerp(D,k);p.y+=Math.sin(k*Math.PI)*.5;sc=lerp(sc,.63,k);
    const yy=Math.sin((t-S3)*2.4+i*.7)*.05*prog(t,S3+.6,S3+1);p.y+=yy;}
  return {p,sc,q};
}

/* ---------- 2D ---------- */
const bg=document.createElement('canvas');bg.width=W;bg.height=H;{const x=bg.getContext('2d');
  let l=x.createLinearGradient(0,0,0,H);l.addColorStop(0,'#0d1a33');l.addColorStop(.45,'#14284d');l.addColorStop(1,'#060b18');x.fillStyle=l;x.fillRect(0,0,W,H);
  l=x.createRadialGradient(540,720,60,540,720,860);l.addColorStop(0,'rgba(92,148,232,.55)');l.addColorStop(.5,'rgba(52,96,176,.22)');l.addColorStop(1,'rgba(20,40,77,0)');x.fillStyle=l;x.fillRect(0,0,W,H);
  // dither to stop banding
  const im=x.getImageData(0,0,W,H),a=im.data;for(let i=0;i<a.length;i+=4){const n=(rnd()-.5)*5;a[i]+=n;a[i+1]+=n;a[i+2]+=n}x.putImageData(im,0,0)}
function text(s,x,y,size,{w=900,c='#fff',a=1,k=1,al='center',ls=-.02}={}){ // k: reveal 0..1 (masked slide-up)
  if(k<=0||a<=0)return;g.save();g.globalAlpha=a;g.font=`${w} ${size}px P`;g.letterSpacing=`${size*ls}px`;g.textAlign=al;g.textBaseline='alphabetic';
  if(k<1){g.beginPath();g.rect(0,y-size*1.02,W,size*1.32);g.clip()}
  g.fillStyle=c;g.fillText(s,x,y+(1-k)*size*1.25);g.restore()}
function rich(parts,y,size,o={}){g.font=`${o.w||900} ${size}px P`;g.letterSpacing=`${size*-.02}px`;const ws=parts.map(p=>g.measureText(p[0]).width);let x=540-ws.reduce((a,b)=>a+b)/2;parts.forEach((p,i)=>{text(p[0],x,y,size,{...o,c:p[1],al:'left'});x+=ws[i]})}
const pill=(x,y,w,h,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,h/2);g.fill()};
const GOLD='#ffc93c';
const fit=(list,size,max=960)=>{g.font=`900 ${size}px P`;g.letterSpacing=`${size*-.02}px`;return Math.floor(size*Math.min(1,max/Math.max(...list.map(s=>g.measureText(s).width))))};
const tSize=fit(data.title,112),hSize=fit([data.hook.map(h=>h[0]).join('')],92);
const conf=Array.from({length:70},()=>({x:rnd(),a:-Math.PI/2+(rnd()-.5)*2.1,v:900+rnd()*1100,r:rnd()*6,w:rnd()*9-4.5,s:12+rnd()*14,c:['#ffb800','#1f9bf5','#f5394f','#c6cfdb','#1fbf6b'][Math.floor(rnd()*5)],d:rnd()*.12}));
function confetti(u,y0){if(u<0||u>2.6)return;for(const c of conf){const t=u-c.d;if(t<0)continue;const dr=1.9,e=(1-Math.exp(-dr*t))/dr;
  const x=540+(c.x-.5)*300+Math.cos(c.a)*c.v*e,y=y0+Math.sin(c.a)*c.v*e+260*t*t;g.save();g.globalAlpha=clamp(1-(u-1.7)/.8);g.translate(x,y);g.rotate(c.r+c.w*t);g.scale(1,Math.cos(c.r+t*7));g.fillStyle=c.c;g.fillRect(-c.s/2,-c.s*.3,c.s,c.s*.6);g.restore()}}

function draw(t){
  const f=clamp(Math.floor(t*FPS+1e-6),0,NF-1),fr=clamp(t*FPS-f);
  const outM=inC(prog(t,S2-.35,S2+.2)),my=outM*15;
  const zoom=1+.05*(1-outC(prog(t,0,1.2)));
  mach.visible=outM<1;mach.position.copy(MC);mach.position.y+=my;mach.scale.setScalar(zoom);
  tray.position.copy(px(540,TY));tray.position.y-=inC(prog(t,S2-.25,S2+.25))*14;tray.visible=t<S2+.25;
  const tin=back(prog(t,1.35,1.8));if(t<1.8)tray.position.y-=(1-tin)*9;
  for(let i=0;i<45;i++){const m=balls[i],k=picks.indexOf(i+1);
    if(k>=0&&t>=T0(k)){const s=pickState(k,t);m.position.copy(s.p);m.scale.setScalar(s.sc);m.quaternion.copy(s.q);m.visible=true;m.material.userData.solo.value=t>T0(k)+.3?1:0}
    else{m.material.userData.solo.value=0;m.visible=outM<1;const s=track[f][i],s1=track[Math.min(f+1,NF-1)][i];m.position.copy(s[0]).lerp(s1[0],fr).multiplyScalar(zoom).add(MC);m.position.y+=my;m.scale.setScalar(BR*zoom);m.quaternion.copy(s[1]).slerp(s1[1],fr)}}
  R.render(scene,cam);
  g.globalAlpha=1;g.drawImage(bg,0,0);
  // scene 1 text (behind the 3D so hero balls pass in front)
  const o1=1-prog(t,S2-.3,S2-.1);
  if(o1>0){
    // hook is fully readable on frame 0 so it also works as the cover
    const h=1;
    if(h>0){rich(data.hook.map(([s,hi])=>[s,hi?GOLD:'#fff']),1330,hSize,{a:h*(1-prog(t,1.25,1.42))});}
    text(`로또 ${data.drawNo}회`,540,226,58,{w:800,c:GOLD,a:o1});
    text('당첨번호',540,338,116,{a:o1});
  }
  if(t>S2&&t<S3)confetti(t-(S2+1.8),1120); // 숫자를 가리지 않게 공 뒤에
  g.drawImage(R.domElement,0,0);
  const bk=outC(prog(t,LAND[6]-.05,LAND[6]+.25))*o1;
  if(bk>0)text('보너스',552,1483,50,{w:800,c:'#c9d6ee',a:bk,al:'right'});
  // scene 2
  const o2=1-prog(t,S3-.25,S3-.05);
  if(t>S2&&o2>0){
    const r=(d,l=.45)=>outQ(prog(t,S2+d,S2+d+l));
    text(data.title[0],540,420,tSize,{k:r(.1),a:o2});
    text(data.title[1],540,560,tSize,{k:r(.22),a:o2,c:GOLD});
    GR.forEach((x,i)=>{const k=outC(prog(t,S2+.55+i*.06,S2+.85+i*.06));if(k<=0)return;g.save();g.globalAlpha=k*o2;g.font='800 37px P';
      pill(colX(i),1224+(1-k)*20,Math.max(156,g.measureText(x.label).width+60),58,x.color);text(x.label,colX(i),1237+(1-k)*20,37,{w:800,c:x.fg,a:k*o2,ls:-.01});g.restore()});
    const cn=Math.round(data.count*outC(prog(t,S2+1.05,S2+1.75)));
    const k=r(1.0);rich([[`${data.totalDraws.toLocaleString()}회 중 `,'#fff'],[`${cn}회`,GOLD]],1378,96,{k,a:o2});
    text(`전체 추첨의 약 ${Math.round(data.count/data.totalDraws*100)}%`,540,1456,46,{w:600,c:'#c9d6ee',k:r(1.2),a:o2});
  }
  // scene 3
  if(t>S3){const r=(d,l=.5)=>outQ(prog(t,S3+d,S3+d+l));
    text(`로또 ${data.drawNo}회 당첨번호`,540,440,54,{w:800,c:GOLD,k:r(.25)});
    text('매주 일요일',540,850,112,{k:r(.35)});
    text('당첨번호와 통계를',540,972,84,{k:r(.45)});
    text('정리해 드려요',540,1078,84,{k:r(.55)});
    const b=back(prog(t,S3+.95,S3+1.35));if(prog(t,S3+.95,S3+1.35)>0){g.save();g.translate(540,1224);const pul=1+.025*Math.max(0,Math.sin((t-S3-1.2)*Math.PI/BEAT))*(t>S3+1.35?1:0);g.scale(b*pul,b*pul);pill(0,0,640,124,GOLD);g.restore();
      g.save();g.translate(540,1224);g.scale(b*pul,b*pul);text('프로필 링크에서 보기',0,20,56,{w:900,c:'#0c1220'});g.restore()}
    text('로또 통계 분석기  @mylotto_kr',540,1376,42,{w:800,c:'#fff',k:r(1.15)});
  }
  text('재미로 보는 통계예요. 번호마다 당첨 확률은 같아요. 만 19세 이상',540,1566,31,{w:600,c:'#a9b8d4',ls:-.01});
}
// 4 sub-samples over a half-open shutter = natural motion blur
const acc=document.createElement('canvas');acc.width=W;acc.height=H;const ag=acc.getContext('2d');
window.frame=(t,n=t>7.4&&t<8.1?8:4)=>{for(let i=0;i<n;i++){draw(t+i*.5/FPS/n);ag.globalAlpha=1/(i+1);ag.drawImage(out,0,0)}return acc.toDataURL('image/jpeg',.95).slice(23)};window.ready=true;
