// Fiapos de névoa que passam pela câmara (sensação de velocidade) e sopros de impacto
import * as T from 'three';
import { COMMON } from './glsl.js';
const VS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uVel, uOff; uniform float uAmt; in vec2 aQ; in vec4 iS; out vec2 vQ; out float vA; out float vDist;
void main(){ vec3 B=vec3(70.,46.,70.); vec3 p=mod(iS.xyz*B-uOff,B)-B*.5; vec3 w=uCam+p; float sp=length(uVel); vec3 d=sp>.1?uVel/sp:vec3(0,0,1); vec3 v=normalize(w-uCam); vec3 s=normalize(cross(d,v)+1e-4); float L=mix(.05,.04*sp,smoothstep(3.,30.,sp))*(.5+iS.w); float W=.012+.010*iS.w+.0011*length(p); w+=d*aQ.y*L+s*aQ.x*W; vQ=aQ; vDist=length(w-uCam); vA=uAmt*smoothstep(3.,10.,vDist)*smoothstep(35.,20.,vDist)*(.35+.65*fract(iS.w*7.)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FS = /* glsl */`${COMMON}
in vec2 vQ; in float vA; in float vDist; uniform sampler2D tScene; uniform vec2 uRes; out vec4 o;
void main(){ float sd=unpackD(texture(tScene,gl_FragCoord.xy/uRes).a); if(sd<vDist) discard; float a=(1.-vQ.y*vQ.y)*(1.-vQ.x*vQ.x)*vA; o=vec4((uHorizon*.7+uBounce*1.6+uAmbUp*.5)*a,0.); }`;
const PVS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uRight, uUp; in vec2 aQ; in vec4 iP, iV; out vec2 vQ; out float vA, vDist; out float vR;
void main(){ float t=(uTime-iV.w); float a=t/iP.w; vQ=aQ; vR=iV.x; if(a<0.||a>1.){ gl_Position=vec4(2.,2.,2.,1.); vA=0.; vDist=0.; return; } vec3 w=iP.xyz+vec3(iV.x,0.,iV.z)*(1.-exp(-t*2.6))/2.6+vec3(0.,iV.y*t*.35,0.); float s=mix(.30,min(.85+.15*length(iV.xyz),2.4),sqrt(a)); w+=(uRight*aQ.x+uUp*aQ.y)*s; vA=(1.-a)*(1.-a)*smoothstep(0.,.06,a); vDist=length(w-uCam); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const PFS = /* glsl */`${COMMON}
in vec2 vQ; in float vA, vDist, vR; uniform sampler2D tScene; uniform vec2 uRes; uniform vec3 uCloudLit; uniform sampler3D uNoise; out vec4 o;
void main(){ float sd=unpackD(texture(tScene,gl_FragCoord.xy/uRes).a); float r=length(vQ); float n=texture(uNoise,vec3(vQ*.13+vR,uTime*.02+vR*.3)).r; float a=smoothstep(1.,.1,r+(.5-n)*.9)*vA*clamp((sd-vDist)*1.2,0.,1.)*.24; o=vec4((uCloudLit*.45+uHorizon*.3)*a,0.); }`;
export class Fx {
  constructor(shared, scene, lentos) {
    const add = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true }; const q = new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2), ix = [0, 1, 2, 0, 2, 3];
    const g = new T.InstancedBufferGeometry(); g.setAttribute('aQ', q); g.setIndex(ix); const N = 150, s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('iS', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = N;
    this.u = { uVel: { value: new T.Vector3() }, uOff: { value: new T.Vector3() }, uAmt: { value: 0 } }; const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...shared, ...this.u }, side: T.DoubleSide, ...add })); m.frustumCulled = false; scene.add(m); this.streaks = m;
    const h = new T.InstancedBufferGeometry(); h.setAttribute('aQ', q); h.setIndex(ix); this.M = 96; this.p = new T.InstancedBufferAttribute(new Float32Array(this.M * 4).fill(1), 4).setUsage(T.DynamicDrawUsage); this.v = new T.InstancedBufferAttribute(new Float32Array(this.M * 4).fill(-99), 4).setUsage(T.DynamicDrawUsage); h.setAttribute('iP', this.p); h.setAttribute('iV', this.v); h.instanceCount = this.M; const k = new T.Mesh(h, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: PVS, fragmentShader: PFS, uniforms: { ...shared }, ...add })); k.frustumCulled = false; lentos.add(k); this.puffs = k; this.i = 0;
  }
  burst(pos, n, sp, up, t, life = 1.6) { for (let j = 0; j < n; j++) { const a = (j + Math.random()) / n * 6.283, i = this.i = (this.i + 1) % this.M, s = sp * (.6 + Math.random() * .7); this.p.setXYZW(i, pos.x + Math.cos(a) * .25, pos.y + .12, pos.z + Math.sin(a) * .25, life * (.7 + Math.random() * .6)); this.v.setXYZW(i, Math.cos(a) * s, up * (.4 + Math.random()), Math.sin(a) * s, t); } this.p.needsUpdate = this.v.needsUpdate = true; }
  shift(d) { for (let i = 0; i < this.M; i++) { this.p.setX(i, this.p.getX(i) - d.x); this.p.setZ(i, this.p.getZ(i) - d.z); } this.p.needsUpdate = true; }
  update(dt, vel, speed) { this.u.uVel.value.copy(vel); this.u.uAmt.value = Math.min(1, Math.max(0, (speed - 9) / 45)) * .13 * (this.ar ?? 1); this.streaks.visible = speed > 9; }
}
