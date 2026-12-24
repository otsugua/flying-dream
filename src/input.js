// Toque, comando e teclado/rato reduzidos ao mesmo conjunto de intenções
import { clamp } from './util.js';
export class Input {
  constructor(el, ui) {
    this.mx = this.my = this.up = this.down = 0; this.boost = false; this.gas = 0; this.brake = 0; this.lx = this.ly = 0; this.roll = 0; this.touch = false; this.pad = false; this.look = false; this.any = 0; this.ev = []; this.k = {}; this.ptr = new Map(); this.ui = ui; this.vx = this.vy = 0; this.btn = {}; this.blocked = false; this.sens = 1; this.invert = false; this.rumble = true;
    const px = (e) => e.pointerType !== 'mouse'; const opt = { passive: false };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.any = performance.now(); this.touch = px(e); this.pad = false; try { el.setPointerCapture(e.pointerId); } catch {} const left = px(e) && e.clientX < innerWidth * .45 && ![...this.ptr.values()].some((p) => p.t === 'stick'); this.ptr.set(e.pointerId, { t: left ? 'stick' : 'look', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, T: performance.now(), m: 0 }); if (left) ui.stick(e.clientX, e.clientY, 0, 0, true); }, opt);
    const move = (e) => { const p = this.ptr.get(e.pointerId); if (!p) return; e.preventDefault(); if (p.t === 'look') { this.addLook(e.clientX - p.x, e.clientY - p.y, p); } p.x = e.clientX; p.y = e.clientY; }; const up = (e) => { const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); if (p.t === 'stick') ui.stick(0, 0, 0, 0, false); if (p.b) { this.btn[p.b] = 0; p.el.classList.remove('on'); } };
    addEventListener('pointermove', move, opt); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    for (const b of document.querySelectorAll('[data-b]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.any = performance.now(); this.touch = px(e); b.classList.add('on'); this.btn[b.dataset.b] = 1; if (b.dataset.b === 'act') this.ev.push('act'); this.ptr.set(e.pointerId, { t: 'look', b: b.dataset.b, el: b, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, T: 0, m: 0 }); }, opt);
    for (const t of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => { if (!e.target.closest?.('button,label,input,a')) e.preventDefault(); }, opt);
    const R = { KeyM: 'mood', KeyP: 'menu', Escape: 'menu', KeyH: 'hud', KeyF: 'act', KeyT: 'tempo', KeyV: 'vista' }; addEventListener('keydown', (e) => { if (e.repeat) return; this.k[e.code] = 1; this.any = performance.now(); if (R[e.code]) this.ev.push(R[e.code]); if (e.code === 'KeyQ') this.rq = -1; if (e.code === 'KeyE') this.rq = 1; if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); this.pad = false; }); addEventListener('keyup', (e) => { this.k[e.code] = 0; }); addEventListener('blur', () => { this.k = {}; this.ptr.clear(); this.btn = {}; ui.stick(0, 0, 0, 0, false); });
    this.pb = [];
  }
  addLook(dx, dy) { const s = (this.touch ? .0052 : .0032) * this.sens * Math.min(1.25, 1000 / Math.max(innerWidth, 700)); this.vx -= dx * s; this.vy -= dy * s * (this.invert ? -1 : 1); }
  gamepad() { try { const l = navigator.getGamepads?.() || []; for (const g of l) if (g && g.connected && g.axes.length >= 2) return g; } catch { this.padBlocked = true; } return null; }
  poll(dt) {
    const k = this.k, b = this.btn; let mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), my = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), up = k.Space || b.up ? 1 : 0, dn = k.KeyC || k.ControlLeft || b.down ? 1 : 0, bo = !!(k.ShiftLeft || k.ShiftRight || b.boost); this.roll = this.rq || 0; this.rq = 0; let gas = 0, br = 0;
    for (const p of this.ptr.values()) if (p.t === 'stick') { const R = 62; let x = p.x - p.x0, y = p.y - p.y0; const l = Math.hypot(x, y); if (l > R * 1.9) { const s = (l - R * 1.9) / l; p.x0 += x * s; p.y0 += y * s; x -= x * s; y -= y * s; } const m = Math.min(1, l / R), a = m < .12 ? 0 : (m - .12) / .88; if (l > 1) { mx = x / l * a; my = -y / l * a; } this.edge = l > R * 1.45; if (this.edge) bo = true; this.ui.stick(p.x0, p.y0, x, y, true, this.edge); }
    // amortecimento do olhar: arrasta com inércia curta
    const f = 1 - Math.exp(-dt * 22); let lx = this.vx * f, ly = this.vy * f; this.vx -= lx; this.vy -= ly;
    const g = this.gamepad(); if (g) {
      const dz = (x, y, d) => { const l = Math.hypot(x, y); if (l < d) return [0, 0]; const s = Math.min(1, (l - d) / (.96 - d)) / l; return [x * s, y * s]; }; const [ax, ay] = dz(g.axes[0] || 0, g.axes[1] || 0, .14), [cx, cy] = dz(g.axes[2] || 0, g.axes[3] || 0, .12), B = (i) => g.buttons[i]?.value || (g.buttons[i]?.pressed ? 1 : 0), T = (i) => clamp((B(i) - .05) / .90), on = (i) => (g.buttons[i]?.pressed || B(i) > .5) ? 1 : 0;
      const act = Math.hypot(ax, ay) + Math.hypot(cx, cy) > .2 || g.buttons.some((x) => x.pressed || x.value > .15); if (act) { this.any = performance.now(); if (!this.pad) { this.pad = true; this.touch = false; this.ui.pad(true); } }
      if (ax || ay) { mx = ax; my = -ay; } const c = (v) => v * (.35 + .65 * Math.abs(v)); this.px = (this.px || 0) + (c(cx) - (this.px || 0)) * (1 - Math.exp(-dt * 14)); this.py = (this.py || 0) + (c(cy) - (this.py || 0)) * (1 - Math.exp(-dt * 14)); lx -= this.px * 2.9 * this.sens * dt; ly -= this.py * 2.0 * this.sens * dt * (this.invert ? -1 : 1);
      up = Math.max(up, on(0)); dn = Math.max(dn, on(1)); /* gatilhos: a pressão conta do princípio ao fim do curso */ gas = T(7); br = T(6); if (on(10)) bo = true; const P = this.pb, hit = (i) => on(i) && !P[i]; if (hit(4)) this.roll = -1; if (hit(5)) this.roll = 1; if (hit(2)) this.ev.push('act'); if (hit(3)) this.ev.push('mood'); if (hit(12)) this.ev.push('tempo'); if (hit(11)) this.ev.push('vista'); if (hit(9)) this.ev.push('menu'); if (hit(8)) this.ev.push('hud'); if (act && !P.any) this.ev.push('start'); P.any = act; for (let i = 0; i < 17; i++) P[i] = on(i); this.gp = g;
    }
    if (this.per && (b.curva || k.KeyX)) br = 1; // modo Perícia: no ecrã e no teclado, a curva fechada tem botão próprio
    if (this.blocked) { mx = my = up = dn = lx = ly = 0; bo = false; gas = br = 0; this.roll = 0; }
    if (bo) gas = 1;
    Object.assign(this, { mx: clamp(mx, -1, 1), my: clamp(my, -1, 1), up, down: dn, boost: gas > 0, gas, brake: br, lx, ly, look: Math.abs(lx) + Math.abs(ly) > 1e-4 });
  }
  shake(k, ms) { try { if (this.pad && this.rumble) this.gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * .6 }); } catch {} }
}
