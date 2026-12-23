// O que se vê: pirâmide da câmara e um mapa de profundidade grosseiro, feito no processador com as caixas dos prédios grandes.
// Só diz "tapado" quando há certeza: cada quadrado do mapa guarda o ponto mais distante da frente que o cobre por inteiro.
export class Visao {
  constructor(nx = 96, ny = 60) { this.nx = nx; this.ny = ny; this.W = new Float32Array(nx * ny); this.A = new Float32Array((nx + 1) * (ny + 1)); this.oc = 0; }
  /** c: câmara com matrixWorld e projectionMatrix em dia; folga: margem da pirâmide, em fração do ecrã */
  comeca(c, folga = .02) {
    const e = c.matrixWorld.elements, p = c.projectionMatrix.elements; this.tx = 1 / p[0] * (1 + folga); this.ty = 1 / p[5] * (1 + folga);
    this.X = [e[0], e[1], e[2]]; this.Y = [e[4], e[5], e[6]]; this.Z = [-e[8], -e[9], -e[10]]; this.P = [e[12], e[13], e[14]]; this.W.fill(0); this.oc = 0;
  }
  /** projeta uma caixa alinhada aos eixos (mín., máx.): retângulo no mapa e 1/z do ponto mais próximo. Falso se fica fora do ecrã */
  rect(x0, y0, z0, x1, y1, z1) {
    const { X, Y, Z, P, tx, ty } = this; const cx = (x0 + x1) / 2 - P[0], cy = (y0 + y1) / 2 - P[1], cz = (z0 + z1) / 2 - P[2], hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2;
    const vx = cx * X[0] + cy * X[1] + cz * X[2], vy = cx * Y[0] + cy * Y[1] + cz * Y[2], vz = cx * Z[0] + cy * Z[1] + cz * Z[2]; const rz = hx * Math.abs(Z[0]) + hy * Math.abs(Z[1]) + hz * Math.abs(Z[2]); if (vz + rz < .1) return false;
    // planos dos lados da pirâmide, com o alcance da caixa em cada um
    const lado = (A, v, t) => { const ax = A[0], ay = A[1], az = A[2]; for (const s of [1, -1]) { const nx = s * ax - Z[0] * t, ny = s * ay - Z[1] * t, nz = s * az - Z[2] * t; if (s * v - vz * t > hx * Math.abs(nx) + hy * Math.abs(ny) + hz * Math.abs(nz)) return false; } return true; };
    if (!lado(X, vx, tx) || !lado(Y, vy, ty)) return false;
    this.w = 1 / Math.max(vz - rz, .1); this.cheio = vz - rz < .3; if (this.cheio) return true;
    let a = 9, b = -9, c = 9, d = -9; for (let i = 0; i < 8; i++) { const qx = i & 1 ? hx : -hx, qy = i & 2 ? hy : -hy, qz = i & 4 ? hz : -hz, z = vz + qx * Z[0] + qy * Z[1] + qz * Z[2], x = (vx + qx * X[0] + qy * X[1] + qz * X[2]) / z / tx, y = (vy + qx * Y[0] + qy * Y[1] + qz * Y[2]) / z / ty; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; }
    this.a = a; this.b = b; this.c = c; this.d = d; return true;
  }
  /** a caixa está toda atrás de prédios? (depois de rect) */
  tapada() {
    if (this.cheio || !this.oc) return false; const { nx, ny, W } = this, w = this.w; const a = Math.max(0, Math.floor((this.a * .5 + .5) * nx)), b = Math.min(nx - 1, Math.floor((this.b * .5 + .5) * nx)), c = Math.max(0, Math.floor((this.c * .5 + .5) * ny)), d = Math.min(ny - 1, Math.floor((this.d * .5 + .5) * ny));
    for (let j = c; j <= d; j++) for (let i = a, k = j * nx + a; i <= b; i++, k++) if (W[k] <= w) return false; return true;
  }
  /** acrescenta um prédio que tapa: centro da base, rotação e medidas (já com folga para dentro) */
  tapa(x, y, z, yaw, w, h, d) {
    const { X, Y, Z, P, tx, ty, nx, ny, W, A } = this, co = Math.cos(yaw), si = Math.sin(yaw), px = x - P[0], py = y - P[1], pz = z - P[2];
    // seis faces: normal no mundo e distância à câmara; as que olham para nós dão a entrada do raio, as outras a saída. 1/z é linear no ecrã
    const F = this.F ||= new Float64Array(24); let nf = 0; const B = this.B ||= new Float64Array(24); let nb = 0;
    for (let q = 0; q < 6; q++) { const s = q & 1 ? 1 : -1, e = q >> 1, ax = e === 0 ? co * s : e === 2 ? si * s : 0, ay = e === 1 ? s : 0, az = e === 0 ? -si * s : e === 2 ? co * s : 0, m = e === 0 ? w / 2 : e === 2 ? d / 2 : 0;
      const D = ax * px + ay * py + az * pz + (e === 1 ? (s > 0 ? h : 0) : m); if (Math.abs(D) < .05) return; const u = (ax * X[0] + ay * X[1] + az * X[2]) * tx / D, v = (ax * Y[0] + ay * Y[1] + az * Y[2]) * ty / D, t = (ax * Z[0] + ay * Z[1] + az * Z[2]) / D; if (D < 0) { F[nf++] = u; F[nf++] = v; F[nf++] = t; } else { B[nb++] = u; B[nb++] = v; B[nb++] = t; } }
    if (!nf) return; // câmara lá dentro
    const ex = Math.abs(co) * w / 2 + Math.abs(si) * d / 2, ez = Math.abs(si) * w / 2 + Math.abs(co) * d / 2; if (!this.rect(x - ex, y, z - ez, x + ex, y + h, z + ez)) return;
    let a = 0, b = nx, c = 0, g = ny; if (!this.cheio) { a = Math.max(0, Math.floor((this.a * .5 + .5) * nx)); b = Math.min(nx, Math.ceil((this.b * .5 + .5) * nx)); c = Math.max(0, Math.floor((this.c * .5 + .5) * ny)); g = Math.min(ny, Math.ceil((this.d * .5 + .5) * ny)); } if (b - a < 2 || g - c < 2) return;
    const L = nx + 1; for (let j = c; j <= g; j++) { const v = j / ny * 2 - 1; for (let i = a; i <= b; i++) { const u = i / nx * 2 - 1; let f = 1e9, s = -1e9; for (let q = 0; q < nf; q += 3) { const k = F[q] * u + F[q + 1] * v + F[q + 2]; if (k < f) f = k; } for (let q = 0; q < nb; q += 3) { const k = B[q] * u + B[q + 1] * v + B[q + 2]; if (k > s) s = k; } A[j * L + i] = f > s && f > 0 ? f : 0; } }
    for (let j = c; j < g; j++) for (let i = a; i < b; i++) { const k = j * L + i, m = Math.min(A[k], A[k + 1], A[k + L], A[k + L + 1]); if (m > W[j * nx + i]) W[j * nx + i] = m; } this.oc++;
  }
}
/** o mapa desta imagem, para as outras peças (carros, pontes, comboios): posições relativas à origem flutuante */
export const olho = { V: null, x: 0, z: 0 };
/** está de certeza atrás de um prédio? Só responde sim ao que cabe inteiro no mapa, para rodar a câmara não mostrar falhas */
export const escondida = (x, y, z, r) => { const V = olho.V; if (!V || !V.oc) return false; x += olho.x; z += olho.z; return V.rect(x - r, y - r, z - r, x + r, y + r, z + r) && !V.cheio && V.a > -1 && V.b < 1 && V.c > -1 && V.d < 1 && V.tapada(); };
