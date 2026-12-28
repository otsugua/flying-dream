// A carruagem onde se pode entrar: a mais próxima perde os vidros pintados e ganha chão, bancos, varões, luz, paredes a sério e passageiros
import * as T from 'three';
import { VIA, portas } from './rio.js'; import { CITY_FS, COMMON } from './glsl.js'; import { U } from './moods.js'; import { clamp, hash2 } from './util.js';
const LARG = [1.30, 1.36], F = .80, TET = [3.02, 2.90], fr = (x) => x - Math.floor(x);
/** por cidade e tipo de carruagem (0 do meio, 1 da ponta): limites da sala e centros das portas */
const SALA = [[{ a: -7.9, b: 7.9, p: [-5.1, 0, 5.1] }, { a: -7.9, b: 6.02, p: [-5.1, 0, 5.1] }], [{ a: -8.35, b: 8.35, p: [-5.2, 0, 5.2] }, { a: -8.35, b: 2.2, p: [-5.2, 0] }]];
const lugares = (S) => { const o = [], P = [S.a - .75, ...S.p, S.b + .75]; for (let i = 0; i < P.length - 1; i++) { const a = P[i] + .92, b = P[i + 1] - .92; if (b - a > .9) o.push([a, b]); } return o; };
function geo(modo, tipo) {
  const P = [], N = [], C = [], M = [], c = new T.Color(), S = SALA[modo][tipo], w = LARG[modo], h = TET[modo], q = (a, b, d, e, cor, m, n, em = 0) => { c.set(cor); for (const v of [a, b, d, a, d, e]) { P.push(...v); N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); C.push(Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, Math.min(255, em * 32)); M.push(0, 0, 0, m); } };
  const cx = (x0, x1, y0, y1, z0, z1, cor, m = 0, em = 0) => { q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cor, m, [0, 0, 1], em); q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], cor, m, [0, 0, -1], em); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cor, m, [-1, 0, 0], em); q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], cor, m, [1, 0, 0], em); q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], cor, m, [0, 1, 0], em); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], cor, m, [0, -1, 0], em); };
  const vara = (x, y0, y1, z, r, cor) => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = a + Math.PI / 3, s = (t, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r]; q(s(a, y0), s(b, y0), s(b, y1), s(a, y1), cor, 5, [Math.cos(a + .5), 0, Math.sin(a + .5)]); } }, varz = (x, y, z0, z1, r, cor) => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = a + Math.PI / 3, s = (t, z) => [x + Math.cos(t) * r, y + Math.sin(t) * r, z]; q(s(a, z0), s(b, z0), s(b, z1), s(a, z1), cor, 5, [Math.cos(a + .5), Math.sin(a + .5), 0]); } };
  const par = modo ? '#5a6472' : '#b9ad8c', met = modo ? '#8fa0b4' : '#c9c2b0', b0 = 2.72;
  q([-w - .12, F, S.a], [w + .12, F, S.a], [w + .12, F, S.b], [-w - .12, F, S.b], modo ? '#2a3038' : '#4a4038', 3, [0, 1, 0]); q([-w * .8, h, S.a], [w * .8, h, S.a], [w * .8, h, S.b], [-w * .8, h, S.b], modo ? '#6c7684' : '#c2baa2', 4, [0, -1, 0]);
  for (const s of [-1, 1]) { q([s * w, .55, S.a], [s * w, .55, S.b], [s * w, b0, S.b], [s * w, b0, S.a], par, 2, [-s, 0, 0]); q([s * w, b0, S.a], [s * w, b0, S.b], [s * w * .8, h, S.b], [s * w * .8, h, S.a], par, 6, [-s * .8, -.6, 0]); }
  for (const [z, n] of [[S.a, 1], [S.b, -1]]) { q([-w, F, z], [w, F, z], [w, h, z], [-w, h, z], par, 7, [0, 0, n]); cx(-.42, .42, F, 2.70, z + n * .015, z + n * .03, modo ? '#39424e' : '#8a7e60'); cx(-.26, .26, 1.75, 2.45, z + n * .03, z + n * .04, '#0c1216', 5); cx(.30, .35, 1.55, 1.85, z + n * .03, z + n * .08, met, 5); }
  // bancos corridos junto às paredes, costas, resguardos e varões
  for (const [a, b] of lugares(S)) for (const s of [-1, 1]) {
    const X = (u, v) => [s * u, s * v].sort((i, j) => i - j), bx = (u, v, ...r) => cx(...X(u, v), ...r), n = Math.max(1, Math.round((b - a) / .56)), l = (b - a) / n; bx(w - .46, w - .02, F + .12, F + .36, a + .03, b - .03, modo ? '#1b2028' : '#3a342a'); if (modo) bx(w - .47, w - .455, F + .14, F + .17, a + .03, b - .03, '#28c8ff', 0, 2.4);
    for (let i = 0; i < n; i++) { const z0 = a + i * l + .02, z1 = z0 + l - .04, cor = modo ? '#303848' : (i % 5 === 2 ? '#9a5426' : '#1d5a60'); bx(w - .50, w - .04, F + .36, F + .45, z0, z1, cor, 1); bx(w - .10, w - .02, F + .45, F + .86, z0, z1, cor, 1); }
    for (const z of [a, b]) { bx(w - .52, w - .02, F + .12, F + 1.0, z - .012, z + .012, modo ? '#28303c' : '#6a5a40'); vara(s * (w - .52), F, h - .02, z, .017, met); } varz(s * (w - .52), h - .22, a, b, .017, met);
  }
  for (const z of S.p) if (z < S.b - .4) vara(0, F, h, z, .02, met);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aN', new T.Int8BufferAttribute(N, 4, true)); g.setAttribute('aC', new T.Uint8BufferAttribute(C, 4, true)); g.setAttribute('aL', new T.Uint8BufferAttribute(M, 4, false)); return g;
}
const cab = CITY_FS.slice(0, CITY_FS.indexOf('void main(){')).replace(/in vec3 vN;[^\n]*\n/, '\n');
const VS = /* glsl */`${COMMON} uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uCar, uCar2; in vec3 position; in vec4 aN, aC, aL; out vec3 vP, vNn, vO; out vec4 vCo; flat out int vM;
void main(){ vec3 p=position; p.y+=p.z*uCar2.x; float c=cos(uCar.w), s=sin(uCar.w); vP=uCar.xyz+vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); vNn=vec3(aN.x*c+aN.z*s,aN.y,-aN.x*s+aN.z*c); vO=position; vCo=vec4(aC.rgb*aC.rgb,aC.a*8.); vM=int(aL.a+.5); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FSc = cab + /* glsl */`
in vec3 vNn, vO; in vec4 vCo; flat in int vM; uniform vec4 uCar, uCar2, uCar3; // uCar2: inclinação, cidade, portas, ponta | uCar3: semente
float rb(vec2 p, vec2 h, float f){ vec2 q=h-abs(p); return clamp(q.x/f+.5,0.,1.)*clamp(q.y/f+.5,0.,1.); }
void main(){
  vec3 V=vP-uCam; float dist=length(V); V/=dist; vec3 N=normalize(vNn); if(dot(N,V)>0.) N=-N; int m=vM; float y=vO.y, z=vO.z, f=max(length(fwidth(vO)),.0015); bool el=uCar2.y>.5, po=uCar2.w>.5; vec3 alb=vCo.rgb, em=vec3(0.); float gl=0.;
  vec4 sj=su(12.,(abs(N.y)>.6?vP.xz*0.+vO.xz:vO.zy)*.7);
  if(m==2){
    if(!el){ float q=mod(z+2.55,5.1)-2.55, aq=abs(q); if(rb(vec2(aq-1.73,y-2.03),vec2(.74,.54),f)>.5&&abs(z)<7.7) discard; if(rb(vec2(q,y-1.80),vec2(.70,1.20),f)>.5) discard; alb=mix(alb,vec3(.05),rb(vec2(aq-1.73,y-2.03),vec2(.79,.59),f)); alb=mix(alb,vec3(.05),rb(vec2(q,y-1.80),vec2(.74,1.24),f)); alb=mix(vec3(.035,.11,.12),alb,step(1.36,y)); }
    else { float q=min(abs(z+5.2),abs(z)); if(!po) q=min(q,abs(z-5.2)); if(rb(vec2(q,y-1.80),vec2(.72,.98),f)>.5) discard; if(y>1.50&&y<2.42) discard; alb=mix(alb,vec3(.03),step(1.46,y)*step(y,2.46)); alb=mix(alb,vec3(.03),rb(vec2(q,y-1.80),vec2(.76,1.02),f)); }
  }
  if(m==6){ // por cima das janelas: a linha com as suas paragens e anúncios iluminados
    float u=z+7.9, k=floor(u/2.6), e=fract(u/2.6)*2.6; vec3 h=h33(ivec3(int(k),int(uCar3.x*91.),vO.x>0.?3:8)); if(h.x<.45){ alb=vec3(.42,.40,.34); vec3 L=el?vec3(.15,.85,1.):vec3(.65,.10,.06); float yy=(y-2.72)/.28; alb=mix(alb,L,rb(vec2(e-1.3,yy-.45),vec2(1.1,.07),f*3.)); float d=abs(fract(e/.36)-.5)*.36; alb=mix(alb,vec3(.03),rb(vec2(e-1.3,yy-.45),vec2(1.1,.2),f*3.)*smoothstep(.05,.04,abs(d-.18+.05)*0.+length(vec2(d,(yy-.45)*.26)))); } else { float a=rb(vec2(e-1.3,(y-2.86)*3.4),vec2(1.12,.40),f*3.); vec3 c=.5+.5*cos(6.28*(h.y+vec3(0.,.22,.45))); c=mix(c*c*.6,vec3(.55,.5,.4),step(.55,fract(e*.4+h.z))); alb=mix(alb,c,a); em=c*a*(el?1.6:.35)*uWin.x; } }
  if(m==3){ vec2 g=vO.xz; alb*=.72+.6*mt(0.,g/2.).z; alb=mix(alb,vec3(.42,.30,.06),step(abs(abs(g.x)-1.16),.05)*step(min(abs(mod(z+2.55,5.1)-2.55),9.),.7)*.8); gl=.35; alb*=.8+.35*sj.a; if(uTempo.y>.05) gl+=.3*uTempo.y; }
  if(m==4){ float l=step(abs(abs(vO.x)-(el?.0:.62)),el?.10:.09)*step(.06,abs(fract(z/1.9)-.5)*1.9-.0); if(!el) l*=step(abs(fract(z/1.9)-.5),.44); em=(el?vec3(.75,.92,1.):vec3(1.,.86,.62))*l*3.4; float a=rb(vec2(vO.x,mod(z,3.4)-1.7),vec2(.22,.42),f); alb*=1.-.6*a*step(.5,fract(z*18.)); }
  if(m==5){ gl=.8; } if(m==1){ alb*=.85+.3*sj.a; }
  em+=vCo.rgb*vCo.a*uWin.x*step(.01,vCo.a); vec3 E=uSalaL.rgb; float ao=(.60+.40*smoothstep(0.,.5,y-.80))*(.86+.28*sj.a);
  vec3 dia=(uAmbUp*.5+uHorizon*.35+uBounce*.2)*(.30+.25*max(N.y,0.)); vec3 c=alb*(E*(.44+.42*max(N.y,0.)+.12*abs(N.x))*ao+dia*ao)+em; if(gl>0.){ vec3 R=reflect(V,N); float fr=.05+.6*pow(1.-max(dot(-V,N),0.),4.); c+=(R.y>0.?E*.9:E*.15)*fr*gl*(m==5?.7:smoothstep(.2,.9,R.y)*1.2); }
  o=vec4(c*uTint,packD(dist));
}`;
export class Carruagem {
  /** oca: material dos comboios com os vidros abertos; cria(geometria, material) devolve um lote de uma só peça */
  constructor(shared, par, casco) {
    this.u = { uCar: { value: new T.Vector4() }, uCar2: { value: new T.Vector4() }, uCar3: { value: new T.Vector4() } }; const mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FSc, uniforms: { ...shared, ...this.u }, side: T.DoubleSide, blending: T.NoBlending });
    this.M = [0, 1].map((m) => [0, 1].map((t) => { const o = new T.Mesh(geo(m, t), mat); o.frustumCulled = false; o.visible = false; o.renderOrder = -2; par.add(o); return o; })); this.casco = casco; this.c = null; this.dentro = false; this.fig = [];
  }
  /** sólidos de uma carruagem oca, nas medidas dela */
  partes(modo, tipo, c) {
    const S = SALA[modo][tipo], w = LARG[modo], V = VIA[modo], o = [], poe = (x, z, hx, hz, y0, y1, porta = 0) => { const s = { lx: x, lz: z, hw: hx, hd: hz, r: 0, t: 1, p: 0, R: Math.hypot(hx, hz), mv: c, porta }; s.f = (a, e) => c.y + y1 + this.pit * ((a - c.x) * Math.sin(this.yaw) + (e - c.z) * Math.cos(this.yaw)); s.g = (a, e) => s.f(a, e) - y1 + y0; o.push(s); };
    const m = (S.a + S.b) / 2, l = (S.b - S.a) / 2, h = V.L / 2 - .1; poe(0, 0, V.hw + .16, h, .3, F); poe(0, 0, V.hw - .02, h, TET[modo], V.alt - .06); poe(0, (-h + S.a) / 2, V.hw - .02, Math.max(.05, (S.a + h) / 2), .3, V.alt - .06); poe(0, (h + S.b) / 2, V.hw - .02, Math.max(.05, (h - S.b) / 2), .3, V.alt - .06); void m; void l;
    const P = [S.a - .72, ...S.p, S.b + .72]; for (const s of [-1, 1]) { for (let i = 0; i < P.length - 1; i++) { const a = P[i] + .72, b = P[i + 1] - .72; if (b > a) poe(s * (w + .07), (a + b) / 2, .08, (b - a) / 2, .3, V.alt - .1); } for (const z of S.p) poe(s * (w + .07), z, .08, .72, .3, V.alt - .1, 1); for (const [a, b] of lugares(S)) poe(s * (w - .25), (a + b) / 2, .25, (b - a) / 2, F, F + .45); } return o;
  }
  /** antes de tudo: quem estava lá dentro, com a carruagem ainda onde estava */
  esta(p) { const c = this.c; if (!c) return false; const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(this.yaw), k = Math.cos(this.yaw), lx = dx * k - dz * s, lz = dx * s + dz * k, h = p.y - c.y - this.pit * lz, S = SALA[this.modo][this.tipo]; return Math.abs(lx) < LARG[this.modo] + .12 && lz > S.a - .1 && lz < S.b + .1 && h > F - .1 && h < 3.2; }
  /** escolhe a carruagem e devolve os sólidos dela */
  antes(modo, cl, p, rt) {
    let m = null, md = 12; const V = VIA[modo]; for (const c of cl) { const k = Math.cos(c.yaw), s = Math.sin(c.yaw), dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(Math.max(0, Math.abs(dx * k - dz * s) - V.hw), Math.max(0, Math.abs(dx * s + dz * k) - V.L / 2), Math.max(0, Math.abs(p.y - c.y - 1.7) - 1.6)) - (this.c?.id === c.id ? 1.2 : 0) - (this.dentro && this.c?.id === c.id ? 50 : 0); if (d < md) { md = d; m = c; } }
    if (!m) { this.c = null; this.fig = []; this.S = null; return null; } const r = m.i === 0, tipo = r || m.i === V.car - 1 ? 1 : 0; if (this.c !== m || this.modo !== modo) { this.c = m; this.modo = modo; this.tipo = tipo; this.yaw = r ? m.yaw + Math.PI : m.yaw; this.pit = r ? -m.pit : m.pit; this.S = this.partes(modo, tipo, m); this.povoa(rt); }
    this.yaw = r ? m.yaw + Math.PI : m.yaw; this.pit = r ? -m.pit : m.pit; this.p = portas(modo, m.train.u); const k = Math.cos(this.yaw), s = Math.sin(this.yaw), O = this.O ||= []; O.length = 0; for (const q of this.S) { if (q.porta && this.p > .55 && q.lx * (m.i === 0 ? 1 : -1) > 0) continue; q.x = m.x + q.lx * k + q.lz * s; q.z = m.z - q.lx * s + q.lz * k; q.c = k; q.s = s; q.y0 = q.g(q.x, q.z); q.y1 = q.f(q.x, q.z); O.push(q); } return O;
  }
  povoa(rt) {
    const S = SALA[this.modo][this.tipo], w = LARG[this.modo], c = this.c, t = c.train, h = (k) => hash2(t.n * 7 + t.d + c.i * 31, k, Math.round(t.z * 0) + 77), oc = rt ? clamp(.10 + .55 * rt.gente + .35 * rt.pressa) : .5, L = this.fig = []; let k = 0;
    for (const [a, b] of lugares(S)) for (const s of [-1, 1]) for (let z = a + .3; z < b - .2; z += .60) { k += 3; if (h(k) > oc * .92 || L.length > 22) continue; const f = h(k + 1); L.push({ lx: s * (w - .33), lz: z, h: F, ya: -s * Math.PI / 2, p: f * 9.99 | 0, clip: h(k + 2) < .28 ? 'sentaFala' : 'senta', f, v: .85 + .3 * f }); }
    for (const z of S.p) for (const [x, d, y] of [[.32, .28, -1.9], [-.34, -.22, 1.4], [.1, -.52, .3]]) { k += 3; if (z > S.b - .5 || h(k) > oc * .8 - .12 || L.length > 30) continue; const f = h(k + 1); L.push({ lx: x, lz: z + d, h: F, ya: y, p: f * 9.99 | 0, clip: f < .45 ? 'paraTel' : f < .75 ? 'espera' : 'quieto', f, v: .85 + .3 * f }); }
    if (this.saia) for (const m of L) if (m.clip.startsWith('senta')) while (this.saia[m.p]) m.p = (m.p + 3) % 10;
  }
  /** no fim: desenho e passageiros no sítio */
  update(org, luz) {
    for (const M of this.M) for (const m of M) m.visible = false; const c = this.c; if (!c) return; this.M[this.modo][this.tipo].visible = true; const k = Math.cos(this.yaw), s = Math.sin(this.yaw); this.u.uCar.value.set(c.x - org.x, c.y, c.z - org.z, this.yaw); this.u.uCar2.value.set(this.pit, this.modo, this.p, this.tipo); this.u.uCar3.value.set(fr(hash2(c.train.n, c.i, 3)), 0, 0, 0);
    for (const m of this.fig) { m.x = c.x + m.lx * k + m.lz * s; m.z = c.z - m.lx * s + m.lz * k; m.y = c.y + m.h + this.pit * m.lz; m.yaw = this.yaw + m.ya; }
    const S = SALA[this.modo][this.tipo], V = VIA[this.modo], ab = Math.abs(this.pit) * 8, zm = (S.a + S.b) / 2, L = this.modo ? [.72, .90, 1] : [1, .84, .60], e = .62 + .50 * U.uWin.value.x; void V; const x = c.x + zm * s, z = c.z + zm * k; this.caixa = { t: 6, x, z, s, c: k, hx: LARG[this.modo] + .1, hz: (S.b - S.a) / 2 + .1, y0: c.y + F - .25 - ab, y1: c.y + 3.1 + ab }; if (!luz) return; U.uSala.value.set(x - org.x, z - org.z, s, k); U.uSalaD.value.set(this.caixa.hx, this.caixa.hz, this.caixa.y0, this.caixa.y1); U.uSalaL.value.set(L[0] * e, L[1] * e, L[2] * e, 1);
  }
}
