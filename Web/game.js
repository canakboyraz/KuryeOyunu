import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ───────── Yardımcılar ───────── */
const $=i=>document.getElementById(i), {PI,sin,cos,abs,min,max,floor,round,hypot,sign}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
let _s=7431;const rnd=()=>{_s=(_s*1664525+1013904223)>>>0;return _s/4294967296};   // sabit tohum: şehir hep aynı
const R=(a,b)=>a+rnd()*(b-a), rr=(a,b)=>a+Math.random()*(b-a), pick=(a,f=Math.random)=>a[floor(f()*a.length)];
const angDiff=(a,b)=>{let d=(a-b)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;return d};
const C=h=>new T.Color(h), M=()=>new T.Matrix4();
const mat4=(x,y,z,ry=0,sx=1,sy=1,sz=1)=>M().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry),new T.Vector3(sx,sy,sz));

try{await Promise.race([document.fonts.load('800 92px "Barlow Condensed"','ŞİĞışğ BENZİN'),new Promise(f=>setTimeout(f,1800))])}catch{}

/* ───────── Şehir ölçüleri ───────── */
const P=70, RW=14, NX=20, NZ=16;                 // kavşak aralığı, yol genişliği, blok sayısı
const S0=9, S1=11, BR=[3,8,13];                  // boğaz: 9-11 arası, köprülü sıralar
const X=i=>(i-NX/2)*P, Z=j=>(j-NZ/2)*P;
const PROM=9, EDGE=RW/2+PROM;                    // sahil bandı
const isBridgeZ=z=>BR.some(j=>abs(z-Z(j))<RW/2+1);
const inStrait=x=>x>X(S0)+EDGE&&x<X(S1)-EDGE;
function groundY(x,z){
  if(isBridgeZ(z)){const a=X(S0)+EDGE,b=X(S1)-EDGE;if(x>a&&x<b)return 11*sin((x-a)/(b-a)*PI)**2}
  const dx=abs(x-round(x/P)*P),dz=abs(z-round(z/P)*P);
  return min(dx,dz)>RW/2?.16:0;
}
const nodeOK=(i,j)=>i>=0&&j>=0&&i<=NX&&j<=NZ&&(i!==10||BR.includes(j));
const DIR=[[1,0,PI/2],[0,1,0],[-1,0,-PI/2],[0,-1,PI]];
const edgeOK=(i,j,d)=>{const a=i+DIR[d][0],b=j+DIR[d][1];return nodeOK(i,j)&&nodeOK(a,b)&&!(i===10&&d%2)};

/* ───────── Kayıt ───────── */
const KEY='kapida-v1';
const native=(k,v)=>{try{window.webkit?.messageHandlers?.[k]?.postMessage(v)}catch{}};   // iPhone uygulamasında kayıt ve titreşim
const S={money:0,done:0,starSum:0,starN:0,up:{hiz:0,fren:0,canta:0,yer:0},color:'#e8402a',q:'oto',snd:true,day:1,today:0,food:80,bike:0,own:[0],gas:[.65,1,1,1,1],firm:null,pts:0,last:[],told:0,horn:'klasik',talk:true,rad:0,radOn:true,name:'',at:0,pos:null,hour:null,jobs:[],tok:'',mute:[],chat:true,dc:0,dkey:null,ses:'',user:'',rev:0,dirty:false};
const DEF=JSON.parse(JSON.stringify(S));                       // ilk değerler: çıkışta ve gelen kaydı süzerken
const LOCAL=['tok','ses','user','rev','dirty','at0','q'];      // yalnız bu cihazda kalanlar
try{Object.assign(S,JSON.parse(window.__kapidaSave||localStorage.getItem(KEY)||'{}'))}catch{}
if(S.firm===null&&S.done&&!S.pts)S.pts=min(200,S.done*6);      // firma sistemi öncesi kayıtlar
if(window.claude?.hot?.data?.up)Object.assign(S,window.claude.hot.data);
window.claude?.hot?.snapshot?.(()=>S);
// ad: 2-14 karakter, görünmez karakter ve işaretler atılır
const cleanName=n=>String(n??'').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu,'').replace(/\s+/g,' ').trim().slice(0,14);
let packSave=()=>{};
const keep=()=>{native('kapidaSave',JSON.stringify(S));try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const save=()=>{packSave();S.at=Date.now();cloud.dirty=true;if(S.ses)S.dirty=true;keep()};

// Claude hesabındaki kayıt: başka cihazda da kaldığın yerden (yalnız izin olan görünümlerde)
const cloud={doc:null,dirty:false,busy:false};
/* ───────── Kurye firmaları (hepsi kurgu): b çanta, f yazı, j mont ───────── */
const FIRMS=[
 {n:'Vızır',b:'#f7b500',f:'#17191c',j:'#d99a00',pay:.75,time:1.12,d:'Az öder ama teslim süreleri biraz geniş'},
 {n:'Pırpır',b:'#1e88d2',f:'#ffffff',j:'#1a6fae',pay:.75,tip:1.3,d:'Az öder, müşterisi bol bahşiş bırakır'},
 {n:'Tıngır',b:'#3f8f46',f:'#ffffff',j:'#34763a',pay:.78,safe:.75,d:'Az öder, çantası paketi iyi korur'},
 {n:'Karınca Ekspres',b:'#b3201a',f:'#fff3dc',j:'#93201b',pay:1.05,pts:300,star:4.2,d:'Düzenli iş, dürüst ücret'},
 {n:'Yakamoz Kurye',b:'#007f78',f:'#ffffff',j:'#0b6a64',pay:1.25,tip:1.15,pts:700,star:4.4,d:'Boğaz hattının firması, iyi bahşiş'},
 {n:'Fırfır Jet',b:'#f4f1ea',f:'#d7263d',j:'#e6e2d8',pay:1.55,time:.94,pts:1500,star:4.6,bike:1,d:'Hızlı teslim ister, karşılığını verir'},
 {n:'Altın Rota',b:'#15171a',f:'#e9b949',j:'#1d2024',pay:2,tip:1.2,safe:.85,pts:3000,star:4.8,bike:2,d:'Şehrin en seçkin firması'}];
const fm=()=>FIRMS[S.firm??0], starAvg=()=>S.last.length?S.last.reduce((a,b)=>a+b,0)/S.last.length:0;
const firmOK=f=>!f.pts||S.pts>=f.pts&&S.last.length>=10&&starAvg()>=f.star-.001&&max(...S.own)>=(f.bike||0);

/* ───────── Motorlar: vm m/sn, ac kalkış, br fren, tn dönüş, km menzil, tank litre (ya da kWh) ───────── */
const BIKES=[
 {n:'Serçe 50',d:'Emektar ilk scooter. Yavaş ama sadık.',price:0,color:'#e8402a',vm:21,ac:7.5,br:17,tn:2.5,km:7,tank:5},
 {n:'Kırlangıç 125',d:'Geniş gövdeli şehir scooterı, uzun menzil.',price:1800,color:'#1f6f8b',vm:24.5,ac:9,br:19,tn:2.55,km:11,tank:8},
 {n:'Turna E',d:'Elektrikli. Anında kalkar, şarjı çok ucuz.',price:4500,color:'#f4f1ea',vm:26,ac:13,br:21,tn:2.75,km:8,tank:10,el:1},
 {n:'Bozkır 650',d:'Uzun yol motoru. Yan çantalı, paketi korur.',price:9000,color:'#ffc21a',vm:29.5,ac:11.5,br:22,tn:2.45,km:16,tank:15,safe:.6},
 {n:'Şimşek RR',d:'Tam grenajlı yarış motoru. Şehrin en hızlısı.',price:18000,color:'#c4122f',vm:36,ac:16,br:26,tn:2.7,km:10,tank:14}];
const bk=()=>BIKES[S.bike], gas=()=>S.gas[S.bike], unit=()=>bk().el?6:45;   // TL / kWh, TL / litre

/* ───────── Çizici ───────── */
const canvas=$('c'),TOUCH=matchMedia('(pointer:coarse)').matches;
const ren=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
// hafif çizim: telefonlar ve tümleşik ekran kartları. Kısa görüş, sade uzak modeller, küçük gölge
const GPUN=(()=>{try{const g=ren.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER))}catch{return ''}})();
const LITE=TOUCH||/Intel|Iris|UHD|Radeon(\(TM\))?( \w+)? Graphics|Mali|Adreno|PowerVR|Basic Render|SwiftShader|llvmpipe/i.test(GPUN);
ren.toneMapping=T.ACESFilmicToneMapping;ren.shadowMap.enabled=true;ren.shadowMap.type=LITE?T.PCFShadowMap:T.PCFSoftShadowMap;
T.ShaderChunk.opaque_fragment=T.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight','outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(40.));\ngl_FragColor = vec4( outgoingLight');
T.ShaderChunk.normal_fragment_begin=T.ShaderChunk.normal_fragment_begin.replace('normalize( vNormal )','normalize( vNormal + vec3( 1e-5 ) )');
const scene=new T.Scene(), cam=new T.PerspectiveCamera(62,1,.3,4200);
scene.fog=new T.FogExp2(0xffaa77,.001);
// güneşe bakınca ısınan, uzakta biriken pus (bütün ışıklı malzemelerde)
T.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogV;\n#endif';
T.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogV=mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogV;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear;uniform float fogFar;\n#endif\n#endif';
T.ShaderChunk.fog_fragment=`#ifdef USE_FOG
 #ifdef FOG_EXP2
 float fogFactor=1.-exp(-fogDensity*vFogDepth*(.55+fogDensity*vFogDepth));
 #else
 float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
 #endif
 vec3 fogC_=fogColor;
 #ifdef STANDARD
 #if NUM_DIR_LIGHTS > 0
 {float sf=max(dot(normalize(vFogV),directionalLights[0].direction),0.);fogC_+=directionalLights[0].color*(.05*pow(sf,3.)+.12*pow(sf,14.));}
 #endif
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogC_,min(fogFactor,.96));
#endif`;
// renk ayarı: gölgeler soğuk, ışıklar sıcak, hafif kontrast
{const k='tonemapping_pars_fragment',a=T.ShaderChunk[k],i=a.indexOf('vec3 ACESFilmicToneMapping'),j=a.indexOf('return saturate( color );',i);if(i>0&&j>0)T.ShaderChunk[k]=a.slice(0,j)+`{vec3 c=saturate(color);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.05);c+=mix(vec3(-.004,.002,.012),vec3(.014,.004,-.012),smoothstep(.02,.6,l))*smoothstep(0.,.06,l);c=saturate(c);return mix(c,c*c*(3.-2.*c),.22);}`+a.slice(j+'return saturate( color );'.length)}
const U={t:{value:0},lit:{value:0},wet:{value:0},sign:{value:null}};          // ortak gölgelendirici değerleri
const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=${LITE?'.625':'.5'},s=0.;for(int i=0;i<${LITE?2:4};i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float band(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}`;
function inject(m,{vh='',v='',fh='',color='',rough='',emis='',norm=''}){
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uT:U.t,uLit:U.lit,uWet:U.wet,uSign:U.sign});
    s.vertexShader='varying vec3 vW;\n'+vh+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      {vec4 w=vec4(position,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      vW=(modelMatrix*w).xyz;}`+v);
    s.fragmentShader='varying vec3 vW;uniform float uT,uLit,uWet;\n'+NOISE+'\n'+fh+'\n'+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+color)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+rough)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+emis)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+norm);
  };
  m.customProgramCacheKey=()=>color+rough+emis+norm;return m;
}

/* ───────── Gökyüzü ve günün saati ───────── */
// saat, tepe, ufuk, güneş rengi, güneş gücü, parıltı, sis, pozlama, şehir ışıkları
const SKY=[
 [0,'#0a1122','#27334b','#b3c2e2',1.25,'#2c3850',.0016,1.75,1],
 [5,'#16213c','#4e4c62','#b3c2e2',.6,'#6e5562',.0018,1.3,.9],
 [6.6,'#4a688f','#e2ab8c','#ffb884',2.7,'#ee9c68',.0021,1.02,.35],
 [8.5,'#3f77b2','#c9d8df','#ffeacb',4.7,'#ffe6bc',.0013,.84,0],
 [15,'#386fab','#c4d4dc','#fff1da',5.,'#ffecc8',.0011,.82,0],
 [17,'#4672a4','#e6d0b4','#ffd3a0',4.7,'#ffc988',.0014,.9,.04],
 [18.4,'#4a628c','#e5a981','#ffb072',4.3,'#f29458',.0018,1.02,.3],
 [19.4,'#30415f','#a27e80','#ffa184',1.7,'#c07260',.0019,1.22,.85],
 [20.6,'#131d36','#38455f','#b3c2e2',1.2,'#3f4a66',.0017,1.7,1],
 [24,'#0a1122','#27334b','#b3c2e2',1.25,'#2c3850',.0016,1.75,1]].map(k=>k.map(v=>typeof v==='string'?C(v):v));
const now={top:C(0),hor:C(0),sun:C(0),glow:C(0),si:1,fog:.001,exp:1,lit:0};
const sunDir=new T.Vector3(), lightDir=new T.Vector3();
function skyAt(h,wet){
  let k=0;while(h>=SKY[k+1][0])k++;
  const a=SKY[k],b=SKY[k+1],t=(h-a[0])/(b[0]-a[0]);
  now.top.lerpColors(a[1],b[1],t);now.hor.lerpColors(a[2],b[2],t);now.sun.lerpColors(a[3],b[3],t);now.glow.lerpColors(a[5],b[5],t);
  now.si=lerp(a[4],b[4],t);now.fog=lerp(a[6],b[6],t);now.exp=lerp(a[7],b[7],t);now.lit=lerp(a[8],b[8],t);
  if(wet>0){const l=c=>{const g=(c.r+c.g+c.b)/3*.62;c.lerp(new T.Color(g*.9,g,g*1.1),wet*.75)};l(now.top);l(now.hor);l(now.glow);now.si*=1-.75*wet;now.fog*=1+wet*1.3;now.lit=max(now.lit,wet*.55)}
  const an=(h-6.2)/13.2*PI;sunDir.set(cos(an),sin(an)*.62,.34).normalize();
  if(sunDir.y>-.03)lightDir.copy(sunDir),lightDir.y=max(lightDir.y,.16);else lightDir.set(-.45,.75,.4);
  lightDir.normalize();
}
const skyU={top:{value:now.top},hor:{value:now.hor},glow:{value:now.glow},sun:{value:now.sun},sd:{value:sunDir},disc:{value:1},uT:U.t,night:{value:0},wet:U.wet};
const skyDef={side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,
 vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 vD;uniform vec3 top,hor,glow,sun,sd;uniform float disc,uT,night,wet;${NOISE}
#ifndef ENV
#define ENV 0
#endif
 void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
  vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.55));
  float s=max(dot(d,sd),0.),up=smoothstep(-.2,.05,sd.y);
  c+=glow*(pow(s,6.)*.55+pow(s,40.)*.6)*up*(1.-wet*.8);
  c+=glow*.28*exp(-y*7.)*(.35+.65*s)*(1.-wet);
  if(d.y>.015){vec2 q=d.xz/(d.y+.12);
    float n=fbm(q*1.15+uT*.006),cl=smoothstep(.5-wet*.3,.82,n)*smoothstep(.015,.2,d.y);
    float e=smoothstep(.5,.82,fbm(q*1.15+uT*.006+sd.xz*.16));
    vec3 cc=mix(mix(top,hor,.72)*.8,hor*.65+sun*.55*up+glow*.25,clamp(1.1-e*1.1,0.,1.));
    vec2 ci=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6);float tw=fbm(ci*.55+3.);float ti=fbm(vec2(ci.x*.75+tw*1.6,ci.y*4.2+tw*2.5)+uT*.004);ti=smoothstep(.42,.86,ti)*smoothstep(.02,.3,d.y)*smoothstep(.25,.7,tw);
    c=mix(c,hor*.8+sun*.32*up*(.6+.8*pow(s,3.))+glow*.12,ti*.62*(1.-wet));
    c=mix(c,mix(cc,hor*.75,wet*.8),cl*.8);
    vec2 g=floor(d.xz/(d.y+.3)*170.);float st=h21(g);c+=vec3(.8,.9,1.)*step(.9965,st)*night*(1.-cl)*(1.-wet)*smoothstep(.05,.3,d.y)*(.4+.8*fract(st*991.));}
  if(ENV==0&&s>.9){vec3 sx=normalize(cross(sd,vec3(0.,1.,0.))),sy=cross(sx,sd);float ra=atan(dot(d,sy),dot(d,sx));c+=sun*up*(1.-wet)*disc*(pow(abs(cos(ra*3.+.4)),60.)*.5+pow(abs(cos(ra*5.+1.1)),90.)*.3)*pow(smoothstep(.93,1.,s),3.);}
  c+=sun*smoothstep(.99955,.9998,s)*14.*disc*up*(1.-wet);
  vec3 md=normalize(vec3(-.45,.5,.4));float m=smoothstep(.99965,.9998,dot(d,md));c+=vec3(.95,.97,1.)*m*2.6*night*disc*(1.-wet);
  if(ENV==1){c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.55);c*=mix(1.,.34,smoothstep(.02,-.16,d.y));}
  gl_FragColor=vec4(min(max(c,vec3(0.)),vec3(40.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`},skyMat=new T.ShaderMaterial(skyDef),envMat=new T.ShaderMaterial({...skyDef,defines:{ENV:1}});
const dome=new T.Mesh(new T.SphereGeometry(3600,32,20),skyMat);dome.frustumCulled=false;dome.renderOrder=-1;scene.add(dome);
const envScene=new T.Scene();envScene.add(new T.Mesh(new T.SphereGeometry(50,24,16),envMat));
const pm=new T.PMREMGenerator(ren);let envRT=null;
function bakeEnv(){skyU.disc.value=0;const o=envRT;envRT=pm.fromScene(envScene,.02,.1,100);skyU.disc.value=1;scene.environment=envRT.texture;o?.dispose()}
const sun=new T.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.set(LITE?1024:2048,LITE?1024:2048);const SHR=LITE?48:75;
Object.assign(sun.shadow.camera,{left:-SHR,right:SHR,top:SHR,bottom:-SHR,near:10,far:520});sun.shadow.bias=-.0004;sun.shadow.normalBias=.25;
const hemi=new T.HemisphereLight(0xffffff,0x554a44,.5);scene.add(sun,sun.target,hemi);

/* ───────── Parça birleştirme ───────── */
function part(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,mul=1){
  g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');g.deleteAttribute('uv1');
  g.applyMatrix4(M().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z));
  const c=C(color),n=g.attributes.position.count,a=new Float32Array(n*3);
  for(let i=0;i<n;i++)a.set([c.r*mul,c.g*mul,c.b*mul],i*3);
  g.setAttribute('color',new T.BufferAttribute(a,3));return g;
}
const box=(w,h,d,r=0)=>r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d);
const cyl=(a,b,h,n=10,open=false)=>new T.CylinderGeometry(a,b,h,n,1,open), sph=(r,a=12,b=8)=>new T.SphereGeometry(r,a,b), cap=(r,l)=>new T.CapsuleGeometry(r,l,4,10);
const vMat=(o={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.7,...o});
const glowMat=(o={})=>new T.MeshBasicMaterial({vertexColors:true,...o});
function prof(pts,w,bev=.08){  // yandan profil → araba gövdesi (ileri = +z)
  const s=new T.Shape(pts.map(p=>new T.Vector2(...p)));
  const g=new T.ExtrudeGeometry(s,{depth:w-2*bev,bevelSize:bev,bevelThickness:bev,bevelSegments:1,steps:1,curveSegments:1});
  g.rotateY(-PI/2);g.translate(w/2-bev,0,0);return g;
}
// Örneklenmiş nesneleri bölge bölge gruplar, böylece görünmeyen bölgeler çizilmez
const smallB=[],NEAR=LITE?0:75,PADB=LITE?112:100;
class Batch{constructor(geo,mat,{size=140,far=0,lo=null,shadow=true,receive=true}={}){if(LITE){size=size>=700?700:size>=350?350:lo?150:280;far*=.62}Object.assign(this,{geo,mat,size,far,lo,shadow,receive,m:new Map()})}
 add(m,color){const x=m.elements[12],z=m.elements[14],k=floor(x/this.size)+','+floor(z/this.size);(this.m.get(k)||this.m.set(k,[]).get(k)).push([m,color])}
 build(){for(const l of this.m.values()){const im=new T.InstancedMesh(this.geo,this.mat,l.length);l.forEach(([m,c],i)=>{im.setMatrixAt(i,m);if(c)im.setColorAt(i,c)});im.castShadow=this.shadow;im.receiveShadow=this.receive;im.computeBoundingSphere();scene.add(im);if(this.far)smallB.push([im,this.lo?NEAR:this.far,im.boundingSphere.center,0]);if(this.lo){const q=new T.InstancedMesh(this.lo,this.mat,l.length);q.instanceMatrix=im.instanceMatrix;q.instanceColor=im.instanceColor;q.boundingSphere=im.boundingSphere;q.receiveShadow=true;q.castShadow=LITE;scene.add(q);smallB.push([q,this.far,im.boundingSphere.center,NEAR+PADB])}}}}

/* ───────── Zemin, yol, su ───────── */
const roadMat=inject(new T.MeshStandardMaterial({color:0xffffff,roughness:.9}),{
 color:`
 vec2 nr=floor(vW.xz/${P}.+.5);vec2 d=vW.xz-nr*${P}.;vec2 a=abs(d);
 float mid=step(${(X(S0)+20).toFixed(1)},vW.x)*step(vW.x,${(X(S1)-20).toFixed(1)});
 float hw=${RW/2}.;float vR=step(a.x,hw)*(1.-mid),hR=step(a.y,hw);
 vec2 fw=fwidth(vW.xz)+.012;
 float n=fbm(vW.xz*.35),n2=vn(vW.xz*9.);
 vec3 asp=mix(vec3(.088,.087,.086),vec3(.152,.148,.142),n)*(.8+.4*n2);
 float nearR=1.-smoothstep(.008,.05,min(fw.x,fw.y));vec2 rA=mat2(.8,.6,-.6,.8)*vW.xz,rB=mat2(.36,.93,-.93,.36)*vW.xz;float agg=.5;if(nearR>0.)agg=vn(rA*29.)*.55+vn(rB*61.)*.45;asp*=1.+(agg-.5)*.9*nearR;
 float cr=smoothstep(.035,.0,abs(fbm(vW.xz*.16+3.)-.5))*.35;asp*=1.-cr*.5;
 
 float ln=0.;
 // yol ekseni boyunca (l) ve enine (c) koordinatlar
 float useV=step(a.x,a.y);vec2 cl=mix(vec2(d.y,d.x),vec2(d.x,d.y),useV);vec2 f=mix(fw.yx,fw.xy,useV);
 float c=abs(cl.x),l=mix(abs(cl.y),40.,mid*(1.-useV));
 float out_=smoothstep(hw+5.6-f.y,hw+5.6+f.y,l);
 ln+=band(.0,.09,c,f.x)*step(.45,fract(vW.x*.125*(1.-useV)+vW.z*.125*useV))*out_;
 ln+=band(4.1,4.22,c,f.x)*out_*.75;
 ln+=band(hw+1.2,hw+4.2,l,f.y)*band(.25,.75,fract(cl.x/1.3),f.x/1.3)*step(c,hw-.4);
 float side=mix(-1.,1.,useV)*sign(cl.x)*sign(cl.y);
 ln+=band(hw+5.,hw+5.45,l,f.y)*step(.2,c)*step(c,4.)*step(side,0.);
 ln=clamp(ln,0.,1.)*(.72+.28*n2);
 float fade=1.-smoothstep(.5,1.6,max(fw.x,fw.y));
 diffuseColor.rgb=mix(asp,vec3(.78,.78,.74),ln*mix(.25,1.,fade));
 {float yama=step(.8,h21(floor(vec2(vW.x*.09,vW.z*.13))+4.))*band(.06,.94,fract(vW.x*.09),.01)*band(.06,.94,fract(vW.z*.13),.01)*step(c,hw-.6);diffuseColor.rgb*=1.-.22*yama*(1.-ln);
  float t2=band(.75,1.35,c,.25)+band(2.75,3.35,c,.25);diffuseColor.rgb*=1.-.2*t2*(1.-ln);diffuseColor.rgb*=1.-.22*band(1.75,2.35,c,.3)*vn(vec2(l*.35,1.))*(1.-ln);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.18,.15),.45*smoothstep(hw-1.3,hw-.05,c)*vn(vW.xz*vec2(1.7,2.3))*out_);
  float mc=floor(l/17.);vec2 mp=vec2(c-2.05,mod(l,17.)-8.5);float mr=length(mp),mh=step(.45,h21(vec2(mc,nr.x+nr.y*7.)))*out_;float mhr=1.-smoothstep(.36,.36+f.x+.01,mr);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.058,.055)*(1.+.9*step(.5,fract(mp.x*9.))*step(.5,fract(mp.y*9.))),mhr*mh*.9);diffuseColor.rgb*=1.-.4*band(.36,.45,mr,.02)*mh;diffuseColor.rgb*=1.+.55*smoothstep(.8,.92,vn(vW.xz*47.))*(1.-smoothstep(.006,.03,min(fw.x,fw.y)));}
 float pud=smoothstep(.5,.62,fbm(vW.xz*.11+9.))*uWet;diffuseColor.rgb*=1.-.45*uWet;`,
 rough:`float trk=(band(.75,1.35,c,.18)+band(2.75,3.35,c,.18))*(1.-ln);roughnessFactor=mix(.8-.2*n-.2*trk,mix(.3,.04,pud),uWet);`,
 norm:`normal=normalize(normal+(viewMatrix*vec4(vec3(n2-.5,0.,vn(vW.zx*9.)-.5)*.16+vec3(agg-.5,0.,vn(rB*29.+9.)-.5)*.22*nearR,0.)).xyz*(1.-pud)*fade);`});
const paveMat=inject(new T.MeshStandardMaterial({color:0xffffff,roughness:.85}),{
 color:`vec2 pg=fract(vW.xz*.7),pw=fwidth(vW.xz*.7);float gr=max(1.-band(.03,.97,pg.x,pw.x),1.-band(.03,.97,pg.y,pw.y))*(1.-smoothstep(.2,.7,max(pw.x,pw.y)));
 float pn=vn(floor(vW.xz*.7)*1.7);diffuseColor.rgb*=(.8+.26*pn)*(1.-.42*gr)*(1.-.3*uWet);{float st_=fbm(vW.xz*.55);diffuseColor.rgb*=.8+.4*st_;diffuseColor.rgb*=1.-.3*smoothstep(.66,.8,vn(vW.xz*2.1+4.));diffuseColor.rgb*=1.+(vn(vW.xz*42.)-.5)*.35*(1.-smoothstep(.01,.06,pw.x));}`,rough:`roughnessFactor=mix(.85,.3,uWet);`});
const grassMat=inject(new T.MeshStandardMaterial({roughness:1}),{color:`float g1=fbm(vW.xz*.22),g2=vn(vW.xz*6.);diffuseColor.rgb=mix(vec3(.085,.19,.045),vec3(.2,.33,.075),g1)*(.75+.5*g2);`});
const lx0=X(0)-EDGE,lx1=X(NX)+EDGE,lz0=Z(0)-EDGE,lz1=Z(NZ)+EDGE,sx0=X(S0)+EDGE,sx1=X(S1)-EDGE;
const quay=new T.MeshStandardMaterial({color:0x8d8678,roughness:.95});
for(const [a,b] of [[lx0,sx0],[sx1,lx1]]){
  const g=new T.PlaneGeometry(b-a,lz1-lz0);g.rotateX(-PI/2);const m=new T.Mesh(g,roadMat);m.position.set((a+b)/2,0,0);m.receiveShadow=true;scene.add(m);
  const q=new T.Mesh(new T.BoxGeometry(b-a+.6,5,lz1-lz0+.6),quay);q.position.set((a+b)/2,-2.52,0);scene.add(q);
}
const waterMat=inject(new T.MeshStandardMaterial({color:0x0d4650,roughness:.13,metalness:.25}),{
 color:`float wd=length(vW-cameraPosition);`,
 norm:`{vec2 p=vW.xz;float t=uT;vec2 g=vec2(0);
  g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*.35+t*1.1)*.5;g+=vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))*.62+t*1.5)*.45;
  g+=vec2(.96,-.28)*cos(dot(p,vec2(.96,-.28))*1.3-t*2.1)*.35;
  g+=(vec2(vn(p*.9+t*.7),vn(p*.9+40.-t*.6))-.5)*1.9;
  vec3 wn=normalize(vec3(-g.x,mix(7.,26.,smoothstep(60.,900.,wd)),-g.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`});
const water=new T.Mesh(new T.PlaneGeometry(9000,9000).rotateX(-PI/2),waterMat);water.position.y=-2.4;scene.add(water);
// uzak tepeler
{const g=new T.CylinderGeometry(3000,3300,1,140,5,true),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),v=.5-p.getY(i);
  const h=150+130*sin(a*3+1)+80*sin(a*7+2)+45*sin(a*17)+25*sin(a*41);p.setY(i,-20+max(20,h)*(1-v)*1.1)}
 g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({color:0x4c5f52,roughness:1,side:T.DoubleSide,fog:false}));m.name='hills';scene.add(m)}
const hills=scene.getObjectByName('hills');

/* ───────── Bina gölgelendiricisi ───────── */
// dükkân tabelaları: 32 uydurma ad tek dokuda
{const N='BAKKAL NURİ,TAŞ FIRIN,KASAP HÜSEYİN,ECZANE,TERZİ KEMAL,MANAV,KUAFÖR AYLA,ÇAY OCAĞI,PİDECİ,KAHVE DURAĞI,KİTAPÇI,SAATÇİ,ÇİÇEKÇİ,BERBER SELİM,BALIKÇI,TATLICI,NALBUR,KIRTASİYE,BÖREKÇİ,GÖZLÜKÇÜ,LOSTRA,OYUNCAKÇI,PASTANE,ZÜCCACİYE,TUHAFİYE,KURUYEMİŞ,KÖFTECİ,AKTAR,HALICI,ANAHTARCI,PLAKÇI,YORGANCI'.split(','),c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d',{willReadFrequently:false}),t=new T.CanvasTexture(c);t.anisotropy=8;t.colorSpace=T.NoColorSpace;U.sign.value=t;
 const go_=()=>{g.fillStyle='#000';g.fillRect(0,0,1024,1024);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';N.forEach((n,i)=>{let f=58;g.font=`800 ${f}px "Barlow Condensed","Arial Narrow",sans-serif`;const w=g.measureText(n).width;if(w>470)g.font=`800 ${f*470/w}px "Barlow Condensed","Arial Narrow",sans-serif`;g.fillText(n,256+512*(i%2),32+64*floor(i/2)+3)});t.needsUpdate=true};go_();document.fonts?.load('800 58px "Barlow Condensed"').then(go_).catch(()=>{})}
const bGeo=(()=>{const g=new T.BoxGeometry(1,1,1);g.translate(0,.5,0);return g})();
const bMat=inject(new T.MeshStandardMaterial({color:0xffffff,roughness:.85}),{
 vh:`attribute vec3 aD;attribute vec3 aS;varying vec3 vP;flat varying vec3 vD,vS,vNo;\n`,
 v:`vP=position*aD;vD=aD;vS=aS;vNo=normal;`,
 fh:`varying vec3 vP;flat varying vec3 vD,vS,vNo;uniform sampler2D uSign;`,
 color:`
 float res=step(vS.x,.5)+step(2.5,vS.x),oldH=step(2.5,vS.x);
 float sideF=1.-step(.5,abs(vNo.y)),xF=step(.5,abs(vNo.x));
 vec2 q=mix(vP.xy,vP.zy,xF);float WW=mix(vD.x,vD.z,xF);float md=vS.x,sd=vS.y*97.+xF*13.+(vNo.x+vNo.z)*5.,shop=vS.z;
 vec2 cs=res>.5?vec2(3.3,3.2):md<1.5?vec2(1.9,3.7):vec2(5.,3.6);cs.x=WW/max(1.,floor(WW/cs.x));
 float base=shop*4.4;vec2 g=vec2((q.x+WW*.5)/cs.x,(q.y-base)/cs.y);vec2 id=floor(g),fr=fract(g),fw=fwidth(g)+.001;
 float stl=floor(fract(vS.y*31.)*3.);
 vec4 wr=res>.5?(oldH>.5?vec4(.31,.69,.2,.76):stl<.5?vec4(.2,.8,.24,.8):stl<1.5?vec4(.14,.86,.07,.85):vec4(.08,.92,.3,.84)):md<1.5?vec4(.05,.95,.1,.97):vec4(.03,.97,.3,.86);
 float far_=smoothstep(.35,1.1,max(fw.x,fw.y));
 float win=band(wr.x,wr.y,fr.x,min(fw.x,.3))*band(wr.z,wr.w,fr.y,min(fw.y,.3));win=mix(win,(wr.y-wr.x)*(wr.w-wr.z),far_);
 float topE=smoothstep(vD.y-1.3,vD.y-1.2,q.y);float up_=step(base,q.y);topE=max(topE,step(floor((vD.y-1.-base)/cs.y),id.y)*up_);win*=up_*(1.-topE)*sideF;
 float h=h21(id+sd),h2=h21(id*1.7+sd+3.);
 vec3 wall=diffuseColor.rgb*(.92+.16*fbm(vW.xz*.2+vW.y*.13));
 wall*=mix(.74,1.,smoothstep(0.,12.,vW.y));
 float slab=(res>.5?band(.0,.07,fr.y,min(fw.y,.3)):band(.0,.06,fr.y,min(fw.y,.3)))*up_*(1.-far_);wall*=1.+slab*.22;
 float fr2=band(wr.x-.05,wr.y+.05,fr.x,min(fw.x,.3))*band(wr.z-.05,wr.w+.05,fr.y,min(fw.y,.3))*(1.-far_)*res;
 // cephe kaplaması: ahşap, tuğla ya da koyu panel sütunlar
 {float ch=h21(vec2(id.x,floor(sd))),ty=fract(vS.y*7.);float ac=step(.58,ch)*step(.3,fract(vS.y*17.))*step(md,.5)*up_*(1.-topE)*sideF;float dt=1.-smoothstep(.15,.6,max(fw.x,fw.y)*3.);
  vec2 bq=vec2(q.x*4.2+.5*mod(floor(q.y*9.),2.),q.y*9.);float mort=(1.-band(.06,.94,fract(bq.x),.05)*band(.12,.88,fract(bq.y),.08))*dt;
  vec3 ap=ty<.36?vec3(.34,.17,.085)*(1.-.35*dt*step(.82,fract(q.x*4.5)))*(.85+.3*h21(vec2(floor(q.x*4.5),sd))):ty<.68?mix(vec3(.36,.135,.085)*(.8+.4*h21(floor(bq))),vec3(.5,.46,.4),mort):vec3(.085,.095,.105)*(1.-.4*dt*step(.94,fract(q.y*1.25)));
  wall=mix(wall,ap*mix(.62,1.,smoothstep(0.,14.,vW.y)),ac);
  float sL=band(wr.x-.17,wr.x-.035,fr.x,min(fw.x,.2))+band(wr.y+.035,wr.y+.17,fr.x,min(fw.x,.2));sL*=oldH*band(wr.z-.02,wr.w+.02,fr.y,min(fw.y,.2))*up_*(1.-topE)*sideF*(1.-far_*.6);
  vec3 shc_=ty<.25?vec3(.06,.2,.17):ty<.5?vec3(.1,.17,.3):ty<.75?vec3(.3,.1,.06):vec3(.55,.5,.42);wall=mix(wall,shc_*(1.-.35*dt*step(.6,fract(fr.y*13.))),sL);
  vec3 frm=fract(vS.y*23.)<.5&&oldH<.5?vec3(.045,.05,.055):vec3(.8,.78,.74);wall=mix(wall,frm,fr2*up_*(1.-topE)*.9);
  float mu=res*(1.-band(.485,.515,.5,.0))*0.+res*band(.488,.512,fr.x,min(fw.x,.1))*(1.-far_);wall=mix(wall,frm,mu*win);win*=1.-mu;}
 float nd=1.-smoothstep(.012,.09,max(fwidth(q.x),fwidth(q.y))),mt_=.5;if(nd>0.)mt_=vn(q*vec2(7.,9.)+sd)*.5+vn(q*21.+sd)*.3+vn(q*47.)*.2;
 {float gs=vn(vec2(q.x*1.3+sd,q.y*.09))*.55+vn(vec2(q.x*4.7+sd,q.y*.35))*.45;wall*=.74+.5*gs;wall*=1.+(mt_-.5)*.5*nd;
  float sill=res*band(wr.x,wr.y,fr.x,.03)*smoothstep(wr.z-.3,wr.z-.04,fr.y)*step(fr.y,wr.z-.03)*(.4+.6*vn(vec2(q.x*9.,2.)))*(1.-far_)*up_;wall*=1.-.34*sill;
  wall*=1.-.3*smoothstep(.12,.0,fr.y)*up_*(1.-far_)*(1.-slab);wall=mix(wall,vec3(dot(wall,vec3(.3,.55,.15))),.18);}
 float pn_=res<.5&&md<1.5&&md>.5?0.:res<.5?(1.-band(.018,.982,fract(fr.x*3.),fw.x*3.))*(1.-smoothstep(.12,.4,fw.x*3.)):0.;
 float ph=h21(vec2(floor(res<.5?g.x*3.:g.x*2.),id.y)+sd);
 vec3 glass=res>.5?vec3(.2,.25,.3):mix(vec3(.2,.32,.42),vec3(.32,.4,.42),fract(vS.y*7.));
glass=mix(glass,vec3(dot(glass,vec3(.33))),.35);glass*=.72+.56*ph;
 // camda karşı binaların silueti: göğün altı koyu
 {vec3 rv=reflect(normalize(vW-cameraPosition),vNo)+(vec3(ph,h2,h)-.5)*.045;float az=atan(rv.z,rv.x)*5.+vW.x*.004+vW.z*.004,el=rv.y/max(.05,length(rv.xz)),i_=floor(az),sk1=.1+.62*h21(vec2(i_,3.));float rf=smoothstep(sk1-.015,sk1+.015,el);float w2=step(.45,fract(az*9.))*step(.4,fract(el*24.));glass*=mix(.42+.07*w2,1.15,rf);}
 glass*=1.-.4*(1.-smoothstep(wr.x,wr.x+.05,fr.x))*(1.-far_);glass=mix(glass,vec3(.09,.095,.1),pn_);
 glass*=1.-.45*smoothstep(wr.w-.12,wr.w,fr.y)*(1.-far_);
 // zemin kat dükkânlar
 float sh=shop*(1.-up_)*sideF;float sw=max(1.,floor(WW/6.));float sx=(q.x+WW*.5)/WW*sw;float si=floor(sx),sf=fract(sx);float shc=h21(vec2(si,sd+9.));
 float sfw=fwidth(sx)+.001;float sg=band(.06,.94,sf,sfw)*band(.35,3.1,q.y,.05);float sgn=band(.03,.97,sf,sfw)*band(3.25,4.15,q.y,.04);
 float mull=1.-band(.03,.97,fract(sf*4.),sfw*4.)*(1.-smoothstep(.1,.3,sfw*4.));
 vec3 sc=shc<.2?vec3(.75,.09,.06):shc<.4?vec3(.02,.34,.33):shc<.6?vec3(.9,.55,.05):shc<.8?vec3(.07,.14,.4):vec3(.6,.1,.3);
 wall=mix(wall,sc,sgn*sh);float shopW=sg*sh*(1.-mull*.8);
 float sdir=xF>.5?-sign(vNo.x):sign(vNo.z);vec2 su=vec2((sf-.5)*(WW/sw)*sdir/4.6+.5,(q.y-3.4)/.6);float sk=floor(shc*31.99);
 vec2 sg1=vec2(q.x*sdir/9.2,q.y/9.6);float txt=0.;if(sh>.5&&sfw<.2&&su.x>.01&&su.x<.99&&su.y>.02&&su.y<.98)txt=textureGrad(uSign,vec2((su.x+mod(sk,2.))*.5,1.-(floor(sk*.5)+1.-su.y)/16.),dFdx(sg1),dFdy(sg1)).r*sgn;
 wall=mix(wall,vec3(.95),txt);
 win=max(win,shopW);
 // camın arkasında derinliği olan odalar
 vec3 vv=normalize(vW-cameraPosition),room;{vec3 dd=vec3(mix(vv.x,vv.z,xF),vv.y,max(.06,-dot(vv,vNo)));vec2 rs=mix(cs,vec2(WW/sw,4.4),sh),pp=mix(fr*cs,vec2(sf*WW/sw,max(q.y,0.)),sh);float D=mix(3.4,6.,sh);
  vec2 dz=dd.xy+vec2(.00013),tt=(step(vec2(0.),dz)*rs-pp)/dz;float tb=D/dd.z,tm=min(tb,min(tt.x,tt.y));vec3 hp=vec3(pp,0.)+dd*tm;
  vec3 wc=mix(vec3(.95,.78,.56),vec3(.62,.74,.8),step(.6,h2))*(.75+.4*h);
  if(tb<=min(tt.x,tt.y)+1e-4){room=wc;float a1=h21(id+sd+11.);vec2 pc=hp.xy/rs;
    room=mix(room,vec3(.25+.6*a1,.2,.16+.4*h2),band(.12,.5+.3*a1,pc.x,.01)*step(hp.y,1.05)*(1.-sh));
    room=mix(room,vec3(.12,.2+.5*h2,.3+.4*a1),band(.3,.62,pc.x,.01)*band(.5,.72,pc.y,.01)*step(.4,a1)*(1.-sh));
    vec2 sq=floor(vec2(hp.x*3.2,hp.y*1.7));room=mix(room,.25+.75*vec3(h21(sq+sd),h21(sq+sd+3.),h21(sq+sd+8.)),sh*step(.18,fract(hp.y*1.7))*step(.1,fract(hp.x*3.2))*step(hp.y,2.9));}
  else if(tt.y<tt.x)room=dd.y>0.?vec3(.95,.92,.85):vec3(.34,.2,.11);else room=wc*.72;
  room*=mix(1.05,.4,clamp(hp.z/D,0.,1.));
  float cu=step(.42,h21(id+sd+5.))*(1.-sh)*res*(1.-band(wr.x+.1+.12*h,wr.y-.1-.12*h2,fr.x,.01));room=mix(room,vec3(.9,.84,.74)*(.72+.28*sin(fr.x*95.)),cu);glass=mix(glass,vec3(.62,.58,.52),cu*.7*(1.-far_));
  room=mix(room,vec3(.72,.6,.46),far_);}
 vec3 roof=mix(vec3(.3,.29,.28),vec3(.42,.4,.38),fbm(vW.xz*.3));vec2 re=vD.xz*.5-abs(vP.xz);roof=mix(roof,wall,1.-smoothstep(.35,.4,min(re.x,re.y)));
 diffuseColor.rgb=mix(roof,mix(wall,glass,win),sideF);`,
 rough:`roughnessFactor=mix(.88,.08+.12*h2,win*sideF);metalnessFactor=mix(0.,res>.5?.62:.85,win*sideF);`,
 emis:`{float on=step(h,uLit*(res>.5?.42:md<1.5?.36:.5));on=mix(on,uLit*.36,far_);
 vec3 lc=mix(vec3(1.,.62,.28),vec3(1.,.86,.62),h2);if(res<.5)lc=mix(lc,vec3(.75,.88,1.),step(.6,fract(vS.y*13.)));
 totalEmissiveRadiance+=lc*room*on*win*(1.-sh)*(1.-.85*pn_)*(.42+.7*h2)*(.55+.75*ph);totalEmissiveRadiance+=room*win*(1.-uLit)*mix(res>.5?.09:.035,.16,sh);
 totalEmissiveRadiance+=mix(vec3(1.,.78,.5),vec3(.9,.95,1.),step(.6,shc))*room*shopW*uLit*(.75+.7*h21(vec2(si,sd+2.)));
 totalEmissiveRadiance+=(sc*1.3*sgn*sh+vec3(1.2)*txt)*uLit;
 if(res<.5&&vS.y>.6)totalEmissiveRadiance+=mix(vec3(.1,.8,1.),vec3(1.,.3,.45),step(.8,vS.y))*band(vD.y-1.,vD.y-.5,q.y,.1)*sideF*uLit*1.6;}`,
 norm:`{float h_=(mt_*.010+.06)*(1.-win)*nd*sideF;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float dt_=dot(dx,r1);vec3 n_=normalize(abs(dt_)*normal-sign(dt_)*(dFdx(h_)*r1+dFdy(h_)*r2)+normal*1e-7);normal=normalize(mix(normal,n_,.8*step(1e-9,abs(dt_))));}`});
const blds=[], cellBox=new Map(), stops=[];
const addBox=(c,r,x0,x1,z0,z1,h,soft)=>{const k=c+','+r;(cellBox.get(k)||cellBox.set(k,[]).get(k)).push({x0,x1,z0,z1,h,soft})};
function bld(c,r,x,z,w,h,d,color,mode,shop=1,y=0,solid=true){blds.push({x,y:y+.1,z,w,h,d,color,mode,shop,s:rnd()});if(solid)addBox(c,r,x-w/2,x+w/2,z-d/2,z+d/2,h)}

/* ───────── Süs nesneleri ───────── */
const treeGen=dt=>{const l=[part(cyl(.14,.22,2.6,dt?6:4),'#5a4030',0,1.3)];for(const [x,y,z,r,c] of [[0,4,0,1.75,'#4d7a2c'],[.9,3.3,.4,1.2,'#3f6a26'],[-.8,3.4,-.5,1.25,'#5b8a33'],[.1,5,-.3,1.1,'#6c9a3c']]){
 const g=new T.IcosahedronGeometry(dt?r:r*1.1,dt),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i),n=1+.13*sin(v.x*5+v.y*3)*sin(v.z*4+v.y*5);p.setXYZ(i,v.x*n,v.y*n,v.z*n);const q=v.clone().add(new T.Vector3(x,(y-4)*.8,z).multiplyScalar(.6)).normalize();g.attributes.normal.setXYZ(i,q.x,q.y,q.z)}l.push(part(g,c,x,y,z,0,0,0,dt?.55:1));
 if(dt){const n=round(r*r*58),P_=[],N_=[],K=[],cc=C(c);for(let i=0;i<n;i++){const u=1-2*(i+.5)/n,f=i*2.39996+x*9,q=Math.sqrt(1-u*u);if(u<-.75)continue;const nv=new T.Vector3(cos(f)*q,u,sin(f)*q),ce=nv.clone().multiplyScalar(r*rr(.86,1.12)).add(new T.Vector3(x,y,z)),t1=new T.Vector3(rr(-1,1),rr(-1,1),rr(-1,1)).cross(nv).normalize(),fn=nv.clone().addScaledVector(t1,rr(-.55,.55)).normalize(),a=new T.Vector3(rr(-1,1),rr(-.9,.2),rr(-1,1)).cross(fn).normalize(),b=fn.clone().cross(a),L=rr(.2,.36),W=L*rr(.5,.72),w=[ce.clone().addScaledVector(a,-L),ce.clone().addScaledVector(b,-W),ce.clone().addScaledVector(a,L),ce.clone().addScaledVector(b,W)],sn=nv.clone().multiplyScalar(.8).add(ce.clone().sub(new T.Vector3(0,3.6,0)).multiplyScalar(.28)).normalize(),m=rr(.75,1.45);
   for(const k of[0,1,2,0,2,3]){P_.push(...w[k].toArray());N_.push(...sn.toArray());K.push(cc.r*m*(k===2?1.2:1),cc.g*m*(k===2?1.15:1),.002)}}
  const h=new T.BufferGeometry();h.setAttribute('position',new T.Float32BufferAttribute(P_,3));h.setAttribute('normal',new T.Float32BufferAttribute(N_,3));h.setAttribute('color',new T.Float32BufferAttribute(K,3));l.push(h)}}return mergeGeometries(l)},treeG=treeGen(1);
const cypG=mergeGeometries([part(cyl(.12,.16,1,6),'#5a4030',0,.5),part(new T.SphereGeometry(1,8,8).scale(.85,3.6,.85),'#2c5230',0,4.2)]);
const palmG=(()=>{const l=[];for(let i=0;i<6;i++)l.push(part(cyl(.17-.012*i,.2-.012*i,1.25,7),i%2?'#8a6f52':'#7c6248',.03*i*i,.6+i*1.18,0,0,0,-.05*i));
 for(let i=0;i<9;i++){const a=i/9*2*PI,g=new T.PlaneGeometry(.75,3.4,2,6);g.translate(0,1.7,0);const p=g.attributes.position;for(let k=0;k<p.count;k++){const y=p.getY(k),x=p.getX(k),t=y/3.4;p.setXYZ(k,x*(1-t*.75)*(t<.1?.4:1),1.1*t-2.3*t*t-abs(x)*.5,y*.92)}g.computeVertexNormals();const h=part(g,i%2?'#4f8038':'#3f6e30',.85,7.2,0,0,a);l.push(h)}return mergeGeometries(l)})();
const lampG=mergeGeometries([part(cyl(.07,.12,7.4,7),'#2c3136',0,3.7),part(cyl(.05,.05,2.2,6),'#2c3136',0,7.3,1,PI/2),part(box(.3,.12,.9),'#2c3136',0,7.32,2.1)]);
const bulbG=part(box(.24,.06,.75),'#ffc98a',0,7.23,2.1,0,0,0,5);
const poolTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.18,'#a8a8a8');g.addColorStop(.42,'#4a4a4a');g.addColorStop(.7,'#141414');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)})();
const addMat=(o)=>new T.MeshBasicMaterial({map:poolTex,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,...o});
const poolMat=addMat({color:0xffa050}), bulbMat=glowMat();
const plane=(w,d)=>new T.PlaneGeometry(w,d).rotateX(-PI/2);
const leafMat=inject(vMat({roughness:.9}),{color:`float cd_=distance(vW,cameraPosition);if(cd_<6.&&h21(floor(gl_FragCoord.xy))>smoothstep(2.,6.,cd_))discard;
 if(vColor.g>vColor.r*1.12){vec3 an_=abs(normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz));an_/=an_.x+an_.y+an_.z;float a_=vn(vW.zy*2.3)*an_.x+vn(vW.xz*2.3)*an_.y+vn(vW.xy*2.3)*an_.z,b_=vn(vW.zy*6.1)*an_.x+vn(vW.xz*6.1)*an_.y+vn(vW.xy*6.1)*an_.z,e_=vn(vW.zy*15.)*an_.x+vn(vW.xz*15.)*an_.y+vn(vW.xy*15.)*an_.z;float rm=abs(dot(normalize(vNormal),normalize(vViewPosition)));
  if(vColor.b>.004&&rm<.62*(a_*.5+b_*.35+e_*.35)*(1.-smoothstep(60.,160.,cd_)))discard;diffuseColor.rgb*=mix(.5,1.5,a_*.5+b_*.5)*(.8+.4*e_);diffuseColor.rgb+=vec3(.045,.04,0.)*step(.7,e_);float ny_=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz).y;diffuseColor.rgb*=mix(.42,1.12,smoothstep(-.7,.6,ny_));diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),diffuseColor.rgb,.74)*vec3(1.06,.95,.9);}`,emis:'if(vColor.g>vColor.r*1.12)totalEmissiveRadiance+=diffuseColor.rgb*.10*(1.-uLit);'});
const treeMat=inject(vMat({roughness:.95,side:T.DoubleSide}),{color:'float cd_=distance(vW,cameraPosition);if(cd_<6.&&h21(floor(gl_FragCoord.xy))>smoothstep(2.,6.,cd_))discard;'}), stoneMat=vMat({roughness:.85});
const B={tree:new Batch(treeG,leafMat,{far:560,lo:LITE?treeGen(0):null}),cyp:new Batch(cypG,leafMat,{size:350}),palm:new Batch(palmG,treeMat,{far:560}),lamp:new Batch(lampG,vMat({metalness:.4}),{far:420}),bulb:new Batch(bulbG,bulbMat,{shadow:false,size:700}),
 pool:new Batch(plane(15,15),poolMat,{shadow:false,receive:false,size:350}),slab:new Batch(box(1,1,1),paveMat,{shadow:false,size:700}),grass:new Batch(box(1,1,1),grassMat,{shadow:false,size:700}),
 roof:new Batch(new T.ConeGeometry(.7071,1,4,1).rotateY(PI/4).translate(0,.5,0),inject(new T.MeshStandardMaterial({roughness:.85,flatShading:true}),{color:`{vec2 rq=vec2((vW.x+vW.z)*2.6,vW.y*4.6);float rw=1.-smoothstep(.2,.8,max(fwidth(rq.x),fwidth(rq.y)));diffuseColor.rgb*=1.-rw*(.38*smoothstep(.7,1.,fract(rq.y))+.22*smoothstep(.75,1.,abs(fract(rq.x)*2.-1.)))+rw*.18*(h21(floor(rq))-.5);}`})),
 balc:new Batch(mergeGeometries([part(box(1,.16,1.25),'#e6e3dc',0,.02,.62),part(box(1,.86,.035),'#a9bcc4',0,.55,1.2),part(box(.03,.86,1.15),'#a9bcc4',.485,.55,.62),part(box(.03,.86,1.15),'#a9bcc4',-.485,.55,.62),part(box(1.01,.05,.07),'#23282c',0,1.01,1.2)]),vMat({roughness:.3,metalness:.15}),{far:250,size:105}),
 balk:new Batch(mergeGeometries([part(box(1,.16,1),'#c9bda8',0,.02,.5),part(box(1.01,.05,.05),'#1f2326',0,1,.98),...[...Array(9)].map((_,i)=>part(box(.022,.92,.03),'#1f2326',-.48+i*.12,.54,.98)),part(box(.03,.05,1),'#1f2326',.49,1,.5),part(box(.03,.05,1),'#1f2326',-.49,1,.5)]),vMat({roughness:.5}),{far:210,size:105}),
 plant:new Batch(mergeGeometries([part(box(1.3,.26,.3),'#a4552f',0,.2),part(new T.IcosahedronGeometry(.36,0),'#4d7d33',-.35,.52,0),part(new T.IcosahedronGeometry(.42,0),'#5f9440',.2,.55,.02),part(new T.IcosahedronGeometry(.13,0),'#e0506a',.05,.86,.2),part(new T.IcosahedronGeometry(.12,0),'#f2b33a',-.4,.8,.18)]),stoneMat,{far:160,size:105}),
 solar:new Batch(mergeGeometries([0,1.5].flatMap(z=>[part(box(4.4,.07,1.3),'#14264a',0,.75,z,.45),part(box(4.5,.04,1.36),'#c5cacd',0,.71,z,.45),part(box(.08,.7,.08),'#8b9094',1.8,.35,z),part(box(.08,.7,.08),'#8b9094',-1.8,.35,z)])),vMat({roughness:.2,metalness:.5}),{size:350}),
 stair:new Batch(mergeGeometries([part(box(3.6,2.7,4.4),'#d5d2ca',0,1.35),part(box(4,.2,4.8),'#54595c',0,2.8),part(box(1,2,.08),'#4a5258',0,1,2.22)]),stoneMat,{size:350}),
 chim:new Batch(mergeGeometries([part(box(.8,2.2,.8),'#9a5a42',0,1.1),part(box(1,.18,1),'#d9cfbf',0,2.2),part(cyl(.16,.18,.5,8),'#8a4630',0,2.5)]),stoneMat,{size:350}),
 ac:new Batch(mergeGeometries([part(box(1.8,1.2,1.4),'#c4c6c4',0,.6),part(cyl(.5,.5,.1,10),'#55595c',0,1.24)]),stoneMat,{size:350}),
 tank:new Batch(mergeGeometries([part(cyl(1.1,1.1,2,12),'#d8d4cb',0,1.7),part(new T.ConeGeometry(1.25,.7,12),'#9c4a36',0,3),part(box(1.6,.8,1.6),'#5a5651',0,.4)]),stoneMat,{size:350}),
 awn:new Batch((()=>{const l=[];for(let i=0;i<8;i++)l.push(part(box(.5,.08,1.7),i%2?'#ffffff':'#f0e8d8',-1.75+i*.5,0,.75,.35,0,0,i%2?1:3.2));return mergeGeometries(l)})(),stoneMat,{far:300}),
 bench:new Batch(mergeGeometries([part(box(2,.08,.6),'#9a6a3e',0,.5),part(box(2,.5,.07),'#9a6a3e',0,.85,-.3,-.15),part(box(.08,.5,.5),'#2c3136',-.8,.25),part(box(.08,.5,.5),'#2c3136',.8,.25)]),stoneMat,{far:260}),
 rail:new Batch(mergeGeometries([part(box(5,.09,.09),'#f1efe8',0,1.05),part(box(5,.05,.05),'#f1efe8',0,.6),part(box(.12,1.1,.12),'#f1efe8',-2.4,.5),part(box(.09,1,.09),'#f1efe8',0,.5)]),stoneMat,{far:420}),
 cont:new Batch((()=>{const l=[part(box(12,2.6,2.44),'#fff')];for(let i=0;i<16;i++)for(const s of[-1,1])l.push(part(box(.16,2.3,.08),'#ccc',-5.6+i*.75,0,s*1.25));return mergeGeometries(l)})(),stoneMat)};

/* ───────── Arabalar (geometri) ───────── */
// k: 0 boya, 1 cam, 2 lastik/plastik, 3 krom. Yalnız boya araç rengini alır
const kd=(g,k)=>{const n=g.attributes.position.count;g.setAttribute('aK',new T.BufferAttribute(new Float32Array(n).fill(k),1));return g},kp=(k,...a)=>kd(part(...a),k);
function rod(a,b,r){const A=new T.Vector3(...a),E=new T.Vector3(...b),d=E.clone().sub(A),g=new T.CylinderGeometry(r,r,d.length(),6,1,true);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));A.add(E).multiplyScalar(.5);return g.translate(A.x,A.y,A.z)}
const GLS='#26333d',RUB='#0b0b0c',CHR='#c6cacd',PLS='#15171a';
/* Kesitlerden yumuşak gövde. Kesit: [z, yarı genişlik, alt, omuz, tavan, tavan yarı genişliği, sonraki dilim: g yan cam, w ön/arka cam, p sac] */
function loft(st){const V=[],I=[],K=[],N=17;
  for(const[z,w,yb,ys,yr,wr]of st){const h=[[w*.86,yb],[w*.98,yb+.1],[w,lerp(yb,ys,.5)],[w*.985,ys-.09],[w*.935,ys],[lerp(w*.92,wr,.07),min(ys+.03,lerp(ys,yr,.5))],[wr,max(yr-.05,ys+.032)],[wr*.8,yr],[0,yr+.02]];for(let j=0;j<N;j++){const q=h[j<9?j:16-j];V.push(j<9?q[0]:-q[0],q[1],z)}}
  for(let i=0;i<st.length-1;i++)for(let j=0;j<16;j++){const jj=j<8?j:15-j,f=st[i][6],a=i*N+j,b=a+N,k=f==='g'&&jj===5||f==='w'&&jj>4?1:jj===0?2:0;I.push(a,a+1,b,a+1,b+1,b);K.push(k,k)}
  for(const e of[0,st.length-1]){const c=V.length/3,s_=st[e];V.push(0,(s_[2]+s_[3])/2,s_[0]);for(let j=0;j<16;j++){const a=e*N+j;e?I.push(c,a,a+1):I.push(c,a+1,a);K.push(0)}}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(V,3));g.setIndex(I);g.computeVertexNormals();g=g.toNonIndexed();const n=g.attributes.position.count,c=new Float32Array(n*3),kk=new Float32Array(n),P_=[C('#fff'),C(GLS),C(PLS)];for(let i=0;i<n;i++){const k=K[floor(i/3)];kk[i]=k;c.set(P_[k].toArray(),i*3)}g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('aK',new T.BufferAttribute(kk,1));return g}
const wheel=(x,z,r=.34)=>{const s=sign(x),o=s*.125,l=[kp(2,cyl(r,r,.24,16),RUB,x,r,z,0,0,PI/2),kp(2,cyl(r*.74,r*.74,.246,12),'#1b1d20',x,r,z,0,0,PI/2),kp(3,cyl(r*.17,r*.17,.27,8),CHR,x,r,z,0,0,PI/2)];for(let i=0;i<5;i++){const a=i*1.2566;l.push(kp(3,box(.02,r*.62,r*.17),CHR,x+o,r+cos(a)*r*.4,z+sin(a)*r*.4,a))}return l};
const arch=(x,z,r)=>kp(2,cyl(r+.075,r+.075,.05,18),PLS,x-sign(x)*.0,r+.02,z,0,0,PI/2);
function carG(st,{ax,r,w,b,mir,plate=[.62,.6],rails,door=[.09,-.9]}){const f=st[0][0],e=st[st.length-1][0],l=[loft(st)];
  for(const z of ax)for(const s of[-1,1])l.push(arch(s*(w-.005),z,r),...wheel(s*(w-.085),z,r));
  const cw=st.findIndex(q=>q[6]==='w'&&q[0]>0),A=st[cw],E=st[cw+1],rw=st.findIndex(q=>q[6]==='w'&&q[0]<0);
  for(const s of[-1,1]){l.push(kp(0,rod([s*A[5],A[4]-.035,A[0]],[s*E[5]*1.06,E[3]+.02,E[0]],.035),'#fff'));if(rw>=0){const q=st[rw],t=st[rw+1];l.push(kp(0,rod([s*q[5]*.97,q[4]-.03,q[0]],[s*t[5]*.98,t[4]-.05,t[0]],.035),'#fff'))}
    l.push(kp(0,box(.2,.13,.1,.04),'#fff',s*(w+.07),b+.1,mir),kp(1,box(.16,.1,.02),GLS,s*(w+.07),b+.1,mir-.06));
    for(const z of door)l.push(kp(2,box(.012,b-.42,.014),PLS,s*(w+.001),(b+.32)/2,z),kp(3,box(.02,.03,.17),CHR,s*(w-.004),b-.13,z-.14));
    if(rails)l.push(kp(3,box(.04,.04,1.7),CHR,s*.55,rails,-.55))}
  l.push(kp(2,box(w*1.1,.13,.1,.03),PLS,0,st[st.length-1][2]+.05,e-.045),kp(2,box(w*1.25,.14,.1,.03),PLS,0,st[0][2]+.04,f+.045),kp(0,box(.46,.11,.02),'#f4f4f0',0,plate[0],f-.03),kp(0,box(.46,.11,.02),'#f4f4f0',0,plate[1]-.13,e+.02));
  return mergeGeometries(l)}
const SEDAN=[[-2.36,.72,.45,.83,.86,.6],[-2.27,.84,.32,.95,.99,.66],[-1.72,.915,.25,.99,1.05,.68,'w'],[-.98,.92,.23,.965,1.4,.575,'g'],[-.45,.92,.22,.95,1.445,.6,'g'],[.06,.92,.22,.94,1.445,.6,'g'],[.42,.92,.22,.93,1.41,.59,'w'],[1.28,.915,.23,.92,.95,.72],[1.85,.89,.25,.84,.875,.7],[2.18,.81,.3,.74,.77,.62],[2.34,.66,.4,.62,.64,.5]];
const SUV=[[-2.24,.76,.5,1,1.04,.62],[-2.17,.88,.38,1.08,1.14,.66,'w'],[-1.83,.94,.32,1.1,1.64,.64,'g'],[-1.2,.95,.3,1.08,1.7,.67,'g'],[-.2,.95,.3,1.05,1.71,.67,'g'],[.3,.95,.3,1.04,1.67,.65,'w'],[1.12,.945,.3,1.04,1.08,.78],[1.75,.925,.32,.99,1.03,.76],[2.12,.86,.36,.88,.92,.7],[2.27,.74,.44,.72,.75,.58]];
const HATCH=[[-1.96,.74,.45,.92,.95,.62],[-1.9,.84,.33,1,1.05,.66,'w'],[-1.45,.89,.25,1,1.46,.6,'g'],[-.8,.895,.23,.97,1.52,.62,'g'],[0,.895,.23,.94,1.53,.62,'g'],[.42,.895,.23,.93,1.48,.61,'w'],[1.22,.885,.24,.92,.95,.74],[1.6,.85,.27,.85,.88,.68],[1.86,.77,.32,.74,.77,.58],[1.97,.64,.4,.62,.64,.5]];
const VAN=[[-2.6,.9,.42,1.2,1.93,.8,'p'],[-2.53,.98,.36,1.2,2.03,.86,'p'],[-1,.99,.34,1.2,2.06,.88,'p'],[.62,.99,.34,1.18,2.05,.87,'g'],[1.18,.98,.34,1.14,1.98,.83,'w'],[1.92,.965,.35,1.12,1.16,.82],[2.32,.92,.38,1,1.04,.76],[2.52,.82,.42,.82,.85,.66],[2.58,.7,.48,.7,.72,.55]];
const sedanG=carG(SEDAN,{ax:[1.4,-1.38],r:.34,w:.92,b:.94,mir:.78}),suvG=carG(SUV,{ax:[1.36,-1.33],r:.39,w:.95,b:1.05,mir:.66,rails:1.74,plate:[.78,.7]}),hatchG=carG(HATCH,{ax:[1.22,-1.2],r:.33,w:.895,b:.94,mir:.76,plate:[.72,.6],door:[-.1]}),vanG=carG(VAN,{ax:[1.62,-1.55],r:.37,w:.99,b:1.16,mir:1.42,plate:[.8,.78],door:[.55]});
const busG=mergeGeometries([kp(0,box(2.5,2.75,10.4,.22),'#fff',0,1.78),kp(1,box(2.52,1.25,9.2,.05),GLS,0,2.12,-.1),kp(1,box(2.2,1.75,.12,.05),GLS,0,1.95,5.17),kp(1,box(2,.95,.1,.04),GLS,0,2.3,-5.18),kp(2,box(1.7,.3,.05),'#ffb020',0,2.93,5.2,0,0,0,2.4),kp(0,box(1.9,.34,3.4,.1),'#fff',0,3.25,-1.6),kp(0,box(1.9,.3,2.4,.1),'#fff',0,3.23,2.2),kp(2,box(2.53,.26,10,.05),PLS,0,.5),
 ...[-3.6,-1.9,-.2,1.5,3.2].map(z=>kp(2,box(2.54,1.25,.07),PLS,0,2.12,z)),...[2.35,-.95].flatMap(z=>[kp(1,box(.05,2.15,1.15),GLS,-1.245,1.55,z),kp(2,box(.06,2.15,.05),PLS,-1.247,1.55,z)]),kp(0,box(.12,.4,.2,.04),'#fff',1.36,2.3,5.15),kp(0,box(.12,.4,.2,.04),'#fff',-1.36,2.3,5.15),
 ...[[1.12,3.3],[-1.12,3.3],[1.12,-3],[-1.12,-3]].flatMap(w=>[arch(w[0]+sign(w[0])*.13,w[1],.48),...wheel(w[0]+sign(w[0])*.02,w[1],.48)])]);
const lights=(w,zf,zb,y,yb,t=.35)=>mergeGeometries([...[1,-1].flatMap(s=>[part(box(.4,.075,.07,.02),'#f3f7ff',s*w,y,zf,0,s*t,0,4),part(box(.05,.17,.05),'#f3f7ff',s*(w+.15),y-.09,zf-.05,0,0,0,2.5),part(box(.36,.1,.07,.02),'#ff1a10',s*w,yb,zb,0,-s*t*.7,0,2.8)]),part(box(w*1.7,.03,.04),'#ff1a10',0,yb+.02,zb-.03,0,0,0,2)]);
const carMat=inject(vMat({roughness:.28,metalness:.35}),{color:'float cd_=distance(vW,cameraPosition);if(cd_<2.6&&h21(floor(gl_FragCoord.xy))>smoothstep(1.2,2.6,cd_))discard;',vh:'attribute float aK;varying float vK;\n',v:'vK=aK;if(aK>.5)vColor.xyz=color.xyz;',fh:'varying float vK;',rough:'if(vK<.5){roughnessFactor=.2;metalnessFactor=.28;}else if(vK<1.5){roughnessFactor=.05;metalnessFactor=.85;}else if(vK<2.5){roughnessFactor=.75;metalnessFactor=0.;}else{roughnessFactor=.25;metalnessFactor=.9;}'}), carLight=glowMat();
const CARCOL=['#f2f2ef','#f2f2ef','#1b1d20','#1b1d20','#63696e','#a4aaae','#a11722','#173f86','#2f5a4a','#8a9aa3','#c56a1d'].map(C);
const parked=[[sedanG,SEDAN,[1.4,-1.38],.34,.92],[vanG,VAN,[1.62,-1.55],.37,.99],[suvG,SUV,[1.36,-1.33],.39,.95],[hatchG,HATCH,[1.22,-1.2],.33,.895]].map(([g,st,ax,r,w])=>new Batch(g,carMat,{far:240,lo:mergeGeometries([loft(st),...ax.flatMap(z=>[-1,1].map(s=>kp(2,cyl(r,r,.2,8),RUB,s*(w-.07),r,z,0,0,PI/2)))])}));

if(LITE)for(const[k,f]of Object.entries({balc:190,balk:190,plant:140,solar:260,ac:260,chim:300,cyp:300,tank:340})){B[k].far=f;B[k].shadow=k==='cyp'}
if(LITE)for(const k of['bench','rail','stair','awn'])B[k].shadow=false;
/* ───────── Şehri kur ───────── */
const DIST=(c,r)=>c<9?(r<4?'Yenişehir':r<10?'Kulelerarası':'Eskiçarşı'):(r<3?'Limanbaşı':r<7?'Gülbahçe':r<12?'Saatkulesi':'Sahilkent');
const VST=['Lale','Çınar','Fener','Martı','Defne','Poyraz','Yakamoz','Nar','Kestane','','Zeytin','Ihlamur','Menekşe','Sardunya','Leylek','Karanfil','Kaptan','Mercan','Yıldız','Badem','Sahil'];
const HST=['Kuzey Sahil','Terzi','Bakırcı','Köprü','Kitapçı','Saray','Pazar','Tiyatro','Cumhuriyet','Kemer','Çeşme','Değirmen','Hamam','Balıkçı','Bostan','Rıhtım','Güney Sahil'];
const PAL={old:['#d9a273','#c97b5c','#e3c79a','#b9c4b0','#d8b0a0','#e8dcc2','#a9b9c4'],apt:['#eceae4','#dedbd3','#c9c8c4','#f1ede3','#b9bdbd','#d9c9b2','#8f9698','#c98f6e'],off:['#8a9096','#5f676e','#b9b4aa','#6d6259','#9aa5ab']};
const SPEC={'8,11':'mosque','13,5':'tower','11,14':'wheel','11,8':'clock','7,6':'park','3,3':'park','16,10':'park','5,13':'park','17,4':'park','2,8':'park','14,12':'park',
 '13,10':'gas','4,5':'gas','15,3':'gas','6,12':'gas','17,13':'gas','2,1':'gas','12,6':'food','5,8':'food','16,7':'food','3,11':'food','13,13':'food','7,2':'food','13,8':'bike'};
const places=[],PLACE={gas:1,food:1,bike:1};let FOODN=0;
function tabela(txt,bg,fg,w,h,x,y,z,ry=0){const c=document.createElement('canvas');c.height=128;c.width=round(128*w/h);const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,128);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='800 92px "Barlow Condensed","Arial Narrow",sans-serif';g.fillText(txt,c.width/2,69,c.width-24);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t}));m.position.set(x,y,z);m.rotation.y=ry;scene.add(m);if(LITE)smallB.push([m,130,m.position,0])}
const cells=[], anim=[];
function landmark(k,c,r,cx,cz){
  const L=[],G=[];
  if(k==='mosque'){const st='#d9d2c2',ld='#6f8186';
    L.push(part(box(24,9,24),st,0,4.5),part(box(18,5,18),st,0,11));for(const[x,z]of[[0,9],[0,-9],[9,0],[-9,0]])L.push(part(sph(6,18,9),ld,x,10,z));
    for(const[x,z]of[[9.5,9.5],[-9.5,9.5],[9.5,-9.5],[-9.5,-9.5]])L.push(part(sph(2.6,14,8),ld,x,9.3,z));
    L.push(part(cyl(8.4,8.6,3,24),st,0,14.5),part(sph(8.4,28,14),ld,0,16),part(cyl(.12,.2,3,6),'#e0b040',0,25.4));
    for(let i=0;i<20;i++){const a=i/20*2*PI;G.push(part(box(.9,1.6,.2),'#ffc070',sin(a)*8.6,14.6,cos(a)*8.6,0,a,0,2))}
    for(let i=0;i<5;i++)for(const s of[-1,1]){G.push(part(box(1.4,3,.15),'#ffb868',-8+i*4,4.5,s*12.05,0,0,0,1.6),part(box(.15,3,1.4),'#ffb868',s*12.05,4.5,-8+i*4,0,0,0,1.6))}
    for(const[x,z]of[[16,16],[-16,16],[16,-16],[-16,-16]]){L.push(part(box(3,6,3),st,x,3,z),part(cyl(1,1.25,30,14),st,x,20,z),part(cyl(1.8,1.2,1.2,14),st,x,24,z),part(cyl(1.7,1.1,1.1,14),st,x,31,z),part(new T.ConeGeometry(1.2,6.5,14),ld,x,38,z));G.push(part(cyl(1.84,1.84,.18,16),'#ffc070',x,24.75,z,0,0,0,3),part(cyl(1.74,1.74,.18,16),'#ffc070',x,31.7,z,0,0,0,3))}
    addBox(c,r,cx-12,cx+12,cz-12,cz+12,20);for(const[x,z]of[[16,16],[-16,16],[16,-16],[-16,-16]])addBox(c,r,cx+x-1.5,cx+x+1.5,cz+z-1.5,cz+z+1.5,40);
  }else if(k==='tower'){const w='#e9e6df';
    L.push(part(cyl(2,5.5,120,20),w,0,60),part(cyl(11,5,6,28),w,0,112),part(cyl(11,11,4,28),'#223038',0,117),part(cyl(6,11,4,28),w,0,121),part(cyl(.9,1.8,34,10),'#c8402e',0,140),part(cyl(.2,.8,26,8),w,0,168),part(cyl(13,14,4,28),w,0,2));
    G.push(part(cyl(11.15,11.15,.5,36,true),'#35d6e8',0,119.3,0,0,0,0,3),part(cyl(11.15,11.15,.5,36,true),'#35d6e8',0,114.8,0,0,0,0,3),part(sph(.7),'#ff2a1a',0,181,0,0,0,0,6));
    for(let i=0;i<9;i++)G.push(part(cyl(5.52-.029*(i*12+10),5.52-.029*(i*12+10),.35,24,true),'#ff5a78',0,i*12+10,0,0,0,0,2.4));
    addBox(c,r,cx-12,cx+12,cz-12,cz+12,120);
  }else if(k==='clock'){const st='#d8c39c';
    L.push(part(box(9,1,9),'#a99c86',0,.5),part(box(6.4,1,6.4),'#b8ab94',0,1.5),part(box(4.6,14,4.6),st,0,9),part(box(5.6,.7,5.6),'#b89c70',0,16.2),part(box(4,6,4),st,0,19.5),part(box(5,.6,5),'#b89c70',0,22.8),part(cyl(1.5,1.8,3,8),st,0,24.5),part(new T.ConeGeometry(2.4,4.5,8),'#6f8186',0,28.2));
    for(let i=0;i<4;i++){const a=i*PI/2;G.push(part(cyl(1.4,1.4,.1,24),'#fff0cc',sin(a)*2.03,19.8,cos(a)*2.03,PI/2,0,-a,1.7));L.push(part(box(.14,1.1,.12),'#1a1a1a',sin(a)*2.12,20.2,cos(a)*2.12,0,a),part(box(.8,.12,.12),'#1a1a1a',sin(a)*2.12+cos(a)*.35,19.8,cos(a)*2.12-sin(a)*.35,0,a))}
    addBox(c,r,cx-4.5,cx+4.5,cz-4.5,cz+4.5,28);
  }else if(k==='gas'){const w='#f4f1ea',rd='#d8321f';
    L.push(part(box(24,1.1,15),w,0,6),part(box(24.1,.35,15.1),rd,0,5.75),part(box(24,.1,15),'#dcdad3',0,5.4));
    for(const x of[-6.5,6.5]){L.push(part(box(2,.25,9),'#a8a49b',x,.12),part(cyl(.28,.28,5.6,12),w,x,2.8,3.6),part(cyl(.28,.28,5.6,12),w,x,2.8,-3.6));
      for(const z of[-1.6,1.6]){L.push(part(box(.9,1.9,.7,.08),rd,x,1.15,z),part(box(.94,.6,.5),'#11181c',x,1.6,z),part(box(.95,.3,.72),w,x,2.15,z),part(cyl(.04,.04,1.2,6),'#17191c',x+.5,1.1,z+.2,.2));G.push(part(box(.96,.32,.36),'#8ff0ff',x,1.62,z,0,0,0,1.6))}addBox(c,r,cx+x-1,cx+x+1,cz-4.4,cz+4.4,2)}
    for(const x of[-9,-3,3,9])for(const z of[-4,4])G.push(part(box(1.6,.06,1),'#fff4e0',x,5.33,z,0,0,0,3.5));
    L.push(part(box(26,4.6,8),w,0,2.3,-17),part(box(26.4,.7,8.4),rd,0,4.7,-17),part(box(22,2.7,.1),'#16242c',0,1.9,-12.98));for(let i=0;i<6;i++)G.push(part(box(3.3,2.4,.06),i%2?'#ffd9a0':'#ffeccc',-9.2+i*3.68,1.9,-12.92,0,0,0,.8));addBox(c,r,cx-13,cx+13,cz-21,cz-13,5);
    L.push(part(box(.5,9,.5),w,19.2,4.5,19),part(box(.5,9,.5),w,16.8,4.5,19),part(box(.9,1.7,.7,.1),'#00a896',-14.5,1,3),part(box(.8,.12,.1),'#fff',-14.5,1.5,3.36));G.push(part(box(.6,.5,.06),'#35f0d8',-14.5,1.15,3.37,0,0,0,2));addBox(c,r,cx-15,cx-14,cz+2.6,cz+3.4,2);
    for(const s of[1,-1]){tabela('BENZİN','#d8321f','#fff',5,1.9,cx+18,9.2,cz+19+s*.3,s>0?0:PI);tabela('ŞARJ','#00a896','#fff',5,1.5,cx+18,7.4,cz+19+s*.3,s>0?0:PI);tabela('BENZİN','#f4f1ea','#d8321f',5,1,cx,6.25,cz+s*7.6,s>0?0:PI);tabela('BENZİN','#f4f1ea','#d8321f',5,1,cx+s*12.1,6.25,cz,s*PI/2)}
    B.pool.add(mat4(cx-4,.22,cz,0,1.3,1,1.2));B.pool.add(mat4(cx+4,.22,cz,0,1.3,1,1.2));places.push({k:'gas',n:'Benzin istasyonu',x:cx,z:cz});
  }else if(k==='food'){const nm=['DÜRÜMCÜ','ESNAF LOKANTASI','ÇORBACI'][FOODN%3],cl=['#b5341f','#1d6a5c','#c07a12'][FOODN++%3],w='#f1e6d0';
    L.push(part(box(20,4.8,10),w,0,2.4,-13),part(box(20.6,.6,10.6),cl,0,5,-13),part(box(18,1,.8),'#8a5a34',0,.55,-7.7),part(box(18.4,.12,1.1),'#d8b98a',0,1.1,-7.7));
    G.push(part(box(17.6,2.1,.08),'#ffc27a',0,2.2,-7.96,0,0,0,1.1));for(const x of[-5,0,5])L.push(part(box(.25,2.4,.2),w,x,2.3,-7.9));
    L.push(part(cyl(.5,.32,1.5,12),'#8f4a22',-7.4,2.05,-7.5),part(cyl(.05,.05,2,6),'#ccc',-7.4,2.1,-7.5));
    for(let i=0;i<20;i++)L.push(part(box(1,.08,2.2),i%2?w:cl,-9.5+i,3.5,-7,.32));
    addBox(c,r,cx-10,cx+10,cz-18,cz-7.2,5);
    // çatıda dev simit
    L.push(part(new T.TorusGeometry(1.7,.55,10,28),'#b8691f',7,7.3,-12));for(let i=0;i<70;i++){const a=i*2.4,b=i*1.7,q=1.7+.56*cos(b);L.push(part(box(.16,.09,.09),'#f7e3b0',7+cos(a)*q,7.3+sin(a)*q,-12+sin(b)*.56,0,b,a))}
    for(const[x,z]of[[-15,-1],[-15,8],[-9,13],[9,13],[15,8],[15,-1]]){L.push(part(cyl(.06,.06,2.7,6),'#e8e2d4',x,1.35,z),part(new T.ConeGeometry(2.1,.8,8),cl,x,2.8,z),part(new T.ConeGeometry(1.2,.48,8),w,x,3,z),part(cyl(.8,.8,.07,14),'#b98753',x,.82,z),part(cyl(.05,.3,.8,8),'#4a4038',x,.4,z));for(let i=0;i<4;i++){const a=i*PI/2+.6;L.push(part(cyl(.24,.24,.07,10),cl,x+cos(a)*1.35,.5,z+sin(a)*1.35),part(cyl(.04,.04,.5,5),'#4a4038',x+cos(a)*1.35,.25,z+sin(a)*1.35))}addBox(c,r,cx+x-.9,cx+x+.9,cz+z-.9,cz+z+.9,1,1)}
    for(const x of[-18,18])L.push(part(cyl(.08,.1,5,6),'#4a4038',x,2.5,16));for(let i=0;i<=22;i++){const u=i/22;G.push(part(sph(.13,6,4),['#ffd27a','#ff8a5c','#8ff0d8'][i%3],lerp(-18,18,u),5-1.5*sin(u*PI),16,0,0,0,3.5));for(const q of[-1,1])if(i<16)G.push(part(sph(.13,6,4),['#ffd27a','#ff8a5c','#8ff0d8'][i%3],q*lerp(18,10,i/15),5-.9*sin(i/15*PI),lerp(16,-8,i/15),0,0,0,3.5))}
    tabela(nm,cl,'#fff',10,1.5,cx-2.5,6.2,cz-7.7);tabela(nm,cl,'#fff',10,1.5,cx-2.5,6.2,cz-18.4,PI);L.push(part(box(10.4,1.9,.3),'#2a221c',-2.5,6.05,-7.9));B.pool.add(mat4(cx,.22,cz+2,0,2,1,1.6));places.push({k:'food',n:nm==='DÜRÜMCÜ'?'Dürümcü':nm==='ÇORBACI'?'Çorbacı':'Esnaf lokantası',x:cx,z:cz+3});
  }else if(k==='bike'){const w='#e9e6df',dk='#20262b';
    L.push(part(box(34,.7,20),dk,0,6.6,-9),part(box(34,.24,20),'#d6d2c8',0,.1,-9),part(box(34,6.4,.6),'#c9c4b8',0,3.3,-18.7),part(box(.6,6.4,20),'#c9c4b8',-16.8,3.3,-9),part(box(.6,6.4,20),'#c9c4b8',16.8,3.3,-9),part(cyl(3.1,3.3,.45,40),'#3a4248',0,.4,-8),part(cyl(.3,.3,6.2,12),dk,-9,3.3,.6),part(cyl(.3,.3,6.2,12),dk,9,3.3,.6));
    G.push(part(new T.TorusGeometry(3.2,.06,6,48),'#ff5a3a',0,.5,-8,PI/2,0,0,3),part(box(33.6,.14,.1),'#ff5a3a',0,6.3,1.05,0,0,0,3));for(const x of[-10,-5,0,5,10])G.push(part(box(3,.06,.35),'#fff4e0',x,6.2,-8,0,0,0,4),part(box(3,.06,.35),'#fff4e0',x,6.2,-14,0,0,0,4));
    addBox(c,r,cx-17,cx+17,cz-19,cz-18.4,7);addBox(c,r,cx-17.1,cx-16.4,cz-19,cz+1,7);addBox(c,r,cx+16.4,cx+17.1,cz-19,cz+1,7);addBox(c,r,cx-3,cx+3,cz-11,cz-5,1,1);for(const x of[-11.5,-7,7,11.5])addBox(c,r,cx+x-.6,cx+x+.6,cz-12.2,cz-9.6,1,1);
    tabela('MOTOR GALERİSİ','#e8402a','#fff',15,2,cx,8,cz+1.1);L.push(part(box(15.4,2.3,.3),dk,0,7.85,.85));tabela('MOTOR GALERİSİ','#e8402a','#fff',15,2,cx,5,cz-19.05,PI);B.pool.add(mat4(cx,.24,cz-6,0,2,1,1.3));places.push({k:'bike',n:'Motor galerisi',x:cx,z:cz+7});
  }else if(k==='wheel'){
    const RR=22,W=[],WG=[];for(const s of[-1.4,1.4]){W.push(part(new T.TorusGeometry(RR,.28,6,60),'#f4f1ea',s,0,0,0,PI/2),part(new T.TorusGeometry(RR*.72,.16,6,50),'#f4f1ea',s,0,0,0,PI/2));for(let i=0;i<12;i++){const a=i/12*PI*2;W.push(part(cyl(.09,.09,RR,5),'#f4f1ea',s,cos(a)*RR/2,sin(a)*RR/2,a,0,0));}}
    for(let i=0;i<60;i++){const a=i/60*2*PI;for(const s of[-1.7,1.7])WG.push(part(box(.3,.3,.3),['#ff4a6e','#ffc21a','#35d6e8'][i%3],s,cos(a)*RR,sin(a)*RR,0,0,0,4))}
    const w=new T.Group(),a=new T.Mesh(mergeGeometries(W),stoneMat),b=new T.Mesh(mergeGeometries(WG),bulbMat);a.castShadow=true;w.add(a,b);w.position.set(cx,27,cz);scene.add(w);
    const gn=16,cab=new T.InstancedMesh(mergeGeometries([part(box(2.2,2.4,2.6,.4),'#fff',0,-1.8),part(box(2.26,1,2),'#11202a',0,-1.6),part(box(1.6,1,2.66),'#11202a',0,-1.6)]),carMat,gn);cab.frustumCulled=false;for(let i=0;i<gn;i++)cab.setColorAt(i,C(['#e8402a','#ffc21a','#00a896','#f4f1ea'][i%4]));scene.add(cab);
    anim.push(t=>{w.rotation.x=t*.1;for(let i=0;i<gn;i++){const an=i/gn*2*PI+t*.1;cab.setMatrixAt(i,mat4(cx,27+cos(an)*RR,cz+sin(an)*RR))}cab.instanceMatrix.needsUpdate=true});
    for(const s of[-1,1])for(const z of[-1,1])L.push(part(cyl(.4,.6,29,8),'#d9d5cc',s*3,13.2,z*5.5,-z*.4));L.push(part(cyl(1,1,7,14),'#e8402a',0,27,0,0,0,PI/2),part(box(12,1,18),'#a99c86',0,.5));
    addBox(c,r,cx-5,cx+5,cz-12,cz+12,50);
  }
  const m=new T.Mesh(mergeGeometries(L),stoneMat);m.position.set(cx,.16,cz);m.castShadow=m.receiveShadow=true;scene.add(m);
  if(G.length){const g=new T.Mesh(mergeGeometries(G),bulbMat);g.position.copy(m.position);scene.add(g)}
}
function facades(c,r,x,z,w,d,h,fn){           // sokağa bakan cepheler: pencere aksları gölgelendiriciyle aynı ızgarada
  const cx=X(c)+P/2,cz=Z(r)+P/2;for(const[nx,nz]of[[1,0],[-1,0],[0,1],[0,-1]]){if((nx?abs(x+nx*w/2-cx):abs(z+nz*d/2-cz))<22.4||(nx?(x-cx)*nx:(z-cz)*nz)<0)continue;const W=nx?d:w,n=max(1,floor(W/3.3)),ry=Math.atan2(nx,nz);fn(n,W/n,(o,y)=>[x+nx*w/2+(nz?o:0),y,z+nz*d/2+(nx?o:0)],ry,nx,nz)}}
function building(c,r,x,z,w,d,h,kind){
  const col=C(pick(PAL[kind],rnd));
  if(kind==='old'){const shp=rnd()<.6?1:0;bld(c,r,x,z,w,h,d,col,3,shp);if(rnd()<.6)B.chim.add(mat4(x+w*.22,h+.4,z+d*.2,0));
    if(h>8.5)facades(c,r,x,z,w,d,h,(n,cw,at,ry,nx,nz)=>{const q=rnd(),bs=shp*4.4+.1;if(q<.38){const o=((n>>1)-(n-1)/2)*cw,bw=min(cw*1.02,3.4),bh=h-bs-1.5,[a,,b]=at(o,0);if(bh>2.6){bld(c,r,a+nx*.45,b+nz*.45,nx?1.1:bw,bh,nz?1.1:bw,col.clone().multiplyScalar(.86),3,0,bs+.2,false);B.slab.add(mat4(a+nx*.5,bs+.2,b+nz*.5,0,nx?1.3:bw+.2,.2,nz?1.3:bw+.2),C('#5b4634'));B.slab.add(mat4(a+nx*.5,bs+.3+bh,b+nz*.5,0,nx?1.5:bw+.4,.18,nz?1.5:bw+.4),C('#a8492e'))}}
      else if(q<.8)for(let i=0;i<n;i++)if((i+floor(q*50))%2){const[a,,b]=at((i-(n-1)/2)*cw,0);for(let f=1;bs+f*3.2+2.6<h;f++)B.balk.add(mat4(a,bs+f*3.2,b,ry,cw*.72,1,1))}});
    B.roof.add(mat4(x,h+.1,z,0,w+1,2.6+rnd()*1.2,d+1),C(pick(['#a8492e','#b5573a','#94402c'],rnd)));return}
  if(h>58){ // gökdelen: kaide + geri çekilen gövde
    const m=rnd()<.7?1:2;bld(c,r,x,z,w,9,d,col,2);bld(c,r,x,z,w*.82,h*.7,d*.82,col,m,0,9,false);bld(c,r,x,z,w*.62,h*.3,d*.62,col,m,0,9+h*.7,false);
    if(rnd()<.6)masts.push([x,h+9,z]);return}
  bld(c,r,x,z,w,h,d,col,kind==='off'?(rnd()<.5?1:2):0);
  if(kind==='apt')facades(c,r,x,z,w,d,h,(n,cw,at,ry)=>{const two=rnd()<.45,k0=floor(rnd()*3),ir=rnd()<.25;for(let i=0;i<n;i++){if((i+k0)%3===0&&n>2)continue;if(two&&((i+k0)%3!==1||i+1>=n))continue;const o=(i-(n-1)/2)*cw+(two?cw/2:0),ww=cw*(two?1.86:.88);for(let f=1;4.5+f*3.2+3<h;f++){const[a,y,b]=at(o,4.5+f*3.2);(ir?B.balk:B.balc).add(mat4(a,y,b,ry,ww,1,ir?1.15:1));if(rnd()<.2)B.plant.add(mat4(a+sin(ry)*.95+cos(ry)*ww*.2,y+.05,b+cos(ry)*.95-sin(ry)*ww*.2,ry))}}});
  if(kind==='apt'){if(rnd()<.6)B.stair.add(mat4(x+w*.12,h+.1,z-d*.1,floor(rnd()*4)*PI/2));if(rnd()<.45)B.solar.add(mat4(x-w*.2,h+.1,z+d*.18))}
  if(rnd()<.8)B.ac.add(mat4(x+R(-w/4,w/4),h+.1,z+R(-d/4,d/4),floor(rnd()*4)*PI/2));
  if(kind==='apt'&&rnd()<.5)B.tank.add(mat4(x-w/4,h+.1,z+d/5));
}
const masts=[];
for(let c=0;c<NX;c++)for(let r=0;r<NZ;r++){
  if(c===9||c===10)continue;
  const cx=X(c)+P/2,cz=Z(r)+P/2,H=(P-RW)/2,sp=SPEC[c+','+r],port=r<2&&c>12;
  let type=sp||(port?'port':'b');cells.push({c,r,type});
  const old=c<9&&r>=10, dt=max(1-hypot(c-6,(r-6.5)*.8)/4.2,.62-hypot(c-14.5,r-8)/5);
  B.slab.add(mat4(cx,.08,cz,0,H*2,.16,H*2),C(old?'#a5947c':port?'#6e6d6a':'#8d8a84'));
  if(sp){
    if(sp!=='mosque'&&sp!=='clock'&&!PLACE[sp])B.grass.add(mat4(cx,.12,cz,0,44,.2,44));
    if(sp!=='park')landmark(sp,c,r,cx,cz);
    if(sp==='park'){B.slab.add(mat4(cx,.13,cz,0,3.4,.22,44),C('#c9b48e'));B.slab.add(mat4(cx,.131,cz,0,44,.22,3.4),C('#c9b48e'));
      const pond=new T.Mesh(new T.CylinderGeometry(6,6,.3,28),new T.MeshStandardMaterial({color:0xb7aa92,roughness:.8}));pond.position.set(cx,.35,cz);pond.receiveShadow=true;const pw=new T.Mesh(new T.CircleGeometry(5.5,28).rotateX(-PI/2),waterMat);pw.position.set(cx,.52,cz);scene.add(pond,pw);addBox(c,r,cx-4.5,cx+4.5,cz-4.5,cz+4.5,1);
      for(let i=0;i<4;i++)B.bench.add(mat4(cx+[8,-8,8,-8][i],.2,cz+[2.6,2.6,-2.6,-2.6][i],i<2?0:PI))}
    const n=sp==='park'?20:sp==='mosque'||PLACE[sp]?0:9;for(let i=0;i<n;i++){const x=R(-20,20),z=R(-20,20);if(hypot(x,z)<(sp==='park'?9:15)||min(abs(x),abs(z))<2.6)continue;const s=R(.9,1.6);(rnd()<.75?B.tree:B.cyp).add(mat4(cx+x,.2,cz+z,rnd()*6,s,s*R(.9,1.15),s))}
    if(sp==='mosque')for(let i=0;i<8;i++)B.cyp.add(mat4(cx+[-21,-21,21,21,-7,7,-7,7][i],.16,cz+[-7,7,-7,7,-21,-21,21,21][i],0,1,1.1,1));
  }else if(port){
    for(let a=0;a<3;a++)for(let b=0;b<4;b++){const n=floor(R(0,4));const x=cx-15+a*15,z=cz-15+b*10;for(let k=0;k<n;k++)B.cont.add(mat4(x+R(-.3,.3),1.5+k*2.62,z),C(pick(['#c0392b','#1f6f8b','#d98e04','#3b6e47','#7a7f85','#27406b'],rnd)));if(n)addBox(c,r,x-6,x+6,z-1.3,z+1.3,n*2.6)}
  }else{
    const F=23.5;                              // binaların oturduğu yarı genişlik
    const kind=old?'old':dt>.18?'off':'apt';
    if(dt>.5&&rnd()<.8){const h=60+dt*110*R(.7,1.15);if(rnd()<.5){building(c,r,cx,cz,36,36,h,'off')}else{building(c,r,cx-12,cz-12*(rnd()<.5?1:-1),22,22,h,'off');building(c,r,cx+12,cz,20,44,R(24,50),'off')}}
    else{const n=old?4:rnd()<.5?3:2,s=F*2/n;for(let a=0;a<n;a++)for(let b=0;b<n;b++){if(a>0&&a<n-1&&b>0&&b<n-1){if((a+b)%2)B.tree.add(mat4(cx-F+s*(a+.5),.16,cz-F+s*(b+.5),rnd()*6));continue}
      if(rnd()<.05)continue;const h=old?R(6.5,13):kind==='off'?R(18,30+dt*60):n===3?R(13,27):R(16,36);
      building(c,r,cx-F+s*(a+.5),cz-F+s*(b+.5),s-(old?.5:.25),s-(old?.5:.25),round(h/3.3)*3.3+(old?0:1.5),kind)}}
  }
  // dört kenar: park eden araçlar, ağaç, lamba, durak
  for(let e=0;e<4;e++){
    const nx=[0,1,0,-1][e],nz=[-1,0,1,0][e],tx=-nz,tz=nx,ry=Math.atan2(nx,nz);
    const at=(o,s)=>[cx+nx*o+tx*s,cz+nz*o+tz*s];
    const sea=(c===8&&e===1)||(c===11&&e===3);
    for(const s of[-21,-13,13,21])if(!PLACE[sp]&&rnd()<.62&&!(sea&&BR.includes(r))){const v=[0,0,2,2,3,3,1][floor(rnd()*7)],[x,z]=at(H+1.75,s);parked[v].add(mat4(x,0,z,ry+(rnd()<.9?1:-1)*PI/2),rnd()<.09?C('#ffb800'):pick(CARCOL,rnd));const L=[2.36,2.6,2.27,1.97][v],wd=.95;addBox(c,r,x-(tx?L:wd),x+(tx?L:wd),z-(tz?L:wd),z+(tz?L:wd),1.4,1)}
    if(!port)for(const s of old?[-17,17]:[-24,-8,8,24]){if(rnd()<.8&&(!PLACE[sp]||abs(s)>20)){const[x,z]=at(H-1.3,s),k=R(.75,1.05);B.tree.add(mat4(x,.16,z,rnd()*6,k,k*R(.9,1.1),k))}}
    {const[x,z]=at(H-.6,16);B.lamp.add(mat4(x,.16,z,ry));B.bulb.add(mat4(x,.16,z,ry));const[a,b]=at(H+3,16);B.pool.add(mat4(a,.05,b))}
    if(type==='b'&&rnd()<.9)for(const s of[-15,15,3])if(rnd()<.6){const[x,z]=at(23.6,s);B.awn.add(mat4(x,3.2,z,ry,1.1,1,1),C(pick(['#c0392b','#00796b','#d98e04','#27406b','#8e3b63'],rnd)).multiplyScalar(.8))}
    const[x,z]=at(H+2.4,0),st=e%2?VST[c+(e===1?1:0)]:HST[r+(e===2?1:0)];
    if(st)stops.push({x,z,c,r,e,nx,nz,addr:st+(e%2?' Sokak':' Caddesi')+' '+(((e%2?r:c)+1)*4+(e>1?1:2)),d:DIST(c,r)});
  }
}
// sahil: korkuluk, palmiye, bank
{const put=(x,z,ry,i)=>{B.rail.add(mat4(x,.16,z,ry));};
 const strip=(x0,x1,z0,z1)=>B.slab.add(mat4((x0+x1)/2,.08,(z0+z1)/2,0,x1-x0,.16,z1-z0),C('#b8a98f'));
 const h=RW/2;strip(lx0,X(0)-h,lz0,lz1);strip(X(NX)+h,lx1,lz0,lz1);
 for(const[a,b]of[[X(0)-h,sx0],[sx1,X(NX)+h]]){strip(a,b,lz0,Z(0)-h);strip(a,b,Z(NZ)+h,lz1);for(let x=a+3;x<b-2;x+=5){put(x,lz0+.5,0);put(x,lz1-.5,0)}for(let x=a+14;x<b-8;x+=23){for(const z of[lz0+3.5,lz1-3.5]){B.palm.add(mat4(x,.16,z,rnd()*6,R(.9,1.2),R(.9,1.3),1));B.bench.add(mat4(x+9,.16,z,z<0?PI:0))}}}
 for(let z=lz0+3;z<lz1-2;z+=5){put(lx0+.5,z,PI/2);put(lx1-.5,z,PI/2)}
 for(let z=lz0+14;z<lz1-8;z+=23)for(const x of[lx0+3.5,lx1-3.5]){B.palm.add(mat4(x,.16,z,rnd()*6,R(.9,1.2),R(.9,1.3),1));B.bench.add(mat4(x,.16,z+9,x<0?-PI/2:PI/2))}
 const zs=[lz0,...BR.flatMap(j=>[Z(j)-h-1,Z(j)+h+1]),lz1];
 for(let i=0;i<zs.length;i+=2){strip(X(S0)+h,sx0,zs[i],zs[i+1]);strip(sx1,X(S1)-h,zs[i],zs[i+1]);
  for(let z=zs[i]+3;z<zs[i+1]-1;z+=5){put(sx0-.5,z,PI/2);put(sx1+.5,z,PI/2)}
  for(let z=zs[i]+13;z<zs[i+1]-8;z+=21){for(const x of[sx0-4,sx1+4]){B.palm.add(mat4(x,.16,z,rnd()*6,R(.9,1.2),R(.9,1.3),1));B.bench.add(mat4(x,.16,z+8,x<sx0?PI/2:-PI/2));B.lamp.add(mat4(x+(x<sx0?1.5:-1.5),.16,z-6,x<sx0?-PI/2:PI/2));B.bulb.add(mat4(x+(x<sx0?1.5:-1.5),.16,z-6,x<sx0?-PI/2:PI/2));B.pool.add(mat4(x,.2,z-6))}}}
}
// köprüler
for(const j of BR){const z0=Z(j),L=sx1-sx0,n=48,w=RW/2+1;
  const g=new T.PlaneGeometry(L,w*2,n,1).rotateX(-PI/2),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,groundY(sx0+.01+(p.getX(i)+L/2)*.9998,z0)+.02);g.computeVertexNormals();
  const m=new T.Mesh(g,roadMat);m.position.set((sx0+sx1)/2,0,z0);m.receiveShadow=true;scene.add(m);
  const col=j===8?'#c43d2b':'#dfe3e4',S=[],G=[];
  for(let i=0;i<n;i++){const a=sx0+L*i/n,b=sx0+L*(i+1)/n,ya=groundY(a+.01,z0),yb=groundY(b-.01,z0),an=Math.atan2(yb-ya,b-a),ln=hypot(b-a,yb-ya)+.05,xm=(a+b)/2,ym=(ya+yb)/2;
    S.push(part(box(ln,1.1,w*2),'#5a5f64',xm,ym-.62,z0,0,0,an));for(const s of[-1,1]){S.push(part(box(ln,.14,.16),col,xm,ym+1.1,z0+s*w,0,0,an),part(box(ln,.08,.1),col,xm,ym+.6,z0+s*w,0,0,an),part(box(.1,1.1,.1),col,a,ya+.5,z0+s*w))}}
  const tw=[sx0+26,sx1-26],topY=40;
  for(const x of tw)for(const s of[-1,1])S.push(part(box(2,topY+6,1.6),col,x,topY/2-3,z0+s*(w+1.2)));
  for(const x of tw)for(const y of[16,28,39])S.push(part(box(1.6,1.8,w*2+3),col,x,y,z0));
  const cab=x=>x<tw[0]?lerp(1.5,topY,((x-sx0)/26)**1.3):x>tw[1]?lerp(1.5,topY,((sx1-x)/26)**1.3):topY-(1-((x-(sx0+sx1)/2)/((tw[1]-tw[0])/2))**2)*24;
  for(const s of[-1,1])for(let i=0;i<40;i++){const a=sx0+L*i/40,b=sx0+L*(i+1)/40,ya=cab(a),yb=cab(b);S.push(part(cyl(.2,.2,hypot(b-a,yb-ya)+.1,6),col,(a+b)/2,(ya+yb)/2,z0+s*(w+1.2),0,0,Math.atan2(yb-ya,b-a)-PI/2));
    const gy=groundY(b-.01,z0);if(yb>gy+2)S.push(part(cyl(.05,.05,yb-gy,4),col,b,(yb+gy)/2,z0+s*(w+1.1)));G.push(part(sph(.24,6,4),j===8?'#ff5a78':'#6fd8ff',b,yb+.3,z0+s*(w+1.2),0,0,0,4))}
  for(const x of tw)G.push(part(sph(.5,8,6),'#ff2a1a',x,topY+1,z0,0,0,0,6));
  const a=new T.Mesh(mergeGeometries(S),vMat({roughness:.5,metalness:.3}));a.castShadow=a.receiveShadow=true;scene.add(a,new T.Mesh(mergeGeometries(G),bulbMat));
}
// liman vinçleri
for(const x of[X(14)+20,X(16)+10,X(18)+15]){const c='#e07a1f',L=[];for(const a of[-6,6])for(const b of[-5,5])L.push(part(box(1,30,1),c,a,15,b));L.push(part(box(13.5,1.4,1.2),c,0,29,-5),part(box(13.5,1.4,1.2),c,0,29,5),part(box(2.4,2,52),c,0,31.5,-12),part(box(1,14,1),c,0,39,0),part(cyl(.12,.12,30,4),'#333',0,38.5,-14,1.12),part(box(3,3,4),'#f4f1ea',0,28.5,-3),part(cyl(.08,.08,16,4),'#333',0,23,-24),part(box(12,.7,2.4),'#ffc21a',0,14.6,-24));
  const m=new T.Mesh(mergeGeometries(L),stoneMat);m.position.set(x,.1,lz0+7.5);m.castShadow=true;scene.add(m)}
Object.values(B).forEach(b=>b.build());parked.forEach(b=>b.build());
{const by=new Map();for(const b of blds){const k=floor(b.x/350)+','+floor(b.z/350);(by.get(k)||by.set(k,[]).get(k)).push(b)}
 for(const l of by.values()){const g=bGeo.clone(),D=new Float32Array(l.length*3),Q=new Float32Array(l.length*3),im=new T.InstancedMesh(g,bMat,l.length);
  l.forEach((b,i)=>{im.setMatrixAt(i,mat4(b.x,b.y,b.z,0,b.w,b.h,b.d));im.setColorAt(i,b.color);D.set([b.w,b.h,b.d],i*3);Q.set([b.mode,b.s,b.shop],i*3)});
  g.setAttribute('aD',new T.InstancedBufferAttribute(D,3));g.setAttribute('aS',new T.InstancedBufferAttribute(Q,3));im.castShadow=im.receiveShadow=true;im.computeBoundingSphere();scene.add(im)}
 if(masts.length){const a=new T.InstancedMesh(part(cyl(.15,.5,18,6),'#c9ccce',0,9),stoneMat,masts.length),b=new T.InstancedMesh(part(sph(.7,8,6),'#ff2a1a',0,18.2,0,0,0,0,6),bulbMat,masts.length);masts.forEach((m,i)=>{a.setMatrixAt(i,mat4(...m));b.setMatrixAt(i,mat4(...m))});a.frustumCulled=b.frustumCulled=false;scene.add(a,b)}}
// vapurlar
const ferryG=mergeGeometries([part(prof([[-14,0],[12,0],[17,3.2],[-15,3]],8,.3),'#f4f1ea'),part(prof([[-14.4,-1],[11.6,-1],[13,.6],[-14.6,.6]],7.6,.2),'#a5311f'),part(box(6.6,2.4,22),'#f4f1ea',0,4.3,-1),part(box(6.7,1,21),'#1c2a33',0,4.5,-1),part(box(5,2,9),'#f4f1ea',0,6.4,2),part(box(5.1,.9,8),'#1c2a33',0,6.6,2.6),part(cyl(.9,1.1,3.4,12),'#e8a21a',0,7.8,-4),part(cyl(.95,.95,.6,12),'#17191c',0,9.4,-4)]);
const ferryL=mergeGeometries([part(box(6.75,.7,20),'#ffce8a',0,4.5,-1,0,0,0,1.6),part(sph(.3),'#fff',0,8.6,6,0,0,0,5)]);
for(let i=0;i<4;i++){const g=new T.Group(),a=new T.Mesh(ferryG,stoneMat);a.castShadow=true;g.add(a,new T.Mesh(ferryL,bulbMat));scene.add(g);const o=i*430,s=i%2?1:-1;
 anim.push(t=>{const L=1700,z=((t*5+o)%L)-L/2;g.position.set((sx0+sx1)/2+s*17,-2.3+sin(t+i)*.12,z*s);g.rotation.set(sin(t*.8+i)*.012,s>0?0:PI,sin(t*.7+i)*.02)})}
// martılar
{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,.35,1.1,.35,-.1,0,0,-.2, 0,0,.35,0,0,-.2,-1.1,.35,-.1],3));g.computeVertexNormals();const n=26,im=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide}),n);im.frustumCulled=false;scene.add(im);
 anim.push(t=>{for(let i=0;i<n;i++){const a=t*(.12+i%5*.02)+i*1.9,r=18+i*2.2,f=1+sin(t*7+i)*.6;im.setMatrixAt(i,mat4((sx0+sx1)/2+sin(a)*r,16+i%7*2.2+sin(t+i)*1.5,Z(8)+40+cos(a)*r*1.8,a+PI/2,1,f,1))}im.instanceMatrix.needsUpdate=true})}

/* ───────── Kurye ve motoru ───────── */
const bike=new T.Group(), lean=new T.Group();bike.add(lean);scene.add(bike);
const bm=(g,m,p=lean)=>{const x=new T.Mesh(g,m);x.castShadow=true;p.add(x);return x};
const dark='#191b1e',chrome='#a9afb4';
const pg=l=>mergeGeometries(l.map(g=>part(...g)));
const metM=vMat({roughness:.42,metalness:.4}),rimM=vMat({metalness:.7,roughness:.3}),tireM=new T.MeshStandardMaterial({color:0x101113,roughness:.9}),glsM=new T.MeshStandardMaterial({color:0x1a2a33,roughness:.05,metalness:.6,transparent:true,opacity:.55,side:T.DoubleSide}),tailM=new T.MeshBasicMaterial({color:0xff2010});
const bars=(y,z,w=.36)=>[[cyl(.026,.026,w*2,8),dark,0,y,z,0,0,PI/2],[cyl(.045,.045,.14,8),'#000',w,y,z,0,0,PI/2],[cyl(.045,.045,.14,8),'#000',-w,y,z,0,0,PI/2],...[1,-1].flatMap(s=>[[cyl(.012,.012,.26,6),dark,s*.27,y+.12,z,0,0,-s*.3],[box(.17,.1,.03,.01),dark,s*.33,y+.26,z-.01]])];
const fork=(z0,y0,z1,y1,c,t=.035)=>[1,-1].map(s=>[limb([s*.1,y0,z0],[s*.1,y1,z1],t),c]);
const slab=(p,w,x=0,c='#fff')=>[prof(p,w,min(.05,w*.3)),c,x];
/* Her motor: p boya, m mekanik, g cam, h far, l stop, n neon; w tekerler [z,r,kalınlık,tip]; ride sürücü duruşu */
const MODELS=[
()=>({p:[[box(.42,.3,.75,.12),'#fff',0,.72,-.45],[box(.5,.1,.62,.04),'#fff',0,.34,.12],[box(.46,.62,.12,.06),'#fff',0,.68,.5,-.22],[box(.2,.26,.5,.08),'#fff',0,.36,.86],[box(.36,.24,.24,.1),'#fff',0,1.08,.52,-.2],[box(.36,.22,.42,.1),'#fff',0,.56,-.72]],
 m:[[box(.38,.14,.86,.07),dark,0,.92,-.38],[box(.3,.26,.6,.05),dark,0,.42,-.42],...bars(1.2,.46),...fork(.62,.95,.92,.32,chrome),[cyl(.055,.07,.55,10),chrome,-.24,.36,-.62,PI/2-.15]],
 h:[[sph(.09,12,8),'#fff4dc',0,1.06,.65]],l:[0,.74,-.95,.26],w:[[.95,.3,.08],[-.62,.3,.08]],ride:[0,0]}),
()=>({p:[slab([[-1.12,.98],[-.95,.62],[-.25,.45],[.05,.5],[-.05,.82],[-.5,.92]],.48),slab([[.28,.34],[.72,.42],[1.02,.86],[.98,1.02],[.62,1.26],[.48,1.16],[.42,.6]],.54),slab([[.72,.72],[.95,.74],[1.3,.62],[1.28,.7],[1,.86]],.26),[box(.5,.16,.62,.06),'#fff',0,.4,.16]],
 m:[slab([[-1,1],[-.55,.98],[-.5,.9],[.02,.86],[.02,.92],[-.42,.99],[-.5,1.1],[-.98,1.1]],.4,0,dark),[box(.32,.3,.7,.06),dark,0,.42,-.42],...bars(1.21,.44),...fork(.7,.9,1.04,.34,dark),[cyl(.075,.095,.7,12),'#3a3f44',-.3,.42,-.66,PI/2-.2],[cyl(.06,.06,.06,12),chrome,-.3,.49,-1.02,PI/2-.2],[box(.44,.14,.04,.02),'#0b0f12',0,.98,.99,-.75]],
 g:[[new T.CylinderGeometry(.36,.42,.58,14,1,true,-.85,1.7),'#fff',0,1.42,.42,-.38]],h:[[box(.17,.07,.06,.02),'#fff4dc',.14,.9,1.04,0,.35],[box(.17,.07,.06,.02),'#fff4dc',-.14,.9,1.04,0,-.35]],l:[0,.92,-1.12,.42],w:[[1.06,.33,.09],[-.7,.32,.1]],ride:[0,0]}),
()=>({p:[slab([[-1.12,1.02],[-1.05,.93],[-.3,.78],[.3,.84],[.62,1.02],[.55,1.14],[.25,1.04],[-.35,.96]],.3),slab([[.5,.86],[.78,.92],[.84,1.16],[.6,1.22]],.26),slab([[-.42,.3],[.3,.26],[.46,.5],[.32,.76],[-.3,.7]],.07,.115),slab([[-.42,.3],[.3,.26],[.46,.5],[.32,.76],[-.3,.7]],.07,-.115)],
 m:[slab([[-.95,1.05],[-.35,.98],[.12,1.02],[.1,1.07],[-.35,1.03],[-.95,1.1]],.26,0,dark),[box(.2,.44,.72,.05),'#2a3036',0,.52,-.04],[cyl(.025,.025,.44,8),chrome,0,.38,.14,0,0,PI/2],...bars(1.21,.44),...fork(.66,1.05,1.02,.36,'#d9dcde',.042),[box(.07,.1,.62,.03),'#c9cdd0',.19,.4,-.5],[box(.07,.1,.62,.03),'#c9cdd0',-.19,.4,-.5]],
 h:[[box(.3,.035,.05,.01),'#e8fbff',0,1.1,.86],[box(.035,.16,.05,.01),'#e8fbff',.13,1.02,.85],[box(.035,.16,.05,.01),'#e8fbff',-.13,1.02,.85]],l:[0,1.02,-1.13,.3],
 n:[...[1,-1].flatMap(s=>[[box(.02,.03,.62),'#20ffe0',s*.156,.62,0,-.06],[box(.02,.03,.8),'#20ffe0',s*.155,.9,-.6,.16]])],w:[[1.04,.35,.075,'disc'],[-.72,.35,.1,'disc']],ride:[0,.06]}),
()=>({p:[slab([[-.28,1],[.1,.94],[.5,.78],[.86,.92],[.8,1.12],[.42,1.3],[.05,1.24]],.42),slab([[.7,.98],[.95,1],[1.42,.86],[1.4,.92],[1,1.12],[.75,1.16]],.22),slab([[-1.15,1],[-.35,.86],[-.3,.97],[-1.1,1.06]],.28)],
 m:[slab([[-.95,1.06],[-.35,.96],[-.02,1.02],[-.02,1.1],[-.35,1.04],[-.95,1.13]],.32,0,dark),[box(.34,.34,.46,.04),'#3a3f44',0,.5,.02],[cyl(.15,.15,.42,12),'#565c62',0,.72,.22,.5],...[0,1,2,3].map(i=>[box(.36,.02,.36),'#8a9096',0,.6+i*.07,.17+i*.035,.5]),[box(.4,.16,.5,.05),chrome,0,.28,.1],...bars(1.24,.42,.42),...fork(.62,1.15,1.14,.4,'#c9962e',.045),
  ...[1,-1].flatMap(s=>[[box(.1,.16,.2,.04),dark,s*.46,1.24,.52],[limb([s*.3,.95,.62],[s*.38,.6,.45],.02),chrome],[limb([s*.38,.6,.45],[s*.26,.32,.2],.02),chrome],[box(.2,.4,.52,.03),'#b9bec2',s*.42,.72,-.82],[box(.21,.04,.53),'#6d7378',s*.42,.93,-.82],[box(.06,.1,.72,.03),'#4a5056',s*.17,.44,-.5]]),[cyl(.07,.09,.6,12),'#2b2f33',-.27,.62,-.5,PI/2-.35],[box(.3,.05,.4),dark,0,1.03,-.95]],
 g:[[new T.CylinderGeometry(.3,.36,.5,14,1,true,-.8,1.6),'#fff',0,1.5,.52,-.42]],h:[[cyl(.085,.085,.06,16),'#fff4dc',.1,1.06,.93,PI/2-.3],[cyl(.085,.085,.06,16),'#fff4dc',-.1,1.06,.93,PI/2-.3],[sph(.05,8,6),'#ffe9a8',.36,.66,.52],[sph(.05,8,6),'#ffe9a8',-.36,.66,.52]],l:[0,1.02,-1.18,.24],w:[[1.16,.4,.08,'spoke'],[-.8,.38,.1,'spoke']],ride:[.04,-.04]}),
()=>({p:[slab([[-.36,.36],[.25,.24],[.72,.4],[.88,.74],[1.24,.84],[1.2,.96],[.82,1.14],[.5,1.1],[.42,.84],[-.1,.66]],.4),slab([[-.3,.86],[.08,.8],[.5,.92],[.46,1.1],[.15,1.14],[-.2,1.02]],.36),slab([[-1.24,1.16],[-1.18,1.07],[-.42,.8],[-.32,.92],[-.7,1.02]],.26),slab([[.84,.66],[1.2,.72],[1.36,.58],[1.3,.7],[1.1,.76],[.86,.72]],.18)],
 m:[slab([[-.9,1.1],[-.42,.94],[-.2,.92],[-.2,.99],[-.42,1],[-.88,1.16]],.24,0,dark),[box(.42,.26,.5,.05),'#26292d',0,.42,-.12],...bars(1.05,.44,.33),...fork(.68,1.02,1.03,.32,'#d6a52c',.048),[box(.07,.13,.66,.03),'#9aa0a6',.18,.37,-.5],[box(.07,.13,.66,.03),'#9aa0a6',-.18,.37,-.5],
  ...[1,-1].flatMap(s=>[[cyl(.055,.065,.42,12),'#5b6067',s*.12,.98,-.98,PI/2+.32],[cyl(.04,.04,.03,12),'#050505',s*.12,1.05,-1.19,PI/2+.32],[box(.012,.07,.62),'#fff',s*.207,.6,.3,-.32],[box(.012,.04,.5),dark,s*.207,.48,.24,-.32],[box(.16,.02,.2),dark,s*.26,.8,1.02,0,0,s*.25]])],
 g:[slab([[.44,1.12],[.86,1.1],[.72,1.26],[.52,1.32]],.26)],h:[[box(.13,.045,.06,.015),'#eaf4ff',.11,.9,1.21,0,.4,-.25],[box(.13,.045,.06,.015),'#eaf4ff',-.11,.9,1.21,0,-.4,.25]],l:[0,1.14,-1.25,.2],
 n:[[box(.01,.02,.5),'#ff3a24',.135,.98,-.78,.32],[box(.01,.02,.5),'#ff3a24',-.135,.98,-.78,.32]],w:[[1.05,.33,.085,'sport'],[-.74,.33,.12,'sport']],ride:[.02,.24]})];
const paintOf=c=>new T.MeshPhysicalMaterial({color:c,roughness:.26,metalness:.18,clearcoat:1,clearcoatRoughness:.07});
function bikeModel(k,pm_){const g=new T.Group(),d=MODELS[k]();bm(pg(d.p),pm_,g);bm(pg(d.m),metM,g);if(d.g)bm(pg(d.g),glsM,g).castShadow=false;
 g.add(new T.Mesh(pg(d.h.map(h=>{h=[...h];while(h.length<8)h.push(0);h[8]=5;return h})),bulbMat));const[x,y,z,w]=d.l,t=new T.Mesh(box(w*.72,.055,.04),tailM);t.position.set(x,y,z);g.add(t);
 if(d.n)g.add(new T.Mesh(pg(d.n.map(h=>{h=[...h];while(h.length<8)h.push(0);h[8]=2.2;return h})),new T.MeshBasicMaterial({vertexColors:true})));
 g.wheels=d.w.map(([z,r,th,tp])=>{const q=new T.Group();q.position.set(0,r,z);q.r=r;g.add(q);bm(new T.TorusGeometry(r-th,th,10,26).rotateY(PI/2),tireM,q);const rr_=r-th*1.6,l=[[cyl(.045,.045,.17,10),chrome,0,0,0,0,0,PI/2],[new T.TorusGeometry(rr_,.022,6,24),chrome,0,0,0,0,PI/2]];
  const sp=(n,w2,c)=>{for(let i=0;i<n;i++){const a=i/n*2*PI;l.push([box(w2,rr_,w2*.8),c,0,cos(a)*rr_/2,sin(a)*rr_/2,a])}};
  if(tp==='disc'){l.push([cyl(rr_,rr_,.07,24),'#23292e',0,0,0,0,0,PI/2]);const n=new T.Mesh(part(new T.TorusGeometry(rr_*.86,.012,5,30),'#20ffe0',.045,0,0,0,PI/2,0,2),new T.MeshBasicMaterial({vertexColors:true})),n2=n.clone();n2.position.x=-.09;q.add(n,n2)}
  else if(tp==='spoke')sp(16,.012,chrome);else if(tp==='sport'){sp(5,.045,'#2b2f34');for(const s of[-1,1])l.push([new T.TorusGeometry(rr_*.62,.02,4,24),'#c8ccd0',s*.07,0,0,0,PI/2])}else sp(5,.045,chrome);
  bm(pg(l),rimM,q);return q});g.ride=d.ride;return g}
const paint=paintOf(S.color);let bikeM=null;
const spr={p:0,vp:0,b:0,vb:0,h:0,a:0,pv:0,py:0,cheer:0,idle:0};
function moves(dt,t){if(dt<=0)return;const h=min(dt,.034),ac=clamp((pl.v-spr.pv)/dt,-28,22);spr.pv=pl.v;spr.a+=(ac-spr.a)*min(1,h*9);const v=abs(pl.v);
  const want=clamp(-spr.a*.011,-.2,.26)*-1+v*.0035;spr.vp+=((want-spr.p)*130-spr.vp*13)*h;spr.p+=spr.vp*h;                                    // frende öne, gazda geriye
  const dy=pl.y-spr.py;spr.py=pl.y;if(playing)spr.vb-=clamp(dy,-.3,.3)*9;spr.vb+=(-spr.b*210-spr.vb*15)*h;spr.b=clamp(spr.b+spr.vb*h,-.09,.07);   // kaldırımda dizler çalışır
  const stop=v<.7&&!gal;spr.idle=stop?spr.idle+h:0;spr.cheer=max(0,spr.cheer-h);
  const G=n=>rider.getObjectByName(n);G('stand').visible=stop;G('legR').visible=!stop;G('cheer').visible=spr.cheer>0;G('armR').visible=!(spr.cheer>0);
  const look=stop?sin(spr.idle*.7)*.55*ss(1,2.5,spr.idle):-pl.st*.62;spr.h+=(look-spr.h)*min(1,h*7);head.rotation.y=spr.h;head.rotation.z=pl.ln*-.45;
  const[y,rx]=bikeM.ride,q=rx+spr.p;rider.rotation.x=q;rider.position.set(-pl.ln*.09,y+.95-.95*cos(q)-.3*sin(q)+spr.b*.7,-.3-.95*sin(q)+.3*cos(q));rider.rotation.z=pl.ln*.34;head.rotation.x=-q*.85;
  lean.position.y=sin(t*31)*.005*min(1,v/6+.4)+spr.b*.35;lean.rotation.x=clamp(-spr.a*.0016,-.03,.03);lean.rotation.z=pl.ln+(stop?-.055:0)}
function pose(rider,head,[y,rx]){rider.rotation.x=rx;rider.position.set(0,y+.95-.95*cos(rx)-.3*sin(rx),-.3-.95*sin(rx)+.3*cos(rx));head.rotation.x=-rx*.8}
function setBike(k){if(bikeM)lean.remove(bikeM);bikeM=bikeModel(k,paint);lean.add(bikeM);pose(rider,head,bikeM.ride)}
// kurye çantası: firma adı arkada, yanlarda ve kapakta
const bag=new T.Group();lean.add(bag);
function bagTex(f,w,h,logo){const c=document.createElement('canvas');c.width=512;c.height=round(512*h/w);const g=c.getContext('2d'),H=c.height;g.fillStyle=f.b;g.fillRect(0,0,512,H);
  const ln=f.n.toLocaleUpperCase('tr-TR').split(' ');let fs=ln.length>1?H*.36:H*.56;g.textAlign='center';g.textBaseline='middle';g.fillStyle=f.f;const st=n=>g.font=`800 ${n}px "Barlow Condensed","Arial Narrow",sans-serif`;st(fs);const mw=max(...ln.map(l=>g.measureText(l).width));if(mw>456)fs*=456/mw;
  if(logo){const y0=H*.45-(ln.length-1)*fs*.46;ln.forEach((l,i)=>{st(fs);g.fillText(l,256,y0+i*fs*.92)});st(H*.105);g.globalAlpha=.85;g.fillText('KAPINA GELDİK',256,H*.82);g.globalAlpha=1;g.fillRect(28,H*.92,456,H*.035)}
  else{const y0=H*.5-(ln.length-1)*fs*.46+fs*.04;ln.forEach((l,i)=>{st(fs);g.fillText(l,256,y0+i*fs*.92)})}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const jkM=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
function setFirm(k){bag.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}});bag.clear();jkM.color.set(FIRMS[k].j);buildBag(bag,k)}
function buildBag(bag,k){const f=FIRMS[k];
  const W=.66,H=.56,D=.56,y=1.325,z=-.95,dk=C(f.b).multiplyScalar(f.b==='#15171a'?2.6:.62),ds='#'+dk.getHexString(),L=[[box(W,H,D,.06),f.b,0,y,z],[box(W+.035,.1,D+.035,.04),ds,0,y+H/2-.02,z],[box(W+.02,.09,D+.02,.03),'#17191c',0,y-H/2+.02,z],[box(.34,.05,.05,.02),'#17191c',0,y+H/2+.06,z],[box(W-.1,.05,.5),'#17191c',0,y-H/2-.04,z+.05],
  ...[1,-1].flatMap(s=>[[box(.045,H+.06,.02,.008),'#101214',s*W*.3,y+.01,z+D/2+.012],[box(.012,.05,D-.12),'#dfe6e6',s*(W/2+.008),y-H*.33,z,0,0,0,1.5],[box(.05,.035,.03),'#b9bec2',s*W*.3,y+H/2-.09,z-D/2-.016],[box(.035,.13,.02,.006),'#101214',s*W*.3,y+H/2-.04,z-D/2-.012]]),[box(W-.16,.028,.012),'#dfe6e6',0,y-H*.4,z-D/2-.008,0,0,0,1.6]];
  for(const s of[1,-1])for(const q of[1,-1])L.push([box(.05,H-.1,.05,.02),ds,s*(W/2-.012),y,z+q*(D/2-.012)]);
  bm(pg(L),vMat({roughness:.55}),bag);
  const pl_=(w,h,x,yy,zz,ry,rx,logo)=>{const t=bagTex(f,w,h,logo),m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.1,roughness:.5,polygonOffset:true,polygonOffsetFactor:-1}));m.position.set(x,yy,zz);m.rotation.set(rx,ry,0,'YXZ');bag.add(m);return m};
  bag.txt=[pl_(W-.1,H-.19,0,y-.005,z-D/2-.004,PI,0,1),pl_(D-.1,H-.19,W/2+.004,y-.005,z,PI/2,0,1),pl_(D-.1,H-.19,-W/2-.004,y-.005,z,-PI/2,0,1),pl_(W-.12,.34,0,y+H/2+.034,z-.16,PI,-PI/2,0)]}
/*firma*/
// sürücü
const limb=(a,b,r)=>{const A=new T.Vector3(...a),B2=new T.Vector3(...b),d=B2.clone().sub(A),g=cap(r,d.length());g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));const m=A.add(B2).multiplyScalar(.5);g.translate(m.x,m.y,m.z);return g};
const rider=new T.Group();lean.add(rider);
const jk='#jk',pn='#23303d';
const cloth=(o={})=>{const m=vMat({roughness:.82,...o});return inject(m,{vh:'varying vec3 vO;\n',v:'vO=position;',fh:'varying vec3 vO;',
 color:'float f1=vn(vO.xy*vec2(9.,26.)+vO.z*17.),f2=vn(vO.zy*vec2(40.,55.)+vO.x*31.),wv=vn(vO.xy*340.+vO.z*290.);diffuseColor.rgb*=.8+.26*f1+.1*f2+.08*wv;',
 norm:'{float h_=f1*.013+f2*.004;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt_=dot(dx,r1);normal=normalize(abs(dt_)*normal-sign(dt_)*(dFdx(h_)*r1+dFdy(h_)*r2));}'})};
const clothM=cloth(),fold=(x,y,z,w,h,d,rx=.16)=>[sph(.2,14,9).scale(w,h,d),jk,x,y,z,rx];
const legs=(sd,st)=>{const x=sd*.12,K=st?[sd*.3,.62,-.02]:[sd*.215,.93,.13],F=st?[sd*.42,.1,-.1]:[sd*.18,.52,.12];return[
 [limb([x,1.03,-.33],K,.1),pn],[limb(K,F,.076),pn],[box(.15,.17,.09,.035),'#14181d',K[0],K[1]+.005,K[2]+.05,st?.3:-.35],[box(.09,.025,.02),'#dfe6e6',K[0],K[1]-.05,K[2]+.1,0,0,0,1.4],[box(.03,.14,.13,.012),'#1b2430',(x+K[0])/2+sd*.1,(1.03+K[1])/2-.01,(K[2]-.33)/2],
 [cyl(.088,.095,.15,10),'#1a1d21',F[0],F[1]+.01,F[2]-.005],[box(.125,.1,.29,.045),'#22262b',F[0],F[1]-.09,F[2]+.065],[box(.135,.035,.31,.012),'#d9d4c8',F[0],F[1]-.145,F[2]+.065],[box(.1,.02,.05),'#e8402a',F[0],F[1]-.035,F[2]+.12]]};
const arm=(sd)=>{const S_=[sd*.235,1.5,-.27],E=[sd*.385,1.27,-.03],H_=[sd*.345,1.225,.34];return[[sph(.105,12,8),jk,S_[0],S_[1]-.01,S_[2]],[limb(S_,E,.08),jk],[sph(.084,10,8),jk,...E],[limb(E,H_,.066),jk],[cyl(.074,.07,.035,12),'#dfe6e6',(E[0]*.35+H_[0]*.65),(E[1]*.35+H_[1]*.65),(E[2]*.35+H_[2]*.65),PI/2+.1,0,0,1.5],[cyl(.066,.06,.09,12),dark,H_[0],H_[1]+.002,H_[2]+.015,PI/2+.1],
 [box(.1,.05,.095,.02),'#1d2125',H_[0],H_[1]+.02,H_[2]+.085,.25],...[0,1,2,3].flatMap(i=>{const X_=H_[0]-.038+i*.025;return[[limb([X_,H_[1]+.03,H_[2]+.115],[X_,H_[1]+.012,H_[2]+.165],.0125),'#1d2125'],[limb([X_,H_[1]+.012,H_[2]+.165],[X_,H_[1]-.032,H_[2]+.15],.012),'#2a2f34']]}),[limb([H_[0]-sd*.045,H_[1],H_[2]+.08],[H_[0]-sd*.055,H_[1]-.03,H_[2]+.13],.014),'#1d2125']]};
const split=(L,g)=>{const a=L.filter(q=>q[1]!==jk),b=L.filter(q=>q[1]===jk);if(a.length)bm(pg(a),clothM,g);if(b.length)bm(pg(b.map(q=>[q[0],'#fff',...q.slice(2)])),jkM,g)};
const grp=n=>{const g=new T.Group();g.name=n;rider.add(g);return g};
{// gövde: dikişli mont, yaka, yansıtıcı şeritler, sırt askıları
 split([fold(0,1.06,-.35,1.02,.42,.82),fold(0,1.17,-.335,1.08,.46,.88),fold(0,1.29,-.315,1.12,.48,.9),fold(0,1.41,-.29,1.14,.5,.88),fold(0,1.51,-.265,1.08,.46,.8),[cyl(.095,.12,.1,14),jk,0,1.595,-.24,.2],
  [cyl(.215,.215,.045,18,true).scale(1.03,1,.82),'#dfe6e6',0,1.235,-.325,.16,0,0,1.5],[cyl(.2,.205,.075,16).scale(1.02,1,.82),dark,0,.995,-.355,.16],[cyl(.078,.085,.09,12),'#1b1f24',0,1.665,-.225],
  ...[1,-1].flatMap(s=>[[limb([s*.13,1.63,-.3],[s*.15,1.36,-.1],.022),'#15181b'],[box(.05,.3,.03,.01),'#15181b',s*.13,1.45,-.475,.16],[box(.052,.03,.034),'#dfe6e6',s*.13,1.5,-.482,.16,0,0,1.5]]),[box(.012,.4,.012),'#15181b',0,1.3,-.145,.2]],rider);
 split(legs(-1),rider);split(legs(1),grp('legR'));split(legs(1,1),grp('stand'));split(arm(-1),rider);split(arm(1),grp('armR'));
 split([[sph(.105,12,8),jk,.235,1.5,-.27],[limb([.235,1.5,-.27],[.46,1.62,-.22],.08),jk],[sph(.084,10,8),jk,.46,1.62,-.22],[limb([.46,1.62,-.22],[.5,1.95,-.16],.066),jk],[cyl(.074,.07,.035,12),'#dfe6e6',.49,1.86,-.175,0,0,0,1.5],[cyl(.066,.06,.09,12),dark,.505,1.97,-.158],[box(.1,.11,.09,.035),'#1d2125',.51,2.06,-.15],[limb([.47,2.05,-.14],[.45,2.14,-.13],.017),'#1d2125']],grp('cheer'));
 rider.getObjectByName('stand').visible=rider.getObjectByName('cheer').visible=false}
const head=new T.Group();head.name='head';head.position.set(0,1.79,-.2);rider.add(head);
{const sh=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.28,clearcoat:1,clearcoatRoughness:.08}),L=[[new T.SphereGeometry(.172,24,18).scale(1,1.06,1.12),'#fbf9f3'],[box(.055,.03,.33,.012),'#e8402a',0,.176,-.02],[box(.022,.034,.3,.008),'#17191c',.052,.17,-.02],[box(.022,.034,.3,.008),'#17191c',-.052,.17,-.02],
  [box(.2,.075,.1,.035),'#fbf9f3',0,-.115,.135,.25],[box(.1,.022,.03,.008),'#17191c',0,-.105,.19,.25],[box(.17,.03,.09,.012),'#e8402a',0,.1,-.185,-.55],[cyl(.172,.165,.03,22,true).scale(1,1,1.1),'#17191c',0,-.13,0],...[1,-1].flatMap(s=>[[cyl(.045,.045,.02,14),'#17191c',s*.17,-.005,.03,0,0,PI/2],[box(.02,.02,.07,.006),'#17191c',s*.075,.135,.13,.5],[box(.012,.05,.09),'#e8402a',s*.168,-.06,-.07]])];
 bm(pg(L),sh,head);bm(new T.SphereGeometry(.18,24,12,PI*.08,PI*.84,1.08,.72).scale(1,1.02,1.13),new T.MeshPhysicalMaterial({color:0x1a0d06,roughness:.04,metalness:1,clearcoat:1,side:T.DoubleSide,emissive:0xff6a1e,emissiveIntensity:.05}),head)}
// cep telefonu tutacağı: gidonda haritalı ekran
{const c=document.createElement('canvas');c.width=64;c.height=112;const g=c.getContext('2d');g.fillStyle='#0d2a33';g.fillRect(0,0,64,112);g.strokeStyle='#3f6b74';g.lineWidth=5;for(const y of[22,52,86]){g.beginPath();g.moveTo(0,y);g.lineTo(64,y+6);g.stroke()}g.beginPath();g.moveTo(22,0);g.lineTo(26,112);g.stroke();g.strokeStyle='#ffb21a';g.lineWidth=8;g.beginPath();g.moveTo(25,112);g.lineTo(25,54);g.lineTo(64,58);g.stroke();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
 const ph=new T.Mesh(box(.085,.15,.014,.006),stoneMat.clone());ph.material.vertexColors=false;ph.material.color.set(0x111315);ph.position.set(.12,1.33,.5);ph.rotation.x=-.75;const sc=new T.Mesh(new T.PlaneGeometry(.074,.136),new T.MeshBasicMaterial({map:t,toneMapped:false}));sc.position.z=-.009;sc.rotation.y=PI;ph.add(sc);lean.add(ph)}
Object.assign(jkM,{onBeforeCompile:clothM.onBeforeCompile,customProgramCacheKey:clothM.customProgramCacheKey});setFirm(S.firm??0);setBike(S.bike);
const spot=new T.SpotLight(0xffe2b0,0,60,.5,.7,1.2);spot.position.set(0,1.3,.8);spot.target.position.set(0,-.4,14);bike.add(spot,spot.target);
const beam=new T.Mesh(plane(9,20),addMat({color:0xffd9a0,opacity:0}));beam.position.set(0,.08,11);bike.add(beam);

// galeri: sahnede seçili motor, yanlarda diğerleri
const GAL=places.find(p=>p.k==='bike'),gx=GAL.x,gz=GAL.z-15,podium=new T.Group();podium.position.set(gx,.8,gz);scene.add(podium);
const showB=[1,2,3,4].map((k,i)=>{const g=bikeModel(k,paintOf(BIKES[k].color));g.position.set(gx+[-11.5,-7,7,11.5][i],.38,GAL.z-17.9);g.rotation.y=[.5,.3,-.3,-.5][i];scene.add(g);return g});
let podK=-1;function setPod(k){if(podK===k)return;podK=k;podium.clear();const g=bikeModel(k,paintOf(k===S.bike?S.color:BIKES[k].color));podium.add(g)}setPod(4);

/* ───────── İşaretler ───────── */
const YEL=C('#ffc21a'),TUR=C('#00d5bd'),COR=C('#ff4a30'),WHI=C('#f4f1ea');
function beacon(col){const g=new T.Group(),u={c:{value:col.clone()},uT:U.t,near:{value:1}};
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:u,vertexShader:`varying vec2 vU;varying float vZ;void main(){vU=uv;vec4 q=modelViewMatrix*vec4(position,1.);vZ=-q.z;gl_Position=projectionMatrix*q;}`,fragmentShader:`varying vec2 vU;varying float vZ;uniform vec3 c;uniform float uT,near;void main(){float y=clamp(1.-vU.y,0.,1.);float a=y*y*.6*(.8+.2*sin(vU.y*50.-uT*5.));
 a*=near*smoothstep(7.,18.,vZ);if(a<.004)discard;gl_FragColor=vec4(c*1.5,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 // near: 1 uzakta, 0 oyuncu yanındayken; o zaman yalnız yerdeki halka kalır
 g.fade=()=>{const d=hypot(g.position.x-pl.x,g.position.z-pl.z);u.near.value=ss(9,26,d);g.children[0].visible=d>9;g.gem.visible=d>5.5||!playing};
 g.add(new T.Mesh(cyl(4,4,26,36,true),m));g.children[0].position.y=13;
 const bmt=new T.MeshBasicMaterial({color:col.clone().multiplyScalar(1.6)});const ring=new T.Mesh(new T.TorusGeometry(4,.13,8,48).rotateX(PI/2),bmt);ring.position.y=.2;
 const gem=new T.Mesh(new T.OctahedronGeometry(.75).scale(1,1.45,1),new T.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.7,roughness:.3,flatShading:true}));gem.position.y=5;g.add(ring,gem);
 g.setColor=c=>{u.c.value.copy(c);bmt.color.copy(c).multiplyScalar(1.6);gem.material.color.copy(c);gem.material.emissive.copy(c)};g.gem=gem;scene.add(g);g.visible=false;return g}
const mark=beacon(YEL);
// yoldaki rota şeridi: sürüş şeridinde akan oklar
const RB=70,ribR=[];let ribG,ribK=0;for(let q=0;q<4;q++){ribG=new T.BufferGeometry();ribR.push(ribG);const ix=[];for(let i=0;i<RB-1;i++)ix.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);ribG.setAttribute('position',new T.BufferAttribute(new Float32Array(RB*6),3));ribG.setAttribute('rs',new T.BufferAttribute(new Float32Array(RB*4),2));ribG.setIndex(ix)}
const rib=new T.Mesh(ribG,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,uniforms:{uT:U.t,uN:U.lit},
 vertexShader:`attribute vec2 rs;varying vec2 vR;void main(){vR=rs;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 vR;uniform float uT,uN;void main(){float e=abs(vR.x);float c=fract((vR.y+e*1.5)/4.5-uT*1.3);float fw=fwidth(vR.y)/4.5;float ar=smoothstep(.0,.06+fw,c)*(1.-smoothstep(.42-fw,.5+fw,c));ar=mix(ar,.45,smoothstep(.2,.6,fw));
  float ed=smoothstep(.86,.92,e);vec3 col=mix(vec3(1.,.5,.0),vec3(1.,.8,.12),max(ar,ed));float a=mix(.55,.97,max(ar,ed))*smoothstep(2.,7.,vR.y)*(1.-smoothstep(120.,190.,vR.y));gl_FragColor=vec4(col*mix(1.5,1.05,uN),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`}));rib.frustumCulled=false;rib.visible=false;rib.renderOrder=1;scene.add(rib);
function laneLine(){       // yol ortası noktalarını sağ şeride kaydır, köşeleri yuvarla
  const p=rt.pts,q=[[pl.x,pl.z]],dir=i=>{const x=p[i+1][0]-p[i][0],z=p[i+1][1]-p[i][1],l=hypot(x,z)||1;return[x/l,z/l]};
  for(let i=1;i<p.length-1;i++){const[ax,az]=dir(i-1),[bx,bz]=dir(i),d=ax*bx+az*bz,O=LANE,A=[p[i][0]-az*O,p[i][1]+ax*O],B=[p[i][0]-bz*O,p[i][1]+bx*O];
    if(i===1&&hypot(p[1][0]-pl.x,p[1][1]-pl.z)<9){q.push(B);continue}
    if(d<-.7){q.push([A[0]+ax*4,A[1]+az*4],[B[0]+ax*4,B[1]+az*4])}else if(d>.7)q.push(B);else q.push([p[i][0]-az*O-bz*O,p[i][1]+ax*O+bx*O])}
  // hedefe son metrelerde yanaş, park şeridindeysen önce şeride çık: ok park etmiş arabaların içinden geçmesin
  const t=p[p.length-1],lp=(a,b,off)=>{const v=abs(b[1]-a[1])>abs(b[0]-a[0]),sg=v?sign(b[1]-a[1]):sign(b[0]-a[0]),c=v?round(t[0]/P)*P:round(t[1]/P)*P;return v?[c-sg*LANE,t[1]-sg*off]:[t[0]-sg*off,c+sg*LANE]};
  {const a=q[q.length-1],cx=abs(t[0]-round(t[0]/P)*P),cz=abs(t[1]-round(t[1]/P)*P);if(min(cx,cz)<RW&&hypot(t[0]-a[0],t[1]-a[1])>15)q.push(lp(a,t,9));q.push(t)}
  {const a=q[0],b=q[1],v=abs(b[1]-a[1])>abs(b[0]-a[0]),off=v?abs(b[0]-a[0]):abs(b[1]-a[1]),L=hypot(a[0]-b[0],a[1]-b[1]);if(L>16&&off>1&&off<9)q.splice(1,0,v?[b[0],a[1]+sign(b[1]-a[1])*8]:[a[0]+sign(b[0]-a[0])*8,b[1]])}
  const o=[q[0]];
  for(let i=1;i<q.length-1;i++){const a=q[i-1],b=q[i],c=q[i+1],l1=hypot(a[0]-b[0],a[1]-b[1]),l2=hypot(c[0]-b[0],c[1]-b[1]);if(l1<.2||l2<.2)continue;const k1=min(6,l1*.48)/l1,k2=min(6,l2*.48)/l2,s_=[lerp(b[0],a[0],k1),lerp(b[1],a[1],k1)],e=[lerp(b[0],c[0],k2),lerp(b[1],c[1],k2)];for(let n=0;n<=5;n++){const u=n/5,w=1-u;o.push([w*w*s_[0]+2*w*u*b[0]+u*u*e[0],w*w*s_[1]+2*w*u*b[1]+u*u*e[1]])}}
  o.push(q[q.length-1]);return o}
function drawRib(){ribG=rib.geometry=ribR[ribK++%4];const o=laneLine(),P_=ribG.attributes.position,Q_=ribG.attributes.rs;let i=0,acc=0,n=0,st=2.7;for(let s_=0;n<RB;s_+=st){while(i<o.length-2&&acc+hypot(o[i+1][0]-o[i][0],o[i+1][1]-o[i][1])<s_){acc+=hypot(o[i+1][0]-o[i][0],o[i+1][1]-o[i][1]);i++}
   const L=hypot(o[i+1][0]-o[i][0],o[i+1][1]-o[i][1])||1,u=min(1,(s_-acc)/L),x=lerp(o[i][0],o[i+1][0],u),z=lerp(o[i][1],o[i+1][1],u),dx=(o[i+1][0]-o[i][0])/L,dz=(o[i+1][1]-o[i][1])/L,W=1.05,y=groundY(x,z)+.09;
   P_.setXYZ(n*2,x-dz*W,max(y,groundY(x-dz*W,z+dx*W)+.05),z+dx*W);P_.setXYZ(n*2+1,x+dz*W,max(y,groundY(x+dz*W,z-dx*W)+.05),z-dx*W);Q_.setXY(n*2,1,s_);Q_.setXY(n*2+1,-1,s_);n++;if(u>=1)break}
  ribG.setDrawRange(0,max(0,n-1)*6);P_.needsUpdate=Q_.needsUpdate=true}
// dönüş noktasında havada duran büyük ok
const turnA=(()=>{const g=new T.Group(),m=new T.MeshStandardMaterial({color:0xffc21a,emissive:0xffa800,emissiveIntensity:.75,roughness:.35}),mk=pts=>{const s_=new T.Shape(pts.map(a=>new T.Vector2(...a)));const e=new T.ExtrudeGeometry(s_,{depth:.3,bevelSize:.08,bevelThickness:.08,bevelSegments:2});e.translate(0,0,-.15);const x=new T.Mesh(e,m);g.add(x);return x};
 g.l=mk([[2.3,-1.7],[2.3,.75],[-.4,.75],[-.4,1.7],[-2.5,.1],[-.4,-1.5],[-.4,-.55],[1.05,-.55],[1.05,-1.7]].map(([x,y])=>[-x,y]));g.r=mk([[2.3,-1.7],[2.3,.75],[-.4,.75],[-.4,1.7],[-2.5,.1],[-.4,-1.5],[-.4,-.55],[1.05,-.55],[1.05,-1.7]].reverse());
 const u=[];for(let i=0;i<=14;i++){const a=PI*i/14;u.push([-cos(a)*1.9,.3+sin(a)*1.9])}const v=[];for(let i=14;i>=0;i--){const a=PI*i/14;v.push([-cos(a)*.75,.3+sin(a)*.75])}g.u=mk([[-1.9,-2],...u,[1.9,-.4],[2.7,-.4],[1.32,-2.2],[-.05,-.4],[.75,-.4],...v,[-.75,-2]].map(([x,y])=>[-x,y]).reverse());g.u.scale.x=-1;g.visible=false;scene.add(g);return g})();

const uArr=(()=>{const h=new T.Shape();h.moveTo(-2.5,-3.4);h.lineTo(-2.5,1);h.absarc(0,1,2.5,PI,0,true);h.lineTo(2.5,-1.4);h.lineTo(3.5,-1.4);h.lineTo(1.9,-3.7);h.lineTo(.3,-1.4);h.lineTo(1.3,-1.4);h.lineTo(1.3,1);h.absarc(0,1,1.3,0,PI,false);h.lineTo(-1.3,-3.4);h.closePath();
 const g=new T.ShapeGeometry(h,20).rotateX(PI/2),m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xff4a30,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));m.visible=false;scene.add(m);return m})();

/* ───────── İnsanlar ───────── */
// ── Günün yoğunluğu: [saat, araç oranı, yaya oranı]. 12-18 arası zirve, gece sakin
const CROWD=[[0,.16,.06],[5,.12,.04],[6.5,.35,.22],[8,.68,.55],[10,.55,.6],[11.5,.75,.8],[12,1,1],[18,1,1],[19.5,.7,.75],[21,.45,.4],[22.5,.26,.16],[24,.16,.06]];
function crowd(h,k){let i=0;while(i<CROWD.length-2&&h>=CROWD[i+1][0])i++;const a=CROWD[i],b=CROWD[i+1];return lerp(a[k],b[k],clamp((h-a[0])/(b[0]-a[0]),0,1))}
const lowQ=()=>Q<1?.6:1, carN=()=>round(TOT*crowd(hour,1)*lowQ()), pedN=()=>round((NP-RESV)*crowd(hour,2)*lowQ()*(1-.55*wet));   // yağmurda sokak boşalır
const NP=130;const shirtG=mergeGeometries([part(new T.CapsuleGeometry(.19,.4,LITE?2:4,LITE?7:10).scale(1.1,1,.75),'#fff',0,1.17),part(limb([.25,1.42,0],[.3,.9,.05],.06),'#fff'),part(limb([-.25,1.42,0],[-.3,.9,.05],.06),'#fff')]);
const skinG=mergeGeometries([part(sph(.135,12,10),'#c99572',0,1.7),part(new T.SphereGeometry(.15,12,8,0,2*PI,0,1.7),'#2a1d16',0,1.73,-.02),part(sph(.06,6,6),'#c99572',.31,.84,.06),part(sph(.06,6,6),'#c99572',-.31,.84,.06)]);
const legG=mergeGeometries([part(cap(.085,.6),'#fff',0,-.4),part(box(.12,.08,.26),'#333',0,-.8,.05)]);
const pMat=vMat({roughness:.85}),ped={s:new T.InstancedMesh(shirtG,pMat,NP),k:new T.InstancedMesh(skinG,pMat,NP),l:new T.InstancedMesh(legG,pMat,NP*2)};
for(const m of Object.values(ped)){m.frustumCulled=false;m.castShadow=!LITE||m!==ped.k;scene.add(m)}
const people=[];for(let i=0;i<NP;i++){people.push({cell:null,s:0,v:rr(.9,1.6)*(i%2?1:-1),ph:Math.random()*9,ox:0,oz:0});const c=C(pick(['#c0392b','#e6e0d2','#27406b','#d98e04','#3b6e47','#6b4a7a','#17191c','#7fb0c4','#d8879a']));people[i].c=c;ped.s.setColorAt(i,c);const p=C(pick(['#22262c','#2f4260','#6a5a48','#3a3a3a']));people[i].p=p;ped.l.setColorAt(i*2,p);ped.l.setColorAt(i*2+1,p)}
const pedSlot=[];
const RESV=9;   // ilk kişiler: müşteri + sokak görevlileri
function putPed(i,x,y,z,a,sw,sc=1){const m=mat4(x,y,z,a,sc,sc,sc);ped.s.setMatrixAt(i,m);ped.k.setMatrixAt(i,m);for(const s of[0,1]){const q=new T.Quaternion().setFromEuler(new T.Euler(sin(sw+s*PI)*(sw?.55:0),0,0));ped.l.setMatrixAt(i*2+s,m.clone().multiply(M().compose(new T.Vector3(s?.1:-.1,.86,0),q,new T.Vector3(1,1,1))))}}

/* ───────── Trafik ───────── */
const NC=[29,13,8,24,18],TOT=92,cars=[];
const cm=[sedanG,vanG,busG,suvG,hatchG].map((g,i)=>{const a=new T.InstancedMesh(g,carMat,NC[i]),b=new T.InstancedMesh([lights(.58,2.24,-2.31,.7,.86),lights(.62,2.53,-2.6,.86,1.05,.3),lights(.9,5.2,-5.2,.85,1,.05),lights(.64,2.16,-2.21,.86,1),lights(.56,1.88,-1.93,.72,.9)][i],carLight,NC[i]);a.castShadow=true;a.frustumCulled=b.frustumCulled=false;scene.add(a,b);return[a,b]});
const cBeam=new T.InstancedMesh(plane(6,13).translate(0,.07,8.5),addMat({color:0xffe0b0}),TOT);cBeam.frustumCulled=false;scene.add(cBeam);
{let k=0;NC.forEach((n,t)=>{for(let i=0;i<n;i++){cars.push({t,i,k:k++,L:[2.35,2.6,5.2,2.27,1.97][t],on:false,v:0,x:0,z:0,a:0,wait:0,vm:rr(8.5,12.5)-(t==2?2:0)});const col=t===2?C(i%2?'#e8402a':'#1f6f8b'):Math.random()<.2&&!t?C('#ffb800'):pick(CARCOL);cars[cars.length-1].col=col;cm[t][0].setColorAt(i,col);cm[t][0].slot=[]}})}
const LANE=2.05,SD=12.8;
const phase=(i,j,t)=>{const p=(t+((i*7+j*11)%5)*3.2)%18;return p<7?[2,0]:p<9?[1,0]:p<16?[0,2]:[0,1]};   // [x yönü, z yönü]: 2 yeşil 1 sarı 0 kırmızı
const isLit=(i,j)=>i!==10;
function lanePt(i,j,d,s){const[dx,dz]=DIR[d];return[X(i)+dx*s-dz*LANE,Z(j)+dz*s+dx*LANE]}
const FAR=()=>lerp(290,215,ss(.6,1,crowd(hour,1)));   // zirvede araçlar yakın çevrede toplanır
cars.map(c=>[Math.random(),c]).sort((a,b)=>a[0]-b[0]).forEach(([,c],i)=>c.o=i);   // hangi araçlar önce azalır: türler karışık
function spawnCar(c,first){if(c.o>=carN()){c.on=false;return}for(let n=0;n<14;n++){const i=clamp(round(pl.x/P+NX/2+rr(-4,4)),0,NX),j=clamp(round(pl.z/P+NZ/2+rr(-4,4)),0,NZ),d=floor(Math.random()*4);if(!edgeOK(i,j,d))continue;const s=rr(SD+3,P-SD-3),[x,z]=lanePt(i,j,d,s),D=hypot(x-pl.x,z-pl.z);if(D<(first?26:130)||D>FAR()||cars.some(o=>o!==c&&o.on&&hypot(o.x-x,o.z-z)<11))continue;Object.assign(c,{on:true,i,j,d,s,cv:null,x,z,a:DIR[d][2],v:c.vm*.7,wait:0});return}c.on=false}
function stepCar(c,dt,t){
  if(c.on&&c.o>=carN()){const dx=c.x-pl.x,dz=c.z-pl.z,D=hypot(dx,dz);if(D>150||D>45&&dx*sin(pl.a)+dz*cos(pl.a)<-20){c.on=false;return}}   // fazla araç gözden uzakta çekilir
  if(!c.on||hypot(c.x-pl.x,c.z-pl.z)>FAR()+25){spawnCar(c);if(!c.on)return}
  let tv=c.vm;const fx=sin(c.a),fz=cos(c.a);
  const look=c.L+3+c.v*.75;
  if(c.wait<5)for(const o of cars){if(o===c||!o.on)continue;const dx=o.x-c.x,dz=o.z-c.z;if(abs(dx)+abs(dz)>30)continue;const f=dx*fx+dz*fz;if(f<=0||f>look+o.L)continue;if(abs(dx*fz-dz*fx)>1.7||cos(o.a-c.a)<-.4)continue;tv=min(tv,max(0,(f-c.L-o.L-1.6)*1.3))}
  {const dx=pl.x-c.x,dz=pl.z-c.z,f=dx*fx+dz*fz,gap=cos(pl.a-c.a)>-.4?9:2.2;   // karşıdan gelmiyorsa kameranın da arkasında dur
    if(f>0&&f<look+gap+2&&abs(dx*fz-dz*fx)<1.7)tv=min(tv,max(0,(f-c.L-gap)*1.3))}
  if(!c.cv&&isLit(c.i+DIR[c.d][0],c.j+DIR[c.d][1])){const rem=P-SD-c.s-c.L+1.5,ph=phase(c.i+DIR[c.d][0],c.j+DIR[c.d][1],t)[c.d%2];if(ph<2&&rem>-1&&rem<22&&!(ph===1&&rem<5&&c.v>5))tv=min(tv,max(0,rem*.9-.2)),c.wait=min(c.wait,1)}
  c.v+=clamp(tv-c.v,-15*dt,4.5*dt);c.wait=c.v<.3?c.wait+dt:c.wait>5?c.wait+dt:0;if(c.wait>8)c.wait=0;
  c.br=tv<c.v-.5;
  c.s+=c.v*dt;
  if(!c.cv){if(c.s>=P-SD){const i=c.i+DIR[c.d][0],j=c.j+DIR[c.d][1];const o=[c.d,c.d,(c.d+1)%4,(c.d+3)%4].filter(d=>edgeOK(i,j,d));const nd=i===10?c.d:o.length?pick(o):(c.d+2)%4;
      const a=lanePt(c.i,c.j,c.d,P-SD),b=lanePt(i,j,nd,SD);const m=nd===c.d||(nd+2)%4===c.d?[(a[0]+b[0])/2,(a[1]+b[1])/2]:c.d%2?[a[0],b[1]]:[b[0],a[1]];
      c.cv={a,b,m,L:hypot(m[0]-a[0],m[1]-a[1])*.86+hypot(b[0]-m[0],b[1]-m[1])*.86,u:0};c.i=i;c.j=j;c.d=nd;c.s=SD;if((c.d+2)%4===nd)c.on=true}
    else[c.x,c.z]=lanePt(c.i,c.j,c.d,c.s);c.ta=DIR[c.d][2];}
  if(c.cv){const q=c.cv;q.u+=c.v*dt/q.L;const u=min(1,q.u),w=1-u;const x=w*w*q.a[0]+2*w*u*q.m[0]+u*u*q.b[0],z=w*w*q.a[1]+2*w*u*q.m[1]+u*u*q.b[1];if(hypot(x-c.x,z-c.z)>.001)c.ta=Math.atan2(x-c.x,z-c.z);c.x=x;c.z=z;c.s=SD;if(u>=1)c.cv=null}
  c.a+=clamp(angDiff(c.ta,c.a),-3*dt,3*dt);
}
const _m=M(),_q=new T.Quaternion(),_e=new T.Euler(),_v=new T.Vector3(),_1=new T.Vector3(1,1,1),HID=M().makeScale(0,0,0).setPosition(0,-99,0);
const inView=(x,z,far,back)=>{const dx=x-cam.position.x,dz=z-cam.position.z;return dx*dx+dz*dz<far*far&&(!playing||dx*sin(pl.a)+dz*cos(pl.a)>-back)};
const cl=cm.map(([a],t)=>{if(!LITE||t===2)return null;const m=new T.InstancedMesh(parked[t>2?t-1:t].lo,carMat,NC[t]);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.count=0;m.setColorAt(0,WHI);m.slot=[];scene.add(m);return m});   // telefonda uzaktaki araçlar sade modelle
function drawCars(){const n=[0,0,0,0,0],nl=[0,0,0,0,0],nh=[0,0,0,0,0];let nb=0;for(const c of cars){if(!c.on||!inView(c.x,c.z,LITE?175:280,22))continue;{const dx=cam.position.x-c.x,dz=cam.position.z-c.z,f=dx*sin(c.a)+dz*cos(c.a),q=dx*cos(c.a)-dz*sin(c.a);if(playing&&abs(f)<c.L+1&&abs(q)<1.7&&cam.position.y<(c.t===2?5:4)+groundY(c.x,c.z))continue}   // kamera aracın içindeyse çizme
    const y=groundY(c.x,c.z),yf=groundY(c.x+sin(c.a)*2,c.z+cos(c.a)*2),k=n[c.t]++,far=cl[c.t]&&hypot(c.x-cam.position.x,c.z-cam.position.z)>24,[hi,b]=cm[c.t],a=far?cl[c.t]:hi,ka=far?nl[c.t]++:nh[c.t]++;_e.set(-Math.atan2(yf-y,2),c.a,0,'YXZ');_m.compose(_v.set(c.x,min(y,yf===0?y:yf),c.z),_q.setFromEuler(_e),_1);a.setMatrixAt(ka,_m);b.setMatrixAt(k,_m);if(a.slot[ka]!==c){a.slot[ka]=c;a.setColorAt(ka,c.col);a.instanceColor.needsUpdate=true}cBeam.setMatrixAt(nb++,_m)}
  cm.forEach(([a,b],t)=>{a.count=nh[t];b.count=n[t];a.instanceMatrix.needsUpdate=b.instanceMatrix.needsUpdate=true;if(cl[t]){cl[t].count=nl[t];cl[t].instanceMatrix.needsUpdate=true}});cBeam.count=nb;cBeam.instanceMatrix.needsUpdate=true}
cars.forEach(c=>c.idx=c.i);   // c.i trafikte kavşak numarası olur

// trafik ışıkları
const poles=[];for(let i=0;i<=NX;i++)for(let j=0;j<=NZ;j++)if(i!==10)for(let d=0;d<4;d++)if(edgeOK(i,j,(d+2)%4)){const[dx,dz,a]=DIR[d];poles.push({i,j,d,x:X(i)-dx*(RW/2+.9)-dz*(RW/2+.9),z:Z(j)-dz*(RW/2+.9)+dx*(RW/2+.9),a:a+PI})}
{const b=new Batch(mergeGeometries([part(cyl(.08,.1,5.6,7),'#2c3136',0,2.8),part(cyl(.05,.05,3,6),'#2c3136',1.5,5.5,0,0,0,PI/2),part(box(.42,1.25,.3,.05),'#121416',2.9,5.3),part(box(.42,1.25,.3,.05),'#121416',0,3.2,.1)]),vMat(),{far:380});for(const p of poles)b.add(mat4(p.x,.16,p.z,p.a));b.build()}
const NL=30,sigs=new T.InstancedMesh(LITE?sph(.15,6,4):sph(.14,10,6),new T.MeshBasicMaterial(),NL*6);sigs.frustumCulled=false;scene.add(sigs);
const LC=[[C('#ff1a10').multiplyScalar(4),C('#300')],[C('#ffb010').multiplyScalar(3.5),C('#2a1c00')],[C('#10ff70').multiplyScalar(2.6),C('#00280f')]];
let near=[];
function drawSig(t,re){if(re)near=poles.map(p=>[hypot(p.x-pl.x,p.z-pl.z),p]).sort((a,b)=>a[0]-b[0]).slice(0,NL).map(a=>a[1]);near.forEach((p,n)=>{const st=phase(p.i,p.j,t)[p.d%2],c=cos(p.a),s=sin(p.a);for(let h=0;h<2;h++)for(let k=0;k<3;k++){const lx=h?0:2.9,lz=h?.27:.17,y=(h?3.2:5.3)+.37-k*.37,id=(n*2+h)*3+k;sigs.setMatrixAt(id,mat4(p.x+lx*c+lz*s,.16+y,p.z-lx*s+lz*c));sigs.setColorAt(id,LC[k][st===2-0&&k===2||st===1&&k===1||st===0&&k===0?0:1])}});sigs.instanceMatrix.needsUpdate=true;if(sigs.instanceColor)sigs.instanceColor.needsUpdate=true}

/* ───────── Yağmur ───────── */
const RN=1500,rainG=new T.BufferGeometry(),rp=new Float32Array(RN*6);for(let i=0;i<RN;i++){const x=rr(-25,25),y=rr(0,22),z=rr(-25,25);rp.set([x,y,z,x+.05,y+.85,z],i*6)}rainG.setAttribute('position',new T.BufferAttribute(rp,3));rainG.setAttribute('uv2_',new T.BufferAttribute(new Float32Array(RN*2).map((_,i)=>i%2),1));
const rainM=new T.LineBasicMaterial({color:0xbcd2e0,transparent:true,opacity:0,fog:false}),rainQ=(rainM.onBeforeCompile=q=>{q.uniforms.uT=U.t;q.vertexShader='uniform float uT;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ry_=position.y-uv2_*.85;transformed.y=mod(ry_-uT*24.,22.)+uv2_*.85;').replace('void main() {','attribute float uv2_;\nvoid main() {')},1),rain=new T.LineSegments(rainG,rainM);rain.frustumCulled=false;scene.add(rain);

/* ───────── Yol bulma ───────── */
const nid=(i,j)=>i*(NZ+1)+j;
function edgeAt(x,z){const i=clamp(round(x/P+NX/2),0,NX),j=clamp(round(z/P+NZ/2),0,NZ),c=clamp(floor(x/P+NX/2),0,NX-1),r=clamp(floor(z/P+NZ/2),0,NZ-1);
  const vert=i!==10&&(abs(x-X(i))<abs(z-Z(j))||(c>8&&c<11&&!isBridgeZ(z)));return vert?[[i,r],[i,r+1]]:[[c,j],[c+1,j]]}
// ha verilirse sürücünün yönü hesaba katılır: geri dönmek ancak ileriden dolaşmaktan belirgin kısaysa seçilir
const UPEN=95;
function route(ax,az,bx,bz,ha){
  const back=(x,z)=>ha!==undefined&&(x-ax)*sin(ha)+(z-az)*cos(ha)<-4?UPEN:0;
  const A=edgeAt(ax,az),B2=edgeAt(bx,bz);if(A.flat().join()===B2.flat().join()&&!(back(bx,bz)&&hypot(ax-bx,az-bz)>130))return{pts:[[ax,az],[bx,bz]],len:hypot(ax-bx,az-bz)};
  const D=new Float32Array((NX+1)*(NZ+1)).fill(1e9),F=new Int16Array(D.length).fill(-1),Q=[];
  for(const[i,j]of A)if(nodeOK(i,j)){D[nid(i,j)]=abs(X(i)-ax)+abs(Z(j)-az)+back(X(i),Z(j));Q.push([i,j])}
  while(Q.length){let b=0;for(let k=1;k<Q.length;k++)if(D[nid(...Q[k])]<D[nid(...Q[b])])b=k;const[i,j]=Q.splice(b,1)[0],d0=D[nid(i,j)];for(let d=0;d<4;d++)if(edgeOK(i,j,d)){const a=i+DIR[d][0],e=j+DIR[d][1],n=nid(a,e);if(d0+P<D[n]-.01){if(D[n]>1e8)Q.push([a,e]);D[n]=d0+P;F[n]=nid(i,j)}}}
  let best=null,bd=1e9;for(const[i,j]of B2)if(nodeOK(i,j)){const v=D[nid(i,j)]+abs(X(i)-bx)+abs(Z(j)-bz);if(v<bd){bd=v;best=nid(i,j)}}
  const pts=[[bx,bz]];for(let n=best;n>=0;n=F[n])pts.push([X(floor(n/(NZ+1))),Z(n%(NZ+1))]);pts.push([ax,az]);pts.reverse();
  if(pts.length>2&&hypot(pts[1][0]-ax,pts[1][1]-az)<9&&!back(...pts[1]))pts.splice(1,1);           // kavşağın içindeyiz, sıradaki noktaya bak
  let len=0;for(let i=1;i<pts.length;i++)len+=hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);return{pts,len};
}

/* ───────── Oyun durumu ───────── */
const pl={x:X(12)-8,z:Z(8)-LANE,a:-PI/2,v:0,st:0,ln:0,y:0,py:0,hit:0};
const inp={l:0,r:0,g:0,b:0,joy:0};
let hour=17.35,wet=0,wetT=0,wetNext=20.5,jobs=[],sel=0,offer=null,offerT=4,playing=false,paused=false,rt=null,rtT=0,gt=0,jid=1,npcs=[],curD='',idle=0;
let detour=null,gal=false,sosT=0,warnF=0,warnG=0;
const target=()=>{if(detour)return detour;const j=jobs[sel];return j?j.stages[j.i]:null};
const cap_=()=>1+S.up.yer, vmax=()=>gas()<=0?2.6:(bk().vm+S.up.hiz*1.8)*(S.food<=0?.62:S.food<25?.86:1), rating=()=>S.starN?S.starSum/S.starN:5;
const busy=()=>hour>=12&&hour<14?['Öğle',1.3]:hour>=18&&hour<21?['Akşam',1.4]:hour>=23||hour<6?['Gece',1.5]:['',1];
// ürün, hassaslık 1-5, sıvı mı
const SHOPS=[['Fırından sıcak ekmek',1],['Kitap kolisi',1],['Kedi maması',1],['Yeni ayakkabı',1],['Unutulmuş anahtar',1],['Burger menü',2],['Bol malzemeli pide',2],['Oyuncak robot',2],['Ev yemeği',3],['Eczane poşeti',3],['Karpuz',3],['Çiçek buketi',4],['Cep telefonu',4],['Mercimek çorbası',4,1],['Kahve siparişi',5,1],['Soğuk içecekler',5,1],['Taze sıkma portakal suyu',5,1],['Otuzlu yumurta',5],['Cam vazo',5],['Yaş pasta',5]];
const FRAG=[0,.5,.8,1.2,1.9,2.8],LVN=['','dayanıklı','az hassas','orta','hassas','çok hassas'];
const pips=n=>'<s class="pp" aria-hidden="true">'+[1,2,3,4,5].map(i=>`<i class="${i<=n?(n>3?'h':n>2?'m':'o'):''}"></i>`).join('')+'</s>';
const tl=n=>round(n).toLocaleString('tr-TR')+' TL';
const stopNear=(x,z,a,b)=>{let o=stops.filter(s=>{const d=hypot(s.x-x,s.z-z);return d>a&&d<b});if(!o.length)o=stops;return pick(o)};
const timeFor=l=>round((l/10.5+22)*(1+.14*ss(.7,1,crowd(hour,1))));   // yoğun saatte süre biraz uzar
function makeOrder(){const p=stopNear(pl.x,pl.z,S.done?60:70,S.done?330:150),d=stopNear(p.x,p.z,S.done<2?120:200,S.done<2?330:350+min(S.done,20)*35),s=pick(SHOPS);
  const l1=route(pl.x,pl.z,p.x,p.z).len,l2=route(p.x,p.z,d.x,d.z).len,[,k]=busy();
  return{title:s[0],lv:s[1],liq:s[2],frag:FRAG[s[1]],len:l1+l2,firm:1,time:round((timeFor(l1+l2)+12)*(fm().time||1)),pay:round(fm().pay*(55+l2*.16+l1*.05)*k*(1+.09*(s[1]-1))*(wet>.4?1.25:1)/5)*5,stages:[{k:'pick',...p},{k:'drop',...d}]}}
const NPCN=['Nermin Hanım','Hakan Usta','Elif','Cemal Kaptan','Zeynep','Rıfat Amca','Derya','Selin'];
const QUEST=[
 s=>{const d=stopNear(s.x,s.z,350,700),l=route(s.x,s.z,d.x,d.z).len;return{title:'Üç katlı pasta',txt:'Yeğenimin doğum günü pastası bu. Tek çarpmada dağılır, ne olur yavaş git.',lv:5,frag:3.2,time:timeFor(l)+22,pay:260+l*.22,stages:[{k:'drop',...d}]}},
 s=>{const d=stopNear(s.x,s.z,450,900),l=route(s.x,s.z,d.x,d.z).len;return{title:'Unutulan sunum',txt:'Toplantı başlamak üzere, dosya bende kaldı! Yetişirsen parası neyse öderim.',lv:1,frag:.5,time:round(l/14.5+12),pay:340+l*.3,stages:[{k:'drop',...d}]}},
 s=>{const st=[];let p=s,l=0;for(let i=0;i<6;i++){const n=stopNear(p.x,p.z,130,280);l+=route(p.x,p.z,n.x,n.z).len;st.push({k:'pass',...n});p=n}return{title:'Kurye yarışı',txt:'Şehrin en hızlısı ben miyim, sen misin? Altı noktadan geç, süreyi yen.',frag:0,time:round(l/13.5+14),pay:420,stages:st}},
 s=>{const c=stopNear(s.x,s.z,200,480),l=route(s.x,s.z,c.x,c.z).len;return{title:'Kayıp kedi Pamuk',txt:'Pamuk kaçtı! Bu mahallede bir köşede bekliyordur. Bulup bana getirir misin?',lv:4,frag:1,time:round(l*2/10+90),pay:380,stages:[{k:'find',...c,cx:c.x+rr(-55,55),cz:c.z+rr(-55,55)},{k:'drop',...s}]}},
 s=>{const st=[];let p=s,l=0;for(let i=0;i<3;i++){const n=stopNear(p.x,p.z,140,330);l+=route(p.x,p.z,n.x,n.z).len;st.push({k:'drop',...n});p=n}return{title:'Üç kapı, tek tur',txt:'Üç komşuya üç paket. Hepsi aynı sürede kapıda olsun, gerisi sende.',lv:3,frag:1.2,time:timeFor(l)+18,pay:210+l*.26,stages:st}}];
function spawnNpc(k,close){const s=close?stopNear(pl.x,pl.z,90,190):stopNear(rr(lx0,lx1),rr(lz0,lz1),0,300);npcs[k]={s,name:NPCN[k],q:k%QUEST.length,b:npcs[k]?.b||beacon(COR),cool:0};const n=npcs[k];n.b.position.set(s.x,0,s.z);n.b.children[0].scale.set(.55,.55,.55);n.b.children[0].position.y=7.2;n.b.children[1].scale.setScalar(.8);n.b.visible=true}
for(let k=0;k<8;k++)spawnNpc(k,k<2);

/* ───────── Ses ───────── */
let ac,mg,eng,engF,engG,rainGn;
function audio(){if(ac){ac.resume();return}try{ac=new (window.AudioContext||window.webkitAudioContext)();mg=ac.createGain();mg.gain.value=S.snd?.5:0;mg.connect(ac.destination);
  engF=ac.createBiquadFilter();engF.type='lowpass';engF.frequency.value=300;engG=ac.createGain();engG.gain.value=0;eng=[1,.5,2.01].map((k,i)=>{const o=ac.createOscillator();o.type=i<2?'sawtooth':'square';o.k=k;const g=ac.createGain();g.gain.value=[.5,.6,.12][i];o.connect(g).connect(engF);o.start();return o});engF.connect(engG).connect(mg);
  const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const n=ac.createBufferSource();n.buffer=b;n.loop=true;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=1800;f.Q.value=.4;rainGn=ac.createGain();rainGn.gain.value=0;n.connect(f).connect(rainGn).connect(mg);n.start()}catch{ac=null}}
function tone(fr,t=0,len=.16,type='triangle',v=.3,to){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.type=type;o.frequency.setValueAtTime(fr,n);if(to)o.frequency.exponentialRampToValueAtTime(to,n+len);g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+.012);g.gain.exponentialRampToValueAtTime(.001,n+len);o.connect(g).connect(mg);o.start(n);o.stop(n+len+.05)}
const sfx={offer(){tone(660);tone(880,.13)},pick(){tone(520);tone(780,.09);tone(1040,.18)},cash(){[523,659,784,1047].forEach((f,i)=>tone(f,i*.08,.28))},bad(){tone(300,0,.3,'sawtooth',.18,140)},hit(){tone(120,0,.22,'square',.4,40)},cat(){tone(700,0,.45,'triangle',.3,480)}};

/* ───────── Konuşmalar: önce ses/ klasöründeki kayıt, yoksa cihazın Türkçe sesi, o da yoksa yalnız yazı ───────── */
const LINES={
 duvar:[['kurye','Duvar birden önüme çıktı!'],['kurye','Bu bina dün burada yoktu!'],['kurye','Kimse görmedi, kimse görmedi.'],['kurye','Park ettim sayılır.'],['kurye','İyi ki kask var.']],
 yaya:[['batu','Oha, sıyırdın geçtin!'],['batu','Kulaklığım düştü, şarkının en güzel yeriydi!'],['batu','Pardon, ben de bu şehirde yaşıyorum!'],['harun','Kaldırım bu kaldırım, otoban değil!'],['harun','Önüne baksana be güzel kardeşim!'],['harun','Beni de mi teslim edeceksin?'],['harun','Dizim zaten lodosu haber veriyordu!'],['harun','Simidim düştü, simidim!'],['teyze','Yavaş evladım, ben paket değilim!'],['teyze','Ay, yüreğim ağzıma geldi!'],['teyze','Ayağım gitti ayağım!'],['teyze','Pazar filem döküldü, domatesleri sen topla!'],['teyze','Terliği çıkarırsam görürsün sen!'],['teyze','Annen seni böyle mi yetiştirdi?'],['ece','Ay, telefonum uçuyordu!'],['ece','Saçım dağıldı, yeni yaptırmıştım!']],
 araba:[['batu','Hop hemşerim, nereye!'],['batu','Abi ehliyeti çekilişten mi kazandın?'],['batu','Daha taksidi bitmedi bunun ya!'],['batu','Çarpan da kurye, kaçan da kurye!'],['batu','Sigortacın seni tanıyor mu?'],['batu','Kaportaya selam mı verdin kardeş?'],['batu','Ayna gitti ayna! Saçımı nerede tarayacağım şimdi?'],['batu','Sıfır arabaydı bu, daha dün aldım!'],['batu','Tampon tampona arkadaş olduk seninle.'],['batu','Yolu mu ölçüyorsun, beni mi?'],['harun','Yavrum sen motoru oyuncakçıdan mı aldın?'],['harun','Kırk yıllık şoförüm, böylesini görmedim!'],['harun','Kaçma kaçma, gel bir çay iç de konuşalım.'],['harun','Zaten çizikti, hadi neyse, git.'],['harun','Evladım, fren diye bir şey icat ettiler!']],
 benzin:[['usta','Depo doldu, cüzdan boşaldı!'],['usta','Cam silmiyoruz, zaten camın yok!'],['usta','Hayırlı yolculuklar, gazın bol olsun!'],['usta','Fulledik abi, artık gönlün rahat olsun.'],['usta','Kontağı kapat, sohbeti aç.']],
 sarj:[['usta','Fişi taktık, çayını iç gel!'],['usta','Priz bizden, elektrik senden!'],['usta','Motor doldu, telefonunu da takalım mı?']],
 yemek:[['usta','Yarasın aslanım!'],['usta','Doydun mu, bir porsiyon daha?'],['usta','Karnın doydu, şimdi gaza bas!'],['usta','Afiyet olsun, hesabı sonra ağlarız!'],['usta','Acısı yakar, motoru da hızlandırır!'],['usta','Tabağı da yeseydin yeğenim.'],['usta','Ekmek bizden, doymak senden!']],
 paket:[['usta','Al paketi, soğutma ha!'],['usta','Dikkat et, içinde emek var!'],['usta','Hadi koçum, müşteri camda bekliyor!'],['usta','Bu paket sallanmaz, duayla taşınır.'],['usta','Sosu içinde, selamı üstünde.']],
 teslim:[['harun','Helal olsun, bizim zamanımızda atla gelirdi bu!'],['harun','Allah razı olsun evladım, kapıya kadar getirdin.'],['teyze','Ellerine sağlık, jet gibisin!'],['teyze','Oh be, sıcacık gelmiş!'],['teyze','Beş yıldız senin, çay da benden!'],['teyze','Aferin yavruma, al bu da harçlığın!'],['teyze','Üşümüşsündür sen, dur hırka vereyim.'],['ece','Uçarak mı geldin sen?'],['ece','Harikasın, az daha koltuğu yiyecektim!'],['ece','Önce koku geldi, sonra sen geldin!'],['ece','On numara, beş yıldız!'],['ece','Kapıda kaldım sandım, yetiştin!']],
 kotu:[['harun','Bunu motorla mı getirdin, topla mı oynadın?'],['teyze','Bu paket mi, yapboz mu?'],['teyze','Pidenin yarısı kapakta kalmış evladım!'],['ece','Paketi mi salladın, kokteyl mi?'],['ece','Hamburger dümdüz olmuş, tost mu bu?'],['ece','Çorbayı çantaya mı döktün, çantayı çorbaya mı?']],
 gec:[['harun','Seni beklerken iki bardak çay soğudu.'],['teyze','Torunum büyüdü, sen yeni geldin!'],['teyze','Çayı koydum, içtim, bardağı yıkadım. Hoş geldin!'],['ece','Ben bunu geçen hafta istemiştim.'],['ece','Uygulama iki dakika diyordu, hangi yılın iki dakikası?']],
 acik:[['kurye','Karnım zil çalıyor, melodisi de güzel.'],['kurye','Çantadaki döner bana bakıyor.'],['kurye','Midem motordan çok ses çıkarıyor.']],
 depo:[['kurye','Depo kokuyla gidiyor!'],['kurye','Benzin bitti bitecek, itmeye hazır ol.'],['kurye','Benzin göstergesi bana küsmüş.']],
 basla:[['kurye','Kask tamam, çanta tamam, hadi bakalım!'],['kurye','Şehir uyanmış, ben çoktan yoldayım.'],['kurye','Bugün beş yıldızdan aşağısı kurtarmaz!']],
 yagmur:[['kurye','Islanan ben, kuru kalan paket.'],['kurye','Yağmur da sipariş verdi galiba.']],
 bonus:[['kurye','Bonus saati, gaza bas!'],['kurye','Para yağıyor, çantayı aç!']],
 trafik:[['kurye','Trafik değil, otopark burası.'],['kurye','Kornayla yol açılsaydı, çoktan varmıştım.']]};
// konuşanlar: [görünen ad, cihaz sesi perdesi, hızı]
const WHO={batu:['Genç',.85,1.15],harun:['Amca',.6,1.02],teyze:['Teyze',1.3,1.05],ece:['Müşteri',1.5,1.12],usta:['Usta',.65,1.06],kurye:['',1,1.1]};
const talkS={t:-99,k:'',last:{},n:0,src:null},NXT={},BAG={};let trV=[];
const syn=window.speechSynthesis,getV=()=>{try{trV=syn.getVoices().filter(v=>/^tr/i.test(v.lang))}catch{}};if(syn){getV();syn.addEventListener?.('voiceschanged',getV)}
// Her replik iki okuyuşla kayıtlı: ses/araba0a.mp3, ses/araba0b.mp3. Bellek dolmasın diye her durum için yalnız sıradaki kayıt hazır bekler;
// torba boşalmadan aynı replik ikinci kez gelmez.
function prep(k){let B=BAG[k];if(!B?.length){const l=NXT[k]?.i;B=BAG[k]=LINES[k].map((_,i)=>i).sort(()=>Math.random()-.5);if(B[B.length-1]===l&&B.length>1)B.unshift(B.pop())}
  const x=NXT[k]={i:B.pop(),b:null};if(ac&&S.snd&&S.talk)fetch(`./ses/${k}${x.i}${Math.random()<.5?'a':'b'}.mp3`).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>new Promise((y,n)=>ac.decodeAudioData(b,y,n))).then(b=>x.b=b).catch(()=>{});return x}
const loadVO=()=>{if(ac)for(const k in LINES)if(!NXT[k]?.b)prep(k)};
function speak(k,late=0){if(!playing||!S.talk)return;if(late)return void setTimeout(()=>speak(k),late);
  const n=performance.now()/1000;if(n-talkS.t<(k===talkS.k?4.5:2.4))return;talkS.t=n;talkS.k=k;
  const x=NXT[k]||prep(k),[w,tx]=LINES[k][x.i],W=WHO[w],who=k==='araba'?'Şoför':k==='benzin'||k==='sarj'?'Pompacı':w==='ece'&&k==='yaya'?'Yaya':W[0]||S.name,e=$('say');prep(k);
  e.replaceChildren(Object.assign(document.createElement('b'),{textContent:who}),' '+tx);e.classList.add('on');clearTimeout(talkS.h);talkS.h=setTimeout(()=>e.classList.remove('on'),max(2600,(x.b?.duration||0)*1000+500));talkS.n++;
  if(!S.snd)return;if(x.b&&ac){const q=ac.createBufferSource(),g=ac.createGain(),t=ac.currentTime,o=talkS.src;if(o){o.g.gain.setTargetAtTime(0,t,.03);try{o.q.stop(t+.15)}catch{}}q.buffer=x.b;g.gain.value=1.6;q.connect(g).connect(mg);q.start();talkS.src={q,g};radDuck(1);q.onended=()=>{if(talkS.src?.q===q){talkS.src=null;radDuck(0)}};return}
  if(syn&&trV.length)try{syn.cancel();const u=new SpeechSynthesisUtterance(tx);u.voice=trV[(w.length+k.length)%trV.length];u.lang='tr-TR';u.pitch=W[1];u.rate=W[2];u.volume=1;syn.speak(u)}catch{}}
/* ───────── Radyo: muzik/ klasöründeki özgün şarkılar. Yayın saate bağlı: kanal değiştirip dönünce şarkı kaldığı yerden değil, yayının o anından sürer ───────── */
const RAD=[['lofi','Sakin','Islak Kaldırım','Son Vapur',98.462,106.667],['gece','Gece','Neon Vardiya','Köprü Işıkları',73.846,83.478],['anadolu','Pikap','Bozkır Kasisi','Yokuş Yukarı',78.367,87.273],['funk','Funk','Kornaya Basma','Beş Yıldız',68.571,65.085],['oyun','Oyun Havası','Dokuz Sekiz Teslimat','Çantası Sallanır',68.571,71.111]],rad={tok:0,b:new Map(),src:null,g:null,i:0,st:''};
const radCh=()=>RAD[S.rad=((S.rad|0)%RAD.length+RAD.length)%RAD.length],radPos=c=>{const T=c[4]+c[5],x=(Date.now()/1000+RAD.indexOf(c)*41)%T;return x<c[4]?[0,x]:[1,x-c[4]]};
function radLoad(f){let b=rad.b.get(f);if(!b){b=fetch(`./muzik/${f}.mp3`).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>new Promise((y,n)=>ac.decodeAudioData(a,y,n)));rad.b.set(f,b);b.catch(()=>rad.b.delete(f));for(const k of rad.b.keys()){if(rad.b.size<3)break;if(k!==f&&k!==rad.f)rad.b.delete(k)}}return b}
function radStop(){const o=rad.src;rad.src=null;clearTimeout(rad.h);if(o){const n=ac.currentTime;o.g.gain.cancelScheduledValues(n);o.g.gain.setTargetAtTime(0,n,.05);try{o.q.stop(n+.3)}catch{}}}
// kanal arası cızırtı
function radHiss(){const n=ac.currentTime,L=.32,b=ac.createBuffer(1,ac.sampleRate*L,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(.5+.5*sin(i/ac.sampleRate*60));const q=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.setValueAtTime(900,n);f.frequency.exponentialRampToValueAtTime(3800,n+L);f.Q.value=1.2;g.gain.setValueAtTime(.22,n);g.gain.linearRampToValueAtTime(0,n+L);q.buffer=b;q.connect(f).connect(g).connect(rad.g);q.start()}
async function radPlay(hiss){const k=++rad.tok;if(!ac)return radUI();radStop();if(!S.radOn||!S.snd||!playing){rad.st='';rad.b.clear();return radUI()}
  if(!rad.g){rad.g=ac.createGain();rad.g.gain.value=.62;rad.g.connect(mg)}if(hiss)radHiss();const c=radCh();let[i]=radPos(c);rad.i=i;rad.st='ara';radUI();let b;
  try{b=await radLoad(rad.f=c[0]+i)}catch{if(k===rad.tok){rad.st='yok';radUI();rad.h=setTimeout(()=>radPlay(),6000)}return}
  if(k!==rad.tok)return;const[i2,off]=radPos(c);if(i2!==i)return radPlay();const n=ac.currentTime,q=ac.createBufferSource(),g=ac.createGain(),L=c[4+i]-off;q.buffer=b;q.connect(g).connect(rad.g);g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(1,n+(off<1?.03:.5));q.start(n,off);rad.src={q,g};rad.st='cal';radUI();
  rad.h=setTimeout(()=>{if(k!==rad.tok)return;radLoad(c[0]+(1-i)).catch(()=>{});rad.h=setTimeout(()=>k===rad.tok&&radPlay(),min(L,10)*1000+40)},max(0,L-10)*1000)}
const radDuck=(on)=>{if(rad.g)rad.g.gain.setTargetAtTime(on?.2:.62,ac.currentTime,on?.05:.25)};
function radUI(){const c=radCh(),on=S.radOn&&S.snd;$('rn').textContent=c[1];$('rt').textContent=!S.snd?'Ses kapalı':!S.radOn?'Radyo kapalı':rad.st==='yok'?'Sinyal yok':rad.st==='ara'?'Aranıyor…':c[2+rad.i];$('rad').classList.toggle('on',on);$('rpw').classList.toggle('on',on);$('rpw').setAttribute('aria-pressed',on);$('rad').setAttribute('aria-label','Radyo: '+(on?c[1]:'kapalı'));$('ro').textContent=S.radOn?'Açık':'Kapalı';$('ro').className=S.radOn?'on':''}
let radT;const radShow=(o=true)=>{$('rp').hidden=!o;$('rad').setAttribute('aria-expanded',o);clearTimeout(radT);if(o)radT=setTimeout(()=>radShow(false),5000)};
function radPow(){S.radOn=!(S.radOn&&S.snd);if(S.radOn&&!S.snd)$('snd').click();audio();save();radPlay(true);if(playing)radShow()}
function radTune(d){S.rad=(S.rad|0)+d;radCh();S.radOn=true;if(!S.snd)$('snd').click();audio();save();radPlay(true);radShow()}
$('rad').onclick=()=>radShow($('rp').hidden);$('rpw').onclick=radPow;$('rl_').onclick=()=>radTune(-1);$('rr_').onclick=()=>radTune(1);$('ro').onclick=radPow;
// sekme arkaya geçince her ses susar, dönünce yayın o anki yerinden sürer
document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden){rad.tok++;radStop();setTimeout(()=>document.hidden&&ac.suspend(),350)}else{ac.resume();radPlay()}});
addEventListener('pointerdown',()=>{if(ac&&ac.state!=='running')ac.resume()});
// iPhone sesi yalnız dokunuşla açar: ilk başlatmada boş bir cümle
const wakeVoice=()=>{if(syn&&S.snd&&!talkS.w){talkS.w=1;getV();try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;syn.speak(u)}catch{}}};

/* ───────── Kornalar: hepsi kodla üretilir ───────── */
// ses: f perde [[an, Hz]...], b süzgeç frekansları (sayı ya da [[an, Hz]...]), len süre, v seviye, tr titreme [Hz, derinlik], vb perde titremesi [Hz, Hz]
function voice(cx,out,{at=0,f,type='sawtooth',b=[],q=5,lp,len,v=.5,tr,vb,atk=.012}){
  const n=cx.currentTime+at,o=cx.createOscillator(),g=cx.createGain(),m=cx.createGain(),env=(p,e)=>{if(typeof e==='number')return p.setValueAtTime(e,n);e.forEach(([t,x],i)=>i?p.linearRampToValueAtTime(x,n+t*len):p.setValueAtTime(x,n))};
  o.type=type;env(o.frequency,f);
  const lfo=(hz,d,p)=>{const l=cx.createOscillator(),k=cx.createGain();l.frequency.value=hz;k.gain.value=d;l.connect(k).connect(p);l.start(n);l.stop(n+len+.1)};if(vb)lfo(vb[0],vb[1],o.frequency);if(tr){m.gain.value=1-tr[1]/2;lfo(tr[0],tr[1]/2,m.gain)}
  g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+atk);g.gain.setValueAtTime(v,n+len*.62);g.gain.exponentialRampToValueAtTime(.001,n+len);
  if(b.length)for(const e of b){const w=cx.createBiquadFilter();w.type='bandpass';w.Q.value=q;env(w.frequency,e);o.connect(w).connect(m)}else if(lp){const w=cx.createBiquadFilter();w.type='lowpass';w.frequency.value=lp;o.connect(w).connect(m)}else o.connect(m);
  m.connect(g).connect(out);o.start(n);o.stop(n+len+.05)}
const HORNS={
 klasik:['Klasik',v=>{v({f:420,type:'square',len:.38,v:.16});v({f:530,type:'square',len:.38,v:.13})}],
 ordek:['Ördek',v=>[0,.2,.44].forEach((at,i)=>v({at,f:[[0,250],[.25,235],[1,150-i*8]],b:[[[0,1250],[1,900]],2350],q:4,len:i>1?.24:.16,v:1.5}))],
 tavuk:['Plastik tavuk',v=>[[0,.24],[.27,.62]].forEach(([at,len])=>v({at,f:[[0,520],[.3,1250],[.6,1050],[1,430]],type:'square',b:[1500,2900],q:2,vb:[26,60],len,v:.55}))],
 keci:['Keçi',v=>v({f:[[0,300],[.15,370],[.8,340],[1,260]],b:[[[0,500],[.2,850],[1,750]],1900],q:3.5,tr:[13,.85],vb:[13,16],len:1.05,v:1.3,atk:.04})],
 kedi:['Kedi',v=>v({f:[[0,430],[.3,760],[.55,700],[1,380]],b:[[[0,700],[.4,1700],[1,800]],2900],q:3,vb:[6,10],len:.85,v:1.1,atk:.07})],
 inek:['İnek',v=>v({f:[[0,120],[.2,165],[.75,155],[1,105]],b:[[[0,260],[.35,620],[1,330]],1050],q:2.5,vb:[5,3],len:1.3,v:1.2,atk:.12})],
 antika:['Antika ahuga',v=>{v({f:[[0,180],[.8,520],[1,500]],b:[900,1800],q:1.5,len:.34,v:.8});v({at:.36,f:[[0,430],[.3,300],[1,170]],b:[700,1500],q:1.5,len:.6,v:.9})}],
 kamyon:['Kamyon',v=>[185,233,277,370].forEach(f=>v({f:[[0,f*.96],[.06,f],[1,f*.99]],lp:1700,len:1.1,v:.2,atk:.05}))],
 zil:['Bisiklet zili',v=>{for(let k=0;k<2;k++)for(let i=0;i<5;i++)[[2150,.2],[3420,.12],[5310,.06]].forEach(([f,g])=>v({at:k*.42+i*.055,f,type:'sine',len:i>3?.5:.12,v:g,atk:.003}))}],
 melodi:['Melodili',v=>[[0,523],[.12,523],[.24,659],[.36,784],[.54,659],[.66,1047]].forEach(([at,f],i)=>[1,1.26].forEach(k=>v({at,f:f*k,type:'square',lp:3200,len:i>4?.42:.13,v:.14})))],
 pirt:['Pırt',v=>v({f:[[0,95],[.2,120],[.45,80],[.7,105],[1,55]],lp:620,tr:[31,.9],vb:[19,22],len:.75,v:1.1})]};
const playHorn=(k,cx=ac,out=mg)=>{if(cx)(HORNS[k]||HORNS.klasik)[1](o=>voice(cx,out,o))};
let hornAt=-9;

/* ───────── Arayüz ───────── */
let toT;function toast(h,p=''){const e=$('toast');e.children[0].textContent=h;e.children[1].textContent=p;e.style.top=innerWidth<760&&innerHeight>520?max(offer?$('offer').getBoundingClientRect().bottom+8:0,$('tl').getBoundingClientRect().bottom+8)+'px':'';e.classList.add('show');clearTimeout(toT);toT=setTimeout(()=>e.classList.remove('show'),3000)}
let plT;function place(n){$('place').textContent=n;$('place').classList.add('show');clearTimeout(plT);plT=setTimeout(()=>$('place').classList.remove('show'),2400)}
const mmss=s=>(s<0?'-':'')+floor(abs(s)/60)+':'+String(floor(abs(s)%60)).padStart(2,'0');
const stTxt=(j,s)=>({pick:'Paketi al: ',drop:'Teslim et: ',pass:`Nokta ${j.i+1}/${j.stages.length}: `,find:'Pamuk’u ara: '}[s.k])+(s.k==='find'?s.d+' çevresi':s.addr);
let jobSig='',openT=0;
// yön tarifi: u = hemen geri dön, yoksa ilk dönüşe kalan mesafe
let uT=false;
function guide(){
  if(!rt||!target()||rt.len<9){uT=false;return null}
  const p=rt.pts;let i=1;while(i<p.length-1&&hypot(p[i][0]-pl.x,p[i][1]-pl.z)<5)i++;
  const off=abs(angDiff(Math.atan2(p[i][0]-pl.x,p[i][1]-pl.z),pl.a));uT=off>(uT?1.72:2);if(uT)return{k:'u',t:'U dönüşü yap'};
  let d=hypot(p[i][0]-pl.x,p[i][1]-pl.z);
  for(;i<p.length-1;i++){const a=Math.atan2(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]),b=Math.atan2(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]),t=angDiff(b,a),L=hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);
    if(abs(t)>.6&&L>9){const m=d<14?'Şimdi ':round(d/10)*10+' m, ';return{k:abs(t)>2.6?'u':t<0?'r':'l',t:m+(abs(t)>2.6?'U dönüşü':t<0?'sağa':'sola'),x:p[i][0],z:p[i][1],a,d}}d+=L}
  return{k:'s',t:`Düz git, ${round(d/10)*10} m`}}
const NAVP={u:'M17 21V10a5 5 0 00-10 0v8M3.5 14.5l3.5 4 3.5-4',r:'M6 21v-8a4 4 0 014-4h9M15 4.5L19.5 9 15 13.5',l:'M18 21v-8a4 4 0 00-4-4H5M9 4.5L4.5 9 9 13.5',s:'M12 21V4M6.5 9.5L12 4l5.5 5.5'};let navK='';
function hud(){dayUI();
  {const n=guide(),e=$('nav');turnA.g=n&&n.d<130&&n.d>7?n:null;e.hidden=!n;if(n){$('navp').setAttribute('d',NAVP[n.k]);$('navt').textContent=n.t;e.classList.toggle('u',uT);if(uT&&navK!=='U'){tone(392,0,.14);tone(294,.16,.22)}navK=uT?'U':n.k}else navK=''}if(offer)placeOffer();
  const h=floor(hour),m=floor(hour%1*60);$('clock').textContent=String(h).padStart(2,'0')+':'+String(floor(m/5)*5).padStart(2,'0');$('money').textContent=tl(S.money);
  const b=busy();$('sub').textContent=b[0]?'×'+String(b[1]).replace('.',','):wet>.4?'+%25':'';const nw_=n=>{$('firm').classList.toggle('nw',n);$('menu').classList.toggle('nw',n)};nw_(FIRMS.some((f,i)=>i>(S.firm??0)&&f.pts&&firmOK(f)));
  for(const[id,v,lo]of[['gF',gas()*100,20],['gE',S.food,25]]){const e=$(id);e.querySelector('i').style.width=v+'%';e.classList.toggle('lo',v<lo);e.classList.toggle('on',!!detour&&detour.k===(id==='gF'?'gas':'food'))}$('sos').hidden=gas()>0;$('vig').style.opacity=S.food<=0?2:1;$('vig').classList.toggle('ac',S.food<25);
  $('spd').textContent=round(abs(pl.v)*3.6);
  const sig=jobs.map(j=>j.id+':'+j.i).join()+sel;
  if(sig!==jobSig){jobSig=sig;openT=performance.now()+6000;$('jobs').replaceChildren(...jobs.map((j,n)=>{const e=document.createElement('button');e.className='job card tap';e.innerHTML='<b><u></u><u></u></b><span></span>'+(j.lv?`<em>${pips(j.lv)}<b></b></em>`:'')+'<i class="tm"></i>';e.onclick=()=>{sel=n;rtT=0;jobSig='';if(performance.now()<openT)openT=0};return e}))}
  jobs.forEach((j,n)=>{const e=$('jobs').children[n],s=j.stages[j.i];if(!e)return;e.classList.toggle('on',n===sel);e.classList.toggle('open',n===sel&&performance.now()<openT);e.classList.toggle('hot',j.t<20);const u=e.querySelectorAll('u');u[0].textContent=j.title+(j.lv&&j.cond<95?` %${round(j.cond)}`:'');u[1].textContent=mmss(j.t);
    let x=stTxt(j,s);if(n===sel&&rt&&!detour)x+=s.k==='find'?' · '+heat(s):' · '+round(rt.len/10)*10+' m';e.children[1].textContent=x;if(j.lv){const m=e.querySelector('em>b'),has=j.i>0||j.stages[0].k!=='pick';m.textContent=has?'Paket %'+round(j.cond):j.lv+'/5 hassas';m.className=has&&j.cond<70?'bad':''}e.querySelector('.tm').style.width=clamp(j.t/j.total,0,1)*100+'%'});
}
const heat=s=>{const d=hypot(s.x-pl.x,s.z-pl.z);return d<22?'çok sıcak':d<50?'sıcak':d<90?'ılık':'soğuk'};
function showOffer(o){offer=o;offer.left=14;const e=$('offer');e.querySelectorAll('h2 span')[0].textContent=o.title;e.querySelectorAll('h2 span')[1].textContent=tl(o.pay);e.querySelector('p').textContent=`${o.stages[0].d} → ${o.stages[1].d} · ${(o.len/1000).toFixed(1).replace('.',',')} km · ${mmss(o.time)}`;$('olv').innerHTML=pips(o.lv)+`<b>Hassaslık ${o.lv}/5, ${LVN[o.lv]}</b>`;e.hidden=false;placeOffer();sfx.offer()}
function placeOffer(){$('offer').style.top=innerWidth<760&&innerHeight>520?$('tl').getBoundingClientRect().bottom+8+'px':''}
function hideOffer(d){offer=null;offerT=d;$('offer').hidden=true}
function addJob(o){jobs.push({id:jid++,i:0,cond:100,t:o.time,total:o.time,...o});sel=jobs.length-1;rtT=0}
function accept(){if(!offer)return;addJob(offer);hideOffer(rr(14,26));sfx.pick()}
$('oyes').onclick=accept;$('ono').onclick=()=>hideOffer(rr(5,10));
let talkN=null,talkQ=null;
function talk(n){talkN=n;talkQ=QUEST[n.q](n.s);talkQ.pay=round(talkQ.pay*busy()[1]/10)*10;const e=$('talk');e.querySelector('h2').textContent=talkQ.title;e.querySelector('p').textContent=`${n.name}: “${talkQ.txt}” Süre ${mmss(talkQ.time)}, ödeme ${tl(talkQ.pay)}.`;$('tlv').innerHTML=talkQ.lv?pips(talkQ.lv)+`<b>Hassaslık ${talkQ.lv}/5, ${LVN[talkQ.lv]}</b>`:'';e.hidden=false;paused=true;inp.g=inp.b=inp.l=inp.r=0}
$('tyes').onclick=()=>{$('talk').hidden=true;paused=false;addJob(talkQ);const k=npcs.indexOf(talkN);spawnNpc(k);npcs[k].q=floor(Math.random()*QUEST.length);sfx.pick()};
$('tno').onclick=()=>{$('talk').hidden=true;paused=false;talkN.cool=12};
const nearest=k=>places.filter(p=>p.k===k).map(p=>[route(pl.x,pl.z,p.x,p.z).len,p]).sort((a,b)=>a[0]-b[0])[0];
function goTo(k){if(detour?.k===k){detour=null;toast('Rota kapandı')}else{const[l,p]=nearest(k);detour=p;toast(p.n,round(l/10)*10+' m, rota çizildi')}rtT=0}
$('gF').onclick=()=>goTo('gas');$('gE').onclick=()=>goTo('food');
$('sos').onclick=()=>{const c=min(150,S.money);S.money-=c;S.gas[S.bike]=min(1,1.2/bk().km);save();sfx.pick();toast('Yol yardım geldi',(c?tl(c)+' ödedin. ':'Bu seferlik bizden. ')+'En yakın istasyona yetecek kadar var')};
function visit(p){if(p.k==='bike')return openGal();paused=true;inp.g=inp.b=inp.l=inp.r=inp.joy=0;pl.v=0;p.k==='gas'?gasUI():foodUI(p);$('visit').hidden=false}
function rowsUI(rows){$('vrows').replaceChildren(...rows.map(([n,d,c,dis,fn])=>{const e=document.createElement('div');e.className='up';e.innerHTML='<div><b></b><span></span></div><button></button>';e.querySelector('b').textContent=n;e.querySelector('span').textContent=d;const b=e.querySelector('button');b.textContent=c;b.disabled=!!dis;b.onclick=()=>{fn();save();sfx.cash()};return e}))}
function gasUI(){const b=bk(),f=gas(),need=(1-f)*b.tank,full=round(need*unit()),u=b.el?'kWh':'litre',half=min(full,round(b.tank*.35*unit())),can=min(full,S.money);
  $('visit').querySelector('h2').textContent=b.el?'Hızlı şarj':'Benzin istasyonu';$('vp').textContent=`${b.el?'Batarya':'Depo'} %${round(f*100)}. Cüzdanda ${tl(S.money)}.`;
  const add=c=>()=>{S.money-=c;S.gas[S.bike]=min(1,gas()+c/unit()/b.tank);if(c>=full)S.gas[S.bike]=1;gasUI();speak(b.el?'sarj':'benzin')};
  rowsUI([[b.el?'Bataryayı doldur':'Depoyu doldur',`${need.toFixed(1).replace('.',',')} ${u}, ${(b.km*(1-f)).toFixed(1).replace('.',',')} km daha yol`,full<1?'Dolu':tl(full),full<1||S.money<full,add(full)],[full&&can<half?'Paran kadar al':'Biraz al','Yolda kalmayacak kadar',full<1?'Dolu':tl(min(half,can)),full<1||can<1,add(min(half,can))],['Tost ve ayran','Açlığı biraz bastırır, tokluk +20',tl(60),S.food>=99||S.money<60,()=>{S.money-=60;S.food=min(100,S.food+20);gasUI();speak('yemek')}]])}
const MENU={'Dürümcü':[['Yarım ekmek döner','Ayaküstü, 5 dakika',90,35,5],['Adana dürüm','Bol közlenmiş biberli, 10 dakika',150,65,10],['Karışık ızgara','Tam doyurur, 20 dakika',240,100,20]],'Çorbacı':[['Mercimek çorbası','Limonu bol, 5 dakika',70,30,5],['Kelle paça','Sarımsaklı, 10 dakika',140,60,10],['Çorba, pilav, tatlı','Tam doyurur, 20 dakika',220,100,20]],'Esnaf lokantası':[['Simit ve çay','Hızlıca, 5 dakika',45,20,5],['Kuru fasulye, pilav','Esnaf usulü, 10 dakika',140,65,10],['Günün menüsü','Tam doyurur, 20 dakika',210,100,20]]};
function foodUI(p){$('visit').querySelector('h2').textContent=p.n;$('vp').textContent=`Tokluk %${round(S.food)}. Cüzdanda ${tl(S.money)}.`;rowsUI(MENU[p.n].map(([n,d,c,f,m])=>[n,d+`, tokluk +${f}`,tl(c),S.money<c||S.food>=99,()=>{S.money-=c;S.food=min(100,S.food+f);if(!net.on)hour+=m/60;for(const j of jobs)j.t-=m/5;foodUI(p);speak('yemek')}]))}
// firma seçimi
const BAGI=f=>`<svg viewBox="0 0 64 60" aria-hidden="true"><rect x="22" y="2" width="20" height="9" rx="4" fill="none" stroke="#17191c" stroke-width="3"/><rect x="4" y="9" width="56" height="48" rx="7" fill="${f.b}" stroke="#17191c33"/><rect x="2" y="9" width="60" height="9" rx="4" fill="#0003"/><rect x="10" y="48" width="44" height="3" fill="${f.f}"/><text x="32" y="${f.n.includes(' ')?32:39}" text-anchor="middle" fill="${f.f}" font-family="Barlow Condensed,sans-serif" font-weight="800" font-size="${f.n.includes(' ')?11.5:15.5}">${f.n.toLocaleUpperCase('tr-TR').split(' ').map((l,i)=>`<tspan x="32" dy="${i?12:0}">${l}</tspan>`).join('')}</text></svg>`;
const x1=n=>n.toFixed(2).replace(/\.?0+$/,'').replace('.',',');
function firmUI(){const first=S.firm===null;$('fh').textContent=first?'Hangi firmayla başlıyorsun?':'Kurye firmaları';
  $('fp').textContent=first?'Üçü de az öder. Düzgün teslimatla puan topla, daha iyi firmalar seni istesin.':`${S.pts} firma puanın var, son 20 teslimat ortalaman ${S.last.length?starAvg().toFixed(1).replace('.',','):'henüz yok'}. 5 yıldız +12, 4 yıldız +5; 2 yıldız −8, 1 yıldız −15, iptal −20.`;
  $('fc').hidden=first;$('fl').replaceChildren(...FIRMS.map((f,k)=>[f,k]).filter(([f])=>!first||!f.pts).map(([f,k])=>{const e=document.createElement('div'),ok=firmOK(f),on=S.firm===k;e.className='fi'+(ok?'':' lk');
    e.innerHTML=BAGI(f)+`<div><b>${f.n}</b><em>Ücret ×${x1(f.pay)}</em><span>${f.d}</span></div>`;
    if(ok){const b=document.createElement('button');b.textContent=on?'Çalışıyorsun':first?'Seç':'Geç';b.disabled=on;b.onclick=()=>{if(jobs.some(j=>j.firm)){$('fp').textContent='Önce elindeki firma siparişini teslim et, sonra geçebilirsin.';$('firms').firstElementChild.scrollTop=0;return}S.firm=k;setFirm(k);if(offer)hideOffer(3);save();sfx.pick();$('firms').hidden=true;paused=false;toast(f.n+' çantası sırtında','Ücret ×'+x1(f.pay)+'. '+f.d);speak('basla',900)};e.append(b)}
    else{const q=document.createElement('div');q.className='rq';q.innerHTML=[[`${min(S.pts,f.pts)}/${f.pts} puan`,S.pts/f.pts],[`Ortalama ${S.last.length?starAvg().toFixed(1).replace('.',','):'0'}/${String(f.star).replace('.',',')} yıldız`+(S.last.length<10?`, ${S.last.length}/10 teslimat`:''),S.last.length<10?S.last.length/10*.9:starAvg()>=f.star?1:starAvg()/5*.95],...(f.bike?[[`En az ${BIKES[f.bike].n}`,max(...S.own)>=f.bike?1:0]]:[])].map(([t,v])=>`<span class="${v>=1?'ok':''}">${t}</span><div class="bar"><i style="width:${clamp(v,0,1)*100}%"></i></div>`).join('');e.append(q)}
    return e}));$('firms').hidden=false;paused=true}
$('firm').onclick=firmUI;
// galeri
let gk=1;const SB=[['Hız',b=>b.vm/36],['Kalkış',b=>b.ac/16],['Fren',b=>b.br/26],['Menzil',b=>b.km/16]];
function openGal(){paused=true;gal=true;inp.g=inp.b=inp.l=inp.r=inp.joy=0;pl.v=0;gk=min(4,max(...S.own)+1);scene.add(spot,spot.target);spot.position.set(gx+2,6,gz+5);spot.target.position.set(gx,.9,gz);$('hud').hidden=true;$('gal').hidden=false;galUI()}
function galUI(){const b=BIKES[gk],own=S.own.includes(gk);setPod(gk);$('gn').textContent=b.n;$('gpr').textContent=own?'Senin':tl(b.price);$('gd').textContent=b.d;$('gw').textContent=own||S.money>=b.price?`Cüzdanda ${tl(S.money)}`:`Cüzdanda ${tl(S.money)}, ${tl(b.price-S.money)} daha biriktir`;
  $('gs').innerHTML=SB.map(([n,f])=>`<span>${n}</span><div><i style="width:${f(b)*100}%"></i><u style="left:${f(bk())*100}%"></u></div>`).join('');
  const g=$('gbuy');g.textContent=gk===S.bike?'Şu an bunu sürüyorsun':own?'Buna geç':'Satın al';g.disabled=gk===S.bike||!own&&S.money<b.price}
$('gl').onclick=()=>{gk=(gk+4)%5;galUI()};$('gr').onclick=()=>{gk=(gk+1)%5;galUI()};
function ride(k){S.bike=k;S.color=BIKES[k].color;paint.color.set(S.color);setBike(k);warnG=0;save()}
$('gbuy').onclick=()=>{if(!S.own.includes(gk)){if(S.money<BIKES[gk].price)return;S.money-=BIKES[gk].price;S.own.push(gk);S.gas[gk]=1}ride(gk);sfx.cash();closeGal();toast('Hayırlı olsun!',BIKES[gk].n+(gas()>.99?', deposu dolu':'')+' artık altında')};
function closeGal(){gal=paused=false;bike.add(spot,spot.target);spot.position.set(0,1.3,.8);spot.target.position.set(0,-.4,14);$('gal').hidden=true;$('hud').hidden=false;camInit=false;setPod(4)}$('gx').onclick=closeGal;
const UPS=[['hiz','Motor gücü','Azami hız ve kalkış artar',4,400],['fren','Fren ve lastik','Daha kısa duruş, yağmurda tutunma',3,300],['canta','Korumalı çanta','Çarpmada paket daha az zarar görür',3,350],['yer','Geniş çanta','Aynı anda bir paket daha',2,900]];
function shop(){$('wal').textContent=`Cüzdanda ${tl(S.money)}, toplam ${S.done} teslimat`;
  $('ups').replaceChildren(...UPS.map(([k,n,d,mx,c])=>{const l=S.up[k],pr=c*(l+1),e=document.createElement('div');e.className='up';e.innerHTML='<div><b></b><span></span></div><button></button>';e.querySelector('b').textContent=`${n} ${l}/${mx}`;e.querySelector('span').textContent=d;const b=e.querySelector('button');b.textContent=l>=mx?'Tamam':tl(pr);b.disabled=l>=mx||S.money<pr;b.onclick=()=>{S.money-=pr;S.up[k]++;save();sfx.cash();shop()};return e}));
  const nx=BIKES.findIndex((b,k)=>!S.own.includes(k));$('goal').textContent=nx<0?'Bütün motorlar senin.':`Sıradaki: ${BIKES[nx].n}, ${tl(BIKES[nx].price)}`;$('goalb').style.width=nx<0?'100%':clamp(S.money/BIKES[nx].price,0,1)*100+'%';
  $('mine').hidden=S.own.length<2;$('ml').replaceChildren(...[...S.own].sort().map(k=>{const b=document.createElement('button');b.textContent=BIKES[k].n;b.className=k===S.bike?'on':'';b.onclick=()=>{ride(k);shop()};return b}));
  $('sw').replaceChildren(...['#e8402a','#ffc21a','#1f6f8b','#f4f1ea','#17191c'].map(c=>{const b=document.createElement('button');b.style.background=c;b.className=c===S.color?'on':'';b.ariaLabel='Renk '+c;b.onclick=()=>{S.color=c;paint.color.set(c);save();shop()};return b}));
  $('hl').replaceChildren(...Object.entries(HORNS).map(([k,[n]])=>{const b=document.createElement('button');b.textContent=n;b.className=k===S.horn?'on':'';b.onclick=()=>{S.horn=k;save();audio();playHorn(k);for(const e of $('hl').children)e.className=e===b?'on':'';$('hn').textContent=S.snd?'Dokun, dinle ve seç':'Ses kapalı, duymak için aşağıdan aç'};return b}));$('hn').textContent=S.snd?'Dokun, dinle ve seç':'Ses kapalı, duymak için aşağıdan aç';
  $('ql').replaceChildren(...[['oto','Oto'],['yuksek','Yüksek'],['dusuk','Düşük']].map(([k,n])=>{const b=document.createElement('button');b.textContent=n;b.className=k===S.q?'on':'';b.onclick=()=>{S.q=k;save();gov.fail=gov.lock=gov.first=0;gov.b=[];if(k==='oto')setStep(0);else{const q=k==='dusuk'?0:LITE?2:3;if(q===Q){RS=1;setRes(1)}else{toast('Görüntü ayarı hazırlanıyor','Birkaç saniye sürebilir');warmQ(q).then(()=>{if(S.q===k){RS=1;setQ(q)}})}}shop()};return b}))}
$('menu').onclick=()=>{const o=$('row').classList.toggle('mo');$('menu').setAttribute('aria-expanded',o);clearTimeout(menuT);if(o)menuT=setTimeout(()=>$('menu').click(),6000)};let menuT;
$('gogal').onclick=()=>{$('shop').hidden=true;paused=false;detour=null;goTo('bike')};
$('gar').onclick=()=>{shop();chUI();accBtn();$('shop').hidden=false;paused=true};
$('mini').onclick=()=>{$('big').hidden=false;paused=true;drawBig()};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>{b.closest('.modal').hidden=true;paused=false});
const sndUI=()=>{$('snd').textContent=S.snd?'Açık':'Kapalı';$('snd').className=S.snd?'on':''};sndUI();
const chUI=()=>{$('cht').textContent=S.chat?'Açık':'Kapalı';$('cht').className=S.chat?'on':'';$('unm').hidden=!S.mute.length;$('unm').textContent=`Susturulanları aç (${S.mute.length})`;$('cbtn').hidden=!net.on||!S.chat};
$('cht').onclick=()=>{S.chat=!S.chat;chUI();save()};$('unm').onclick=()=>{S.mute=[];chUI();save()};
const tkUI=()=>{$('tk').textContent=S.talk?'Açık':'Kapalı';$('tk').className=S.talk?'on':''};tkUI();$('tk').onclick=()=>{S.talk=!S.talk;if(!S.talk)try{syn?.cancel();talkS.src?.q.stop()}catch{}else loadVO();tkUI();save()};
$('snd').onclick=()=>{S.snd=!S.snd;if(mg)mg.gain.value=S.snd?.5:0;if(S.snd)loadVO();sndUI();save();radPlay()};

/* ───────── Harita ───────── */
const MS=.5,mapC=document.createElement('canvas');{const pad=60;mapC.width=(lx1-lx0+pad*2)*MS;mapC.height=(lz1-lz0+pad*2)*MS;const x=mapC.getContext('2d');x.scale(MS,MS);x.translate(-lx0+pad,-lz0+pad);x.fillStyle='#8fc3cf';x.fillRect(-2000,-2000,4000,4000);x.fillStyle='#fffdf8';x.fillRect(lx0,lz0,sx0-lx0,lz1-lz0);x.fillRect(sx1,lz0,lx1-sx1,lz1-lz0);for(const j of BR)x.fillRect(sx0,Z(j)-8,sx1-sx0,16);for(const c of cells){x.fillStyle=c.type==='park'||c.type==='tower'||c.type==='wheel'?'#a9cc8a':c.type==='b'?(c.c<9&&c.r>=10?'#e6cdb0':'#ddd8cc'):'#cfc4b0';x.fillRect(X(c.c)+7,Z(c.r)+7,P-14,P-14)}mapC.pad=pad}
function dots(x,sc,label,rot=0){
  if(rt&&target()){x.strokeStyle='#e8402a';x.lineWidth=5/sc;x.lineJoin='round';x.beginPath();rt.pts.forEach((p,i)=>x[i?'lineTo':'moveTo'](...p));x.stroke()}
  const dot=(X_,Z_,c,r)=>{x.fillStyle=c;x.strokeStyle='#17191c';x.lineWidth=2.5/sc;x.beginPath();x.arc(X_,Z_,r/sc,0,7);x.fill();x.stroke()};
  for(const p of places){x.save();x.translate(p.x,p.z);x.rotate(-rot);const q=(label?15:12)/sc;x.fillStyle={gas:'#17191c',food:'#8a4b12',bike:'#e8402a'}[p.k];x.strokeStyle='#fff';x.lineWidth=(p===detour?5:2)/sc;x.beginPath();x.rect(-q,-q,q*2,q*2);x.stroke();x.fill();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font=`800 ${q*1.7}px "Barlow Condensed",sans-serif`;x.fillText({gas:'B',food:'Y',bike:'M'}[p.k],0,q*.12);x.restore()}x.textBaseline='alphabetic';
  x.textBaseline='alphabetic';for(const p of others()){dot(p.x,p.z,FIRMS[p.f].b,label?10:8);if(label){x.save();x.fillStyle='#17191c';x.strokeStyle='#fffdf8';x.lineWidth=6/sc;x.textAlign='center';x.font=`800 ${22/sc}px "Barlow Condensed",sans-serif`;x.strokeText(p.n,p.x,p.z-16/sc);x.fillText(p.n,p.x,p.z-16/sc);x.restore()}}
  for(const n of npcs)dot(n.s.x,n.s.z,'#ff4a30',label?9:7);
  jobs.forEach((j,n)=>{const s=j.stages[j.i];if(s.k==='find'){x.fillStyle='#ffc21a77';x.beginPath();x.arc(s.cx,s.cz,95,0,7);x.fill()}else dot(s.x,s.z,s.k==='pick'?'#ffc21a':'#00d5bd',n===sel?11:8)});
}
function arrow(x,s){x.fillStyle='#17191c';x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.moveTo(0,-s);x.lineTo(s*.75,s*.8);x.lineTo(0,s*.4);x.lineTo(-s*.75,s*.8);x.closePath();x.stroke();x.fill()}
const mx=$('mm').getContext('2d');
function drawMini(){const s=.62;mx.setTransform(1,0,0,1,0,0);mx.fillStyle='#8fc3cf';mx.fillRect(0,0,236,236);mx.translate(118,140);mx.rotate(pl.a+PI);mx.scale(s,s);mx.translate(-pl.x,-pl.z);mx.drawImage(mapC,lx0-mapC.pad,lz0-mapC.pad,mapC.width/MS,mapC.height/MS);dots(mx,s,0,pl.a+PI);
  const t=target();mx.setTransform(1,0,0,1,0,0);if(t){const a=Math.atan2((t.cx??t.x)-pl.x,(t.cz??t.z)-pl.z),d=hypot(t.x-pl.x,t.z-pl.z);if(d*s>108){const q=-(a-pl.a);const cx=118+sin(q)*102,cy=118-cos(q)*102;mx.fillStyle=t.k==='drop'?'#00d5bd':t===detour?'#fff':'#ffc21a';mx.strokeStyle='#17191c';mx.lineWidth=3;mx.beginPath();mx.arc(cx,cy,9,0,7);mx.fill();mx.stroke()}}
  mx.translate(118,140);arrow(mx,14)}
function drawBig(){const c=$('bm'),x=c.getContext('2d'),w=mapC.width/MS,h=mapC.height/MS;c.height=round(c.width*h/w);const s=c.width/w;x.setTransform(1,0,0,1,0,0);x.scale(s,s);x.translate(-lx0+mapC.pad,-lz0+mapC.pad);x.drawImage(mapC,lx0-mapC.pad,lz0-mapC.pad,w,h);dots(x,s,1);
  x.fillStyle='#17191c';x.textAlign='center';x.font='800 58px "Barlow Condensed",sans-serif';x.strokeStyle='#fffdf8';x.lineWidth=10;for(const[n,a,b]of[['Yenişehir',4.5,2],['Kulelerarası',4.5,6.7],['Eskiçarşı',4.5,13],['Limanbaşı',15.5,1.4],['Gülbahçe',15.5,4.7],['Saatkulesi',15.5,9.3],['Sahilkent',15.5,14]]){x.strokeText(n,X(a),Z(b));x.fillText(n,X(a),Z(b))}
  x.save();x.translate(pl.x,pl.z);x.rotate(-pl.a+PI);x.scale(1.5,1.5);arrow(x,24);x.restore()}

/* ───────── Kontroller ───────── */
const KEYS={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'g',KeyW:'g',ArrowDown:'b',KeyS:'b',Space:'b'};
addEventListener('keydown',e=>{if(!playing||e.target.matches?.('input'))return;if(e.code==='KeyT'&&!paused&&!$('cbtn').hidden){$('cbtn').click();$('ci').focus();e.preventDefault();return}if(KEYS[e.code]){inp[KEYS[e.code]]=1;e.preventDefault();document.body.classList.add('kb')}if(e.repeat)return;if(e.code==='KeyE'||e.code==='Enter'){if(offer&&!paused){accept();e.preventDefault()}}if(e.code==='KeyQ'&&offer)hideOffer(8);if(e.code==='KeyH')horn();if(e.code==='KeyR'&&!e.ctrlKey&&!e.metaKey)radPow();if(e.code==='KeyX')radTune(1);if(e.code==='KeyZ')radTune(-1);if(!paused&&e.code==='KeyF')goTo('gas');if(!paused&&e.code==='KeyG')goTo('food');if(e.code==='KeyM')$('big').hidden?!paused&&$('mini').click():$('big').querySelector('.close').click();if(e.code==='Tab'&&jobs.length>1){sel=(sel+1)%jobs.length;rtT=0;e.preventDefault()}});
addEventListener('keyup',e=>{if(KEYS[e.code])inp[KEYS[e.code]]=0});addEventListener('blur',()=>{inp.g=inp.b=inp.l=inp.r=0});
addEventListener('touchstart',()=>document.body.classList.remove('kb'),{passive:true});addEventListener('contextmenu',e=>e.preventDefault());
// Safari'de çift dokunma ve iki parmak yakınlaştırmayı kapatır (direksiyon + gaz iki parmak sayılıyordu)
for(const e of['gesturestart','gesturechange','gestureend','dblclick'])document.addEventListener(e,x=>x.preventDefault(),{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1||(e.scale&&e.scale!==1))e.preventDefault()},{passive:false});
{let t=0;document.addEventListener('touchend',e=>{const n=performance.now(),b=e.target.closest?.('button,input,a,label');if(n-t<350&&!b)e.preventDefault();t=n},{passive:false})}
// yine de büyütülmüşse ölçeği sıfırla
{const vm_=document.querySelector('meta[name=viewport]');let z=0;visualViewport?.addEventListener('resize',()=>{if(visualViewport.scale>1.02&&!z){z=1;const c=vm_.content;vm_.content='width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1.0001,viewport-fit=cover';setTimeout(()=>{vm_.content=c;z=0},400)}})}
{const pad=$('pad'),kn=$('knob');let id=null,x0=0;const mv=e=>{if(e.pointerId!==id)return;const d=clamp((e.clientX-x0)/46,-1,1);inp.joy=sign(d)*abs(d)**1.35;kn.style.transform=`translateX(${d*36}px)`};
 pad.onpointerdown=e=>{id=e.pointerId;pad.setPointerCapture(id);const r=$('ring').getBoundingClientRect(),c=r.left+r.width/2;x0=hypot(e.clientX-c,e.clientY-r.top-r.height/2)<90?c:e.clientX;mv(e)};pad.onpointermove=mv;pad.onpointerup=pad.onpointercancel=e=>{if(e.pointerId===id){id=null;inp.joy=0;kn.style.transform=''}}}
for(const[i,k]of[['gas','g'],['brk','b']]){const b=$(i);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);inp[k]=1;b.classList.add('dn')};b.onpointerup=b.onpointercancel=()=>{inp[k]=0;b.classList.remove('dn')}}
let hornT=0;function horn(){if(clockT-hornAt<.25)return;hornAt=clockT;playHorn(S.horn);hornT=1.2;net.hc++}$('horn').onpointerdown=horn;

/* ───────── Oynanış ───────── */
function damage(v){native('kapidaHaptic',v>9?'heavy':'medium');pl.hit=.35;sfx.hit();for(const j of jobs)if(j.frag&&(j.i>0||j.stages[0].k!=='pick'))j.cond=max(0,j.cond-v*1.9*j.frag*(1-S.up.canta*.22)*(bk().safe||1)*(j.firm?fm().safe||1:1))}
function collide(){
  const r=.62;let hit=0;
  const c0=floor(pl.x/P+NX/2),r0=floor(pl.z/P+NZ/2);
  for(let c=c0-1;c<=c0+1;c++)for(let q=r0-1;q<=r0+1;q++)for(const b of cellBox.get(c+','+q)||[]){const cx=clamp(pl.x,b.x0,b.x1),cz=clamp(pl.z,b.z0,b.z1);let dx=pl.x-cx,dz=pl.z-cz,d=hypot(dx,dz);if(d>=r)continue;if(d<1e-4){const o=[pl.x-b.x0,b.x1-pl.x,pl.z-b.z0,b.z1-pl.z],m=o.indexOf(min(...o));dx=[-1,1,0,0][m];dz=[0,0,-1,1][m];d=1;pl.x=[b.x0-r,b.x1+r,pl.x,pl.x][m];pl.z=[pl.z,pl.z,b.z0-r,b.z1+r][m]}else{pl.x=cx+dx/d*r;pl.z=cz+dz/d*r}const n=-(sin(pl.a)*dx/d+cos(pl.a)*dz/d)*pl.v;hit=max(hit,n)}
  // su kenarı
  const pre=[pl.x,pl.z],m=1.1;pl.x=clamp(pl.x,lx0+m,lx1-m);pl.z=clamp(pl.z,lz0+m,lz1-m);
  if(pl.x>sx0-m&&pl.x<sx1+m){const j=BR.find(j=>abs(pl.z-Z(j))<RW/2+(abs(pl.x)<sx1-3?3:.9));if(j!==undefined)pl.z=clamp(pl.z,Z(j)-RW/2-.3,Z(j)+RW/2+.3);else pl.x=pl.x<0?sx0-m:sx1+m}
  if(pre[0]!==pl.x)hit=max(hit,abs(sin(pl.a)*pl.v)*.6);if(pre[1]!==pl.z)hit=max(hit,abs(cos(pl.a)*pl.v)*.6);
  if(hit>.5){const s=sign(pl.v);if(hit>4&&pl.hit<=0){damage(hit);speak('duvar')}pl.v=s*max(0,abs(pl.v)-hit*1.15-.2);if(hit>9)pl.v=-s*2.5}
  for(const c of cars)if(c.on){const dx=pl.x-c.x,dz=pl.z-c.z;if(abs(dx)+abs(dz)>9)continue;const f=dx*sin(c.a)+dz*cos(c.a),s=dx*cos(c.a)-dz*sin(c.a),w=c.t===2?1.3:1;if(abs(f)<c.L+.7&&abs(s)<w+.45){const rel=hypot(sin(pl.a)*pl.v-sin(c.a)*c.v,cos(pl.a)*pl.v-cos(c.a)*c.v);if(rel>2.5)speak('araba');if(rel>4&&pl.hit<=0)damage(rel*.75);const po=w+.45-abs(s),pf=c.L+.7-abs(f);if(po<pf){const k=sign(s)*po;pl.x+=cos(c.a)*k;pl.z-=sin(c.a)*k;pl.v*=.72}else{const k=sign(f)*pf;pl.x+=sin(c.a)*k;pl.z+=cos(c.a)*k;pl.v=f<0?min(pl.v,c.v*.5)*(rel>9?-.2:1):max(pl.v,c.v)}c.v*=.4}}
}
function finish(j,ok){
  jobs.splice(jobs.indexOf(j),1);sel=clamp(sel,0,max(0,jobs.length-1));rtT=0;rt=null;jobSig='';
  if(!ok&&j.gold)return toast('Altın paket turu bitti','Ceza yok, yenisi birazdan');
  if(j.gold){net.win={r:j.gold,t:Date.now()};net.lost=j.gold;net.sent=''}
  if(!ok){S.starSum+=1;S.starN++;if(j.firm)score(1,-20);toast('Teslimat iptal','Müşteri vazgeçti. 1 yıldız'+(j.firm?', −20 firma puanı':''));sfx.bad();save();return}
  const late=j.t<0,f=clamp(j.t/j.total,0,1),st=clamp(round(5-(late?2:0)-(100-j.cond)/28),1,5),tip=late?0:round(j.pay*(f*.6)*(j.cond/100)*(j.firm?fm().tip||1:1)/5)*5,pay=round(j.pay*(late?.45:1)*(j.cond<35?.6:1)/5)*5;
  const bw=j.gold?null:bonusNow(),xb=bw?round(pay*(bw.m-1)/5)*5:0;S.money+=pay+tip+xb;S.today+=pay+tip+xb;S.done++;if(j.lv)countPack();S.starSum+=st;S.starN++;const pt=j.firm?[0,-15,-8,0,5,12][st]:0;if(j.firm)score(st,pt);save();acct.soon=true;sfx.cash();native('kapidaHaptic','success');
  toast(`+${tl(pay+tip+xb)}`,`${xb?`Bonus saat +${tl(xb)}, `:''}${st} yıldız${pt?`, ${pt>0?'+':'−'}${abs(pt)} puan`:''}${late?', geç kaldın':tip?`, ${tl(tip)} bahşiş`:''}${j.cond<70?', paket ezilmiş':''}`);if(st>3)spr.cheer=1.5;speak(late?'gec':j.cond<70?'kotu':'teslim',700);
}
function score(st,pt){S.pts=max(0,S.pts+pt);S.last.push(st);if(S.last.length>20)S.last.shift();
  const k=FIRMS.reduce((a,f,i)=>f.pts&&firmOK(f)?i:a,0);if(k>S.told){S.told=k;setTimeout(()=>{toast(FIRMS[k].n+' seni istiyor','Çanta simgesinden firmanı değiştirebilirsin');sfx.pick()},6500)}}
// hassas ürün yalnız çarpmada değil, sert frende, hızlı virajda ve kaldırıma çıkınca da zarar görür
let shT_=0,curb=0;
function shake(dt,tr){const v=abs(pl.v),g=groundY(pl.x,pl.z),step=abs(g-curb)>.1&&!isBridgeZ(pl.z)&&v>6;curb=g;shT_-=dt;
  for(const j of jobs){if(!(j.lv>3)||!(j.i>0||j.stages[0].k!=='pick'))continue;const k=(j.lv-3)*(j.liq?1.3:1)*(1-S.up.canta*.22)*(bk().safe||1)*(j.firm?fm().safe||1:1);let d=0;if(inp.b&&pl.v>9)d+=1.7*dt;if(v*abs(tr)>19)d+=2*dt;if(step)d+=1.1;if(!d)continue;j.cond=max(0,j.cond-d*k);j.shk=(j.shk||0)+d*k;if(j.shk>2&&shT_<0){j.shk=0;shT_=9;toast(j.liq?'İçecek dökülüyor':'Paket sarsılıyor','Yumuşak fren yap, virajı yavaş al')}}}
function advance(j){const s=j.stages[j.i];if(j.i<j.stages.length-1){j.i++;rtT=0;if(s.k==='pick'){toast('Paket sende',j.stages[j.i].addr+', '+j.stages[j.i].d);sfx.pick();speak('paket',450)}else if(s.k==='find'){toast('Pamuk bulundu!','Sahibine götür');sfx.cat()}else{tone(880,0,.2);if(s.k==='drop')toast('Teslim edildi','Sıradaki: '+j.stages[j.i].addr)}}else finish(j,true)}
function update(dt){
  gt+=dt;const pw=wet;
  if(net.on){const d=(sharedHour()-hour+24)%24;hour+=d>22?0:min(d,dt*1.5+dt/60)}   // çevrimiçinde ortak saate hızlıca yetiş
  else hour+=dt/60;                              // 1 saniye = 1 dakika
  goldOffer();netSend(dt);
  if(hour>=24){hour-=24;wetNext=rr(6,20);if(!net.on)newDay(null)}
  if(net.on){const k=dayNo();if(S.dkey===null)S.dkey=k;else if(S.dkey!==k)newDay(k)}     // çevrimiçinde gün herkeste aynı anda değişir
  bonusTick();
  jamT=rushOn===1&&abs(pl.v)<2.5&&jobs.length&&cars.some(c=>c.on&&abs(c.x-pl.x)+abs(c.z-pl.z)<11)?jamT+dt:0;if(jamT>5&&gt-jamL>90){jamL=gt;speak('trafik')}
  {const r_=hour>=12&&hour<18?1:hour>=22||hour<5?2:0;if(r_!==rushOn){if(rushOn!==null&&r_)toast(r_>1?'Şehir sakinleşti':'Trafik yoğunlaştı',r_>1?'Yollar boş, gaz serbest':'18.00’e kadar yollar kalabalık, süreler biraz uzun');rushOn=r_}}
  if(net.on)wetT=sharedRain()?1:0;else if(hour>wetNext&&hour<wetNext+.1)wetT=1;if(!net.on&&wetT&&(hour>wetNext+2.6||hour<wetNext-1)){wetT=0;wetNext=hour+rr(5,11)}
  wet=lerp(wet,wetT,1-Math.exp(-dt*.25));if(wet<.002)wet=0;if(pw<.4&&wet>=.4)toast('Yağmur başladı','Yollar kaygan, siparişler %25 zamlı'),speak('yagmur',900);
  // sürüş
  const st=clamp(inp.r-inp.l+inp.joy,-1,1);pl.st+=(st-pl.st)*min(1,dt*9);
  const vm=vmax(),grip=1-wet*(.38-S.up.fren*.1),walk=groundY(pl.x,pl.z)===.16;
  if(inp.b){pl.v-=(pl.v>.3?(bk().br+S.up.fren*3.5)*grip:5)*dt;pl.v=max(pl.v,-4)}
  else if(inp.g){const a=(gas()<=0?3:bk().ac+S.up.hiz)*max(-.8,1-(max(pl.v,0)/vm)**1.6);pl.v+=(pl.v<0?16:a)*dt}
  else pl.v-=sign(pl.v)*min(abs(pl.v),(1.6+abs(pl.v)*.1)*dt);
  if(walk&&pl.v>11)pl.v-=9*dt;
  const tr=pl.st*bk().tn*ss(0,5,abs(pl.v))*(1-.62*clamp(abs(pl.v)/32,0,1))*(.75+.25*grip);
  pl.a-=tr*dt*sign(pl.v||1);
  const oy=pl.y;pl.x+=sin(pl.a)*pl.v*dt;pl.z+=cos(pl.a)*pl.v*dt;pl.hit-=dt;hornT-=dt;collide();
  pl.y=lerp(pl.y,groundY(pl.x,pl.z),min(1,dt*16));pl.py=lerp(pl.py,abs(pl.v)>1?Math.atan2(pl.y-oy,abs(pl.v)*dt):0,min(1,dt*9));
  pl.ln=lerp(pl.ln,tr*abs(pl.v)*.027,min(1,dt*8));
  shake(dt,tr);
  for(const c of cars)stepCar(c,dt,gt);
  // karın ve depo
  S.food=max(0,S.food-dt*.19);if(gas()>0){S.gas[S.bike]=max(0,gas()-(abs(pl.v)*(inp.g?1:.35)+.4)*dt/(bk().km*1000));if(gas()<=0){toast(bk().el?'Şarj bitti':'Benzin bitti','Motoru itebilir ya da yol yardım çağırabilirsin');sfx.bad()}}
  const wf=S.food<=0?2:S.food<25?1:0,wg=gas()<=0?2:gas()<.2?1:0;
  if(wf>warnF)toast(wf>1?'Açlıktan gücün kalmadı':'Karnın acıktı','Çatal simgesine dokun, en yakın lokantayı göstereyim'),tone(110,0,.5,'sine',.4,70),speak('acik',900);
  if(wg===1&&warnG===0)toast(bk().el?'Şarj azaldı':'Benzin azaldı','Pompa simgesine dokun, en yakın istasyonu göstereyim'),tone(330,0,.2),tone(330,.25,.2),speak('depo',900);warnF=wf;warnG=wg;
  for(const p of places){const d=hypot(p.x-pl.x,p.z-pl.z);if(d>8)p.in=0;else if(!p.in&&d<5.2&&abs(pl.v)<4){p.in=1;if(detour===p){detour=null;rtT=0}visit(p);break}}
  // işler
  for(const j of[...jobs]){j.t-=dt;if(j.t<0&&j.t+dt>=0){toast('Süre doldu','45 saniye içinde yetişirsen yarım ücret');sfx.bad()}if(j.t<(j.gold?0:-45)){finish(j,false);continue}
    const s=j.stages[j.i],d=hypot(s.x-pl.x,s.z-pl.z);if(d<(s.k==='pass'?7:4.6)&&(s.k==='pass'||abs(pl.v)<5)){advance(j)}}
  if(offer){offer.left-=dt;$('ob').style.width=clamp(offer.left/14,0,1)*100+'%';if(offer.left<0)hideOffer(rr(4,9))}
  else if(jobs.length<cap_()){offerT-=dt;if(offerT<0)showOffer(makeOrder())}
  for(const n of npcs){n.cool-=dt;if(n.cool<0&&!offer&&!paused&&hypot(n.s.x-pl.x,n.s.z-pl.z)<4.5&&abs(pl.v)<4){if(jobs.length>=cap_()){toast('Çantan dolu','Önce elindeki işi bitir');n.cool=6}else talk(n)}}
  const c=clamp(floor(pl.x/P+NX/2),0,NX-1),r=clamp(floor(pl.z/P+NZ/2),0,NZ-1),dn=c===9||c===10?'Boğaz':DIST(c,r);if(dn!==curD){curD=dn;place(dn)}
  rtT-=dt;if(rtT<0){rtT=.25;const s=target();if(s){rt=route(pl.x,pl.z,s.cx??s.x,s.cz??s.z,pl.a)}else rt=null}
  if(ac&&eng){const el=bk().el,dead=gas()<=0,f=(el?150+abs(pl.v)*17:[52,46,0,34,62][S.bike]+abs(pl.v)*[5.2,4.4,0,3.1,5.4][S.bike])+(inp.g?14:0);for(const o of eng)o.frequency.setTargetAtTime(f*o.k,ac.currentTime,.06);engF.frequency.setTargetAtTime(260+abs(pl.v)*36+(inp.g?300:0),ac.currentTime,.08);engG.gain.setTargetAtTime(dead?0:(el?.03:.1)+(inp.g?.09:0)*(el?.4:1),ac.currentTime,.08);rainGn.gain.setTargetAtTime(wet*.12,ac.currentTime,.3)}
}

/* ───────── Görüntü ───────── */
const HB=(P-RW)/2-2.1;
function pedPos(p){const L=HB*2,s=((p.s%(L*4))+L*4)%(L*4),k=floor(s/L),u=s-k*L-HB;const[c,r]=p.cell,x=X(c)+P/2,z=Z(r)+P/2;return[[x+u,z-HB,PI/2],[x+HB,z+u,0],[x-u,z+HB,-PI/2],[x-HB,z-u,PI]][k]}
function drawPeople(dt){
  const j=jobs[sel],s=j&&j.stages[j.i];
  if(s&&s.k!=='pass'&&s.k!=='find'&&hypot(s.x-pl.x,s.z-pl.z)<140){const x=s.x-s.nx*4,z=s.z-s.nz*4;putPed(0,x,.16,z,Math.atan2(pl.x-x,pl.z-z),0)}else{ped.s.setMatrixAt(0,HID);ped.k.setMatrixAt(0,HID);ped.l.setMatrixAt(0,HID);ped.l.setMatrixAt(1,HID)}
  npcs.forEach((n,i)=>{const x=n.s.x-n.s.nx*4,z=n.s.z-n.s.nz*4;putPed(1+i,x,.16,z,Math.atan2(pl.x-x,pl.z-z),0)});
  let ns=RESV;for(let i=RESV;i<NP;i++){const p=people[i];let q=p.cell&&pedPos(p);if(i-RESV>=pedN()&&(!q||hypot(q[0]-pl.x,q[1]-pl.z)>55)){p.cell=null;continue}
    if(!q||hypot(q[0]-pl.x,q[1]-pl.z)>150){const c=cells.filter(c=>abs(X(c.c)+P/2-pl.x)<120&&abs(Z(c.r)+P/2-pl.z)<120);if(!c.length){continue}const w=pick(c);p.cell=[w.c,w.r];p.s=rr(0,HB*8);q=pedPos(p);if(p.seen&&hypot(q[0]-pl.x,q[1]-pl.z)<40){p.cell=null;continue}p.seen=1}
    const dx=q[0]+p.ox-pl.x,dz=q[1]+p.oz-pl.z,d=hypot(dx,dz),fl=(d<4&&abs(pl.v)>1)||(hornT>0&&d<12);
    if(d<1.25&&abs(pl.v)>2.2&&!(p.hop>0)){p.hop=.7;const s=sign(dx*cos(pl.a)-dz*sin(pl.a))||1;p.hx=cos(pl.a)*s*5;p.hz=-sin(pl.a)*s*5;pl.v*=.8;tone(190,0,.12,'sine',.35,90);native('kapidaHaptic','medium');speak('yaya')}
    if(p.hop>0){p.hop-=dt;p.ox+=p.hx*dt;p.oz+=p.hz*dt}else if(fl){p.ox+=dx/d*6*dt;p.oz+=dz/d*6*dt}else{p.ox*=1-min(1,dt*.8);p.oz*=1-min(1,dt*.8)}
    p.s+=p.v*dt*(fl?0:1);p.ph+=dt*abs(p.v)*4.4*(fl?2:1);if(!inView(q[0],q[1],LITE?75:125,10))continue;if(pedSlot[ns]!==p){pedSlot[ns]=p;ped.s.setColorAt(ns,p.c);ped.l.setColorAt(ns*2,p.p);ped.l.setColorAt(ns*2+1,p.p);ped.s.instanceColor.needsUpdate=ped.l.instanceColor.needsUpdate=true}putPed(ns++,q[0]+p.ox,groundY(q[0]+p.ox,q[1]+p.oz)+(p.hop>0?sin((.7-p.hop)/.7*PI)*.9:0),q[1]+p.oz,q[2]+(p.v<0?PI:0),p.ph)}
  ped.s.count=ped.k.count=ns;ped.l.count=ns*2;for(const m of Object.values(ped))m.instanceMatrix.needsUpdate=true;
}
const catM=new T.Mesh(pg([[new T.CapsuleGeometry(.13,.3,4,10),'#f7f4ee',0,.28,0,PI/2],[sph(.13),'#f7f4ee',0,.46,.3],[new T.ConeGeometry(.05,.1,4),'#e8b0a0',.07,.6,.3],[new T.ConeGeometry(.05,.1,4),'#e8b0a0',-.07,.6,.3],[limb([0,.35,-.28],[0,.72,-.42],.035),'#d9d2c4'],...[[.08,.15],[-.08,.15],[.08,-.18],[-.08,-.18]].map(p=>[cyl(.03,.03,.2,6),'#f7f4ee',p[0],.1,p[1]])]),pMat);catM.scale.setScalar(2);scene.add(catM);catM.visible=false;
const NIGHT=C('#7f8fb2');
// oyuncudan (x,z) noktasına giden çizginin duvara değmeden gidilebilen oranı
function solidAt(x,z,m){const k=cellBox.get(floor(x/P+NX/2)+','+floor(z/P+NZ/2));if(!k)return false;for(const b of k)if(!b.soft&&b.h>2.5&&x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m)return true;return false}
function clearTo(x,z){const dx=x-pl.x,dz=z-pl.z,L=hypot(dx,dz),n=max(1,Math.ceil(L/.25));for(let i=1;i<=n;i++)if(solidAt(pl.x+dx*i/n,pl.z+dz*i/n,.5))return max(.12,(i-1)/n);return 1}
const _gr=new T.Color(),camP=new T.Vector3(),camL=new T.Vector3();// egzoz dumanı, yağmurda su perdesi, kaldırımda toz
const pf=[],pfT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');for(let i=0;i<26;i++){const x=32+rr(-13,13),y=32+rr(-13,13),r=rr(8,18),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.16)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}return new T.CanvasTexture(c)})();
for(let i=0;i<14;i++){const m=new T.Sprite(new T.SpriteMaterial({map:pfT,transparent:true,depthWrite:false,opacity:0}));m.visible=false;scene.add(m);pf.push({m,t:9,l:1})}let pfN=0,pfC=0;
function puffs(dt){const v=abs(pl.v),wetS=wet>.3&&v>5,dust=!wetS&&v>4&&groundY(pl.x,pl.z)===.16,ex=!bk().el&&inp.g&&v<13&&gas()>0;pfC-=dt;if(playing&&!gal&&pfC<0&&(wetS||dust||ex)){pfC=wetS?.05:.085;const p=pf[pfN++%pf.length],s=sin(pl.a),c=cos(pl.a);p.t=0;p.l=wetS?.5:.75;p.k=wetS?1.5:1;p.m.position.set(pl.x-s*1.1-c*.2+rr(-.1,.1),pl.y+(ex&&!dust?.42:.15),pl.z-c*1.1+s*.2+rr(-.1,.1));p.v=[-s*1.4+pl.v*s*.35,wetS?1.7:.55,-c*1.4+pl.v*c*.35];p.o=wetS?.5:dust?.34:.2;p.m.material.color.copy(now.hor).lerp(now.sun,.35).multiplyScalar(dust?.75:.95);p.m.material.rotation=rr(0,6)}
  for(const p of pf){p.t+=dt;const k=p.t/p.l;p.m.visible=k<1;if(k<1){p.m.position.x+=p.v[0]*dt;p.m.position.y+=p.v[1]*dt;p.m.position.z+=p.v[2]*dt;p.m.scale.setScalar((.25+k*1.25)*p.k);p.m.material.opacity=p.o*(1-k)*(1-k)}}}
let camR=0,camQ=[0,0],camInit=false,envH=-9,envW=-9,sigT=0,shT=0;
function visuals(dt,t){
  U.t.value=t;U.wet.value=wet;skyAt(hour,wet);U.lit.value=now.lit;skyU.night.value=ss(.7,1,now.lit)*(sunDir.y<0?1:0);
  if(abs(hour-envH)>(LITE?.4:.12)||abs(wet-envW)>.15){bakeEnv();envH=hour;envW=wet}
  scene.fog.color.copy(now.hor).lerp(now.glow,.12);scene.fog.density=now.fog;ren.toneMappingExposure=now.exp;
  sun.color.copy(now.sun);sun.intensity=now.si;hemi.color.copy(now.top).lerp(now.hor,.8);hemi.color.lerp(NIGHT,now.lit*.6);{const g=(hemi.color.r+hemi.color.g+hemi.color.b)/3;hemi.color.lerp(_gr.setRGB(g,g,g),.4)}hemi.intensity=1.75+.1*(1-now.lit);hemi.groundColor.copy(now.hor).multiplyScalar(.35);
  hills.material.color.set(0x4c5f52).lerp(scene.fog.color,.35);hills.material.emissive.copy(scene.fog.color).multiplyScalar(.55);
  const n=now.lit;bulbMat.color.setScalar(.25+.75*n);carLight.color.setScalar(.3+.7*n);poolMat.color.setRGB(1,.62,.32).multiplyScalar(n*1.05);cBeam.material.color.setRGB(1,.85,.6).multiplyScalar(n*.42);cBeam.visible=n>.05;
  spot.intensity=gal?55-n*8:n*70;beam.material.opacity=n*.4;beam.visible=n>.05;tailM.color.setRGB(1,.05,.02).multiplyScalar(inp.b?6:1+n*1.4);
  if(bloom){bloom.strength=gal?.14:lerp(.16,.5,n);bloom.threshold=lerp(1.6,.95,n)}
  for(const m of bag.txt)m.material.emissiveIntensity=.2+.22*n;
  for(const f of anim)f(t);
  // motor
  bike.position.set(pl.x,pl.y,pl.z);bike.rotation.set(-pl.py,pl.a,0,'YXZ');moves(dt,t);puffs(dt);
  for(const w of bikeM.wheels)w.rotation.x+=pl.v*dt/w.r;
  drawCars();drawPeople(dt);drawOthers(dt);
  sigT-=dt;if(sigT<0){sigT=.25;drawSig(gt,true);for(const[m,f,c,lo]of smallB){const d=hypot(c.x-cam.position.x,c.z-cam.position.z);m.visible=d<f+PADB&&d>=lo}}
  // işaret
  const s=target();mark.visible=!!s&&s.k!=='find';if(mark.visible){mark.position.set(s.x,0,s.z);mark.setColor(s===detour?WHI:s.k==='drop'?TUR:YEL);mark.gem.rotation.y=t*2;mark.gem.position.y=5+sin(t*2.6)*.3;mark.fade()}
  catM.visible=!!s&&s.k==='find';if(catM.visible){catM.position.set(s.x,.0,s.z);catM.rotation.y=sin(t*.7)*2}
  podium.visible=showB[0].visible=hypot(gx-pl.x,gz-pl.z)<190;for(const g of showB)g.visible=podium.visible;
  for(const n of npcs){n.b.gem.rotation.y=t*1.6;n.b.gem.position.y=4.2+sin(t*2)*.25;n.b.visible=hypot(n.s.x-pl.x,n.s.z-pl.z)<420;n.b.fade()}
  uArr.visible=uT&&playing&&!gal&&!!target();if(uArr.visible){const q=13+max(0,pl.v)*.35,x=pl.x+sin(pl.a)*q,z=pl.z+cos(pl.a)*q,y=groundY(x,z),y2=groundY(x+sin(pl.a)*2,z+cos(pl.a)*2);uArr.position.set(x,y+.14,z);uArr.rotation.set(-Math.atan2(y2-y,2),pl.a,0,'YXZ');uArr.scale.setScalar(1.25+.06*sin(t*6));uArr.material.opacity=.8+.2*sin(t*6)}
  rib.visible=!!rt&&playing&&!gal&&!uT&&!!target()&&rt.pts.length>1;if(rib.visible)drawRib();
  {const n=uT?{k:'u',a:pl.a,x:pl.x+sin(pl.a)*(14+max(0,pl.v)*.3),z:pl.z+cos(pl.a)*(14+max(0,pl.v)*.3)}:turnA.g;turnA.visible=!!n&&playing&&!gal&&!!target();if(turnA.visible){turnA.position.set(n.x+sin(n.a)*5,groundY(n.x,n.z)+6.2+sin(t*3)*.25,n.z+cos(n.a)*5);turnA.rotation.y=n.a;turnA.scale.setScalar(.72);turnA.l.visible=n.k==='l';turnA.r.visible=n.k==='r';turnA.u.visible=n.k==='u'}}
  // kamera
  const asp=cam.aspect;
  if(gal){const a=.75+sin(t*.25)*.75;podium.rotation.y=t*.35;const d=asp<1?4.9:4.2;cam.position.set(gx+sin(a)*d*.6,2.3,gz+d);cam.lookAt(gx+(asp<1?0:.9),asp<1?.35:1.2,gz);cam.fov=asp<1?56:48}
  else if(!playing){const w=asp<1,q=sin(t*.13)*.35;cam.position.set(pl.x+(w?7.2:4.9)-q*.3,w?1.9:1.3,pl.z+(w?1.25:1.75)+q*(w?.25:.5));cam.lookAt(pl.x-9,w?-4.4:2.2,pl.z+(w?1.25:2.9));cam.fov=w?78:52}
  else{const v=abs(pl.v),dist=(asp<1?4.6:3.7)+v*.055,ht=1.98+v*.01;const k2=clearTo(pl.x-sin(pl.a)*dist,pl.z-cos(pl.a)*dist)*dist,tx=pl.x-sin(pl.a)*k2,tz=pl.z-cos(pl.a)*k2;
    const e=1-Math.exp(-dt*8.5),ty=max(pl.y,groundY(tx,tz))+min(4.1,ht+(dist-k2)*.5);_v.set(tx,ty,tz);if(!camInit){camP.copy(_v);camInit=true;camL.set(pl.x,pl.y+1.5,pl.z);camR=0}{const mx_=clamp(pl.x-camQ[0],-3,3),mz_=clamp(pl.z-camQ[1],-3,3);camP.x+=mx_*.86;camP.z+=mz_*.86;camL.x+=mx_*.9;camL.z+=mz_*.9}camQ[0]=pl.x;camQ[1]=pl.z;camP.lerp(_v,e);{const c=clearTo(camP.x,camP.z);if(c<1){camP.x=lerp(pl.x,camP.x,c);camP.z=lerp(pl.z,camP.z,c)}camP.y=max(camP.y,groundY(camP.x,camP.z)+1.3)}
    // ileriye ve virajın içine bakar, hızla açılır, gövdeyle yatar
    const near=ss(.25,.85,hypot(camP.x-pl.x,camP.z-pl.z)/dist),lk=lerp(1.1,7+v*.12,near),sd=-pl.st*ss(3,12,v)*1.5*near;_v.set(pl.x+sin(pl.a)*lk+cos(pl.a)*sd,pl.y+lerp(.7,1.62+(asp<1?.2:0),near),pl.z+cos(pl.a)*lk-sin(pl.a)*sd);camL.lerp(_v,1-Math.exp(-dt*11));cam.position.copy(camP);cam.position.y+=spr.b*.4;if(pl.hit>0){const k=max(0,pl.hit)*.28;cam.position.x+=sin(t*61)*k;cam.position.y+=sin(t*73)*k}cam.lookAt(camL);camR+=(-pl.ln*.24-camR)*(1-Math.exp(-dt*7));cam.rotateZ(camR);cam.fov=(asp<1?70:58)+min(24,v*.66)}
  cam.updateProjectionMatrix();dome.position.copy(cam.position);
  // gölge: oyuncunun önündeki alanı izler
  const fx=pl.x+sin(pl.a)*(LITE?20:28),fz=pl.z+cos(pl.a)*(LITE?20:28);const sn=1.2;sun.target.position.set(round(fx/sn)*sn,0,round(fz/sn)*sn);sun.position.copy(sun.target.position).addScaledVector(lightDir,260);
  rain.visible=wet>.05;if(rain.visible){rainM.opacity=wet*.32;rain.position.set(cam.position.x,cam.position.y-9,cam.position.z)}
}

/* ───────── Çevrimiçi: aynı şehirde diğer kuryeler ─────────
   İki taşıyıcı: Claude sayfasında 'room', uygulamada kendi sunucun (window.KAPIDA_SERVER, server/ klasörü).
   Herkes yalnız kendi durumunu yollar. Gelen her değer süzülür; trafik ve sıradan siparişler her cihazda ayrıdır. */
/* Sohbet süzgeci: sunucudakiyle aynı (server/core.js) */
const START = ['orospu','siktir','sikey','siker','sikti','sikim','amcik','yarrak','yarak','ibne','kahpe','pezeveng','pezevenk','gavat','yavsak','serefsiz','gotver','fuck','motherf','bitch','cunt','shit'];
const EXACT = ['amk','aq','mk','sik','awk','amq'], TAM = ['piç','piçi','göt','götü','oç','amına','amını'];   // TAM: Türkçe harfiyle birebir, 'got', 'pic', 'Amina' takılmasın
const flat = w => w.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i')
  .replace(/[013457$@]/g, c => ({0:'o',1:'i',3:'e',4:'a',5:'s',7:'t','$':'s','@':'a'})[c]).replace(/[^a-z]/g, '').replace(/(.)\1{2,}/g, '$1');
const rude = (w, extra = []) => { const l = w.toLocaleLowerCase('tr-TR').replace(/[^\p{L}\p{N}$@]/gu, ''), f = flat(w), sh = /[şı]/.test(l);   // 'şık', 'sıktı' temiz kelimeler
  return !!f && (TAM.includes(l) || !(sh && f.startsWith('sik')) && (EXACT.includes(f) || START.some(s => f.startsWith(s))) || extra.some(s => f.includes(s))) };
function cleanText(t, extra) {
  return String(t ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/(https?:\/\/|www\.)\S+|\S+@\S+\.\S+|\b[\w-]+\.(com|net|org|io|me|gg|tr|ru|xyz)\b\S*/giu, '[bağlantı] ')
    .replace(/(\d[\s().-]*){7,}/g, '[numara] ').replace(/\s+/g, ' ').trim().slice(0, 80)
    .split(' ').map(w => rude(w, extra) ? '***' : w).join(' ');
}

if(!/^[0-9a-f]{32}$/.test(S.tok))S.tok=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
const chat={log:[],n:0,last:null,seen:0,at:-9e9};
const net={me:'',on:false,via:'',peers:new Map(),put:null,hc:0,win:null,sent:'',sT:0,seen:-1};
const others=()=>[...net.peers.values()];
const num=(v,a,b,d=0)=>Number.isFinite(v)?clamp(v,a,b):d;
function takePeer(id,k){
  if(!k||typeof k!=='object')return;const n=cleanName(k.n);if(n.length<2)return;
  let p=net.peers.get(id);const fresh=!p;if(!p){if(net.peers.size>60)return;p={id,x:num(k.x,lx0,lx1),z:num(k.z,lz0,lz1),a:num(k.a,-99,99),ln:0,hc:num(k.hc,0,1e9),o:null};net.peers.set(id,p)}
  if(typeof k.u==='string'&&/^[0-9a-f]{12}$/.test(k.u))p.u=k.u;
  if(net.via==='room'&&Array.isArray(k.m)&&k.m[0]!==p.m){const old=p.m;p.m=k.m[0];if(old!==undefined||Date.now()-num(k.m[2],0,9e15)<8000)heard(id,p.u,n,k.m[1])}
  Object.assign(p,{n,tx:num(k.x,lx0,lx1),tz:num(k.z,lz0,lz1),ta:num(k.a,-99,99),v:num(k.v,-5,60),b:floor(num(k.b,0,4)),f:floor(num(k.f,0,6)),c:/^#[0-9a-f]{6}$/i.test(k.c)?k.c:'#e8402a',d:floor(num(k.d,0,1e6)),t:performance.now()});
  if(!fresh&&num(k.hc,0,1e9)>p.hc&&playing){const d=hypot(p.tx-pl.x,p.tz-pl.z);if(d<110&&ac&&Object.hasOwn(HORNS,k.h)){const g=ac.createGain();g.gain.value=(1-d/110)**1.5;g.connect(mg);playHorn(k.h,ac,g);p.beep=1}}p.hc=num(k.hc,0,1e9);
  if(k.w&&k.w.r===goldRound()&&net.lost!==k.w.r&&net.win?.r!==k.w.r){net.lost=k.w.r;if(offer?.gold)hideOffer(6);const j=jobs.find(j=>j.gold===k.w.r);if(j){dropJob(j);sfx.bad()}if(playing)toast(n+' altın paketi kaptı',j?'Bir dahaki tura!':'Yeni tur birazdan')}
  if(fresh&&playing&&performance.now()-net.t0>4000)toast(n+' vardiyaya katıldı',FIRMS[p.f].n+' kuryesi');
}
// ── sohbet
function heard(id,u,n,t){t=cleanText(t);n=cleanName(n)||'Kurye';if(!t||!S.chat||u&&S.mute.includes(u))return;const mine=id==='me'||u&&u===net.me;chat.log.push({u,n,t,mine,at:performance.now()});if(chat.log.length>50)chat.log.shift();const p=net.peers.get(id);if(p&&!mine){p.say=t;p.sayT=6;p.sayNew=1}if(!mine){if($('chat').hidden)chat.seen++;if(playing)tone(880,0,.07,'sine',.12)}chatUI()}
function say(t){t=cleanText(t);const now=performance.now();if(!t||!net.on)return false;if(now-chat.at<1300){$('cw').textContent='Biraz yavaş, art arda gönderme';return false}chat.at=now;$('cw').textContent='';
  if(net.via==='server')net.raw({t:'c',s:t});else{chat.last=[++chat.n,t,Date.now()];net.sent='';net.sT=0;netSend(0);heard('me',net.me,S.name,t)}return true}
function chatUI(){$('cn').textContent=chat.seen||'';$('cbtn').hidden=!net.on||!S.chat;
  $('log').replaceChildren(...chat.log.filter(m=>performance.now()-m.at<9000).slice(-3).map(m=>{const e=document.createElement('div'),b=document.createElement('b');b.textContent=m.n+': ';e.append(b,m.t);return e}));
  if($('chat').hidden)return;const L=$('cl');L.replaceChildren(...chat.log.map(m=>{const e=document.createElement('div'),b=document.createElement('b'),t=document.createElement('span');e.className='cm'+(m.mine?' me':'');b.textContent=m.n;t.textContent=m.t;e.append(b,t);if(!m.mine&&m.u){const x=document.createElement('div');x.className='ca';x.hidden=true;const mk=(n,f)=>{const q=document.createElement('button');q.textContent=n;q.onclick=ev=>{ev.stopPropagation();f()};x.append(q)};
      mk('Sustur',()=>{S.mute=[...new Set([...S.mute,m.u])].slice(-200);chat.log=chat.log.filter(q=>q.u!==m.u);save();$('cw').textContent=m.n+' susturuldu. Garajdan geri alabilirsin.';chatUI()});
      if(net.via==='server')mk('Bildir ve sustur',()=>{net.raw({t:'r',u:m.u});S.mute=[...new Set([...S.mute,m.u])].slice(-200);chat.log=chat.log.filter(q=>q.u!==m.u);save();$('cw').textContent=m.n+' bildirildi ve susturuldu.';chatUI()});e.append(x);e.onclick=()=>{x.hidden=!x.hidden}}return e}));
  if(!chat.log.length){const e=document.createElement('p');e.textContent='Henüz mesaj yok. İlk selamı sen ver.';L.append(e)}L.scrollTop=1e6}
setInterval(()=>{if($('log').childElementCount)chatUI()},1000);
$('cbtn').onclick=()=>{chat.seen=0;$('chat').hidden=false;paused=true;inp.g=inp.b=inp.l=inp.r=inp.joy=0;$('cw').textContent='';chatUI()};
$('cf').onsubmit=e=>{e.preventDefault();if(say($('ci').value))$('ci').value=''};
$('cq').replaceChildren(...['Selam!','Yarışalım mı?','Altın paket benim!','Yol ver!','Kolay gelsin','Teşekkürler'].map(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>say(t);return b}));
function bubTex(t){const c=document.createElement('canvas'),g=c.getContext('2d'),F='700 40px Barlow,system-ui,sans-serif';c.width=640;g.font=F;const L=[''];for(const w of t.split(' ')){const k=(L[L.length-1]+' '+w).trim();if(g.measureText(k).width>570&&L[L.length-1]&&L.length<3)L.push(w);else L[L.length-1]=k}c.height=L.length*50+44;g.font=F;const W=min(632,max(...L.map(l=>g.measureText(l).width))+52),x=(640-W)/2,h=c.height-20;g.fillStyle='#17191c';g.beginPath();g.roundRect(x,2,W,h,22);g.fill();g.beginPath();g.moveTo(302,h);g.lineTo(338,h);g.lineTo(320,h+18);g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';L.forEach((l,i)=>g.fillText(l,320,30+i*50,600));const x2=new T.CanvasTexture(c);x2.colorSpace=T.SRGBColorSpace;x2.r=c.height/640;return x2}
function lostPeer(id){const p=net.peers.get(id);if(p){dropModel(p);net.peers.delete(id)}}
const myState=()=>({n:S.name,...(net.via==='room'?{u:net.me,...(chat.last?{m:chat.last}:{})}:{}),x:+pl.x.toFixed(1),z:+pl.z.toFixed(1),a:+(pl.a%(2*PI)).toFixed(2),v:paused?0:+pl.v.toFixed(1),b:S.bike,c:S.color,f:S.firm??0,d:S.done,h:S.horn,hc:net.hc,...(net.win?{w:net.win}:{})});
function netSend(dt){net.sT-=dt;if(!net.put||net.sT>0||!playing)return;net.sT=net.via==='server'?.2:.1;const k=myState(),j=JSON.stringify(k);if(j===net.sent)return;net.sent=j;net.put(k)}
async function publicId(t){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('kapida:'+t));return[...new Uint8Array(h)].slice(0,6).map(b=>b.toString(16).padStart(2,'0')).join('')}
async function goRoom(){
  const c=window.claude;if(!c?.use)return;publicId(S.tok).then(u=>net.me=u).catch(()=>{});const room=await c.use('room').catch(()=>null);if(!room||net.on)return;
  const dead=()=>{net.on=false;net.put=null;for(const id of[...net.peers.keys()])lostPeer(id);netUI()};
  room.onConnection(ok=>{net.on=ok;if(ok){net.via='room';net.t0??=performance.now();net.put=k=>room.presence({k}).catch(()=>{});net.sent=''}netUI()},dead);
  room.onPeers(({peers,left})=>{for(const q of left)lostPeer(q.peer);for(const q of peers)if(!q.sameTab&&q.kind==='viewer'&&q.presence.k)takePeer(q.peer,q.presence.k);netUI()},dead);
}
function goServer(url,wait=1000){
  let ws;try{ws=new WebSocket(url)}catch{return}
  ws.onopen=()=>{wait=1000;ws.send(JSON.stringify({t:'h',k:S.tok}));net.raw=m=>ws.readyState===1&&ws.send(JSON.stringify(m))};
  const ready=()=>{net.on=true;net.via='server';net.t0=performance.now();net.sent='';net.put=net.raw;netUI()};let ban=false;
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.me){net.me=m.me;ready()}if(m.ban){ban=true;toast('Çevrimiçi kapalı','Bu cihaz sohbet kuralları yüzünden çevrimiçinden çıkarıldı')}if(m.mute){$('cw').textContent='Birden çok kişi seni bildirdi, bu turda yazamazsın'}if(m.c)heard(...m.c);for(const id of m.l||[])lostPeer(id);for(const[id,k]of m.u||[])takePeer(id,k);netUI()};
  ws.onclose=()=>{net.on=false;net.put=null;for(const id of[...net.peers.keys()])lostPeer(id);netUI();if(!ban)setTimeout(()=>goServer(url,min(wait*2,30000)),wait*(1+Math.random()))};
}
async function goCloud(){
  const c=window.claude;if(!c?.use)return;const[db,user]=await Promise.all([c.use('db').catch(()=>null),c.use('user').catch(()=>null)]);const id=await user?.id();if(!db||!id)return;
  const doc=db.doc('data/users/'+id+'/save');let sn;try{sn=await doc.get()}catch{return}
  if(sn.exists){const d=sn.data();if(d.at>S.at0&&d.done>=S.done){const was=playing,tok=S.tok;Object.assign(S,JSON.parse(JSON.stringify(d)));S.tok=tok;S.at0=d.at;paint.color.set(S.color);setBike(S.bike);if(S.firm!==null)setFirm(S.firm);if(was){restore();toast('Kaydın yüklendi',tl(S.money)+', '+S.done+' teslimat')}else startUI()}}
  else if(sn.metadata.fromCache)return;
  cloud.doc=doc;setInterval(async()=>{if(!cloud.dirty||cloud.busy||!playing)return;cloud.busy=true;cloud.dirty=false;const{at0,tok,ses,user,rev,dirty,...d}=S;try{await doc.set(JSON.parse(JSON.stringify(d)))}catch(e){cloud.dirty=e.code==='unavailable'}cloud.busy=false},15000);
}
// ortak saat: 1 gerçek saniye = 1 oyun dakikası, herkeste aynı an
const h01=n=>{let x=Math.imul(n^0x9e3779b9,0x85ebca6b);x^=x>>>13;x=Math.imul(x,0xc2b2ae35);return((x^x>>>16)>>>0)/4294967296};
const sharedHour=()=>Date.now()/60000%24;
function sharedRain(){const d=floor(Date.now()/1440000),a=5+h01(d)*15;return h01(d+7777)<.6&&hour>a&&hour<a+2.6}
// altın paket: 4 dakikada bir herkese aynı adres, ilk teslim eden kazanır
const GOLD=240000,goldRound=()=>floor(Date.now()/GOLD);
function goldOffer(){const n=goldRound(),el=(Date.now()%GOLD)/1000;if(net.seen===n||net.lost===n||el>90||!net.peers.size||offer||jobs.length>=cap_())return;net.seen=n;
  const a=stops[floor(h01(n)*stops.length)],far=stops.filter(s=>{const d=hypot(s.x-a.x,s.z-a.z);return d>300&&d<700}),b=far[floor(h01(n+31)*far.length)],l=route(pl.x,pl.z,a.x,a.z).len+route(a.x,a.z,b.x,b.z).len;
  showOffer({title:'Altın paket yarışı',gold:n,lv:2,frag:.8,len:l,time:round(236-el),pay:700,stages:[{k:'pick',...a},{k:'drop',...b}]})}
function dropJob(j){jobs.splice(jobs.indexOf(j),1);sel=clamp(sel,0,max(0,jobs.length-1));rt=null;rtT=0;jobSig=''}
// diğer kuryelerin modeli
const bagProto=[],jkMats=[];
function tagTex(n,f){const c=document.createElement('canvas');c.width=512;c.height=112;const g=c.getContext('2d');g.font='800 66px "Barlow Condensed","Arial Narrow",sans-serif';const w=min(496,g.measureText(n).width+64);g.fillStyle='#fffdf8';g.beginPath();g.roundRect((512-w)/2,8,w,92,18);g.fill();g.fillStyle=FIRMS[f].b;g.fillRect((512-w)/2+18,84,w-36,8);g.fillStyle='#17191c';g.textAlign='center';g.textBaseline='middle';g.fillText(n,256,48,440);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
function makeModel(p){const o=new T.Group(),ln=new T.Group();o.add(ln);const pm_=paintOf(p.c),m=bikeModel(p.b,pm_);ln.add(m);const rd=rider.clone(true);jkMats[p.f]??=Object.assign(jkM.clone(),{onBeforeCompile:clothM.onBeforeCompile,customProgramCacheKey:clothM.customProgramCacheKey});jkMats[p.f].color.set(FIRMS[p.f].j);rd.traverse(q=>{if(q.material===jkM)q.material=jkMats[p.f]});rd.rotation.z=0;for(const[n,v]of[['stand',0],['cheer',0],['armR',1],['legR',1]])rd.getObjectByName(n).visible=!!v;pose(rd,rd.getObjectByName('head'),m.ride);ln.add(rd);
  if(!bagProto[p.f]){bagProto[p.f]=new T.Group();buildBag(bagProto[p.f],p.f);for(const q of bagProto[p.f].txt)q.material.emissiveIntensity=.3}ln.add(bagProto[p.f].clone(true));
  const tg=new T.Sprite(new T.SpriteMaterial({map:tagTex(p.n,p.f),transparent:true,depthWrite:false,fog:false,toneMapped:false}));tg.position.y=2.75;o.add(tg);scene.add(o);p.o={g:o,ln,m,tg,pm:pm_,sig:p.b+p.c+p.f+p.n}}
function dropModel(p){if(!p.o)return;scene.remove(p.o.g);p.o.m.traverse(q=>{if(q.isMesh)q.geometry.dispose()});if(p.o.bb){p.o.bb.material.map.dispose();p.o.bb.material.dispose()}p.o.tg.material.map.dispose();p.o.tg.material.dispose();p.o.pm.dispose();p.o=null}
function drawOthers(dt){if(!net.peers.size)return;const near=others().map(p=>[hypot(p.tx-pl.x,p.tz-pl.z),p]).sort((a,b)=>a[0]-b[0]);
  near.forEach(([d,p],i)=>{const age=min(.6,(performance.now()-p.t)/1000),x=p.tx+sin(p.ta)*p.v*age,z=p.tz+cos(p.ta)*p.v*age,e=1-Math.exp(-dt*9);
    if(hypot(x-p.x,z-p.z)>25){p.x=x;p.z=z;p.a=p.ta}else{p.x+=(x-p.x)*e;p.z+=(z-p.z)*e}const da=angDiff(p.ta,p.a);p.a+=da*e;p.ln=lerp(p.ln,clamp(-da*p.v*.09,-.5,.5),e);
    if(i<12&&d<(p.o?320:270)){if(p.o&&p.o.sig!==p.b+p.c+p.f+p.n)dropModel(p);if(!p.o)makeModel(p);const o=p.o,y=groundY(p.x,p.z),y2=groundY(p.x+sin(p.a),p.z+cos(p.a));o.g.position.set(p.x,y,p.z);o.g.rotation.set(abs(y2-y)>.2?-Math.atan2(y2-y,1):0,p.a,0,'YXZ');o.ln.rotation.z=p.ln;for(const w of o.m.wheels)w.rotation.x+=p.v*dt/w.r;if(p.beep){p.beep=0;p.bT=.5}p.bT=max(0,(p.bT||0)-dt);const k=clamp(hypot(p.x-cam.position.x,p.z-cam.position.z)/11,1,5.5)*(1+p.bT*.5);o.tg.scale.set(2.9*k,.634*k,1);o.tg.position.y=2.45+.35*k;
      if(p.sayNew){p.sayNew=0;if(o.bb){o.g.remove(o.bb);o.bb.material.map.dispose();o.bb.material.dispose()}o.bb=new T.Sprite(new T.SpriteMaterial({map:bubTex(p.say),transparent:true,depthWrite:false,depthTest:false,fog:false,toneMapped:false}));o.bb.renderOrder=5;o.g.add(o.bb)}
      if(o.bb){p.sayT-=dt;o.bb.visible=p.sayT>0;const h=3.6*k*o.bb.material.map.r;o.bb.scale.set(3.6*k,h,1);o.bb.position.y=o.tg.position.y+.32*k+h/2}}else dropModel(p)})}
let ppl='';
function netUI(){$('menu').classList.toggle('nw',$('firm').classList.contains('nw'));$('mc').textContent=net.on&&net.peers.size?net.peers.size+1:'';$('cbtn').hidden=!net.on||!S.chat;const n=net.peers.size;$('ppl').classList.toggle('off',!net.on);$('pc').textContent=net.on?n+1:'';$('nets').textContent=net.on?(n?`Şehirde ${n} kurye daha var`:'Çevrimiçi, şehirde şimdilik yalnızsın'):'Tek kişilik';
  if($('people').hidden)return;const L=[{n:S.name+' (sen)',d:S.done,f:S.firm??0,b:S.bike},...others()].sort((a,b)=>b.d-a.d),k=JSON.stringify(L.map(p=>[p.n,p.d,p.f,p.b]));if(k===ppl)return;ppl=k;
  $('pl').replaceChildren(...L.map((p,i)=>{const e=document.createElement('div');e.className='pr';const a=document.createElement('b'),c=document.createElement('i'),t=document.createElement('div'),q=document.createElement('span'),d=document.createElement('b');a.textContent=i+1;c.style.background=FIRMS[p.f].b;const nm=document.createElement('b');nm.textContent=p.n;q.textContent=FIRMS[p.f].n+', '+BIKES[p.b].n;t.append(nm,q);d.textContent=p.d+' teslimat';e.append(a,c,t,d);return e}))}
$('ppl').onclick=()=>{$('people').hidden=false;$('pinfo').textContent=net.on?'Aynı sayfayı açan kuryeler aynı şehirde, aynı saatte sürüyor. İki kişi olunca birkaç dakikada bir altın paket yarışı başlar.':'Şu an tek kişiliksin. Bağlantı kurulunca diğer kuryeleri burada göreceksin.';ppl='';netUI()};

/* ───────── Gün hedefi ve bonus saatler ─────────
   Bir oyun günü 24 dakika. Aynı gün içinde atılan paket sayısı eşikleri geçince firma prim öder; hafta sonu primler %25 fazla.
   Bonus saatler günün numarasından üretilir: önceden belli değil gibi gelir ama çevrimiçi herkeste aynı ana denk gelir. */
const GUN=['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'], TIER=[[5,150],[10,350],[15,800]];
const dayNo=()=>floor(Date.now()/1440000), dayId=()=>net.on?dayNo():S.day-1, wkDay=()=>dayId()%7, dayHour=()=>net.on?sharedHour():hour;
const tierPay=v=>round(v*fm().pay*(wkDay()>4?1.25:1)/10)*10;
const leftS=h=>max(0,round((h-dayHour())*60));                 // oyun saati → gerçek saniye
function bonusWins(d){const L=[];if(h01(d*3+11)<.88)L.push(7+h01(d*3+12)*6);if(h01(d*3+13)<.6)L.push(15+h01(d*3+14)*5.5);
  return L.map((a,i)=>{const q=h01(d*5+21+i);return{a,b:a+3,m:q<.55?1.5:q<.9?2:3}})}
const bonusNow=()=>{const h=dayHour();return bonusWins(dayId()).find(w=>h>=w.a&&h<w.b)||null};
let bonOn=null,rushOn=null,jamT=0,jamL=-99;
function bonusTick(){const w=bonusNow(),k=w?dayId()+':'+w.a:null;if(k===bonOn)return;const was=bonOn;bonOn=k;
  if(w){toast('Bonus saat başladı! Ücret ×'+x1(w.m).replace(',00',''),mmss(leftS(w.b))+' boyunca teslim ettiğin her pakette');[660,880,1100,1320].forEach((f,i)=>tone(f,i*.09,.2));native('kapidaHaptic','success');speak('bonus',1100)}
  else if(was)toast('Bonus saat bitti','Yenisi her an başlayabilir')}
function newDay(k){if(S.dc)toast(`${GUN[(S.dkey??S.day-1)%7]} bitti`,`${S.dc} paket, ${tl(S.today)} kazandın`);S.day++;S.today=0;S.dc=0;S.dkey=k;save()}
function countPack(){S.dc++;const t=TIER.find(t=>t[0]===S.dc);if(!t)return;const v=tierPay(t[1]);S.money+=v;S.today+=v;setTimeout(()=>{toast(`Günün primi: +${tl(v)}`,`Bugün ${t[0]} paket attın`+(t===TIER[2]?', bütün hedefler tamam':`, sıradaki hedef ${TIER[TIER.indexOf(t)+1][0]} paket`));sfx.cash()},3200)}
function dayUI(){const n=TIER.find(t=>S.dc<t[0]),w=bonusNow();$('dt').textContent=n?`${S.dc}/${n[0]}`:S.dc+' paket';
  $('bon').hidden=!w;if(w){$('bt').textContent=`×${x1(w.m).replace(',00','')}`;$('bs').textContent=mmss(leftS(w.b))}}
$('day').onclick=()=>{const w=bonusNow();$('goalh').textContent=GUN[wkDay()]+' hedefleri';$('goalp').textContent=`Bugün ${S.dc} paket attın, ${tl(S.today)} kazandın. Günün bitmesine ${mmss(leftS(24))} var.`;
  $('goall').replaceChildren(...TIER.map(([n,v])=>{const e=document.createElement('div');e.className='up';e.innerHTML='<div><b></b><span></span></div><b></b><div class="bar"><i></i></div>';const q=e.querySelectorAll('b');q[0].textContent=n+' paket';e.querySelector('span').textContent=S.dc>=n?'Tamamlandı, primi aldın':`${n-S.dc} paket kaldı`;q[1].textContent=tl(tierPay(v));e.querySelector('i').style.width=min(1,S.dc/n)*100+'%';return e}));
  $('goalb2').textContent=w?`Şu an bonus saat: teslim ettiğin her paket ×${x1(w.m).replace(',00','')} öder, ${mmss(leftS(w.b))} kaldı.`:'Bonus saatler habersiz başlar ve 3 dakika sürer. O sırada teslim ettiğin paketler 1,5 ile 3 kat arası öder.';$('goals').hidden=false;paused=true};

/* ───────── Kalite ───────── */
let comp,bloom,Q=3,RS=1;                                          // RS: çözünürlük oranı, kare hızına göre değişir
const PR=()=>min(devicePixelRatio||1,(LITE&&!TOUCH?[.9,1,1.2,1.5]:[1,1.25,1.5,2])[Q])*RS;
const bSize=()=>{const s=ren.getDrawingBufferSize(new T.Vector2()),k=LITE?3:2;bloom.setSize(s.x/k,s.y/k)};
function setRes(r){RS=r;ren.setPixelRatio(PR());ren.setSize(innerWidth,innerHeight,false);if(comp){const s=ren.getDrawingBufferSize(new T.Vector2());comp.setSize(s.x,s.y);bSize()}}
function setQ(q){Q=q;const w=innerWidth,h=innerHeight;ren.setPixelRatio(PR());ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
  const sh=q>0;if(sun.castShadow!==sh)sun.castShadow=sh;const ms=q>(LITE?2:1)?2048:1024;if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);sun.shadow.map?.dispose();sun.shadow.map=null}
  if(comp){for(const x of comp.passes)x.dispose?.();comp.dispose()}comp=null;
  if(q>(LITE?1:0)){const s=ren.getDrawingBufferSize(new T.Vector2());comp=new EffectComposer(ren,new T.WebGLRenderTarget(s.x,s.y,{type:T.HalfFloatType,samples:q>1?4:0}));comp.addPass(new RenderPass(scene,cam));bloom=new UnrealBloomPass(new T.Vector2(s.x/2,s.y/2),.42,.55,1);bloom.materialHighPassFilter.fragmentShader=bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );','vec4 texel = texture2D( tDiffuse, vUv );texel=vec4(min(max(texel.rgb,vec3(0.)),vec3(40.)),1.);');comp.addPass(bloom);comp.addPass(new OutputPass());bSize()}}
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();setRes(RS)});
const draw=()=>{ring();comp?comp.render():ren.render(scene,cam)};
packSave=()=>{if(!playing)return;S.pos=[pl.x,pl.z,pl.a].map(v=>+v.toFixed(2));S.hour=+hour.toFixed(3);S.jobs=jobs.filter(j=>!j.gold).map(j=>({...j}))};
setInterval(()=>playing&&!paused&&save(),6000);
for(const e of['pagehide','visibilitychange'])addEventListener(e,()=>{if(playing&&(e==='pagehide'||document.hidden)&&!(SRV&&S.ses))save()});
function restore(){                 // kaldığın yerden: konum, saat, eldeki işler
  if(S.pos?.every(Number.isFinite)){[pl.x,pl.z,pl.a]=S.pos;pl.v=0;pl.y=groundY(pl.x,pl.z);camInit=false}
  if(Number.isFinite(S.hour))hour=clamp(S.hour,0,23.99);
  jobs=(Array.isArray(S.jobs)?S.jobs:[]).filter(j=>j?.stages?.[j.i]);for(const j of jobs)j.id=jid++;sel=0;rtT=0;jobSig='';for(const p of places)p.in=1}

/* Kare hızı yöneticisi: basamak basamak iner [kalite, çözünürlük]. Ekranın kendi hızı (düşük güç modunda 30) açılışta ölçülür. */
let STEP=LITE&&!TOUCH?[[2,1],[2,.88],[1,1],[1,.88]]:LITE?[[2,1],[2,.85],[1,.85],[1,.72],[0,.72],[0,.6]]:[[3,1],[3,.85],[2,.85],[2,.7],[1,.7],[0,.7]];
const gov={base:1/60,b:[],i:0,up:0,fail:0,bad:0,since:99,skip:30};
// bir kalite basamağının gölgelendiricilerini arkada hazırlar; hazır olmayan basamağa geçilmez
const warm=new Map();let rtA=null;
function warmQ(q){if(warm.has(q))return warm.get(q);const pr=(async()=>{if(!ren.compileAsync)return;const o=sun.castShadow,hid=[];scene.traverse(x=>{if(!x.visible){hid.push(x);x.visible=true}});let w;
  try{sun.castShadow=q>0;if(q>(LITE?1:0))ren.setRenderTarget(comp?comp.renderTarget1:(rtA??=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType})));w=ren.compileAsync(scene,cam)}catch{}
  ren.setRenderTarget(null);sun.castShadow=o;for(const x of hid)x.visible=false;await Promise.race([w,new Promise(f=>setTimeout(f,12000))])})();warm.set(q,pr);return pr}
async function setStep(i){const[q,r]=STEP[i];gov.i=i;if(q!==Q&&playing){try{if(!gov.lock)localStorage.setItem('kapida-hiz8',i)}catch{}gov.skip=45;gov.since=0;gov.up=0;const m=min(...STEP.map(e=>e[1]));if(RS>m)setRes(max(m,RS-.12));return}if(q!==Q&&!gov.busy){gov.busy=1;await warmQ(q);gov.busy=0;if(gov.i!==i||S.q!=='oto')return}
  gov.skip=q===Q?12:45;gov.since=0;gov.up=0;if(q!==Q){RS=r;setQ(q)}else setRes(r);try{if(!gov.lock)localStorage.setItem('kapida-hiz8',i)}catch{}}
function govern(raw){if(S.q!=='oto'||raw>.5||gov.busy)return;if(paused||gov.pl!==playing){gov.pl=playing;gov.skip=max(gov.skip,75);gov.b=[];return}if(gov.skip>0){gov.skip--;return}gov.b.push(raw);if(gov.b.length<45)return;
  const b=gov.b.sort((x,y)=>x-y),a=b.slice(9,-9).reduce((x,y)=>x+y)/(b.length-18);gov.b=[];gov.ms=a*1000;gov.since++;const want=max(gov.base,1/60);
  if(gov.was&&gov.since>=2){const w=gov.was;gov.was=0;if(a>w*.93&&a>want*1.13){gov.cpu=1;STEP=[...new Set(STEP.map(e=>e[0]))].map(q=>[q,1]);const k=STEP.findIndex(e=>e[0]===Q);setStep(min(k+1,STEP.length-1));return}}
  // en alta inmek işe yaramadıysa sınır başka yerde: net ve gölgeli orta ayara dön, orada kal
  if(gov.lock)return;if(gov.i===STEP.length-1&&gov.first&&gov.since>=3){const f=gov.first;gov.first=0;if(a>want*1.13&&a>f*.72){gov.lock=1;STEP=[[TOUCH?1:2,1]];setStep(0);return}}
  if(a>want*1.13){if(++gov.bad<2)return;gov.bad=0;if(gov.rose&&gov.since<6)gov.fail++;gov.rose=0;if(gov.i<STEP.length-1){const n=min(STEP.length-1,gov.i+(a>want*2?2:1));gov.was=0;gov.first||=a;setStep(n)}}
  else if(gov.bad=0,gov.i>0&&STEP[gov.i-1][0]===Q&&gov.fail<2&&++gov.up>=(gov.fail?60:14)){setStep(gov.i-1);gov.rose=1}}
let sdt=1/60;const smooth=r=>{sdt+=(r-sdt)*(abs(r-sdt)>sdt*.6?.5:.12);return sdt};       // titreyen kare aralığını yumuşatır
let last=0,hudT=0,clockT=0;
function frame(ms){
  requestAnimationFrame(frame);if(game.manual||gpu.lost)return;const raw=(ms-last)/1000;last=ms;const dt=clamp(smooth(min(raw,.1)),0,.05);if(document.hidden)return;
  if(!paused){clockT+=dt;if(playing)update(dt);else{gt+=dt;for(const c of cars)stepCar(c,dt,gt)}visuals(dt,clockT)}else{netSend(dt);if(gal){clockT+=dt;visuals(dt,clockT)}}
  draw();
  if(playing&&!gal){hudT-=dt;if(hudT<0){hudT=.1;hud();drawMini()}}
  govern(raw);
}
const game=window.game={S,pl,inp,cars,step(dt=1/60,n=1){for(let i=0;i<n;i++){clockT+=dt;if(playing)update(dt);visuals(dt,clockT)};if(playing){hud();drawMini()}},draw,set(o){if('hour'in o)hour=o.hour;if('wet'in o){wet=wetT=o.wet;wetNext=o.wet?hour:hour+6}},get jobs(){return jobs},get offer(){return offer},get rt(){return rt},npcs,net,toast,carN,pedN,people,bonusWins,bonusNow,dayNo,chat,say,cleanText,others,takePeer,goldRound,save,scene,solidAt,camP,HORNS,playHorn,cam,laneLine,firmUI,setFirm,places,openGal,ride,goTo,accept,talk,stops,route,setQ,ren,get paused(){return paused}};
/* Hareketli bütün örnek tabloları tek ortak dizide durur ve dört tampona sırayla yüklenir. Kart, o an çizdiği tampona yazılınca bekler;
   sırayla kullanınca beklemez (tümleşik kartta 40 → 60 kare) */
/* Ekran kartı bağlantısı koparsa (sürücü yenilenmesi, bellek, uyku) oyun durur, kaydeder, kart dönünce ışığı yeniden kurup daha hafif ayarla sürer */
const gpu={lost:false,n:0,h:0};
if(!$('gpu')){const d=document.createElement('div');d.id='gpu';d.hidden=true;d.style.cssText='position:fixed;inset:0;z-index:40;background:#22282f;color:#fff;padding:30vh 24px;text-align:center';d.innerHTML='<b id="gput"></b><p><button id="gpub" hidden>Yeniden aç</button></p>';document.body.append(d)}   // sayfa önbellekten eski gelirse
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gpu.lost=true;gpu.n++;inp.g=inp.b=inp.l=inp.r=0;$('gpu').hidden=false;$('gpub').hidden=true;$('gput').textContent='Görüntü yenileniyor…';if(playing)save();
  try{localStorage.setItem('kapida-hiz8',min(STEP.length-1,gov.i+1));localStorage.setItem('kapida-kart',JSON.stringify({n:gpu.n,t:Date.now(),q:Q,rs:RS,g:GPUN}))}catch{}
  clearTimeout(gpu.h);gpu.h=setTimeout(()=>{if(gpu.lost){$('gput').textContent='Ekran kartı yanıt vermiyor. İlerlemen kayıtlı.';$('gpub').hidden=false}},5000)});
canvas.addEventListener('webglcontextrestored',()=>{setTimeout(async()=>{try{sun.shadow.map?.dispose();sun.shadow.map=null;pm.dispose();envRT=null;bakeEnv();if(S.q==='oto')RS=min(RS,.85);warm.clear();rtA=null;setQ(Q);
   const hid=[];scene.traverse(o=>{if(!o.visible){hid.push(o);o.visible=true}});try{if(comp)ren.setRenderTarget(comp.renderTarget1);await Promise.race([ren.compileAsync(scene,cam),new Promise(f=>setTimeout(f,15000))])}catch{}ren.setRenderTarget(null);for(const o of hid)o.visible=false;
   colD=RING;draw();clearTimeout(gpu.h);last=performance.now();gov.skip=120;gpu.lost=false;$('gpu').hidden=true}catch{$('gput').textContent='Görüntü geri gelmedi. İlerlemen kayıtlı.';$('gpub').hidden=false}},60)});
$('gpub').onclick=()=>location.reload();
const RING=4;let ringN=0,colD=RING;const ringL=[],ringM=[],ringC=[];
{scene.traverse(m=>{if(m.isInstancedMesh&&!m.frustumCulled)ringL.push(m)});
 const pack=(get,sz)=>{const at=new Map();let n=0;for(const m of ringL){const a=get(m);if(a&&!at.has(a)){at.set(a,n);n+=a.count}}const all=new Float32Array(n*sz);for(const[a,b]of at)all.set(a.array.subarray(0,a.count*sz),b*sz);
  const R=Array.from({length:RING},()=>{const b=new T.InstancedInterleavedBuffer(all,sz,1);b.setUsage(T.DynamicDrawUsage);const M=new Map([...at].map(([a,o])=>[a,new T.InterleavedBufferAttribute(b,sz,o*sz)]));return{b,a:ringL.map(m=>{const a=get(m);return a?M.get(a):null})}});return{all,R,base:ringL.map(m=>{const a=get(m);return a?at.get(a):0})}};
 const A=pack(m=>m.instanceMatrix,16),K=pack(m=>m.instanceColor,3);ringM.push(...A.R);ringC.push(...K.R);
 ringL.forEach((m,i)=>{const b=A.base[i],c=K.base[i];m.setMatrixAt=(k,x)=>{x.toArray(A.all,(b+k)*16)};if(m.instanceColor)m.setColorAt=(k,x)=>{x.toArray(K.all,(c+k)*3);colD=RING}})}
function ring(){const k=ringN++%RING,A=ringM[k],K=ringC[k];A.b.needsUpdate=true;if(colD>0){colD--;K.b.needsUpdate=true}for(let i=0;i<ringL.length;i++){ringL[i].instanceMatrix=A.a[i];if(K.a[i])ringL[i].instanceColor=K.a[i]}}
ring();
scene.updateMatrixWorld(true);scene.traverse(m=>{if(m.isInstancedMesh&&m.parent===scene){m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false}});
cars.forEach(c=>spawnCar(c,true));
{let i=0;try{i=clamp(+localStorage.getItem('kapida-hiz8')||0,0,STEP.length-1)}catch{}let[q,r]=STEP[i];if(S.q!=='oto'){q=S.q==='dusuk'?0:LITE?2:3;r=1;i=0}gov.i=i;RS=r;setQ(q)}
visuals(.016,0);
// bütün gölgelendiriciler oyundan önce derlenir, yolda takılma olmaz
{const hid=[];scene.traverse(o=>{if(!o.visible){hid.push(o);o.visible=true}});try{if(comp)ren.setRenderTarget(comp.renderTarget1);await(ren.compileAsync?Promise.race([ren.compileAsync(scene,cam),new Promise(f=>setTimeout(f,20000))]):ren.compile(scene,cam))}catch{}ren.setRenderTarget(null);for(const o of hid)o.visible=false}
{const t=[];await Promise.race([new Promise(f=>{const k=m=>{t.push(m);t.length<14?requestAnimationFrame(k):f()};requestAnimationFrame(k)}),new Promise(f=>setTimeout(f,900))]);const d=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b);if(d.length>9&&d[6]>27&&d[6]<40)gov.base=d[6]/1000}
draw();
/* ───────── Hesap: giriş ve cihazlar arası kayıt ─────────
   Yalnız kendi sunucunda (server/hesap.js). Sunucudaki kaydın sıra numarası rev; iki cihaz ayrı ilerlediyse oyuncuya sorulur. */
const SRV=(window.KAPIDA_SERVER||'').replace(/\/$/,'');
const acct={mail:'',busy:false,soon:false,t:0,hold:false,pend:null};Object.assign(game,{gpu,setStep,acct,push,pull,speak,gov,govern,NXT,LINES,bonusTick,bonusWins,talkS,rad,RAD,radTune,radPow});Object.defineProperties(game,{RS:{get:()=>RS},Q:{get:()=>Q}});
const packed=()=>{const o={};for(const k in S)if(!LOCAL.includes(k))o[k]=S[k];return o};
async function call(path,method='POST',body,tok=S.ses){try{const r=await fetch(SRV+'/api/'+path,{method,headers:{...(body?{'content-type':'application/json'}:{}),...(tok?{authorization:'Bearer '+tok}:{})},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(15000)});return{hata:'',...(await r.json().catch(()=>({}))),st:r.status,ok:r.ok}}catch{return{st:0,ok:false,hata:'Sunucuya ulaşılamadı. İnternetini kontrol et'}}}
function applySave(d,rev){for(const k in DEF)if(!LOCAL.includes(k)){const v=d?.[k],q=DEF[k];S[k]=v!==undefined&&(q===null||v===null||typeof v===typeof q&&Array.isArray(v)===Array.isArray(q))?JSON.parse(JSON.stringify(v)):JSON.parse(JSON.stringify(q))}
  if(!BIKES[S.bike]||!S.own.includes(S.bike))S.bike=0;if(S.firm!==null&&!FIRMS[S.firm])S.firm=null;S.rev=rev;S.dirty=false;S.at0=S.at;keep();paint.color.set(S.color);setBike(S.bike);setFirm(S.firm??0);jobs=[];if(playing){restore();jobSig=''}startUI()}
const hasPlay=s=>!!(s&&(s.done||s.money||s.pos));
function gotSave(r,fresh){                                        // sunucudan gelen kayıtla bu cihazdakini karşılaştır
  if(!r.save){S.rev=r.rev;S.dirty=true;keep();return}
  if(r.rev===S.rev&&!fresh)return;if(r.save.at===S.at){S.rev=r.rev;S.dirty=false;keep();return}
  if(fresh?hasPlay(S):S.dirty){acct.hold=true;acct.pend=r;accUI('sec')}else applySave(r.save,r.rev)}
async function push(){if(!S.ses||!S.dirty||acct.busy||acct.hold)return;acct.busy=true;S.dirty=false;acct.soon=false;acct.t=performance.now();const r=await call('oyun','PUT',{save:packed(),rev:S.rev});acct.busy=false;
  if(r.ok)S.rev=r.rev;else{S.dirty=true;if(r.st===409)gotSave(r);else if(r.st===401)ended()}keep();accBtn()}
function ended(){S.ses='';keep();toast('Oturum kapandı','Kaydın bu cihazda duruyor, yeniden giriş yap');accBtn()}
async function pull(){if(!S.ses)return;const r=await call('oyun','GET');if(r.ok){acct.mail=r.posta||'';gotSave(r);push()}else if(r.st===401)ended();accBtn()}
if(SRV){setInterval(()=>{if(S.dirty&&performance.now()-acct.t>(acct.soon?4000:25000))push()},3000);
  const last=()=>{if(!S.ses||acct.hold)return;if(playing)save();if(S.dirty)fetch(SRV+'/api/oyun',{method:'PUT',keepalive:true,headers:{'content-type':'application/json',authorization:'Bearer '+S.ses},body:JSON.stringify({save:packed(),rev:S.rev})}).then(async r=>{if(r.ok){S.rev=(await r.json()).rev;S.dirty=false;keep()}}).catch(()=>{})};
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(!acct.busy)last()}else if(S.ses&&!acct.busy)pull()})}
function wipe(){playing=false;const q=S.q,snd=S.snd;for(const k in DEF)S[k]=JSON.parse(JSON.stringify(DEF[k]));S.q=q;S.snd=snd;S.tok='';keep();location.reload()}
let accM='giris',mailOn=false;if(SRV)fetch(SRV+'/api/durum').then(r=>r.json()).then(r=>{mailOn=!!r.posta}).catch(()=>{});
function accBtn(){$('acb').hidden=$('acrow').hidden=!SRV;$('acb2').hidden=!SRV||!!S.ses;$('acb').textContent=S.ses?'Hesap: '+S.user:'Kayıt ol, ilerlemeni kaydet';$('acg').textContent=S.ses?S.user:'Kayıt ol';$('acs').textContent=S.ses?(S.dirty?'Kayıt birazdan gönderilecek':'Kaydın hesabında'):'Kaydın yalnız bu cihazda'}
function accUI(m){accM=m;const s=(i,v)=>$(i).hidden=!v,f=m!=='kod'&&m!=='sec'&&m!=='hesap',pw=m!=='unut'&&m!=='dogrula',yeni=m==='kurtar'||m==='yenile',code=yeni||m==='dogrula';
  $('ah').textContent={giris:'Giriş yap',kayit:'Kayıt ol',kurtar:'Şifreni yenile',kod:'Kurtarma kodun',sec:'Hangi kayıttan devam?',hesap:'Hesabın',sil:'Hesabı sil',unut:'Şifreni mi unuttun?',yenile:'Kodu yaz',posta:acct.mail?'E-postanı değiştir':'E-posta ekle',dogrula:'Kodu yaz'}[m];
  $('ap').textContent={giris:'Aynı hesapla telefonda ve bilgisayarda kaldığın yerden sürersin.',kayit:'İlerlemen kaydolur, telefonda ve bilgisayarda kaldığın yerden sürersin.'+(mailOn?' E-postan yalnız şifreni yenilemen için.':''),kurtar:'Hesap açarken verilen kurtarma kodunu yaz, yeni şifre belirle.',kod:'Şifreni unutursan hesabına bu kodla dönebilirsin. Şimdi kopyala ve güvenli bir yere kaydet, bir daha gösterilmez.',sec:'İki ayrı ilerleme var. Seçmediğin silinir.',hesap:S.user+' olarak girdin. '+(S.dirty?'Son ilerlemen birazdan gönderilecek.':'Kaydın hesabında.')+(mailOn?acct.mail?' Şifre yenileme e-postan: '+acct.mail:' E-posta eklersen şifreni unuttuğunda kodla yenilersin.':''),unut:'Kullanıcı adını yaz. Kayıt olurken yazdığın e-postaya 6 haneli kod göndeririz.',yenile:'Hesabında e-posta varsa kodu gönderdik. Gelmediyse gereksiz klasörüne bak. Kod 15 dakika geçerli.',posta:'Yalnız şifreni yenilemen için kullanılır, kimseye gösterilmez.',dogrula:'E-postana 6 haneli kod gönderdik. Gelmediyse gereksiz klasörüne bak.',sil:'Hesabın ve kaydın kalıcı olarak silinir, geri alınamaz. Onaylamak için şifreni yaz.'}[m];
  s('af',f);s('aul',f&&!['sil','posta','dogrula'].includes(m));s('asl',pw);s('ael',m==='posta'||m==='kayit'&&mailOn);s('akl',code);$('akl').firstElementChild.textContent=m==='kurtar'?'Kurtarma kodu':'E-postana gelen kod';$('ak').inputMode=m==='kurtar'?'text':'numeric';$('ak').autocomplete=m==='kurtar'?'off':'one-time-code';$('as').value=$('ak').value='';$('as').autocomplete=m==='giris'||m==='sil'||m==='posta'?'current-password':'new-password';$('asl').firstElementChild.textContent=yeni?'Yeni şifre, en az 8 karakter':m==='kayit'?'Şifre, en az 8 karakter':'Şifre';$('ago').textContent={giris:'Giriş yap',kayit:'Kayıt ol',kurtar:'Şifreyi yenile',sil:'Hesabı kalıcı sil',unut:'Kod gönder',yenile:'Şifreyi yenile',posta:'Kod gönder',dogrula:'Onayla'}[m]||'';$('aerr').textContent='';
  s('ln1',m==='giris'||m==='kurtar');s('ln2',['kayit','kurtar','unut','yenile'].includes(m));s('ln3',m==='giris');s('ln5',m==='yenile'||m==='dogrula');s('apos',mailOn);$('apos').textContent=acct.mail?'E-postayı değiştir':'E-posta ekle';s('akod',m==='kod');s('asec',m==='sec');s('ahes',m==='hesap');s('acl',m!=='kod'&&m!=='sec');
  if(m==='sec'){const L=[['hesaptaki',acct.pend.save],['cihazdaki',S]];$('asec').replaceChildren(...L.map(([n,d],i)=>{const b=document.createElement('button'),t=document.createElement('b'),q=document.createElement('span');t.textContent=i?'Bu cihazdaki kayıt':'Hesabındaki kayıt';q.textContent=`${tl(+d.money||0)}, ${+d.done||0} teslimat, ${BIKES[d.bike]?.n??''}`+(d.at?', '+new Date(d.at).toLocaleString('tr-TR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):'');b.append(t,q);b.onclick=()=>{const r=acct.pend;acct.pend=null;acct.hold=false;if(i){S.rev=r.rev;S.dirty=true;keep();push()}else applySave(r.save,r.rev);$('acc').hidden=true;paused=false;accBtn();toast('Kayıt seçildi',tl(S.money)+', '+S.done+' teslimat')};return b}))}
  $('acc').hidden=false;if(playing){paused=true;inp.g=inp.b=inp.l=inp.r=inp.joy=0}}
$('acb').onclick=$('acg').onclick=()=>{$('shop').hidden=true;accUI(S.ses?'hesap':'kayit')};$('acb2').onclick=()=>accUI('giris');
$('ln1').onclick=()=>accUI('kayit');$('ln2').onclick=()=>accUI('giris');$('ln3').onclick=()=>accUI(mailOn?'unut':'kurtar');$('apos').onclick=()=>accUI('posta');$('ln5').onclick=async()=>{if(accM==='dogrula')return accUI('posta');$('ln5').disabled=true;const r=await call('unuttum','POST',{ad:$('au').value},'');$('ln5').disabled=false;$('aerr').textContent=r.ok?'Yeniden istendi. Dakikada bir kod gönderilir, son gelen geçerlidir.':r.hata};$('asil').onclick=()=>accUI('sil');
$('acik').onclick=async()=>{$('acik').disabled=true;if(S.dirty){await push();if(S.dirty){$('acik').disabled=false;$('ap').textContent='Son ilerlemen gönderilemedi, çıkarsan kaybolur. İnternetin gelince yeniden dene.';return}}await call('cikis');wipe()};
$('akc').onclick=()=>navigator.clipboard?.writeText($('akt').textContent).then(()=>$('akc').textContent='Kopyalandı',()=>$('akc').textContent='Kopyalanamadı, elle yaz')??($('akc').textContent='Elle yaz');
$('ako').onclick=()=>{$('akt').textContent='';if(acct.pend)return accUI('sec');$('acc').hidden=true;paused=false};
$('af').onsubmit=async e=>{e.preventDefault();const m=accM,ad=$('au').value.trim().toLowerCase(),sifre=$('as').value;if($('ago').disabled)return;$('aerr').textContent='';$('ago').disabled=true;
  if(m==='unut'||m==='posta'||m==='dogrula'){const r=m==='unut'?await call('unuttum','POST',{ad},''):m==='posta'?await call('posta','POST',{eposta:$('ae').value,sifre}):await call('dogrula','POST',{kod:$('ak').value});$('ago').disabled=false;$('as').value='';
    if(!r.ok){$('aerr').textContent=r.hata||'Olmadı, yeniden dene';return}if(m==='dogrula'){acct.mail=r.posta;$('acc').hidden=true;paused=false;toast('E-postan eklendi','Şifreni unutursan '+r.posta+' adresine kod gelir')}else accUI(m==='unut'?'yenile':'dogrula');return}
  const r=m==='sil'?await call('sil','POST',{sifre}):await call({giris:'giris',kayit:'kayit',kurtar:'kurtar',yenile:'yenile'}[m],'POST',{ad,sifre,...(m==='kurtar'||m==='yenile'?{kod:$('ak').value}:{}),...(m==='kayit'?{eposta:$('ae').value,save:(packSave(),packed())}:{})},'');
  $('ago').disabled=false;$('as').value='';if(!r.ok){$('aerr').textContent=r.hata||'Olmadı, yeniden dene';return}if(m==='sil')return wipe();
  S.ses=r.tok;S.user=ad;acct.mail=r.posta||'';if(m==='kayit'){S.rev=r.rev;S.dirty=!r.rev;keep()}else gotSave(r,true);accBtn();
  if(r.kod&&!mailOn){$('akt').textContent=r.kod;$('akc').textContent='Kopyala';accUI('kod')}else if(!acct.pend){$('acc').hidden=true;paused=false;toast(m==='kayit'?'Kayıt oldun, '+(S.name||ad):'Hoş geldin '+(S.name||ad),m==='kayit'?'İlerlemen artık hesabında saklanıyor':'Kaydın hesabınla eşitleniyor')}push();if(!S.name&&!playing)$('nm').value=cleanName(ad)};
function startUI(){$('nm').value=S.name;$('go').textContent=S.done||S.pos?'Devam et':'Vardiyaya başla';$('sinfo').textContent=S.done||S.pos?`${tl(S.money)}, ${S.done} teslimat, ${fm().n} kuryesi`:''}
S.at0=S.at;startUI();accBtn();if(S.ses&&SRV){$('go').textContent='Kaydın alınıyor…';await Promise.race([pull(),new Promise(f=>setTimeout(f,4000))]);startUI()}$('go').disabled=false;
$('keys').textContent=matchMedia('(pointer:coarse)').matches?'Sol daire yön, sağdaki pedallar gaz ve fren. İşaretin içinde yavaşla.':'Yön: ok tuşları veya WASD. E kabul, Q geç, T sohbet, M harita, F benzin, G yemek, H korna, R radyo, Z ve X kanal.';
if(!matchMedia('(pointer:coarse)').matches)document.body.classList.add('kb');
$('nm').oninput=()=>{$('nerr').hidden=true};$('nm').onkeydown=e=>{if(e.key==='Enter'){$('nm').blur();$('go').click()}};
$('go').onclick=()=>{const n=cleanName($('nm').value);if(n.length<2){$('nerr').hidden=false;$('nm').focus();return}S.name=n;$('nm').blur();audio();wakeVoice();loadVO();if(S.pos||S.jobs.length)restore();playing=true;document.body.classList.add('oyunda');radPlay();save();$('start').hidden=true;$('hud').hidden=false;curD='';jobSig='';hud();if(S.firm===null)firmUI();else toast('Hoş geldin '+S.name,'Gezerken mercan işaretli kişilerden görev alabilirsin'),speak('basla',2600)};
requestAnimationFrame(frame);
if(SRV)goServer(SRV.replace(/^http/,'ws')+'/canli');else{goRoom();goCloud()}
