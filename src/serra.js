// A serra: relevo, lago e rio. Só números, os mesmos para o desenho (SERRA_GLSL), as colisões e as árvores.
// A cidade acaba num cais em x = BORDA; a seguir há um lago e a outra margem é já floresta. O relevo é um mosaico periódico escavado por rios (tools/serra.cpp).
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import bin from './serra.bin'; import { clamp, smooth, hash2 } from './util.js'; import { acaso } from './texturas.js';
export const BORDA = 3072, IXB = 24, NW = 1536, NH = 768, PASSO = 16, LX = NW * PASSO, LZ = NH * PASSO, Z0 = 624, AGUA = -6, MA = 2; // MA: malha mais fina do terreno, a que se pisa
const TAU = Math.PI * 2, md = (a, n) => ((a % n) + n) % n, K = TAU / LX;
/** alturas do mosaico, em metros */
export const REL = (() => { const b = unzlibSync(bin), n = NW * NH, q = new Int32Array(n), h = new Float32Array(n); for (let j = 0, k = 0; j < NH; j++) { let e = 0; for (let i = 0; i < NW; i++, k++) { const z = b[k] | (b[k + n] << 8); e += (z >>> 1) ^ -(z & 1); q[k] = e + (j ? q[k - NW] : 0); h[k] = 900 * Math.expm1(q[k] / 1800); } } return h; })();
const AC = acaso();
const vr = (x, z, c) => { const p = x / c, q = z / c, i = Math.floor(p), j = Math.floor(q); let a = p - i, b = q - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const v = (i, j) => AC[((j & 255) * 256 + (i & 255)) * 4] / 255, s = v(i, j), t = v(i, j + 1); return (s + (v(i + 1, j) - s) * a) * (1 - b) + (t + (v(i + 1, j + 1) - t) * a) * b; };
export { vr as ruido };
const eixo = (X) => { const u = X * K; return (1 - Math.cos(u)) * .5 * (1500 * Math.sin(2 * u) + 620 * Math.sin(5 * u + .6) + 240 * Math.sin(9 * u)); };
export const fundo = (X) => 300 + 150 * Math.sin(3 * X * K + 1) + 90 * Math.sin(7 * X * K);
const leito = (X) => eixo(X) + .42 * fundo(X) * Math.sin(13 * X * K + 1.3 * Math.sin(3 * X * K));
export const zLeito = (x) => leito(md(x - BORDA, LX)) + Z0; // z do meio do rio (repete-se a cada LZ)
export const largo = (X) => 36 + 9 * Math.sin(7 * X * K);
/** distâncias [ao rio, ao eixo do vale] */
export function rios(x, z, o) { const X = md(x - BORDA, LX), w = (d) => d - LZ * Math.floor(d / LZ + .5), v = z - Z0, a = leito(X), b = (leito(X + 6) - leito(X - 6)) / 12; o[0] = Math.abs(w(v - a)) / Math.sqrt(1 + b * b) - largo(X); o[1] = Math.abs(w(v - eixo(X))); o[2] = X; return o; }
const G = [0, 0, 0], ro = [0, 0, 0];
function mosaico(x, z) { // bicúbica com derivadas
  const u = md(x - BORDA, LX) / PASSO, v = md(z - Z0, LZ) / PASSO, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; let h = 0, gx = 0, gz = 0;
  const A = [((-.5 * a + 1) * a - .5) * a, (1.5 * a - 2.5) * a * a + 1, ((-1.5 * a + 2) * a + .5) * a, (.5 * a - .5) * a * a], dA = [(-1.5 * a + 2) * a - .5, (4.5 * a - 5) * a, (-4.5 * a + 4) * a + .5, (1.5 * a - 1) * a], B = [((-.5 * b + 1) * b - .5) * b, (1.5 * b - 2.5) * b * b + 1, ((-1.5 * b + 2) * b + .5) * b, (.5 * b - .5) * b * b], dB = [(-1.5 * b + 2) * b - .5, (4.5 * b - 5) * b, (-4.5 * b + 4) * b + .5, (1.5 * b - 1) * b];
  for (let m = 0; m < 4; m++) { const J = md(j + m - 1, NH) * NW; let r = 0, d = 0; for (let n = 0; n < 4; n++) { const y = REL[J + md(i + n - 1, NW)]; r += y * A[n]; d += y * dA[n]; } h += r * B[m]; gx += d * B[m]; gz += r * dB[m]; }
  G[0] = h; G[1] = gx / PASSO; G[2] = gz / PASSO; return G;
}
/** altura do terreno, ponto a ponto. o recebe [declive, distância ao rio, floresta gigante] */
export function alto(x, z, o) {
  const X = x - BORDA, a = vr(x, z, 768) - .5, b = vr(x, z, 192), c = vr(x, z, 48), d = vr(x, z, 12), Xw = X + 420 * a + 120 * (b - .5), lago = smooth(1080, 700, Xw), rp = .10 + .90 * smooth(760, 4300, Xw), m = mosaico(x, z), s = Math.hypot(m[1], m[2]) * rp, k = smooth(.28, .85, s), r = rios(x, z, ro);
  let h = m[0] * rp + 4.5 + 7 * b + 2.4 * c + .8 * d; if (k > 0) h += k * (9 - 20 * Math.abs(2 * c - 1) + 5 * Math.abs(2 * d - 1) + 1.1 * vr(x, z, 3)); if (r[0] < 34) h += (-12 - h) * smooth(34, -10, r[0]); if (lago > 0) h += (-16 - h) * lago;
  if (o) { o[0] = s; o[1] = r[0]; o[2] = gigante(r, a); } return h;
}
const gigante = (r, a) => { const X = r[2]; return Math.max(smooth(820, 1250, X) * smooth(4500, 3900, X), smooth(12900, 13500, X) * smooth(17200, 16500, X)) * smooth(760, 460, r[1] + 500 * a); };
/** quanto bosque há: altitude, declive, clareiras e margem */
export const bosque = (x, z, h, s, r) => smooth(1330, 1050, h + 420 * (vr(x, z, 192) - .5)) * smooth(1.22, .92, s) * smooth(.30, .44, vr(x, z, 48) * .45 + vr(x, z, 192) * .55 + .10 * smooth(120, 500, h)) * smooth(1.2, 3.5, h) * smooth(2, 16, r);
// ---- o chão que se pisa: os mesmos triângulos de 2 m que se desenham, guardados à medida que são precisos
const NC = 8192, ck = new Float64Array(NC).fill(NaN), cv = new Float32Array(NC), no = (i, j) => { const k = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) & (NC - 1), id = i * 4194304 + j; if (ck[k] !== id) { ck[k] = id; cv[k] = alto(i * MA, j * MA); } return cv[k]; };
export function chao(x, z, n) { const p = x / MA, q = z / MA, i = Math.floor(p), j = Math.floor(q), a = p - i, b = q - j, h0 = no(i, j), h3 = no(i + 1, j + 1); let gx, gz; if (a > b) { const h1 = no(i + 1, j); gx = h1 - h0; gz = h3 - h1; } else { const h2 = no(i, j + 1); gx = h3 - h2; gz = h2 - h0; } if (n) { const X = -gx / MA, Z = -gz / MA, l = 1 / Math.sqrt(X * X + Z * Z + 1); n.x = X * l; n.y = l; n.z = Z * l; } return h0 + gx * a + gz * b; }
export const temSerra = (x) => x > BORDA;
export const solo = (x, z) => Math.max(chao(x, z), AGUA);
void hash2; void clamp;
/** a mesma conta em GLSL. uSerra: borda em relação à origem, névoa a mais na cidade | uSerO: origem no mosaico | uSerK: origem em blocos de 3072 */
export const SERRA_GLSL = /* glsl */`
uniform highp sampler2D uRel; uniform sampler2D uRelN; uniform vec4 uSerO; uniform ivec2 uSerK;
const float SK=${K.toExponential(9)};
float vr(vec2 p, float c){ vec2 q=p/c, i=floor(q), f=q-i; f=f*f*(3.-2.*f); ivec2 k=ivec2(i)+uSerK*int(3072./c+.5); float a=texelFetch(uAcaso,k&255,0).r, b=texelFetch(uAcaso,(k+ivec2(1,0))&255,0).r, d=texelFetch(uAcaso,(k+ivec2(0,1))&255,0).r, e=texelFetch(uAcaso,(k+ivec2(1,1))&255,0).r; return mix(mix(a,b,f.x),mix(d,e,f.x),f.y); }
float eixoS(float X){ float u=X*SK; return (1.-cos(u))*.5*(1500.*sin(2.*u)+620.*sin(5.*u+.6)+240.*sin(9.*u)); }
float fundoS(float X){ return 300.+150.*sin(3.*X*SK+1.)+90.*sin(7.*X*SK); }
float leitoS(float X){ return eixoS(X)+.42*fundoS(X)*sin(13.*X*SK+1.3*sin(3.*X*SK)); }
vec3 riosS(vec2 p){ vec2 q=p+uSerO.xy; float X=mod(q.x,${LX}.), a=leitoS(X), b=(leitoS(X+6.)-leitoS(X-6.))/12.; vec2 d=vec2(q.y-a,q.y-eixoS(X)); d=abs(d-${LZ}.*floor(d/${LZ}.+.5)); return vec3(d.x/sqrt(1.+b*b)-36.-9.*sin(7.*X*SK),d.y,X); }
vec3 mosS(vec2 p){ vec2 q=(p+uSerO.xy)/${PASSO}., i=floor(q), f=q-i; ivec2 k=ivec2(i); vec4 a=vec4(((-.5*f.x+1.)*f.x-.5)*f.x,(1.5*f.x-2.5)*f.x*f.x+1.,((-1.5*f.x+2.)*f.x+.5)*f.x,(.5*f.x-.5)*f.x*f.x), da=vec4((-1.5*f.x+2.)*f.x-.5,(4.5*f.x-5.)*f.x,(-4.5*f.x+4.)*f.x+.5,(1.5*f.x-1.)*f.x), b=vec4(((-.5*f.y+1.)*f.y-.5)*f.y,(1.5*f.y-2.5)*f.y*f.y+1.,((-1.5*f.y+2.)*f.y+.5)*f.y,(.5*f.y-.5)*f.y*f.y), db=vec4((-1.5*f.y+2.)*f.y-.5,(4.5*f.y-5.)*f.y,(-4.5*f.y+4.)*f.y+.5,(1.5*f.y-1.)*f.y); vec3 r=vec3(0);
  for(int m=0;m<4;m++){ int J=(k.y+m-1+${NH * 8})%${NH}; vec4 y=vec4(texelFetch(uRel,ivec2((k.x-1+${NW * 8})%${NW},J),0).r,texelFetch(uRel,ivec2((k.x+${NW * 8})%${NW},J),0).r,texelFetch(uRel,ivec2((k.x+1+${NW * 8})%${NW},J),0).r,texelFetch(uRel,ivec2((k.x+2+${NW * 8})%${NW},J),0).r); float c=dot(y,a); r+=vec3(c*b[m],dot(y,da)*b[m],c*db[m]); } return vec3(r.x,r.yz/${PASSO}.); }
float gigS(vec3 r, float a){ float X=r.z; return max(smoothstep(820.,1250.,X)*smoothstep(4500.,3900.,X),smoothstep(12900.,13500.,X)*smoothstep(17200.,16500.,X))*smoothstep(760.,460.,r.y+500.*a); }
float bosqueS(vec2 p, float h, float s, float r){ float b=vr(p,192.); return smoothstep(1330.,1050.,h+420.*(b-.5))*smoothstep(1.22,.92,s)*smoothstep(.30,.44,vr(p,48.)*.45+b*.55+.10*smoothstep(120.,500.,h))*smoothstep(1.2,3.5,h)*smoothstep(2.,16.,r); }
float rampaS(vec2 p, float a, float b, out float lago){ float X=p.x-uSerra.x+420.*a+120.*(b-.5); lago=smoothstep(1080.,700.,X); return .10+.90*smoothstep(760.,4300.,X); }
/** x altura, y declive, z distância ao rio, w floresta gigante */
/** ruído com um só acesso: para cores, onde a precisão não conta */
float vf(vec2 p, float c){ vec2 q=p/c, i=floor(q), f=q-i; f=f*f*(3.-2.*f); return textureLod(uAcaso,(vec2((ivec2(i)+uSerK*int(3072./c+.5))&255)+f+.5)/256.,0.).r; }
/** ao longe: sem o relevo miúdo, com poucos acessos. Nos pontos da grelha de 16 m dá o mesmo que altoS(p,0.) */
vec4 longeS(vec2 p){ float a=vr(p,768.)-.5, b=vr(p,192.), lago, rp=rampaS(p,a,b,lago); vec2 u=(p+uSerO.xy)/${PASSO}., i=floor(u), f=u-i; ivec2 k=(ivec2(i)+ivec2(${NW * 8},${NH * 8}))%ivec2(${NW},${NH}), l=(k+1)%ivec2(${NW},${NH}); float m=mix(mix(texelFetch(uRel,k,0).r,texelFetch(uRel,ivec2(l.x,k.y),0).r,f.x),mix(texelFetch(uRel,ivec2(k.x,l.y),0).r,texelFetch(uRel,l,0).r,f.x),f.y); vec3 r=riosS(p); float s=length(textureLod(uRelN,(p+uSerO.xy+8.)/vec2(${LX}.,${LZ}.),0.).xy)*rp, h=m*rp+6.1+7.*b+4.*smoothstep(.28,.85,s); h=mix(h,-12.,smoothstep(34.,-10.,r.x)); h=mix(h,-16.,lago); return vec4(h,s,r.x,gigS(r,a)); }
vec4 altoS(vec2 p, float w){ float a=vr(p,768.)-.5, b=vr(p,192.), c=w>0.?mix(.5,vr(p,48.),w):.5, d=w>0.?mix(.5,vr(p,12.),w):.5, lago, rp=rampaS(p,a,b,lago); vec3 m=mosS(p), r=riosS(p); float s=length(m.yz)*rp, k=smoothstep(.28,.85,s), h=m.x*rp+4.5+7.*b+2.4*c+.8*d; if(k>0.) h+=k*(w>0.?mix(4.,9.-20.*abs(2.*vr(p,48.)-1.)+5.*abs(2.*vr(p,12.)-1.)+1.1*vr(p,3.),w):4.); h=mix(h,-12.,smoothstep(34.,-10.,r.x)); h=mix(h,-16.,lago); return vec4(h,s,r.x,gigS(r,a)); }
`;
