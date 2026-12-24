// Rasto de vapor que sai das mãos quando se voa bem (modo Perícia): cresce com o balanço e com o voo rasante
import * as T from 'three';
import { COMMON } from './glsl.js';
const N = 56, VS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; in vec3 iP, iT; in vec4 iS; out vec2 vS; out float vDist; out float vK;
void main(){ float a=(uTime-iS.x)/1.15, k=iS.y; vec3 w=iP, V=normalize(w-uCam), s=normalize(cross(iT,V)+1e-5); vDist=length(w-uCam); float L=mix(.016,.15,sqrt(clamp(a,0.,1.)))+.0010*vDist; w+=s*iS.z*L; vS=vec2(iS.z,a); vK=k*smoothstep(-.002,.006,a)*pow(clamp(1.-a,0.,1.),1.6)*smoothstep(.7,1.9,vDist); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FS = /* glsl */`${COMMON}
in vec2 vS; in float vDist, vK; uniform sampler2D tScene; uniform vec2 uRes; out vec4 o;
void main(){ if(vK<.004||unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist-.05) discard; float b=1.-vS.x*vS.x; vec3 c=uHorizon*.55+uSunCol*.10+uAmbUp*.6+mix(vec3(0.),vec3(.25,.95,1.2),uCyber.x)*.5; o=vec4(c*(b*b*.55+.9*exp(-vS.x*vS.x*14.))*vK*.85,0.); }`;
export class Rasto {
  constructor(shared, scene) {
    const g = this.g = new T.BufferGeometry(), n = N * 4, at = (k) => { const a = new T.BufferAttribute(new Float32Array(n * k), k).setUsage(T.DynamicDrawUsage); return a; }; this.p = at(3); this.t = at(3); this.s = at(4); g.setAttribute('iP', this.p); g.setAttribute('iT', this.t); g.setAttribute('iS', this.s);
    const I = []; for (let h = 0; h < 2; h++) for (let i = 0; i < N - 1; i++) { const a = (h * N + i) * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(I);
    this.m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...shared }, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true })); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.q = [[], []]; this.k = 0; this.T = 0;
  }
  limpa() { this.q = [[], []]; this.k = 0; this.m.visible = false; }
  shift(d) { for (const L of this.q) for (const a of L) { a[0] -= d.x; a[2] -= d.z; } }
  /** maos: duas posições relativas à origem; k: força do rasto; vel: direção do voo */
  update(time, maos, k, vel) {
    const vivo = this.q[0].length && time - this.q[0][0][3] < 1.3; if (k < .02 && !vivo) { if (this.m.visible) this.limpa(); return; }
    const novo = time - this.T > .021; for (let h = 0; h < 2; h++) { const L = this.q[h], m = maos[h]; if (novo || !L.length) L.unshift([m.x, m.y, m.z, time, k]); else { const a = L[0]; a[0] = m.x; a[1] = m.y; a[2] = m.z; a[3] = time; a[4] = k; } if (L.length > N) L.length = N; } if (novo) this.T = time;
    const P = this.p.array, D = this.t.array, S = this.s.array; for (let h = 0; h < 2; h++) { const L = this.q[h]; for (let i = 0; i < N; i++) { const a = L[Math.min(i, L.length - 1)], b = L[Math.min(i + 1, L.length - 1)], c = L[Math.max(0, Math.min(i, L.length - 1) - 1)]; let x = c[0] - b[0], y = c[1] - b[1], z = c[2] - b[2]; if (x * x + y * y + z * z < 1e-6) { x = vel.x; y = vel.y; z = vel.z; } for (let e = 0; e < 2; e++) { const j = (h * N + i) * 2 + e; P[j * 3] = a[0]; P[j * 3 + 1] = a[1]; P[j * 3 + 2] = a[2]; D[j * 3] = x; D[j * 3 + 1] = y; D[j * 3 + 2] = z; S[j * 4] = a[3]; S[j * 4 + 1] = i < L.length ? a[4] : 0; S[j * 4 + 2] = e ? 1 : -1; } } }
    this.p.needsUpdate = this.t.needsUpdate = this.s.needsUpdate = true; this.m.visible = true;
  }
}
