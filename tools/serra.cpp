// Relevo da serra: um mosaico periódico (24576 x 12288 m, um ponto a cada 16 m) escavado por rios.
//   g++ -O3 -march=native -std=c++20 tools/serra.cpp -o /tmp/serra && /tmp/serra saida.f32
// O rio principal (a mesma curva que está em src/serra.js) é o nível de base: tudo o resto desagua nele.
#include <bits/stdc++.h>
using namespace std; typedef float F; typedef vector<F> V; const F LX = 24576, LZ = 12288; const int SEED = 11;
static uint32_t H(uint32_t x) { x ^= x >> 16; x *= 0x7feb352d; x ^= x >> 15; x *= 0x846ca68b; x ^= x >> 16; return x; }
static F h2(int x, int y, int s = 0) { return (H(x * 73856093u ^ H(y * 19349663u + SEED + s * 977)) & 0xffffff) / F(0xffffff); }
static int md(int a, int n) { a %= n; return a < 0 ? a + n : a; }
// ruído periódico: px por pz células no mosaico inteiro
static F vn(F u, F v, int px, int pz, int s) { u *= px; v *= pz; int i = floor(u), j = floor(v); F a = u - i, b = v - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); auto g = [&](int x, int y) { return h2(md(x, px), md(y, pz), s); }; F p = g(i, j), q = g(i + 1, j), r = g(i, j + 1), t = g(i + 1, j + 1); return (p + (q - p) * a) * (1 - b) + (r + (t - r) * a) * b; }
static F fbm(F u, F v, int c, int o, int s) { F r = 0, a = .5, n = 0; for (int i = 0; i < o; i++) { r += a * vn(u, v, c * 2 << i, c << i, s + i); n += a; a *= .5; } return r / n; }
static F ridg(F u, F v, int c, int o, int s) { F r = 0, a = .5, w = 1, m = 0; for (int i = 0; i < o; i++) { F n = 1 - fabs(2 * vn(u, v, c * 2 << i, c << i, s + i) - 1); n *= n * w; w = min(1.f, n * 1.8f); r += a * n; m += a; a *= .5; } return r / m; }
static F ss(F a, F b, F x) { x = min(1.f, max(0.f, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
static F eixo(F x) { F u = x / LX * 2 * M_PI, e = (1 - cos(u)) * .5f; return e * (1500 * sin(2 * u) + 620 * sin(5 * u + .6f) + 240 * sin(9 * u)); }
static F fundo(F x) { F u = x / LX * 2 * M_PI; return 300 + 150 * sin(3 * u + 1) + 90 * sin(7 * u); } // meia largura do fundo do vale
static F dist(F x, F z) { F d = z - eixo(x); d -= LZ * floor(d / LZ + .5f); F k = (eixo(x + 8) - eixo(x - 8)) / 16; return fabs(d) / sqrt(1 + k * k); }
static F cub(const V &h, int W, int Hh, F x, F y) { int i = floor(x), j = floor(y); F a = x - i, b = y - j; auto cr = [](F p, F q, F r, F s, F t) { return q + .5f * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p))); }; F R[4]; for (int m = -1; m < 3; m++) { int J = md(j + m, Hh) * W; R[m + 1] = cr(h[J + md(i - 1, W)], h[J + md(i, W)], h[J + md(i + 1, W)], h[J + md(i + 2, W)], a); } return cr(R[0], R[1], R[2], R[3], b); }
int main(int c, char **v) {
  int W = 192, Q = 96; V h(W * Q); for (int j = 0; j < Q; j++) for (int i = 0; i < W; i++) h[j * W + i] = 500 * fbm(F(i) / W, F(j) / Q, 4, 4, 1);
  const int dx[8] = {1, -1, 0, 0, 1, 1, -1, -1}, dy[8] = {0, 0, 1, -1, 1, -1, 1, -1};
  for (int fase = 0; fase < 4; fase++) {
    if (fase) { int W2 = W * 2, Q2 = Q * 2; V g(W2 * Q2); for (int j = 0; j < Q2; j++) for (int i = 0; i < W2; i++) g[j * W2 + i] = cub(h, W, Q, i * .5f, j * .5f) + (fase == 1 ? 40.f : 14.f) * (fbm(F(i) / W2, F(j) / Q2, 24 * fase, 3, 7 + fase) - .5f); h = g; W = W2; Q = Q2; }
    F D = LX / W; int N = W * Q; V U(N), T(N); vector<char> B(N);
    for (int j = 0; j < Q; j++) for (int i = 0; i < W; i++) { int k = j * W + i; F x = i * D, z = j * D, u = x / LX, w = z / LZ, d = dist(x, z), f = fundo(x); B[k] = d < max(f, D * .75f); F uu = u + .018f * (fbm(u, w, 5, 3, 40) - .5f), ww = w + .036f * (fbm(u, w, 5, 3, 50) - .5f); U[k] = (.30f + 1.25f * pow(ridg(uu, ww, 3, 2, 60), 1.4f) + .30f * fbm(u, w, 9, 3, 70)) * (.45f + .9f * ss(f, 4200, d)); T[k] = 1.02f * (1 + .5f * (vn(u, w, 48, 24, 90) - .5f)) * (.62f + .38f * ss(300, 1900, d)); }
    vector<int> rec(N), ord; V A(N), dl(N); int IT[4] = {150, 40, 16, 7}; const F K = .0021f, dt = 34;
    for (int it = 0; it < IT[fase]; it++) {
      ord.clear(); vector<char> vis(N, 0); typedef pair<F, int> P; priority_queue<P, vector<P>, greater<P>> q; for (int k = 0; k < N; k++) if (B[k]) { h[k] = 0; vis[k] = 1; rec[k] = k; dl[k] = 1; q.push({0, k}); }
      while (!q.empty()) { auto [e, k] = q.top(); q.pop(); ord.push_back(k); if (e > h[k]) h[k] = e; int x = k % W, y = k / W; for (int d = 0; d < 8; d++) { int n = md(y + dy[d], Q) * W + md(x + dx[d], W); F l = (d < 4 ? 1 : 1.41421f) * D; if (!vis[n]) { vis[n] = 1; rec[n] = k; dl[n] = l; q.push({max(h[n], e + 1e-3f), n}); } else if (h[k] < h[n] && rec[n] != n && (h[n] - h[k]) / l > (h[n] - h[rec[n]]) / dl[n] * (.6f + .8f * h2(n * 3 + it * 7, d + it))) { rec[n] = k; dl[n] = l; } } }
      fill(A.begin(), A.end(), D * D); stable_sort(ord.begin(), ord.end(), [&](int a, int b) { return h[a] < h[b]; }); for (int i = N - 1; i >= 0; i--) { int k = ord[i]; if (rec[k] != k) A[rec[k]] += A[k]; }
      for (int k : ord) { if (rec[k] == k) { h[k] = 0; continue; } F f = K * dt * pow(A[k], .45f) / dl[k]; h[k] = (h[k] + U[k] * dt + f * h[rec[k]]) / (1 + f); F z = h[rec[k]] + T[k] * dl[k]; if (h[k] > z) h[k] = z; }
      V g = h; for (int y = 0; y < Q; y++) for (int x = 0; x < W; x++) { int k = y * W + x; g[k] += .05f * (h[y * W + md(x - 1, W)] + h[y * W + md(x + 1, W)] + h[md(y - 1, Q) * W + x] + h[md(y + 1, Q) * W + x] - 4 * h[k]); } h = g;
    }
  }
  // desfaz o alinhamento com a grelha, junta fendas e deixa a água correr por gotas
  int N = W * Q; F D = LX / W; V g(N); for (int j = 0; j < Q; j++) for (int i = 0; i < W; i++) { F u = F(i) / W, w = F(j) / Q, x = i * D, z = j * D, d = dist(x, z), f = fundo(x), m = ss(f, f + 900, d), qx = i + m * (26 * (fbm(u, w, 14, 3, 100) - .5f) + 7 * (fbm(u, w, 60, 3, 110) - .5f)), qz = j + m * (26 * (fbm(u, w, 14, 3, 120) - .5f) + 7 * (fbm(u, w, 60, 3, 130) - .5f)), y = cub(h, W, Q, qx, qz), gx = cub(h, W, Q, qx + 1, qz) - y, gz = cub(h, W, Q, qx, qz + 1) - y, sl = min(1.5f, hypot(gx, gz) / D); g[j * W + i] = y + sl * (70 * (ridg(u, w, 64, 3, 140) - .4f) + 24 * (ridg(u, w, 190, 2, 150) - .4f)); }
  mt19937 R(SEED); uniform_real_distribution<F> r01(0, 1); for (auto &y : g) y /= D;
  for (int n = 0; n < N / 5; n++) { F x = r01(R) * W, y = r01(R) * Q, vx = 0, vy = 0, s = 0, w = 1, sp = 1; for (int t = 0; t < 70; t++) { int i = floor(x), j = floor(y); F a = x - i, b = y - j; int I0 = md(i, W), I1 = md(i + 1, W), J0 = md(j, Q) * W, J1 = md(j + 1, Q) * W; F p = g[J0 + I0], q = g[J0 + I1], r = g[J1 + I0], e = g[J1 + I1], gx = (q - p) * (1 - b) + (e - r) * b, gy = (r - p) * (1 - a) + (e - q) * a, z = p * (1 - a) * (1 - b) + q * a * (1 - b) + r * (1 - a) * b + e * a * b; vx = vx * .3f - gx * .7f; vy = vy * .3f - gy * .7f; F l = hypot(vx, vy); if (l < 1e-6f) break; vx /= l; vy /= l; F X = x + vx, Y = y + vy; int i2 = floor(X), j2 = floor(Y); F a2 = X - i2, b2 = Y - j2; int K0 = md(i2, W), K1 = md(i2 + 1, W), L0 = md(j2, Q) * W, L1 = md(j2 + 1, Q) * W; F z2 = g[L0 + K0] * (1 - a2) * (1 - b2) + g[L0 + K1] * a2 * (1 - b2) + g[L1 + K0] * (1 - a2) * b2 + g[L1 + K1] * a2 * b2, dz = z2 - z, cap = max(-dz, .02f) * sp * w * 2; F q_ = 0; if (s > cap || dz > 0) { q_ = dz > 0 ? min(dz, s) : (s - cap) * .2f; s -= q_; } else { q_ = -min((cap - s) * .10f, -dz * .45f); s -= q_; } g[J0 + I0] += q_ * (1 - a) * (1 - b); g[J0 + I1] += q_ * a * (1 - b); g[J1 + I0] += q_ * (1 - a) * b; g[J1 + I1] += q_ * a * b; sp = min(4.f, sqrt(max(0.f, sp * sp - dz))); w *= .98f; x = X; y = Y; } }
  F hi = 0; for (int j = 0; j < Q; j++) for (int i = 0; i < W; i++) { F &y = g[j * W + i]; F x = i * D, z = j * D, d = dist(x, z), f = fundo(x); y = max(0.f, y * D) * (.34f + .66f * ss(f, f + 2100, d)) * ss(f * .72f, f * 1.35f, d); hi = max(hi, y); }
  F k = 4000 / hi; double m = 0; for (auto &y : g) { y *= k; m += y; } ofstream(v[1], ios::binary).write((char *)g.data(), g.size() * 4); fprintf(stderr, "%d x %d, escala %.3f, média %.0f m\n", W, Q, k, m / N);
}
