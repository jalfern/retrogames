// TIDEBELL — the picture. Reads the sim, never writes to it.
import * as THREE from 'three'
import { Kit, clay, mat, G, NOISE, PEEK, BELLRING, CLOUD } from './kit.js'
import { makeHero, makePerson, makeFoe, PROP, THING } from './models.js'
import { makeIslander } from './nell.js'
import { getMap, SEA, WALL, STEP, MAT, EBB, FLOOD, GREAT, noise } from './world.js'
import { shut } from './sim.js'
import { FOES } from './data.js'

const { sin, cos, PI, min, max, abs, floor, hypot } = Math
const lerp = (a, b, k) => a + (b - a) * k
const mixc = (a, b, k) => a.clone().lerp(b, k)
const col = (h) => new THREE.Color(h)

// light and air, by place
const MOOD = {
    sea: { sun: '#ffd9a0', si: 4.4, sky: '#a8cfe8', gnd: '#c98a6a', hi: 0.95, fog: '#d9d5ba', fd: 0.006, rim: '#ffcf9a', shallow: '#4fd6c4', mid: '#1b93a6', deep: '#0b4668', lamp: 0, cloud: 1, exp: 1.28 },
    deepsea: { sun: '#ffc08a', si: 2.5, sky: '#7fb0c8', gnd: '#5a6a72', hi: 1.0, fog: '#86aeb4', fd: 0.014, rim: '#ffb98a', shallow: '#4fd6c4', mid: '#1b93a6', deep: '#0b4668', lamp: 0.4, cloud: 1, exp: 1.45 },
    keep: { sun: '#ffb27a', si: 0.75, sky: '#6f7fa8', gnd: '#7a4a3a', hi: 0.75, fog: '#1d1626', fd: 0.02, rim: '#ff9a6a', shallow: '#5fd8c0', mid: '#1f8a90', deep: '#123a58', lamp: 1, cloud: 0, exp: 1.6 },
    kelp: { sun: '#a8f0c8', si: 0.8, sky: '#4f9a90', gnd: '#2f5a4a', hi: 0.8, fog: '#0c2426', fd: 0.022, rim: '#8affd0', shallow: '#7ff0b0', mid: '#1f9a80', deep: '#0c3f48', lamp: 1, cloud: 0, exp: 1.6 },
    forge: { sun: '#a8c8ff', si: 0.8, sky: '#5a6fb0', gnd: '#6a4a3a', hi: 0.7, fog: '#12142a', fd: 0.02, rim: '#7fd8ff', shallow: '#7ff4ff', mid: '#2a7ac0', deep: '#182a68', lamp: 1, cloud: 0, exp: 1.6 },
    belfry: { sun: '#c8b8ff', si: 0.6, sky: '#5a5a8a', gnd: '#3a3048', hi: 0.7, fog: '#0c0a18', fd: 0.022, rim: '#c8a8ff', shallow: '#a8c8e8', mid: '#4a5a9a', deep: '#1a1840', lamp: 1, cloud: 0, exp: 1.6 },
}
const GROUND = `
uniform sampler2D tMat; uniform vec2 uSize; uniform float uIn;
vec3 S(float r,float g,float b){return pow(vec3(r,g,b),vec3(2.2));}
int matAt(vec2 p){ return int(texture2D(tMat,(floor(p)+.5)/uSize).r*255.+.5); }
// each ground: a colour, and how bumpy it is (w)
vec4 groundCol(int m, vec2 p){
  float n=fb(p*1.7), f=fb(p*7.3), g=vn(p*23.);
  if(m==0){ float r=sin(p.x*5.+p.y*9.+n*7.)*.5+.5; return vec4(mix(S(.90,.74,.53),S(.99,.87,.68),n*.6+r*.22+g*.12),.25+r*.4); }
  if(m==1){ vec3 c=mix(S(.42,.55,.30),S(.68,.72,.40),smoothstep(.25,.75,n)); c=mix(c,S(.84,.76,.48),smoothstep(.62,.8,fb(p*.6+9.))*.5); return vec4(c*(.86+.28*f),.5); }
  if(m==2){ return vec4(mix(S(.66,.45,.36),S(.88,.66,.50),f*.7+n*.3),.9); }
  if(m==3){ vec2 q=p*2.1; q.x+=step(1.,mod(q.y,2.))*.5; q+=(vec2(vn(p*3.),vn(p*3.+5.))-.5)*.3; vec2 c=abs(fract(q)-.5); float e=smoothstep(.5,.4,max(c.x,c.y)); float id=h21(floor(q)); return vec4(mix(S(.66,.50,.38),mix(S(.83,.66,.50),S(.95,.80,.62),id),e)*(.9+.2*f),e); }
  if(m==4){ vec2 q=p*1.0; vec2 c=abs(fract(q)-.5); float e=smoothstep(.5,.46,max(c.x,c.y)); vec2 q2=p*2.; float id=h21(floor(q)+.3); vec3 a=mix(S(.50,.46,.50),S(.66,.60,.60),id); a=mix(a,a*S(1.05,.9,.82),step(.6,h21(floor(q2)))); return vec4(mix(a*.35,a,e)*(.8+.4*f),e); }
  if(m==5){ float r=sin(p.x*3.+n*9.)*.5+.5; return vec4(mix(S(.36,.44,.42),S(.62,.63,.52),n*.7+r*.2)*(.85+.3*f),.4+r*.3); }
  // dock planks (#11555 gap 5): long boards along x, staggered end joints, one
  // tone per board, grain stretched with the board, seams dark and relieved —
  // waxed wood, not a flat clay wash
  if(m==6){
    float bw=.55; float row=floor(p.y/bw); float id=h21(vec2(row,3.1));
    float ex=p.x/2.3+id*3.; float cid=h21(vec2(row,floor(ex)));
    float fy=fract(p.y/bw), fx=fract(ex);
    float seam=max(smoothstep(.07,.0,min(fy,1.-fy)),smoothstep(.04,.0,min(fx,1.-fx)));
    float grain=vn(vec2(p.x*1.4+id*9.,p.y*7.));
    vec3 w=mix(S(.55,.38,.26),S(.72,.55,.38),id*.7+cid*.3); w*=.88+.24*grain; w*=1.-seam*.45;
    return vec4(w,.35+seam*.45+grain*.12);
  }
  if(m==7){ vec3 c=mix(S(.30,.42,.24),S(.56,.60,.32),n); c=mix(c,S(.38,.32,.24),smoothstep(.55,.75,fb(p*2.6+3.))); return vec4(c*(.85+.3*f),.5); }
  if(m==8){ return vec4(mix(S(.33,.38,.48),S(.58,.64,.72),f*.5+n*.5),.9); }
  if(m==10){ vec3 c=mix(S(.40,.46,.27),S(.66,.62,.36),n); c=mix(c,S(.62,.40,.55),smoothstep(.5,.78,fb(p*3.1+5.))*.7); return vec4(c*(.85+.3*f),.55); }
  return vec4(S(.30,.27,.34)*(.7+.5*f),.4);
}
`
function groundMat(tMat, w, h, inside) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 })
    m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, G, { tMat: { value: tMat }, uSize: { value: new THREE.Vector2(w, h) }, uIn: { value: inside ? 1 : 0 } })
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 inf;varying vec3 vInf;varying vec3 vWp;varying vec3 vWn;varying vec2 vScr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInf=inf;vWp=position;vWn=normal;').replace('#include <project_vertex>', '#include <project_vertex>\nvScr=gl_Position.xy/max(gl_Position.w,.001);')
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vInf,vWp,vWn;varying vec2 vScr;uniform float uTime,uPeek,uSea,uWet,uCloud,uAspect;uniform vec3 uHero,uToCam,uHeroScr;uniform vec4 uBell;float gBump;float gWet;float gRough;' + NOISE + CLOUD + GROUND)
            .replace('#include <color_fragment>', `
              ${PEEK.replace('.45', '(uIn>.5?.45:1.3)')}
              vec2 p=vWp.xz; float side=smoothstep(.75,.45,vWn.y)*smoothstep(1.3,2.,vInf.y);
              vec2 wp=p+(vec2(vn(p*1.6+3.),vn(p*1.6+31.))-.5)*mix(.95,.0,uIn)+(vec2(vn(p*6.),vn(p*6.+9.))-.5)*mix(.28,.0,uIn);
              int m0=matAt(mix(wp,p-vWn.xz*.3,side));
              vec4 g=groundCol(m0,p);
              // roughness varies by what the ground is (#11555 gap 5): waxed dock
              // plank and damp slate take a sheen off the late sun, sand stays matte
              gRough=mix(m0==6?.58:m0==8?.68:m0==3?.8:m0==4?.78:m0==2?.86:.92,.86,side);
              // cliffs: warm strata, leaning
              float st=vWp.y*5.+fb(p*.9)*3.; float ly=fract(st); float id=h21(vec2(floor(st),3.));
              vec3 rk=mix(S(.62,.36,.29),S(.90,.62,.44),id*.6+fb(vec2(p.x+p.y,vWp.y)*2.7)*.5); rk*=.72+.35*smoothstep(0.,.25,ly);
              int cm=matAt(p-vWn.xz*.35); if(cm==8||cm==10) rk=mix(rk,S(.42,.46,.56)*(.6+.7*id),.8);
              if(uIn>.5){ vec2 q=vec2((abs(vWn.x)>abs(vWn.z)?p.y:p.x)*1.25,vWp.y*2.2); q.x+=step(1.,mod(q.y,2.))*.5; vec2 c=abs(fract(q)-.5); float e=smoothstep(.5,.43,max(c.x,c.y)); rk=mix(S(.13,.11,.15),mix(S(.40,.35,.42),S(.60,.50,.52),h21(floor(q))),e)*(.75+.5*fb(q*4.)); }
              if(vWp.y<uSea+3.*0.+.0) rk=mix(rk,S(.30,.42,.40),.35);
              rk=mix(rk,S(.34,.40,.26),(1.-smoothstep(.5,1.9,vWp.y))*.45);
              vec3 c=mix(g.rgb,rk,side); gBump=mix(g.w,.8,side);
              // wet: below the tide line it stays dark until it dries
              float wl=max(uSea,uWet)+(fb(p*2.)-.5)*.14; gWet=smoothstep(.05,-.12,vWp.y-wl)*step(uSea-.6,vWp.y+99.);
              c*=mix(vec3(1.),vec3(.56,.60,.64),gWet*.85);
              c*=mix(.42,1.,vInf.x);
              // light coming down through moving water
              float dp=uSea-vWp.y; if(dp>0.){ vec2 q=p*1.35; float t=uTime*.55; float a=vn(q+vec2(t,-t*.7)),b=vn(q*1.27-vec2(t*.8,t*.5)+7.); float ca=pow(1.-abs(a-b)*2.2,9.); c*=1.+ca*1.7*exp(-dp*1.1)*smoothstep(0.,.12,dp); c*=exp(-dp*vec3(.85,.30,.24)); }
              diffuseColor.rgb=c;`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(gRough,.28,gWet*.8);')
            .replace('#include <normal_fragment_maps>', `
              { vec2 p2=vWp.xz+vWp.y*vec2(.7,.5); float e=.02; float h0=fb(p2*9.),hx=fb((p2+vec2(e,0.))*9.),hy=fb((p2+vec2(0.,e))*9.);
                vec3 dn=vec3(h0-hx,0.,h0-hy)*gBump*1.6*(1.-gWet*.6); normal=normalize(normal+(viewMatrix*vec4(dn,0.)).xyz); }`)
            .replace('#include <emissivemap_fragment>', BELLRING)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float k=cloudShade(vWp.xz); reflectedLight.directDiffuse*=k; reflectedLight.directSpecular*=k; reflectedLight.indirectDiffuse*=mix(.55,1.,vInf.x); }')
    }
    return m
}

const WATER_V = 'varying vec3 vWp;void main(){vec4 w=modelMatrix*vec4(position,1.);vWp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}'
const WATER_F = `precision highp float;varying vec3 vWp;uniform sampler2D tH;uniform vec2 uSize;uniform float uTime,uSea,uCloud,uMove,uIn,uOp;uniform vec3 uShallow,uMid,uDeep,uSun,uSunDir,uSky,uFog,uEye;uniform float uFd;uniform vec4 uBell;uniform vec4 uRip[12];${''}
` + NOISE + CLOUD + `
float wave(vec2 p){ float t=uTime; return vn(p*.8+vec2(t*.35,t*.22))*.6+vn(p*1.9-vec2(t*.5,-t*.3))*.3+vn(p*4.7+vec2(-t*.7,t*.9))*.13; }
void main(){
  vec2 p=vWp.xz; vec2 uv=p/uSize; vec2 gg=texture2D(tH,uv).rg; float gh=gg.x; bool off=uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.; if(off) gh=uSea-4.;
  float d=uSea-gh; if(d<-.12) discard; float ds=off?6.:max(d*.45,uSea-gg.y);
  float e=.06; float w0=wave(p); vec3 n=normalize(vec3((w0-wave(p+vec2(e,0)))*2.4,1.,(w0-wave(p+vec2(0,e)))*2.4));
  float rf=0.; for(int i=0;i<12;i++){ vec4 r=uRip[i]; if(r.w<=0.) continue; float q=distance(p,r.xy); float R=r.z*1.5+.12; float b=exp(-pow((q-R)*9.,2.))*r.w; rf+=b; n.xz+=(p-r.xy)/max(q,.01)*b*.5; }
  float bw=uBell.w*15.; float bq=distance(p,uBell.xy); float bb=exp(-pow((bq-bw)*.9,2.))*exp(-uBell.w*.9);
  n=normalize(n);
  vec3 c=mix(uShallow,uMid,smoothstep(.06,.85,ds)); c=mix(c,uDeep,smoothstep(.7,2.4,ds));
  // slow swell: two low-frequency drifts so open water is never a flat wash —
  // hue leans to the mid tone and light rides the swell crests (the look page's
  // "the water gets real care", read at the wide-view framing too)
  float sw=vn(p*.055+vec2(uTime*.02,-uTime*.014)); float sw2=vn(p*.013-vec2(uTime*.008,uTime*.006));
  c=mix(c,uMid,clamp(sw*.5+sw2*.3,0.,1.)*.38); c*=1.+(sw-.5)*.10+(sw2-.5)*.08;
  c*=.86+.28*w0;
  vec3 v=normalize(uEye-vWp); float fr=pow(1.-max(0.,dot(n,v)),4.); float sh=cloudShade(p);
  c=c*mix(.62,1.05,sh)*mix(1.,.42,uIn)+uSky*fr*mix(.5,.25,uIn);
  // crest light (#11555 gap 4): the moving field's own isolines — thin crest
  // lines catch the late sun as the swell passes, so the open sea answers the
  // look page's "one height that moves, and everything answers it" at wide view
  // #13223: the isoline mask makes crest light appear in patches riding the
  // swell instead of tracing one closed contour loop per noise cell across the
  // whole sea (read as artifacts at wide view); amplitude eased to match
  float cr=vn(p*.5+vec2(uTime*.24,uTime*.17));
  float crest=pow(1.-abs(cr*2.-1.),7.)*smoothstep(.42,.72,fb(p*.35+vec2(-uTime*.03,uTime*.02)));
  c+=uSun*crest*(.20+.10*sw)*sh*(1.-uIn*.5);
  // sun sparkle only where the sea actually mirrors the sun — a glint band, not uniform static
  vec2 gp=uEye.xz-uSunDir.xz*(uEye.y/max(uSunDir.y,.2)); vec2 gd=p-gp; float band=exp(-dot(gd,gd)*.0016);
  // #13223: the pow-190 lobe on its own draws one continuous slope isoline per
  // wave across the glint band (thin cream contour lines at wide view); a
  // high-frequency mask breaks it into glint dots riding the same slopes
  vec3 hv=normalize(v+uSunDir); float gm=smoothstep(.25,.65,vn(p*5.5+vec2(uTime*.9,-uTime*.7))); float sp=pow(max(0.,dot(n,hv)),190.)*band*gm; c+=uSun*sp*1.35*sh; float gl=pow(max(0.,vn(p*9.+uTime*1.1)*vn(p*8.3-uTime*.9)),6.)*26.*band*smoothstep(.45,.85,dot(n,hv)); c+=uSun*gl*.075*sh*(1.-uIn*.7);

  // foam: a lace edge that breathes, and streaks when the sea is on the move.
  // #13223: foam hugs the moving waterline. The old edge/line bands sat on
  // seabed-height contours (d≈.34–.5), so the shallow shelf wore thin cream
  // contour rings at wide view; a swash-zone gate now kills both past d≈.22 and
  // the lace jitter is wider, so only the true shore and splash rings foam.
  float br=sin(uTime*.9+fb(p*.5)*6.)*.5+.5; float lace=fb(p*3.4+vec2(uTime*.12,-uTime*.08));
  float shore=smoothstep(.22,.05,d);
  float edge=smoothstep(.24+br*.08,.0,d+(lace-.5)*.5)*shore; float line=smoothstep(.07,.0,abs(d-.11-br*.07+(lace-.5)*.3))*.5*shore;
  float fo=clamp(edge+line+uMove*smoothstep(.45,.75,lace)*.7*smoothstep(2.5,.1,d)+rf*.8,0.,1.);
  c=mix(c,vec3(1.,.97,.90)*mix(.72,1.04,sh)*mix(1.,.62,uIn),fo*.92);
  c+=vec3(1.,.82,.5)*bb*.9;
  float a=mix(.42,.97,smoothstep(.0,2.2,ds)); a=max(a,fo); a=max(a,fr*.7); a*=smoothstep(-.12,.03,d);
  // #13223: the haze starts past the shelf and climbs slower, so the mid-distance
  // sea keeps its turquoise and the deep tone arrives; the horizon still hazes out
  float fd=distance(uEye,vWp); c=mix(c,uFog,1.-exp(-pow(max(0.,fd-34.)*uFd*1.5,1.4)));
  // late-afternoon counterweight out at sea (#11555 gap 3): a broad golden glade
  // riding the sun's azimuth from the camera toward the glint point, laid AFTER
  // the fog mix so the path punches through the haze to the horizon — the look
  // page's "late-afternoon gold ... against a turquoise sea". Additive and
  // gentle: the clay-diorama turquoise stays the base hue; the glade is the
  // second accent that carries the eye, never a repaint of the water.
  vec2 rd2=gp-uEye.xz; float rl=max(length(rd2),.001); rd2/=rl;
  vec2 tp=p-uEye.xz; float along2=dot(tp,rd2); float perp2=length(tp-rd2*along2);
  float glade=exp(-perp2*perp2*.00045)*smoothstep(6.,30.,along2)*(1.-uIn*.8);
  c+=uSun*glade*(.10+.07*w0)*sh; c=mix(c,c*vec3(1.14,1.,.84),glade*.30);
  gl_FragColor=vec4(c,a*uOp);
}`

const QUAD_V = 'varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
const POST = {
    ao: `precision highp float;varying vec2 uv0;uniform sampler2D tD;uniform vec2 px;uniform mat4 uIP;uniform float uNear,uFar;
      vec3 vp(vec2 u){float z=texture2D(tD,u).r;vec4 q=uIP*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
      float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){ vec3 P=vp(uv0); vec3 N=normalize(cross(dFdx(P),dFdy(P))); float a=h(gl_FragCoord.xy)*6.283,o=0.; for(int i=0;i<10;i++){ float r=(float(i)+.6)/10.; float t=a+float(i)*2.4; vec2 u=uv0+vec2(cos(t),sin(t))*r*px*mix(9.,46.,r); vec3 D=vp(u)-P; float l=length(D); o+=max(0.,dot(N,D/l)-.12)*smoothstep(1.1,.15,l); } gl_FragColor=vec4(vec3(clamp(1.-o*.21,0.,1.)),1.); }`,
    down: `precision highp float;varying vec2 uv0;uniform sampler2D t0;uniform vec2 px;uniform float uT;void main(){vec3 c=vec3(0.);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);float k=(2.-abs(o.x))*(2.-abs(o.y));vec3 s=min(texture2D(t0,uv0+o*px).rgb,vec3(12.));if(uT>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(uT,uT+1.2,l);}c+=s*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,
    up: `precision highp float;varying vec2 uv0;uniform sampler2D t0,t1;uniform vec2 px;void main(){vec3 c=vec3(0.);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(2.-abs(float(x)))*(2.-abs(float(y)));c+=texture2D(t0,uv0+vec2(x,y)*px).rgb*k;w+=k;}gl_FragColor=vec4(c/w*.82+texture2D(t1,uv0).rgb,1.);}`,
    out: `precision highp float;varying vec2 uv0;uniform sampler2D t0,tB,tS,tA;uniform float uExp,uTime,uHurt,uTilt,uFade,uGrey,uAo;uniform vec3 uTintLo,uTintHi;uniform vec2 px;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){ vec2 q=uv0-.5; float ao=1.; if(uAo>.5){ ao=0.; for(int y=0;y<2;y++)for(int x=0;x<2;x++) ao+=texture2D(tA,uv0+(vec2(x,y)-.5)*px*4.).r; ao*=.25; }
        vec3 c=texture2D(t0,uv0).rgb*mix(vec3(.30,.26,.36),vec3(1.),ao); vec3 b=texture2D(tS,uv0).rgb; float tl=smoothstep(.30,.56,abs(q.y+.02))*uTilt; c=mix(c,b,tl*.85); c+=texture2D(tB,uv0).rgb*.55;
        c*=uExp; c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(c,c*uTintLo*1.0,(1.-smoothstep(0.,.5,l))*.55); c=mix(c,c*uTintHi,smoothstep(.4,1.,l)*.5); c=mix(vec3(l),c,mix(1.14,.12,uGrey));
        c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.16); float vg=dot(q*vec2(1.05,.95),q); c*=1.-vg*.42; c=mix(c,vec3(.75,.05,.08),uHurt*smoothstep(.1,.6,vg)*.9);
        c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.9898,78.233)))*43758.5)-.5)*.016; c*=uFade; gl_FragColor=vec4(c,1.); }`,
}

export function createRenderer(canvas, o = {}) {
    const lite = !!o.lite
    const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep })
    gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.toneMapping = THREE.NoToneMapping
    gl.shadowMap.enabled = !lite; gl.shadowMap.type = THREE.PCFSoftShadowMap
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(25, 1, 4, 120)
    scene.fog = new THREE.FogExp2('#bfe0dc', 0.006)
    const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#888', 1), lamp = new THREE.PointLight('#ffc98a', 0, 9, 1.6)
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3.5
    const sc = sun.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = 60
    scene.add(sun, sun.target, hemi, lamp)
    const pool = Array.from({ length: lite ? 2 : 6 }, () => { const l = new THREE.PointLight('#ffb45a', 0, 7, 1.7); scene.add(l); return l })
    const hero = makeHero(); scene.add(hero.root, hero.scarf.mesh)
    const plain = clay(), leafy = clay({ sway: true }), wood = clay({ rough: 0.58 })
    let world = null, foes = new Map(), T = 0, shake = 0, fade = 0, hurt = 0, dpr = 1, W = 1, H = 1, grey = 0, wet = 0, glam = 0
    const focus = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), rip = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0)); let ripI = 0, ripT = 0
    const wu = { tH: { value: null }, uSize: { value: new THREE.Vector2() }, uTime: G.uTime, uSea: { value: 0 }, uCloud: G.uCloud, uMove: { value: 0 }, uIn: { value: 0 }, uOp: { value: 1 }, uShallow: { value: col('#4fd6c4') }, uMid: { value: col('#1b93a6') }, uDeep: { value: col('#0b4668') }, uSun: { value: col('#fff') }, uSunDir: G.uSunDir, uSky: { value: col('#fff') }, uFog: { value: col('#fff') }, uEye: { value: new THREE.Vector3() }, uFd: { value: 0.006 }, uBell: G.uBell, uRip: { value: rip } }
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ vertexShader: WATER_V, fragmentShader: WATER_F, uniforms: wu, transparent: true, depthWrite: false })); water.frustumCulled = false; water.renderOrder = 2; scene.add(water)

    // ---------------------------------------------------------------- building a place
    function build(id, s) {
        if (world) { scene.remove(world.g); world.g.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose() }); world.mats.forEach((m) => m.dispose()); world.tex.forEach((t) => t.dispose()); for (const p of world.people) p.R.dispose() }
        for (const f of foes.values()) { scene.remove(f.root); f.dispose() } foes = new Map()
        const g = getMap(id), out = g.outdoor, M = MOOD[id], grp = new THREE.Group(); scene.add(grp)
        world = { id, g, g3: grp, M, mats: [], tex: [], people: [], doors: [], rafts: [], lids: [], lamps: [], things: {}, lights: [], warps: [] }; world.g = grp; world.map = g
        // textures the shaders read: what the ground is, and how high
        const md = new Uint8Array(g.w * g.h * 4); for (let i = 0; i < g.w * g.h; i++) md[i * 4] = g.M[i]
        const tm = new THREE.DataTexture(md, g.w, g.h); tm.needsUpdate = true
        const q = 4, hd = new Float32Array(g.w * g.h * q * q), hh = new Uint16Array(hd.length * 2); for (let y = 0; y < g.h * q; y++) for (let x = 0; x < g.w * q; x++) { const px = (x + 0.5) / q, py = (y + 0.5) / q, tx = floor(px), ty = floor(py); hd[y * g.w * q + x] = g.raftAt(tx, ty) ? g.H[g.i(tx, ty)] * STEP : g.ground(px, py, -99) * STEP }
        { const w = g.w * q, hgt = g.h * q, r = out ? 5 : 1; let A = hd; for (const [dx, dy] of [[1, 0], [0, 1]]) { const B = new Float32Array(A.length); for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) { let v = 0, n = 0; for (let k = -r; k <= r; k++) { const X = min(w - 1, max(0, x + k * dx)), Y = min(hgt - 1, max(0, y + k * dy)); v += min(A[Y * w + X], 2.6); n++ } B[y * w + x] = v / n } A = B } for (let i = 0; i < hd.length; i++) { hh[i * 2] = THREE.DataUtils.toHalfFloat(hd[i]); hh[i * 2 + 1] = THREE.DataUtils.toHalfFloat(A[i]) } }
        const th = new THREE.DataTexture(hh, g.w * q, g.h * q, THREE.RGFormat, THREE.HalfFloatType); th.magFilter = th.minFilter = THREE.LinearFilter; th.needsUpdate = true
        world.tex.push(tm, th); wu.tH.value = th; wu.uSize.value.set(g.w, g.h); wu.uIn.value = out ? 0 : 1
        const gm = groundMat(tm, g.w, g.h, !out); world.mats.push(gm)
        // walls inside are cut to the height of the room beside them, plus a bit; nobody needs seven metres
        const drawH = (x, y) => { const v = g.at(x, y); if (v !== WALL) return v; let t = -99; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = g.at(x + i, y + j); if (u !== WALL && g.in(x + i, y + j)) t = max(t, u) } return t === -99 ? null : max(4, t) + 4.6 }
        const jit = (cx, cy) => { if (!out) return [0, 0]; for (const [i, j] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const x = cx + i, y = cy + j; if (!g.in(x, y)) return [0, 0]; const k = g.i(x, y); if (g.M[k] === MAT.PLANK || g.M[k] === MAT.FLOOR) return [0, 0] }
            // a lone corner tile gets its corner pulled in, which turns staircases into clean diagonals
            const T4 = [[-1, -1], [0, -1], [-1, 0], [0, 0]], hs = T4.map(([i, j]) => g.at(cx + i, cy + j)); let sx = 0, sy = 0
            for (let k = 0; k < 4; k++) { let odd = 0, same = 0; for (let j = 0; j < 4; j++) if (j !== k) { if (abs(hs[k] - hs[j]) > 1) odd++; for (let m = 0; m < 4; m++) if (m !== k && m > j && abs(hs[m] - hs[j]) <= 1) same++ } if (odd === 3 && same >= 2) { sx = (T4[k][0] + 0.5) * 0.52; sy = (T4[k][1] + 0.5) * 0.52 } }
            const am = g.M[g.i(cx, cy)] === MAT.PATH || g.M[g.i(cx - 1, cy - 1)] === MAT.PATH ? 0.12 : 0.42
            let jx = sx + (noise(cx * 1.7, cy * 1.7, 5) - 0.5) * am, jy = sy + (noise(cx * 1.7, cy * 1.7, 6) - 0.5) * am
            // #13223 gap 2: a corner that straddles the ebb waterline (one tile dry at 2+,
            // one wet at 1-) gets an extra bite — pulled toward the water plus noise — so the
            // shore reads as eroded coastline instead of a polyline of tile boundaries. The
            // value is a pure function of the corner coords, so every tile sharing the corner
            // displaces it identically and the mesh stays watertight; baked at build time
            // against the nominal ebb sea, the same sea the shore is judged by at rest.
            let dry = 0, wet = 0, wx = 0, wy = 0
            for (let k = 0; k < 4; k++) { const [i, j] = T4[k]; if (!g.in(cx + i, cy + j)) { dry = 0; break } const h = hs[k]; if (h >= 2) dry++; else if (h <= 1) { wet++; wx += i + 0.5; wy += j + 0.5 } }
            if (dry && wet) {
                wx /= wet; wy /= wet; const l = hypot(wx, wy) || 1, pull = 0.22 + (noise(cx * 2.1 + 13, cy * 2.1, 7) - 0.5) * 0.2
                jx += wx / l * pull + (noise(cx * 3.1 + 29, cy * 3.1, 11) - 0.5) * 0.34
                jy += wy / l * pull + (noise(cx * 3.1 + 41, cy * 3.1, 12) - 0.5) * 0.34
            }
            return [jx, jy] }
        // which way is downhill at a corner: makes a staircase of tiles shade like one curved cliff
        const away = (cx, cy, dx, dy) => { let ax = dx * 0.6, ay = dy * 0.6; for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) { const h = min(14, g.in(cx + i, cy + j) ? g.at(cx + i, cy + j) : 0), w = 1 / (1 + abs(i + 0.5) + abs(j + 0.5)); ax -= (i + 0.5) * h * w * 0.4; ay -= (j + 0.5) * h * w * 0.4 } const l = hypot(ax, ay) || 1; ax /= l; ay /= l; return ax * dx + ay * dy < 0.15 ? [dx, dy] : [ax, ay] }
        const chunk = 14
        for (let cy = 0; cy < g.h; cy += chunk) for (let cx = 0; cx < g.w; cx += chunk) {
            const P = [], N = [], I = [], A = []
            const v = (x, y, z, nx, ny, nz, ao, dr = 0) => { P.push(x, y, z); N.push(nx, ny, nz); A.push(ao, dr, 0); return P.length / 3 - 1 }
            for (let y = cy; y < min(g.h, cy + chunk); y++) for (let x = cx; x < min(g.w, cx + chunk); x++) {
                const wall = g.at(x, y) === WALL, dh = drawH(x, y); if (dh === null) continue
                const c = wall ? [dh, dh, dh, dh] : [g.corner(x, y, 0, 0), g.corner(x, y, 1, 0), g.corner(x, y, 0, 1), g.corner(x, y, 1, 1)]
                const cs = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]], ids = [], pts = []
                for (let k = 0; k < 4; k++) {
                    const [a, b] = cs[k], [jx, jy] = jit(a, b), sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1
                    let hi = 0; for (const [i, j] of [[sx, 0], [0, sy], [sx, sy]]) { const u = drawH(x + i, y + j); if (u !== null && u > c[k] + 1.2) hi++ }
                    const e = 0.3, nx = wall ? 0 : (smooth(g, a - e, b, x, y, sx, sy) - smooth(g, a + e, b, x, y, sx, sy)), nz = wall ? 0 : (smooth(g, a, b - e, x, y, sx, sy) - smooth(g, a, b + e, x, y, sx, sy)), l = hypot(nx, 1.2, nz)
                    pts.push([a + jx, c[k] * STEP, b + jy]); ids.push(v(a + jx, c[k] * STEP, b + jy, nx / l, 1.2 / l, nz / l, 1 - hi * 0.24))
                }
                const mid = v((pts[0][0] + pts[3][0]) / 2, (c[0] + c[1] + c[2] + c[3]) / 4 * STEP + (out && !wall ? (noise(x * 3.3, y * 3.3, 8) - 0.5) * 0.07 : 0), (pts[0][2] + pts[3][2]) / 2, 0, 1, 0, 1)
                I.push(ids[0], mid, ids[1], ids[1], mid, ids[3], ids[3], mid, ids[2], ids[2], mid, ids[0])
                // sides
                for (const [dx, dy, a, b, oa, ob] of [[1, 0, 3, 1, 2, 0], [-1, 0, 0, 2, 1, 3], [0, 1, 2, 3, 0, 1], [0, -1, 1, 0, 3, 2]]) {
                    const nx = x + dx, ny = y + dy, nh = drawH(nx, ny); if (nh === null && !out) continue
                    const nw = g.at(nx, ny) === WALL, inn = g.in(nx, ny), h2 = (cn) => (!inn ? -9 : nw ? nh : g.corner(nx, ny, cn & 1, cn >> 1))
                    const la = h2(oa), lb = h2(ob); if (max(c[a] - la, c[b] - lb) < 0.01) continue
                    const n1 = out ? away(cs[a][0], cs[a][1], dx, dy) : [dx, dy], n2 = out ? away(cs[b][0], cs[b][1], dx, dy) : [dx, dy], ml = hypot(n1[0] + n2[0], n1[1] + n2[1]) || 1, drop = max(c[a] - la, c[b] - lb), nrm = [n1, n2, [(n1[0] + n2[0]) / ml, (n1[1] + n2[1]) / ml]]
                    // three columns: the ends stay put so neighbours meet, the middle is free to be rock
                    const n = max(1, Math.ceil((max(c[a], c[b]) - min(la, lb)) / (out ? 1.0 : 3))), rows = []
                    for (let r = 0; r <= n; r++) { const t = r / n, row = []; for (let q2 = 0; q2 < 3; q2++) { const w2 = q2 / 2, X = lerp(pts[a][0], pts[b][0], w2), Z = lerp(pts[a][2], pts[b][2], w2), hi = lerp(c[a], c[b], w2), lo = min(hi, lerp(la, lb, w2)), yy = lerp(hi, lo, t), bu = out && q2 === 1 && r < n ? r ? (noise(X * 2.3 + r * 2.7, Z * 2.3, 9) - 0.35) * 0.4 : 0 : 0; const na = nrm[q2 === 0 ? 0 : q2 === 2 ? 1 : 2]; row.push(v(X + dx * bu, yy * STEP, Z + dy * bu, na[0], out ? (r === 0 ? 0.5 : 0.1) : 0, na[1], lerp(1, 0.55, t), out ? drop : 9)) } rows.push(row) }
                    for (let r = 0; r < n; r++) for (let q2 = 0; q2 < 2; q2++) I.push(rows[r][q2], rows[r + 1][q2], rows[r][q2 + 1], rows[r][q2 + 1], rows[r + 1][q2], rows[r + 1][q2 + 1])
                }
            }
            if (!I.length) continue
            const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); ge.setAttribute('inf', new THREE.Float32BufferAttribute(A, 3)); ge.setIndex(I)
            const me = new THREE.Mesh(ge, gm); me.castShadow = me.receiveShadow = true; grp.add(me)
        }
        // props, one draw per kind per quarter of the map
        const by = {}
        for (const p of g.props) { const b = PROP[p.kind]; if (!b) continue; const one = p.w !== undefined; const key = one ? p.kind + '|' + p.x + '|' + p.y : p.kind + '|' + (out ? floor(p.x / 28) + ',' + floor(p.y / 28) : ''); (by[key] ||= []).push(p) }
        const swayers = new Set(['tree', 'pine', 'willow', 'fern', 'flower', 'reed', 'kelp', 'stall', 'pot', 'wreck']), protos = {}
        for (const key in by) {
            const L = by[key], kind = key.split('|')[0], one = L[0].w !== undefined
            const ge = one ? (() => { const k = new Kit(); PROP[kind](k, L[0].w, L[0].d); return k.geo() })() : (protos[kind] ||= (() => { const k = new Kit(); PROP[kind](k); return k.geo() })())
            const me = new THREE.InstancedMesh(one ? ge : ge.clone(), swayers.has(kind) ? leafy : plain, L.length); me.castShadow = !['fern', 'flower', 'shell', 'starfish', 'barnacle'].includes(kind); me.receiveShadow = true
            L.forEach((p, i) => { const y = one ? p.h * STEP : g.ground(p.x, p.y, -99) * STEP; me.setMatrixAt(i, mat([p.x, y - (one ? 0.02 : 0.03), p.y], [0, one ? 0 : p.r || 0, 0], p.s || 1)); me.setColorAt(i, kind === 'rock' && [MAT.SLATE, MAT.SILT].includes(g.M[g.i(floor(p.x), floor(p.y))]) ? new THREE.Color(0.42, 0.58, 0.85) : new THREE.Color().setHSL(0.1, 0.15, 0.93 + noise(p.x * 9, p.y * 9) * 0.1)) })
            me.computeBoundingSphere(); grp.add(me)
            if (kind === 'sconce') for (const p of L) world.lights.push([p.x + sin(p.r) * 0.3, p.h * STEP + 1.7, p.y + cos(p.r) * 0.3, '#ffb45a', 5.5])
            if (one && ['cottage', 'house', 'house2', 'chapel'].includes(kind)) world.lights.push([p0(L).x + 0.3, L[0].h * STEP + 0.9, L[0].y + L[0].d / 2 + 0.7, '#ffb45a', 2.2])
        }
        function p0(L) { return L[0] }
        if (out && !lite) grass(g, grp)
        // things you can touch
        const thing = (kind, x, y, yy, extra, m0 = plain) => { const k = new Kit(); THING[kind](k); const m = new THREE.Mesh(k.geo(), m0); m.castShadow = m.receiveShadow = true; m.position.set(x + 0.5, yy, y + 0.5); if (extra) extra(m); grp.add(m); return m }
        for (const e of g.ents) {
            const yy = g.top(floor(e.x), floor(e.y), -99) * STEP, across = g.at(e.x - 1, e.y) === WALL || g.at(e.x + 1, e.y) === WALL
            if (e.type === 'npc' && e.who === 'nell') { const R = makeIslander(); R.dispose = () => R.root.traverse((o) => { if (o.material) o.material.dispose() }); R.root.position.set(e.x + 0.5, yy, e.y + 0.5); grp.add(R.root); world.people.push({ R, e, y: yy, nell: 1 }) } else if (e.type === 'npc') { const R = makePerson(e.who); R.root.position.set(e.x + 0.5, yy, e.y + 0.5); grp.add(R.root); world.people.push({ R, e, y: yy }) } else if (e.type === 'post') thing('post', e.x, e.y, yy)
            else if (e.type === 'rest') { thing('rest', e.x, e.y, yy, (m) => { m.rotation.y = PI / 4 }); world.lights.push([e.x + 0.5, yy + 1, e.y + 0.5, '#ffd27a', 2.6]) } else if (e.type === 'sign') thing('sign', e.x, e.y, yy, (m) => { m.rotation.y = PI / 4 })
            else if (e.type === 'chime') thing('chime', e.x, e.y, yy, (m) => { m.rotation.y = PI / 4 })
            else if (e.type === 'lamp') { thing('lampOff', e.x, e.y, yy); const on = thing('lampOn', e.x, e.y, yy); world.lamps.push({ e, on, y: yy }) } else if (e.type === 'chest') { const m = thing('chest', e.x, e.y, yy, (q) => { q.rotation.y = out ? PI / 4 : e.x < 3 ? PI / 2 : e.x > g.w - 5 ? -PI / 2 : 0 }, wood); const l = thing('lid', 0, 0, 0, null, wood); m.add(l); l.position.set(0, 0.4, -0.25); world.lids.push({ e, l }) } else if (e.type === 'door') { const m = thing(e.lock === 'bigkey' ? 'bigdoor' : 'door', e.x, e.y, yy, (q) => { q.rotation.y = across ? 0 : PI / 2 }); world.doors.push({ e, m, y: yy, k: shut(s, e) ? 0 : 1 }) } else if (e.type === 'gate' || e.type === 'shutter') { const m = thing('gate', e.x, e.y, yy, (q) => { q.rotation.y = across ? 0 : PI / 2 }); world.doors.push({ e, m, y: yy, k: shut(s, e) ? 0 : 1 }); if (e.type === 'gate') { const f = thing('float', e.x, e.y, yy); const near = [[0, 1], [0, -1], [1, 0], [-1, 0]]; f.position.x += across ? 0.62 : 0; f.position.z += across ? 0.1 : 0.62; world.rafts.push({ m: f, h: yy, off: 1.5, scale: 0.4, near }) } } else if (e.type === 'crack') { const m = thing('crack', e.x, e.y, yy, (q) => { q.rotation.y = e.x * 1.7 }); world.doors.push({ e, m, y: yy, crack: 1, k: 0 }) } else if (e.type === 'bottle' || e.type === 'cat') { const m = thing(e.type, e.x, e.y, yy, (q) => { q.rotation.y = PI / 4 }); world.things[e.id] = m } else if (e.type === 'warp') {
                const k = new Kit(); k.torus('#fff0c0', [0, 0.02, 0], 0.42, 0.035, { r: [PI / 2, 0, 0], em: 0.5, n: 30 }); k.torus('#9af0dc', [0, 0.02, 0], 0.27, 0.02, { r: [PI / 2, 0, 0], em: 0.5, n: 26 }); const m = new THREE.Mesh(k.geo(), plain); m.position.set(e.x + 0.5, yy + 0.03, e.y + 0.5); grp.add(m); world.warps.push({ e, m }); world.lights.push([e.x + 0.5, yy + 0.6, e.y + 0.5, '#a8f0dc', 1.1, e])
            }
        }
        for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.raftAt(x, y)) { const m = thing('raft', x, y, 0); world.rafts.push({ m, h: g.H[g.i(x, y)] * STEP, off: 0, scale: 1, x, y }) }
        // the wall the sea makes when it stands back
        if (out) { const k = new THREE.PlaneGeometry(g.w, 6, 60, 1); const wm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uTime: G.uTime, uOp: { value: 0 }, uA: wu.uDeep, uB: wu.uShallow }, vertexShader: 'varying vec2 u;uniform float uTime;void main(){u=uv;vec3 p=position;p.z+=sin(p.x*.5+uTime)*.3;p.y+=step(.5,uv.y)*sin(p.x*1.3+uTime*2.)*.12;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec2 u;uniform float uTime,uOp;uniform vec3 uA,uB;' + NOISE + 'void main(){float f=fb(vec2(u.x*70.,u.y*6.-uTime*1.4));vec3 c=mix(uA*.8,uB,u.y*u.y*.9+f*.2);c=mix(c,vec3(1.),smoothstep(.55,.8,f+u.y*.25-.1)*.7+smoothstep(.93,1.,u.y));gl_FragColor=vec4(c,.95*uOp);}' }); world.mats.push(wm); world.wall = wm; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(k.clone(), wm); const a = i * PI / 2; m.position.set(g.w / 2 + sin(a) * (g.w / 2 - 1.5), -1.1, g.h / 2 + cos(a) * (g.h / 2 - 1.5)); m.rotation.y = a + PI; grp.add(m) } }
        if (!out) water.scale.set(g.w, 1, g.h); else water.scale.set(g.w + 160, 1, g.h + 160)
        water.position.set(g.w / 2, 0, g.h / 2)
        focus.set(s.hero.x, s.hero.z * STEP, s.hero.y); look.copy(focus); hero.scarf.fresh = true; fade = 0; wet = s.sea * STEP
        applyMood(M, 1)
    }
    const smooth = (g, px, py, x, y) => { const tx = max(x, min(x + 0.999, px)), ty = max(y, min(y + 0.999, py)); void tx; void ty; const h0 = g.at(x, y), ax = floor(px), ay = floor(py), h = g.at(ax, ay); return abs(h - h0) <= 1 ? h : h0 }
    function grass(g, grp) {
        const k = new Kit()
        for (let i = 0; i < 5; i++) { const a = i * 2.4, r = 0.11 + (i % 2) * 0.06, h = 0.2 + (i % 3) * 0.06; const ge = new THREE.BufferGeometry(); const w = 0.028; ge.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.7, h * 0.55, 0.03, w * 0.7, h * 0.55, 0.03, 0, h, 0.09], 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0.2]).flat(), 3)); ge.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 1, 0, 2, 3, 1, 2, 3, 2, 4]); k.add(ge, '#5f7a34', mat([cos(a) * r, 0, sin(a) * r], [0, a * 1.3, 0]), { sw: 1.5, top: '#d2d66a', v: 0.1 }) }
        const proto = k.geo(), cells = {}
        const R = (i) => { const v = sin(i * 78.233) * 43758.5453; return v - floor(v) }
        let n = 0
        for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
            const i = g.i(x, y), m = g.M[i], h = g.H[i]; if (h < 4 || !(m === MAT.GRASS || m === MAT.HEATH || m === MAT.MOSS) || (g.solid[i] && !g.props.some((p) => floor(p.x) === x && floor(p.y) === y && ['tree', 'pine', 'willow'].includes(p.kind)))) continue
            const dens = noise(x * 0.35, y * 0.35, 77); const c = dens > 0.62 ? 9 : dens > 0.4 ? 5 : 2
            for (let j = 0; j < c; j++) { n++; (cells[floor(x / 14) + ',' + floor(y / 14)] ||= []).push([x + R(n), y + R(n + 0.5), 0.75 + R(n + 0.25) * 0.75, R(n + 0.7) * 6.28, m]) }
        }
        for (const c in cells) { const L = cells[c], me = new THREE.InstancedMesh(proto.clone(), leafy, L.length); me.receiveShadow = true; L.forEach(([x, y, s, r, m], i) => { me.setMatrixAt(i, mat([x, g.ground(x, y, -99) * STEP - 0.02, y], [0, r, 0], [s, s * (0.8 + noise(x, y, 3) * 0.6), s])); const v = noise(x * 0.5, y * 0.5, 21); me.setColorAt(i, m === MAT.HEATH ? new THREE.Color(0.95 + v * 0.2, 0.82, 0.8) : m === MAT.MOSS ? new THREE.Color(0.75, 0.88, 0.7) : new THREE.Color(0.85 + v * 0.4, 0.98, 0.7)) }); me.computeBoundingSphere(); grp.add(me) }
    }
    let mood = null
    function applyMood(M, k) {
        const to = {}; for (const n of ['sun', 'sky', 'gnd', 'fog', 'rim', 'shallow', 'mid', 'deep']) to[n] = col(M[n]); for (const n of ['si', 'hi', 'fd', 'lamp', 'cloud', 'exp']) to[n] = M[n]
        if (!mood || k >= 1) mood = to; else for (const n in to) mood[n] = to[n].isColor ? mixc(mood[n], to[n], k) : lerp(mood[n], to[n], k)
        sun.color.copy(mood.sun); sun.intensity = mood.si; hemi.color.copy(mood.sky); hemi.groundColor.copy(mood.gnd); hemi.intensity = mood.hi; scene.fog.color.copy(mood.fog); scene.fog.density = mood.fd; scene.background = mood.fog; G.uRim.value.copy(mood.rim); G.uCloud.value = mood.cloud
        wu.uShallow.value.copy(mood.shallow); wu.uMid.value.copy(mood.mid); wu.uDeep.value.copy(mood.deep); wu.uSun.value.copy(mood.sun); wu.uSky.value.copy(mood.sky); wu.uFog.value.copy(mood.fog); wu.uFd.value = mood.fd
    }

    // ---------------------------------------------------------------- sparks, splashes, light
    const NP = 700, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), ps = new Float32Array(NP), PA = Array.from({ length: NP }, () => ({ l: 0 })); let pi = 0
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('c', new THREE.BufferAttribute(pc, 4)); pg.setAttribute('s', new THREE.BufferAttribute(ps, 1))
    const pm = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 1 } }, vertexShader: 'attribute vec4 c;attribute float s;varying vec4 vc;uniform float uH;void main(){vc=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=s*uH/-p.z;}', fragmentShader: 'varying vec4 vc;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);if(d>.5)discard;gl_FragColor=vec4(vc.rgb,vc.a*smoothstep(.5,.28,d));}' })); pm.frustumCulled = false; pm.renderOrder = 5; scene.add(pm)
    const puff = (n, x, y, z, o = {}) => { for (let i = 0; i < n; i++) { const p = PA[pi]; const a = Math.random() * 6.283, v = (o.v ?? 1.6) * (0.4 + Math.random() * 0.8), u = o.up ?? 1.5; p.x = x + (Math.random() - 0.5) * (o.r ?? 0.2); p.y = y; p.z = z + (Math.random() - 0.5) * (o.r ?? 0.2); p.vx = cos(a) * v + (o.dx || 0); p.vz = sin(a) * v + (o.dz || 0); p.vy = u * (0.5 + Math.random()); p.g = o.g ?? 5; p.l = p.m = (o.life ?? 0.6) * (0.6 + Math.random() * 0.7); p.s = (o.s ?? 0.12) * (0.6 + Math.random() * 0.8); p.c = o.c ? (Array.isArray(o.c) ? o.c[floor(Math.random() * o.c.length)] : o.c) : col('#fff'); p.a = o.a ?? 0.9; p.gr = o.grow ?? 0; pi = (pi + 1) % NP } }
    const CW = [col('#ffffff'), col('#dff7f2'), col('#a8ece0')], CD = [col('#e6c9a0'), col('#fff0d8')], CG = [col('#ffe9a8').multiplyScalar(2.4), col('#ffc85a').multiplyScalar(2.2)], CB = [col('#a8fff4').multiplyScalar(2.6), col('#ffffff').multiplyScalar(2)], CR = [col('#ff7a5a').multiplyScalar(1.4), col('#ffd0a0')], CK = [col('#2a2238'), col('#5a4a78')]
    // rings and arcs drawn with real geometry
    const arcs = []
    const ring = (x, y, z, c, r0, r1, life, w = 0.08) => { const g = new THREE.RingGeometry(1 - w, 1, 48).rotateX(-PI / 2), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(x, y, z); m.renderOrder = 4; scene.add(m); arcs.push({ m, t: 0, life, r0, r1 }) }
    // the swing trail: the last few places the striker's head has been
    const TN = 14, tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); tg.setAttribute('a', new THREE.BufferAttribute(new Float32Array(TN * 2), 1)); { const ix = []; for (let i = 0; i < TN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ix) }
    const tc = { value: col('#fff1c8') }, trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: tc }, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;uniform vec3 c;void main(){gl_FragColor=vec4(c*1.8,v*v*.75);}' })); trail.frustumCulled = false; trail.renderOrder = 4; scene.add(trail); const tp = []
    // shots, drops and the harpoon line
    const bankOf = (n, build, m = plain) => { const k = new Kit(); build(k); const im = new THREE.InstancedMesh(k.geo(), m, n); im.count = 0; im.frustumCulled = false; scene.add(im); return im }
    const bank = {
        glim: bankOf(80, (k) => k.ico('#6fe6d0', [0, 0.1, 0], [0.09, 0.11, 0.07], { d: 0, flat: true, em: 0.6, top: '#e6fff4' })), heart: bankOf(20, (k) => { k.ball('#ff5a6a', [-0.05, 0.18, 0], 0.08, { em: 0.5 }); k.ball('#ff5a6a', [0.05, 0.18, 0], 0.08, { em: 0.5 }); k.cone('#ff5a6a', [0, 0.08, 0], 0.115, 0.16, { r: [PI, 0, 0], em: 0.5 }) }),
        spine: bankOf(60, (k) => k.cone('#ffd0a0', [0, 0, 0], 0.05, 0.36, { r: [PI / 2, 0, 0], em: 0.8 })), bubble: bankOf(60, (k) => { k.ball('#b8f4ff', [0, 0, 0], 0.19, { em: 0.45 }); k.ball('#ffffff', [0.07, 0.09, 0.07], 0.05, { em: 1.5 }) }), note: bankOf(90, (k) => { k.ball('#d8a8ff', [0, 0, 0], [0.13, 0.1, 0.13], { em: 1.4 }); k.torus('#f4e0ff', [0, 0, 0], 0.2, 0.018, { r: [PI / 2, 0, 0], em: 1.2 }) }), bolt: bankOf(40, (k) => k.ico('#a8f8ff', [0, 0, 0], [0.12, 0.12, 0.3], { d: 0, flat: true, em: 1.8 })), hook: bankOf(2, (k) => { k.cone('#d8e6ea', [0, 0, 0.12], 0.07, 0.3, { r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) k.cone('#d8e6ea', [s * 0.09, 0, 0], 0.03, 0.16, { r: [PI / 2, 0, s * 2.5] }) }),
        strike: bankOf(20, (k) => { k.torus('#a8f8ff', [0, 0, 0], 1, 0.03, { r: [PI / 2, 0, 0], em: 1.4, n: 36 }); k.torus('#a8f8ff', [0, 0, 0], 0.55, 0.02, { r: [PI / 2, 0, 0], em: 1.0, n: 30 }) }), link: bankOf(60, (k) => k.torus('#c8a26a', [0, 0, 0], 0.055, 0.018, { n: 9, d: 5 })),
    }
    const bolts = []
    const boltAt = (x, z, y) => { const pts = []; let px = x + (Math.random() - 0.5) * 3, pz = z + (Math.random() - 0.5) * 3; for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push(new THREE.Vector3(lerp(px, x, t) + (i < 9 ? (Math.random() - 0.5) * 0.7 : 0), y + (1 - t) * 11, lerp(pz, z, t) + (i < 9 ? (Math.random() - 0.5) * 0.7 : 0))) } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 30, 0.05, 5), new THREE.MeshBasicMaterial({ color: col('#c8fbff').multiplyScalar(5), transparent: true, fog: false })); scene.add(m); bolts.push({ m, t: 0 }) }
    const blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0818', transparent: true, opacity: 0.3, depthWrite: false }), 60); blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs)

    function onFx(list, s) {
        for (const e of list) {
            const x = e.x, z = e.y, y = (x !== undefined && world ? max(world.map.ground(x, z, s.sea), s.sea > world.map.ground(x, z, s.sea) ? s.sea : -99) : 0) * STEP
            switch (e.k) {
                case 'bell': G.uBell.value.set(x, z, 0, 0); ring(x, y + 1, z, col('#ffe0a0').multiplyScalar(2), 0.2, 3.2, 0.5, 0.05); puff(16, x, y + 1.2, z, { c: CG, v: 3, up: 1, g: 0, life: 0.7, s: 0.09 }); shake = max(shake, e.to === GREAT ? 1 : 0.22); break
                case 'long': ring(x, y + 1.2, z, col('#fff0c8').multiplyScalar(3), 3, 0.2, 0.6, 0.04); break
                case 'charged': ring(x, y + 0.5, z, col('#ffe0a0').multiplyScalar(2), 1, 0.3, 0.3); break
                case 'spin': ring(x, y + 0.5, z, col('#fff0c8').multiplyScalar(1.5), 0.5, 2.3, 0.35, 0.16); break
                case 'hit': puff(e.heavy ? 16 : 9, x, e.z * STEP + 0.7, z, { c: CG, v: e.heavy ? 5 : 3.6, up: 2, life: 0.32, s: 0.1 }); ring(x, e.z * STEP + 0.6, z, col('#fff6d8').multiplyScalar(2), 0.15, e.heavy ? 1.3 : 0.8, 0.18, 0.2); break
                case 'clank': puff(6, x, (e.z || 0) * STEP + 0.7, z, { c: CB, v: 3, up: 2, life: 0.25, s: 0.07 }); break
                case 'die': puff(e.boss ? 90 : 20, x, e.z * STEP + 0.5, z, { c: e.kind === 'hush' ? CK : CD, v: e.boss ? 6 : 2.6, up: e.boss ? 5 : 2.4, r: e.boss ? 1.6 : 0.4, life: e.boss ? 1.6 : 0.6, s: e.boss ? 0.3 : 0.2, g: 3 }); puff(e.boss ? 60 : 8, x, e.z * STEP + 0.6, z, { c: CG, v: e.boss ? 7 : 3, up: 4, life: 1 }); if (e.boss) for (let i = 0; i < 3; i++) ring(x, y + 0.6 + i * 0.4, z, col('#ffe9b0').multiplyScalar(2), 0.3, 5 + i * 2, 0.7 + i * 0.25, 0.04); break
                case 'hurt': hurt = 1; puff(10, x, s.hero.z * STEP + 0.7, z, { c: CR, v: 3.2, up: 2.4, life: 0.4 }); break
                case 'splash': puff(e.big ? 40 : 14, x, s.sea * STEP, z, { c: CW, v: e.big ? 3.4 : 1.8, up: e.big ? 5 : 3.2, r: e.big ? 1 : 0.4, s: 0.14, g: 9, life: 0.7 }); ripple(x, z, 1); break
                case 'slam': shake = max(shake, 0.6); puff(e.big ? 50 : 30, x, y + 0.1, z, { c: CD, v: 5, up: 1.6, s: 0.22, life: 0.6, g: 3 }); ring(x, y + 0.08, z, col('#fff0d8').multiplyScalar(1.3), 0.3, e.big ? 4 : 2.6, 0.35, 0.12); break
                case 'break': puff(34, x, y + 0.6, z, { c: [col('#8a94a8'), col('#c8d4e0')], v: 4, up: 4, s: 0.22, g: 11, life: 0.8 }); puff(14, x, y + 0.6, z, { c: CB, v: 4, up: 3 }); break
                case 'roll': case 'land': puff(7, x, y + 0.08, z, { c: s.hero.wade || s.hero.swim ? CW : CD, v: 1.3, up: 0.7, s: 0.17, g: 0.5, life: 0.45, a: 0.55, grow: 0.3 }); break
                case 'chest': case 'grant': case 'chime': case 'lamp': case 'levelup': case 'unlock': puff(26, x ?? s.hero.x, y + 0.7 || s.hero.z * STEP + 1, z ?? s.hero.y, { c: CG, v: 2, up: 3.4, g: 2.5, life: 1.1, s: 0.1 }); if (x !== undefined) ring(x, y + 0.5, z, col('#ffe9b0').multiplyScalar(2), 0.2, 1.8, 0.5); break
                case 'heal': case 'rest': puff(18, x, y + 0.3, z, { c: [col('#ffd0d8').multiplyScalar(1.6), col('#ff8a9a').multiplyScalar(1.6)], v: 0.9, up: 2.4, g: -0.5, life: 1, s: 0.09 }); break
                case 'glim': puff(4, s.hero.x, s.hero.z * STEP + 0.8, s.hero.y, { c: CB, v: 1, up: 2, life: 0.35, s: 0.07 }); break
                case 'spark': ring(x, y + 1, z, col('#a8f8ff').multiplyScalar(2.4), 1.7, 0.4, 0.42, 0.06); break
                case 'bolt': boltAt(x, z, y); puff(18, x, y + 0.1, z, { c: CB, v: 4, up: 3, life: 0.4 }); ring(x, y + 0.08, z, col('#c8fbff').multiplyScalar(3), 0.2, 1.5, 0.25, 0.2); shake = max(shake, 0.4); break
                case 'short': for (let i = 0; i < 4; i++) boltAt(x + (i - 1.5) * 0.6, z, y); puff(50, x, y + 0.6, z, { c: CB, v: 5, up: 4, life: 0.8 }); break
                case 'hymn': case 'shriek': case 'echo': case 'split': for (let i = 0; i < 3; i++) ring(x, y + 1.2, z, col(e.k === 'hymn' ? '#8affe0' : '#d8b8ff').multiplyScalar(2), 0.3, 3 + i * 2, 0.5 + i * 0.2, 0.05); shake = max(shake, 0.4); break
                case 'poof': puff(5, x, e.z * STEP + 0.1, z, { c: e.s === 'bubble' ? CW : CB, v: 1.4, up: 1, life: 0.3, s: 0.08 }); break
                case 'parry': case 'latch': puff(12, x, s.hero.z * STEP + 0.8, z, { c: CG, v: 4, up: 1.5, life: 0.3 }); ring(x, s.hero.z * STEP + 0.8, z, col('#fff').multiplyScalar(2), 0.1, 0.8, 0.2, 0.2); break
                case 'emerge': puff(10, x, y + 0.1, z, { c: CD, v: 1.5, up: 2, s: 0.15 }); break
                case 'flop': puff(3, x, y + 0.1, z, { c: CW, v: 1.4, up: 1.6, s: 0.09 }); break
            }
        }
    }
    const ripple = (x, z, a = 0.8) => { rip[ripI].set(x, z, 0.001, a); ripI = (ripI + 1) % 12 }

    // ---------------------------------------------------------------- post
    const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))), pscene = new THREE.Scene(), pcam = new THREE.Camera(); tri.frustumCulled = false; pscene.add(tri)
    const U = (o2) => Object.fromEntries(Object.entries(o2).map(([k, v]) => [k, { value: v }]))
    const mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: f, uniforms: U(u), depthTest: false, depthWrite: false })
    const P = { ao: mk(POST.ao, { tD: null, px: new THREE.Vector2(), uIP: new THREE.Matrix4() }), down: mk(POST.down, { t0: null, px: new THREE.Vector2(), uT: 0 }), up: mk(POST.up, { t0: null, t1: null, px: new THREE.Vector2() }), out: mk(POST.out, { t0: null, tB: null, tS: null, tA: null, uExp: 1, uTime: 0, uHurt: 0, uTilt: 1, uFade: 1, uGrey: 0, uAo: lite ? 0 : 1, uTintLo: col('#c8c0ff'), uTintHi: col('#fff2dc'), px: new THREE.Vector2() }) }
    let rt = null, aoT = null, mips = [], ups = [], soft = null
    const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
    const pass = (m, to) => { tri.material = m; gl.setRenderTarget(to); gl.render(pscene, pcam) }
    let quality = lite ? 0.5 : 1, slow = 0
    function resize(force) {
        const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, d = lite ? 0.75 : min(globalThis.devicePixelRatio || 1, 2) * quality
        if (!force && w === W && h === H && d === dpr) return
        W = w; H = h; dpr = d; gl.setPixelRatio(d); gl.setSize(w, h, false)
        const X = max(2, floor(w * d)), Y = max(2, floor(h * d))
        for (const t of [rt, aoT, soft, ...mips, ...ups]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose() }
        rt = new THREE.WebGLRenderTarget(X, Y, { type: THREE.HalfFloatType, samples: lite ? 0 : 4, depthTexture: new THREE.DepthTexture(X, Y) })
        aoT = new THREE.WebGLRenderTarget(max(1, X >> 1), max(1, Y >> 1), { ...HF, type: THREE.UnsignedByteType }); mips = []; ups = []
        for (let i = 1; i <= 5; i++) { mips.push(new THREE.WebGLRenderTarget(max(1, X >> i), max(1, Y >> i), HF)); if (i < 5) ups.push(new THREE.WebGLRenderTarget(max(1, X >> i), max(1, Y >> i), HF)) }
        soft = new THREE.WebGLRenderTarget(max(1, X >> 2), max(1, Y >> 2), HF)
        cam.aspect = w / h; pm.material.uniforms.uH.value = Y / (2 * Math.tan(cam.fov * PI / 360))
        cam.updateProjectionMatrix()
    }

    // ---------------------------------------------------------------- a frame
    const cd = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), lastSea = { v: 0 }
    function sync(s, dt, view = {}) {
        if (!world || world.id !== s.map) build(s.map, s)
        T += dt; G.uTime.value = T
        const g = world.map, h = s.hero, sea = s.sea * STEP, M = s.map === 'sea' && s.sea < -1 ? MOOD.deepsea : world.M
        applyMood(M, min(1, dt * 1.2))
        const bob = sin(T * 1.4) * 0.018, sy = sea + bob
        water.position.y = sy; wu.uSea.value = sea; G.uSea.value = sea; water.visible = s.sea > -8.8
        const moving = abs(s.sea - lastSea.v) > 0.0001 ? 1 : 0; lastSea.v = s.sea; wu.uMove.value += (moving - wu.uMove.value) * min(1, dt * 4)
        wet = sea > wet ? sea : wet + (sea - wet) * min(1, dt * 0.09); G.uWet.value = wet
        G.uBell.value.w += dt
        if (world.wall) world.wall.uniforms.uOp.value = max(0, min(1, (-1 - s.sea) / 4))
        // hero
        const hy = h.z * STEP; hero.root.position.set(h.x, hy, h.y); hero.root.updateMatrixWorld(); hero.update(s, min(dt, 0.05), T); G.uHero.value.set(h.x, hy, h.y)
        if ((h.wade || h.swim) && h.moving > 0.1 && (ripT -= dt) < 0) { ripple(h.x, h.y, 0.7); ripT = 0.24; puff(3, h.x, sy, h.y, { c: CW, v: 0.9, up: 1.6, s: 0.08, g: 8, life: 0.35 }) }
        for (const r of rip) if (r.w > 0) { r.z += dt; r.w = max(0, r.w - dt * 0.75) }
        // swing trail
        const sw = (h.act === 'swing' && h.t > 2 && h.t < (h.combo === 3 ? 18 : 12)) || h.act === 'spin' || (h.act === 'slam' && h.t > 8 && h.t < 22)
        if (sw) { const [a, b] = hero.tip(); tp.unshift([a.clone(), b.clone()]); tc.value.set(s.items.striker === 2 ? '#8af4ff' : h.act === 'spin' || h.combo === 3 ? '#ffd27a' : '#fff1c8') } else if (tp.length) tp.pop()
        while (tp.length > TN) tp.pop(); trail.visible = tp.length > 2
        if (trail.visible) { const pa = tg.attributes.position, aa = tg.attributes.a; for (let i = 0; i < TN; i++) { const q = tp[min(i, tp.length - 1)]; pa.setXYZ(i * 2, q[0].x, q[0].y, q[0].z); pa.setXYZ(i * 2 + 1, q[1].x, q[1].y, q[1].z); const k = max(0, 1 - i / (tp.length - 1)); aa.setX(i * 2, k * 0.25); aa.setX(i * 2 + 1, k) } pa.needsUpdate = aa.needsUpdate = true }
        // foes
        let bi = 0; const M4 = new THREE.Matrix4(); const blob = (x, y, z, r) => { if (bi < 60) blobs.setMatrixAt(bi++, M4.makeScale(r, 1, r).setPosition(x, y + 0.03, z)) }
        const seen = new Set()
        for (const f of s.foes) {
            const near = hypot(f.x - h.x, f.y - h.y) < 19; if (!near || f.st === 'under') { const R = foes.get(f.id); if (R) R.root.visible = false; if (near) seen.add(f.id); continue }
            seen.add(f.id); let R = foes.get(f.id); if (!R) { R = makeFoe(f.kind); foes.set(f.id, R); scene.add(R.root) }
            R.root.visible = !(f.sleep && f.kind === 'hush'); R.root.position.set(f.x, (f.z + f.up / STEP * 0.5) * STEP + (f.up ? f.up * 0.5 : 0), f.y); R.update(s, f, min(dt, 0.05), T)
            const gy = max(g.ground(f.x, f.y, s.sea), s.sea) * STEP; if (!f.dead) blob(f.x, gy, f.y, FOES[f.kind].r * 1.05)
            if (f.wet && !f.dead && f.up < 0.2 && f.kind !== 'gull' && Math.random() < dt * 2.5) ripple(f.x, f.y, 0.45)
            if (f.stun > 0 && Math.random() < dt * 14) puff(1, f.x, f.z * STEP + 1.1, f.y, { c: CG, v: 0.6, up: 0.6, g: 0, life: 0.5, s: 0.08 })
        }
        for (const [id, R] of foes) if (!seen.has(id)) { scene.remove(R.root); R.dispose(); foes.delete(id) }
        blob(h.x, max(g.ground(h.x, h.y, s.sea), h.swim ? s.sea : -99) * STEP, h.y, 0.27); blobs.count = bi; blobs.instanceMatrix.needsUpdate = true
        for (const p of world.people) if (hypot(p.e.x - h.x, p.e.y - h.y) < 22) { p.R.root.visible = true; if (p.nell) { const gy = max(g.top(floor(p.e.x), floor(p.e.y), s.sea), s.sea) * STEP; p.R.root.position.set(p.e.x + 0.5, gy, p.e.y + 0.5); p.R.root.rotation.y = p.e.face; p.R.pose(T + p.e.x, p.e.mode === 'walk' ? 'walk' : 'idle') } else { p.R.root.position.y = p.y; p.R.update(s, p.e, dt, T + p.e.x, s.dlg && s.dlg.who === p.e.who && s.dlg.t < s.dlg.lines[s.dlg.i].length * 0.5) } } else p.R.root.visible = false
        // the furniture answers the tide
        for (const d of world.doors) { const open = !shut(s, d.e); d.k += ((open ? 1 : 0) - d.k) * min(1, dt * (d.crack ? 30 : 4)); d.m.visible = d.k < 0.985; if (!d.crack) d.m.position.y = d.y - d.k * (d.e.type === 'door' ? 2.4 : 1.95) }
        for (const r of world.rafts) { const y = r.off ? r.h + r.off + (s.sea - SEA[EBB]) / (SEA[FLOOD] - SEA[EBB]) * 0.5 - 0.35 : max(r.h, sy); r.m.position.y = y; if (!r.off) { r.m.rotation.z = sin(T * 1.1 + r.x) * 0.025; r.m.rotation.x = cos(T * 0.9 + r.y) * 0.025 } }
        for (const l of world.lids) { const t = s.opened[l.e.id] ? -1.9 : 0; l.l.rotation.x += (t - l.l.rotation.x) * min(1, dt * 7) }
        for (const l of world.lamps) { l.on.visible = !!s.flags[l.e.id] }
        for (const id in world.things) { const m = world.things[id]; m.visible = !s.opened[id]; if (id !== 'cat') { m.position.y = max(g.top(floor(m.position.x), floor(m.position.z), -99) * STEP, 0) + 0.04; m.rotation.y = PI / 4 + sin(T + m.position.x) * 0.2 } else m.rotation.z = sin(T * 2) * 0.03 }
        for (const w of world.warps) { w.m.visible = !w.e.after || !!s.opened[w.e.after]; w.m.rotation.y = T * 0.6; w.m.scale.setScalar(1 + sin(T * 2.4) * 0.06) }
        // shots and drops
        const n = {}; for (const k in bank) n[k] = 0
        const put = (k, x, y, z, ry = 0, sc2 = 1, rx = 0) => { const b = bank[k]; if (n[k] < b.instanceMatrix.count) b.setMatrixAt(n[k]++, mat([x, y, z], [rx, ry, 0], sc2)) }
        for (const q of s.shots) { const a = Math.atan2(q.vx, q.vy), y = q.z * STEP + 0.35; if (q.k === 'strike') { const gy = max(g.ground(q.x, q.y, s.sea), s.sea) * STEP + 0.06; put('strike', q.x, gy, q.y, T * 2, max(0.05, 1.3 - q.t / 46 * 0.45)) } else put(q.k === 'hook' ? 'hook' : q.k, q.x, y + sin(T * 6 + q.t * 0.1) * 0.04, q.y, q.k === 'note' ? T * 5 : a); if (q.k === 'hook') { const L = hypot(q.x - h.x, q.y - h.y), c = floor(L / 0.17); for (let i = 1; i < c; i++) { const t = i / c; put('link', lerp(h.x, q.x, t), lerp(hy + 0.62, y, t) - sin(t * PI) * 0.12, lerp(h.y, q.y, t), a, 1, i % 2 ? PI / 2 : 0) } } }
        if (h.act === 'zip' && h.hook) { const L = hypot(h.hook[0] - h.x, h.hook[1] - h.y), c = floor(L / 0.17), a = Math.atan2(h.hook[0] - h.x, h.hook[1] - h.y); for (let i = 1; i < min(c, 50); i++) { const t = i / c; put('link', lerp(h.x, h.hook[0], t), hy + 0.7, lerp(h.y, h.hook[1], t), a, 1, i % 2 ? PI / 2 : 0) } }
        for (const d of s.drops) if (d.t < 780 || floor(d.t / 6) % 2) put(d.k, d.x, (max(g.ground(d.x, d.y, s.sea), s.sea) + d.z * 2) * STEP + 0.05 + sin(T * 3 + d.x * 9) * 0.03, d.y, T * 2.5 + d.x)
        for (const k in bank) { bank[k].count = n[k]; bank[k].instanceMatrix.needsUpdate = true; if (bank[k].instanceColor) bank[k].instanceColor.needsUpdate = true }
        // particles
        for (let i = 0; i < NP; i++) { const p = PA[i]; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 2.2; p.vz *= 1 - dt * 2.2; const k = max(0, p.l / p.m); pp[i * 3] = p.x; pp[i * 3 + 1] = p.y; pp[i * 3 + 2] = p.z; pc[i * 4] = p.c.r; pc[i * 4 + 1] = p.c.g; pc[i * 4 + 2] = p.c.b; pc[i * 4 + 3] = min(1, k * 2) * p.a; ps[i] = p.s * (p.gr ? 1 + (1 - k) * p.gr * 4 : 0.4 + k * 0.6) } else ps[i] = 0 }
        if (Math.random() < dt * 5) { const a = Math.random() * 6.28, r = Math.random() * 8; if (g.outdoor) puff(1, h.x + cos(a) * r, hy + 1 + Math.random() * 2, h.y + sin(a) * r, { c: col('#fff6d0').multiplyScalar(1.3), v: 0.35, up: 0.1, g: -0.05, life: 3, s: 0.045, a: 0.6 }); else puff(1, h.x + cos(a) * r, hy + Math.random(), h.y + sin(a) * r, { c: mood.rim.clone().multiplyScalar(1.4), v: 0.2, up: 0.4, g: -0.1, life: 3, s: 0.05, a: 0.55 }) }
        for (const k of ['position', 'c', 's']) pg.attributes[k].needsUpdate = true
        for (let i = arcs.length - 1; i >= 0; i--) { const a = arcs[i]; a.t += dt; const k = a.t / a.life; if (k >= 1) { scene.remove(a.m); a.m.geometry.dispose(); a.m.material.dispose(); arcs.splice(i, 1); continue } a.m.scale.setScalar(lerp(a.r0, a.r1, 1 - (1 - k) ** 3)); a.m.material.opacity = (1 - k) * 0.85 }
        for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; if (b.t > 0.28) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); bolts.splice(i, 1) } else b.m.material.opacity = Math.random() * (1 - b.t / 0.28) }
        // lights go to whatever is nearest
        const L = world.lights.filter((l) => !l[5] || !l[5].after || s.opened[l[5].after]).concat(world.lamps.filter((l) => s.flags[l.e.id]).map((l) => [l.e.x + 0.5, l.y + 1.9, l.e.y + 0.5, '#ffb45a', 9])).map((l) => [hypot(l[0] - h.x, l[2] - h.y), l]).sort((a, b) => a[0] - b[0])
        pool.forEach((p, i) => { const l = L[i]; if (!l || l[0] > 16) { p.intensity = 0; return } p.position.set(l[1][0], l[1][1], l[1][2]); p.color.set(l[1][3]); p.intensity = l[1][4] * (0.88 + sin(T * 9 + i * 7) * 0.07 + sin(T * 23 + i) * 0.05) * (g.outdoor ? 0.45 : 1) })
        lamp.position.set(h.x + 0.5, hy + 2.1, h.y + 0.6); lamp.intensity = mood.lamp * 7 * (0.96 + sin(T * 7) * 0.04)
        // camera: over the shoulder of the south-east wind. It leads a little, and leans in to talk.
        const boss = s.boss && s.foes.find((f) => f.id === s.boss && !f.dead)
        tmp.set(h.x + h.fx * h.moving * 0.9, hy + 0.5, h.y + h.fy * h.moving * 0.9); if (boss) tmp.lerp(new THREE.Vector3(boss.x, hy + 0.7, boss.y), 0.36)
        if (s.dlg && s.dlg.who) { const p = world.people.find((q) => q.e.who === s.dlg.who); if (p) tmp.lerp(p.R.root.position, 0.5) }
        look.lerp(tmp, 1 - Math.exp(-dt * 5)); focus.copy(look)
        const port = W < H, talk = s.dlg ? 0.72 : 1; glam = lerp(glam, talk, min(1, dt * 3)) || 1
        const D = (view.dist || (port ? 29 : 25) + (boss ? 5.5 : 0)) * (view.dist ? 1 : glam); world.D = world.D ? lerp(world.D, D, min(1, dt * 2.5)) : D
        const az = view.az ?? PI / 4, el = view.el ?? 0.72; cd.set(cos(el) * sin(az), sin(el), cos(el) * cos(az))
        shake = max(shake * (1 - dt * 7), s.shake * 0.5); const q = shake * 0.22
        cam.position.copy(focus).addScaledVector(cd, world.D); cam.position.x += sin(T * 61) * q; cam.position.y += sin(T * 73) * q; if (port) focus.y -= 1.2
        cam.lookAt(focus.x + sin(T * 67) * q * 0.5, focus.y, focus.z); cam.updateMatrixWorld(); G.uToCam.value.copy(cd); wu.uEye.value.copy(cam.position)
        // #13223 gap 3: the hero's on-screen disc — PEEK only dithers where the hero actually covers
        tmpA.set(h.x, hy, h.y).project(cam); tmpB.set(h.x, hy + 1.6, h.y).project(cam)
        G.uHeroScr.value.set((tmpA.x + tmpB.x) / 2, (tmpA.y + tmpB.y) / 2, max(0.1, abs(tmpB.y - tmpA.y) * 0.65)); G.uAspect.value = cam.aspect
        const sd = G.uSunDir.value.set(-0.45, 0.4, 0.62).normalize(); const sn = 30 / 2048 * 4, fx = Math.round(focus.x / sn) * sn, fz = Math.round(focus.z / sn) * sn; sun.position.set(fx + sd.x * 30, focus.y + sd.y * 30, fz + sd.z * 30); sun.target.position.set(fx, focus.y, fz)
        hurt = max(0, hurt - dt * 2.2); fade = min(1, fade + dt * 1.8); grey = lerp(grey, s.deadT > 0 ? 1 : 0, min(1, dt * 3))
        // hold the frame rate by giving up pixels, slowly
        if (!lite && !o.fixed) { if (dt > 0.0215) { slow++ } else slow = max(0, slow - 0.5); if (slow > 50 && quality > 0.5) { quality = max(0.5, quality - 0.12); slow = 0; resize(true) } }
    }
    function draw() {
        resize()
        gl.setRenderTarget(rt); gl.render(scene, cam)
        if (!lite) { P.ao.uniforms.tD.value = rt.depthTexture; P.ao.uniforms.px.value.set(1 / rt.width, 1 / rt.height); P.ao.uniforms.uIP.value.copy(cam.projectionMatrixInverse); pass(P.ao, aoT) }
        let src = rt; mips.forEach((m, i) => { P.down.uniforms.t0.value = src.texture; P.down.uniforms.px.value.set(1 / src.width, 1 / src.height); P.down.uniforms.uT.value = i ? 0 : 0.95; pass(P.down, m); src = m })
        for (let i = 3; i >= 0; i--) { P.up.uniforms.t0.value = src.texture; P.up.uniforms.t1.value = mips[i].texture; P.up.uniforms.px.value.set(1 / src.width, 1 / src.height); pass(P.up, ups[i]); src = ups[i] }
        P.down.uniforms.t0.value = rt.texture; P.down.uniforms.px.value.set(2.2 / rt.width, 2.2 / rt.height); P.down.uniforms.uT.value = 0; pass(P.down, soft)
        const u = P.out.uniforms; u.t0.value = rt.texture; u.tB.value = ups[0].texture; u.tS.value = soft.texture; u.tA.value = aoT.texture; u.uExp.value = mood.exp; u.uTime.value = T; u.uHurt.value = hurt; u.uFade.value = fade; u.uGrey.value = grey; u.px.value.set(1 / rt.width, 1 / rt.height)
        pass(P.out, null)
    }
    const v3 = new THREE.Vector3()
    return {
        build, sync, draw, onFx, resize, gl, scene, cam,
        toScreen: (x, y, z) => { v3.set(x, y * STEP, z).project(cam); return [(v3.x * 0.5 + 0.5) * W, (0.5 - v3.y * 0.5) * H, v3.z < 1] },
        info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles, w: rt && rt.width, h: rt && rt.height, quality }),
        dispose: () => { if (world) { scene.remove(world.g); world.g.traverse((m) => { if (m.geometry) m.geometry.dispose() }) } for (const t of [rt, aoT, soft, ...mips, ...ups]) if (t) t.dispose(); hero.dispose(); gl.dispose() },
    }
}
