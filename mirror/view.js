// 거울 미로 화면. 화면의 점마다 빛을 하나 쏘아 거울에 튕겨 가며 따라간다(레이 트레이싱).
// 미로가 바둑판이라 칸을 하나씩 건너가면 되고, 그래서 거울 속의 거울까지 진짜로 비친다.
import { boxes, IDS } from './chars.js';
import { LEVELS } from './maze.js';

const MAXBOX = 16, SCALE = 0.34, MAXBALL = 32;
export const EYE = 0.6;
const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
uniform vec2 uRes; uniform vec3 uCam; uniform vec2 uLook; uniform float uTan, uT, uSpecs, uFogK;
uniform usampler2D uCells; uniform sampler2D uBoxes, uAtlas, uIcons;
uniform int uBalls; uniform vec4 uBall[${MAXBALL}]; uniform vec3 uBallC[${MAXBALL}];
uniform int uCount; uniform vec4 uWho[4]; uniform vec3 uPen[4];
uniform vec3 uFloorA, uFloorB, uFrame, uFog, uTop, uBreak;
out vec4 outCol;
const float H=1.08, POST=.035;
const int STEPS=64, BOUNCES=12;
vec3 unpack(float c){ return vec3(floor(c/65536.), mod(floor(c/256.),256.), mod(c,256.))/255.; }
vec3 fog(vec3 c, float d){ return mix(uFog, c, exp(-d*uFogK)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
// 상자와 만나는 거리 (없으면 -1)
float hitBox(vec3 ro, vec3 inv, vec3 h, out vec3 nor){
  vec3 a=-ro*inv, b=abs(inv)*h, t0=a-b, t1=a+b;
  float n=max(max(t0.x,t0.y),t0.z), f=min(min(t1.x,t1.y),t1.z);
  if(n>f||n<0.) return -1.;
  nor=-sign(inv)*step(t0.yzx,t0.xyz)*step(t0.zxy,t0.xyz); return n;
}
vec3 inverse3(vec3 d){ return 1./mix(d, vec3(1e-6), lessThan(abs(d),vec3(1e-6))); }
// 사람들. first면 내 몸(0번)은 건너뛴다: 내 모습은 거울로만 보인다
void people(vec3 ro, vec3 rd, bool first, out float best, out vec3 col){
  best=1e9; col=vec3(0);
  for(int i=first?1:0;i<uCount;i++){
    vec4 w=uWho[i]; vec3 r=ro-vec3(w.x,0,w.y), m=r-vec3(0,.5,0);
    float b=dot(m,rd), q=dot(m,m)-.4; if((b>0.&&q>0.)||b*b-q<0.) continue;
    vec3 lo=vec3(w.z*r.x+w.w*r.z, r.y, w.z*r.z-w.w*r.x), ld=vec3(w.z*rd.x+w.w*rd.z, rd.y, w.z*rd.z-w.w*rd.x), inv=inverse3(ld);
    for(int j=0;j<${MAXBOX};j++){
      vec4 h=texelFetch(uBoxes,ivec2(j*2+1,i),0); if(h.w<.5) break;
      vec4 c=texelFetch(uBoxes,ivec2(j*2,i),0); vec3 n; float t=hitBox(lo-c.xyz,inv,h.xyz,n);
      if(t>=0.&&t<best){ best=t; col=unpack(c.w)*(.72+.28*n.y+.16*n.x+.07*n.z); }
    }
  }
  // 라이벌: 날아가는 총알과 불꽃
  for(int i=0;i<uBalls;i++){
    vec3 m=ro-uBall[i].xyz; float b=dot(m,rd), r=uBall[i].w, q=dot(m,m)-r*r, D=b*b-q; if(D<0.||q<0.||b>0.) continue;
    float t=-b-sqrt(D); if(t<best){ best=t; vec3 n=(m+rd*t)/r; col=uBallC[i]*(.8+.2*n.y)+.35*pow(max(0.,-dot(n,rd)),3.); }
  }
}
// 칸 가운데 놓인 코인(1)과 선물(2)
float thing(uint k, vec3 ro, vec3 rd, out vec3 col){
  float a=uT*2., s=sin(a), c=cos(a); vec3 p=ro-vec3(0,.36+.03*sin(uT*3.),0);
  p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); vec3 d=vec3(c*rd.x+s*rd.z,rd.y,c*rd.z-s*rd.x);
  if(k==1u){
    vec3 e=vec3(.035,.13,.13), q=p/e, v=d/e; float A=dot(v,v), B=dot(q,v), D=B*B-A*(dot(q,q)-1.); if(D<0.) return -1.;
    float t=(-B-sqrt(D))/A; vec3 n=q+v*t; col=mix(vec3(1.,.62,.08),vec3(1.,.9,.35),step(.62,length(n.yz))*.8+.2*n.y); return t;
  }
  vec3 n; float t=hitBox(p,inverse3(d),vec3(.13),n); vec3 q=abs(p+d*t);
  float rib=step(min(min(q.x+step(.5,abs(n.x)),q.y+step(.5,abs(n.y))),q.z+step(.5,abs(n.z))),.03);
  col=mix(vec3(.93,.2,.42),vec3(1.,.9,.35),rib)*(.8+.2*n.y+.12*n.x); return t;
}
vec3 floorCol(vec2 p, uint arrow, uint tile, float d){
  vec2 g=floor(p*2.); vec3 c=mix(uFloorA,uFloorB,mix(mod(g.x+g.y,2.),.5,clamp(d*.06,0.,.8)));
  if(tile>0u){ // 아래 5비트 = 그림 번호(0은 안전지대), 그 위 = 1 쉬는 중, 2 곧 켜짐, 3 켜짐
    vec2 q=fract(p)-.5, t=q/.66+.5; uint id=tile&31u, st=tile>>5; float e=max(abs(q.x),abs(q.y)), blink=.5+.5*sin(uT*18.);
    vec3 rim=id==0u?vec3(.15,.95,.45):st==3u?vec3(1.,.2,.1):st==2u?mix(vec3(1.,.8,.1),vec3(1.,.25,.1),blink):vec3(.75,.12,.3);
    c=mix(c,rim,max(id==0u?.45:st==3u?.6:.3,step(.42,e)));
    if(all(greaterThan(t,vec2(0)))&&all(lessThan(t,vec2(1)))){ vec4 s=textureLod(uIcons,(vec2(float(id%8u),float(id/8u))+t)*vec2(.125,.25),0.); c=mix(c,s.rgb,s.a); }
  }
  for(int i=0;i<uCount;i++) c*=1.-.45*smoothstep(.3,.08,distance(p,uWho[i].xy));
  if(arrow>0u){
    vec2 q=fract(p)-.5; uint s=arrow-1u; vec2 v=s==0u?q:s==1u?vec2(q.y,-q.x):s==2u?-q:vec2(-q.y,q.x);
    float body=step(abs(v.y),.07)*step(-.32,v.x)*step(v.x,.08), head=step(.08,v.x)*step(abs(v.y),(.34-v.x)*.8);
    c=mix(c,vec3(1.,.9,.2)*(.85+.25*sin(uT*5.-v.x*9.)),max(body,head));
  }
  return c;
}
vec3 trace(vec3 ro, vec3 rd){
  vec3 col=vec3(0), thr=vec3(1); float dist=0.; ivec2 c=ivec2(floor(ro.xz)); int bounce=0;
  rd=mix(rd,vec3(1e-5),lessThan(abs(rd),vec3(1e-5)));
  float pt; vec3 pc; people(ro,rd,true,pt,pc);
  for(int i=0;i<STEPS;i++){
    uvec4 d=texelFetch(uCells,c,0);
    vec2 tt=(vec2(c)+step(0.,rd.xz)-ro.xz)/rd.xz; bool xs=tt.x<tt.y;
    float te=max(min(tt.x,tt.y),0.), ty=((rd.y<0.?0.:H)-ro.y)/rd.y, tn=min(te,ty);
    uint k=(d.r>>8)&15u;
    if(k>0u){ vec3 s; float t=thing(k,ro-vec3(float(c.x)+.5,0,float(c.y)+.5),rd,s); if(t>=0.&&t<min(tn,pt)) return col+thr*fog(s,dist+t); }
    if(pt<tn) return col+thr*fog(pc,dist+pt);
    vec3 q=ro+rd*tn;
    if(ty<te){
      if(rd.y<0.) return col+thr*fog(floorCol(q.xz,(d.r>>12)&15u,d.a,dist+ty),dist+ty);
      vec2 e=fract(q.xz)-.5; float l=length(e);
      return col+thr*fog(mix(uTop,vec3(1.,.98,.92),smoothstep(.17,.15,l))+uFrame*.25*smoothstep(.4,.16,l),dist+ty);
    }
    float u=xs?q.z-float(c.y):q.x-float(c.x); int side=xs?(rd.x>0.?0:2):(rd.z>0.?1:3);
    // 기둥과 위아래 테두리는 거울에도 빈 길에도 똑같이 있다: 그래서 헷갈린다
    if(u<POST||u>1.-POST||q.y>H-.035||q.y<.018){
      float g=u<.5?u:1.-u; return col+thr*fog(uFrame*(g<POST?.75+.4*smoothstep(0.,POST,g):.85),dist+te);
    }
    vec2 uv=vec2((side==0||side==3)?u:1.-u, q.y);
    bool wall=((d.r>>side)&1u)==1u;
    vec2 mid=vec2(c)+.5+(xs?vec2(sign(rd.x),0):vec2(0,sign(rd.z)))*.5;
    if(!wall&&uBreak.z<1.&&distance(mid,uBreak.xy)<.1){ vec2 s=uv*7.; s.x+=s.y*.5; wall=hash(floor(s)+step(1.,fract(s.x)+fract(s.y)))>uBreak.z; }
    if(!wall){ c+=xs?ivec2(int(sign(rd.x)),0):ivec2(0,int(sign(rd.z))); continue; }
    if(((d.r>>(4+side))&1u)==1u){ // 출구 문
      vec3 s=.62+.38*cos(6.283*(uv.y*.7-uT*.35+vec3(0.,.33,.67)));
      vec2 t=vec2((uv.x-.14)/.72,(uv.y-.3)/.6);
      if(all(greaterThan(t,vec2(0)))&&all(lessThan(t,vec2(1)))) s=mix(s,vec3(1),textureLod(uAtlas,vec2(t.x,1.-t.y)*vec2(.125,.25),0.).a);
      return col+thr*mix(uFog,s,exp(-(dist+te)*uFogK*.5));
    }
    uint mk=((side<2?d.g:d.b)>>(8*(side&1)))&255u;
    if(mk>0u){
      vec2 t=(uv-vec2(.5,.6))/.36+.5; float r=length(t-.5);
      if(r<.5){
        uint n=mk&31u; vec2 cell=vec2(float(n%8u),float(n/8u));
        float a=textureLod(uAtlas,(cell+vec2(t.x,1.-t.y))*vec2(.125,.25),0.).a;
        return col+thr*fog(mix(r>.44?vec3(1):uPen[mk>>5],vec3(1),a),dist+te);
      }
    }
    if(uSpecs>0.){ col+=thr*uSpecs*fog(vec3(.1,.55,1.)*(.75+.25*step(.5,fract((uv.x+uv.y)*5.-uT*.4))),dist+te)*.6; thr*=1.-.6*uSpecs; }
    // 유리에 옅게 도는 빛줄기 하나: 눈썰미가 좋으면 거울인 줄 안다
    col+=thr*.07*smoothstep(.05,0.,abs(uv.x-uv.y*.35-.32))*exp(-(dist+te)*.35);
    thr*=vec3(.90,.945,.95); if(++bounce>=BOUNCES) break;
    dist+=te; ro=q; if(xs) rd.x=-rd.x; else rd.z=-rd.z;
    people(ro,rd,false,pt,pc);
  }
  return col+thr*uFog;
}
void main(){
  vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y*uTan;
  float cp=cos(uLook.y), sp=sin(uLook.y), ca=cos(uLook.x), sa=sin(uLook.x);
  vec3 f=vec3(ca*cp,sp,sa*cp), r=vec3(-sa,0,ca), up=vec3(-ca*sp,cp,-sa*sp);
  outCol=vec4(trace(uCam,normalize(f+r*p.x+up*p.y)),1);
}`;

const rgb = (c) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const g = (this.g = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }));
    if (!g) throw new Error('webgl2');
    const prog = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) {
      const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s));
      g.attachShader(prog, s);
    }
    g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(prog));
    g.useProgram(prog); g.bindVertexArray(g.createVertexArray());
    this.u = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = g.getUniformLocation(prog, k))) });
    const tex = (unit, name, filter) => {
      g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.uniform1i(this.u[name], unit);
      for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, filter);
      for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    };
    tex(3, 'uIcons', g.LINEAR); this.icons([]); this.balls = []; // balls: [{x, y, z, r, c}]
    tex(2, 'uAtlas', g.LINEAR); this.atlas();
    tex(1, 'uBoxes', g.NEAREST); tex(0, 'uCells', g.NEAREST);
    this.box = new Float32Array(MAXBOX * 2 * 4 * 4); this.shapes = Object.fromEntries(IDS.map((id) => [id, boxes(id)]));
    g.uniform3fv(this.u.uPen, IDS.flatMap((id) => rgb(boxes(id)[0][6])));
    this.quality = Math.min(2, Math.max(1.5, devicePixelRatio)); this.tune = { n: 0, sum: 0, before: 0, back: 0, stop: false }; this.breakAt = [0, 0, 1];
  }
  // 글자판: 0번 칸은 "출구", 1~31번은 스티커 번호
  atlas() {
    const g = this.g, c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 32; i++) { x.font = `${i ? 82 : 58}px Jua, sans-serif`; x.fillText(i || '출구', (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 68); }
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c);
  }
  // 바닥에 그릴 그림 (이모지) 최대 32개
  icons(list) {
    const g = this.g, c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.font = '96px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    list.forEach((s, i) => x.fillText(s, (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 70));
    g.activeTexture(g.TEXTURE3); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c);
  }
  setLevel(i) {
    const L = LEVELS[i], g = this.g;
    for (const [n, k] of [['uFloorA', 'floorA'], ['uFloorB', 'floorB'], ['uFrame', 'frame'], ['uFog', 'fog'], ['uTop', 'top']]) g.uniform3fv(this.u[n], rgb(L[k]));
    g.uniform1f(this.u.uFogK, 0.085); this.breakAt = [0, 0, 1];
  }
  setCells(maze) {
    const g = this.g; g.activeTexture(g.TEXTURE0);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16UI, maze.n, maze.n, 0, g.RGBA_INTEGER, g.UNSIGNED_SHORT, maze.encode());
  }
  // people[0]이 나. {x, z, a, p, char, walk}
  draw(people, dt, t, specs) {
    const g = this.g, u = this.u, me = people[0];
    // 느린 기기에서는 해상도를 낮춘다. 낮춰도 빨라지지 않으면(절전 모드 30fps 등) 되돌린다
    const T = this.tune;
    if (!T.stop && dt < 0.1 && ++T.n && (T.sum += dt) && T.n === 45) {
      const avg = T.sum / T.n; T.n = T.sum = 0;
      if (T.before && avg > T.before * 0.92) { this.quality = T.back; T.stop = true; }
      else if (avg > 0.026 && this.quality > 0.5) { T.before = avg; T.back = this.quality; this.quality *= 0.75; } else T.before = 0;
    }
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight, q = Math.min(this.quality, Math.sqrt(2.8e6 / (cw * ch || 1)));
    const w = Math.max(1, Math.round(cw * q)), h = Math.max(1, Math.round(ch * q));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; g.viewport(0, 0, w, h); }
    this.box.fill(0);
    people.forEach((p, i) => {
      const sw = Math.sin(p.walk * 11) * 0.22;
      [...this.shapes[p.char], ...(p.held ? [[0.62, 1, 0.5, 0.95, 0.24, 0.2, p.held]] : [])].forEach((b, j) => { // held: 손에 든 무기 색
        const o = (i * MAXBOX + j) * 8, S = SCALE;
        this.box.set([(b[0] + (b[7] || 0) * sw) * S, b[1] * S, b[2] * S, b[6], (b[3] / 2) * S, (b[4] / 2) * S, (b[5] / 2) * S, 1], o);
      });
    });
    g.activeTexture(g.TEXTURE1); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, MAXBOX * 2, 4, 0, g.RGBA, g.FLOAT, this.box);
    g.uniform4fv(u.uWho, people.flatMap((p) => [p.x, p.z, Math.cos(p.a), Math.sin(p.a)])); g.uniform1i(u.uCount, people.length);
    const balls = this.balls.length > MAXBALL ? [...this.balls].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, MAXBALL) : this.balls;
    g.uniform1i(u.uBalls, balls.length); if (balls.length) { g.uniform4fv(u.uBall, balls.flatMap((b) => [b.x, b.y, b.z, b.r])); g.uniform3fv(u.uBallC, balls.flatMap((b) => rgb(b.c))); }
    this.breakAt[2] = Math.min(1, this.breakAt[2] + dt * 1.6); g.uniform3fv(u.uBreak, this.breakAt);
    g.uniform2f(u.uRes, w, h); g.uniform3f(u.uCam, me.x, EYE, me.z); g.uniform2f(u.uLook, me.a, me.p);
    g.uniform1f(u.uTan, w > h ? 0.62 : Math.min(1, (0.5 * h) / w)); g.uniform1f(u.uT, t); g.uniform1f(u.uSpecs, specs);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
