// Palco das animações. O resultado já vem decidido pela ordem auditável (core.js);
// aqui só se encena essa ordem com suspense. Tudo é função de (semente, tempo),
// então o telão e o controle mostram a mesma coisa.
import { mulberry } from './core.js';

const LEGIVEL = { octogono: 16, apagao: 60, plinko: 12, corrida: 10, roleta: 12 };
const QUASES = { rapido: 0, medio: 1, longo: 2, emocao: 5 };
const FONTE = '"Archivo", "Arial Black", "Helvetica Neue", Arial, sans-serif';
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const suave = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const saiCubica = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
const cor = (i, l = 55, a = 1) => `hsla(${(i * 137.508) % 360} 78% ${l}% / ${a})`;

// ---------- Plano de eliminação (Octógono, Apagão, Corrida) ----------
function planoPadrao(p, L, rv) {
  const N = p.names.length, D = p.dur, ord = p.order, nv = Math.min(p.nv || 1, N);
  L = Math.min(N, Math.max(L, nv + 1));
  const fora = new Float64Array(N).fill(Infinity);
  const nIntro = Math.max(0, N - L);
  const introFim = nIntro ? Math.min(5, D * 0.32) : 0;
  for (let k = 0; k < nIntro; k++) fora[ord[k]] = 0.5 + (introFim - 0.5) * Math.pow((k + 1) / nIntro, 0.85);
  const m = Math.max(0, L - nv);
  const ini = introFim + 0.8;
  const expo = p.tempo === 'emocao' ? 1.75 : p.tempo === 'longo' ? 1.5 : 1.3;
  for (let k = 0; k < m; k++) fora[ord[nIntro + k]] = ini + (D - ini) * Math.pow((k + 1) / m, expo);
  return { fora, introFim, ini, quases: planejaQuases(p, fora, ini, rv) };
}

function planejaQuases(p, fora, ini, rv) {
  const n = QUASES[p.tempo] || 0, D = p.dur, N = p.names.length;
  const vencedor = p.order[N - 1];
  const out = [];
  for (let q = 0; q < n && N > 1; q++) {
    const t = ini + (D - ini) * (0.2 + 0.7 * (q + 1) / (n + 0.5));
    let alvo = vencedor;
    if (!(q === n - 1 && (p.tempo === 'emocao' || p.tempo === 'longo'))) {
      const cands = [];
      for (let i = 0; i < N; i++) if (fora[i] > t + 3 && i !== vencedor) cands.push(i);
      if (cands.length) alvo = cands[Math.floor(rv() * cands.length)];
    }
    out.push({ t, i: alvo });
  }
  return out;
}

// ---------- Câmera simples (perspectiva) ----------
function camera(pitchGraus, dist) {
  const a = (pitchGraus * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  const h = dist * sa, d = dist * ca;
  const c = { k: 1, ox: 0, oy: 0 };
  c.cru = (x, y, z) => {
    const yy = y - h, zz = z + d;
    const yc = yy * ca + zz * sa, zc = -yy * sa + zz * ca;
    return [x / zc, -yc / zc, 1 / zc];
  };
  c.ajusta = (pontos, W, H, margem) => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y, z] of pontos) { const [X, Y] = c.cru(x, y, z); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    c.k = Math.min((W - margem.l - margem.r) / (x1 - x0), (H - margem.t - margem.b) / (y1 - y0));
    c.ox = margem.l + (W - margem.l - margem.r - (x1 - x0) * c.k) / 2 - x0 * c.k;
    c.oy = margem.t + (H - margem.t - margem.b - (y1 - y0) * c.k) / 2 - y0 * c.k;
  };
  c.p = (x, y, z) => { const [X, Y, s] = c.cru(x, y, z); return [c.ox + X * c.k, c.oy + Y * c.k, s * c.k]; };
  return c;
}

// ---------- Desenho ----------
function esfera(ctx, x, y, r, i, alfa = 1, apagada = false) {
  if (r < 0.6) return;
  ctx.globalAlpha = alfa;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r);
  if (apagada) { g.addColorStop(0, '#9aa0a6'); g.addColorStop(1, '#2a2d31'); }
  else { g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.22, cor(i, 62)); g.addColorStop(1, cor(i, 24)); }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}
function sombra(ctx, x, y, rx, ry, alfa = 0.35) {
  ctx.fillStyle = `rgba(0,0,0,${alfa})`;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
}
function rotulo(ctx, txt, x, y, px, { fundo = 'rgba(10,12,14,.78)', tinta = '#fff', borda = null, alfa = 1 } = {}) {
  px = Math.max(12, px);
  ctx.globalAlpha = alfa;
  ctx.font = `800 ${px}px ${FONTE}`;
  const w = ctx.measureText(txt).width + px * 0.8, h = px * 1.45;
  ctx.fillStyle = fundo;
  rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  if (borda) { ctx.strokeStyle = borda; ctx.lineWidth = Math.max(2, px * 0.12); ctx.stroke(); }
  ctx.fillStyle = tinta; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(txt, x, y + px * 0.04);
  ctx.globalAlpha = 1;
}
// Posiciona rótulos sem sobrepor: sobe o rótulo até achar espaço livre.
function rotuloLivre(ctx, usados, txt, x, y, px, opts) {
  px = Math.max(12, px);
  ctx.font = `800 ${px}px ${FONTE}`;
  const w = ctx.measureText(txt).width + px * 0.8, h = px * 1.45;
  let yy = y;
  for (let k = 0; k < 8; k++) {
    const r = [x - w / 2, yy - h / 2, w, h];
    if (!usados.some((u) => r[0] < u[0] + u[2] && r[0] + r[2] > u[0] && r[1] < u[1] + u[3] && r[1] + r[3] > u[1])) break;
    yy -= h * 1.02;
  }
  usados.push([x - w / 2, yy - h / 2, w, h]);
  if (yy !== y) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, yy + h / 2); ctx.stroke(); }
  rotulo(ctx, txt, x, yy, px, opts);
}
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function textoAjustado(ctx, txt, maxW, px, peso = 800) {
  ctx.font = `${peso} ${px}px ${FONTE}`;
  const w = ctx.measureText(txt).width;
  if (w > maxW) { px = Math.max(10, px * maxW / w); ctx.font = `${peso} ${px}px ${FONTE}`; }
  return px;
}

// =====================================================================
// MODELO 1: OCTÓGONO (battle royale)
// =====================================================================
function octogono(p, rv) {
  const N = p.names.length, L = Math.min(N, LEGIVEL.octogono);
  const pl = planoPadrao(p, L, rv);
  const R0 = 10, cam = camera(56, 30);
  const nv = p.nv || 1, vencedor = p.order[N - 1], vice = nv === 1 && N > 1 ? p.order[N - 2] : -1;
  const bolas = p.names.map((_, i) => {
    const a = rv() * TAU, d = Math.sqrt(rv()) * R0 * 0.8;
    const ang = rv() * TAU, v = 2 + rv() * 2.5;
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, vx: Math.cos(ang) * v, vz: Math.sin(ang) * v, y: 0, vy: 0, r: 0.5, saiu: false };
  });
  let tsim = 0, agora = 0;
  const vivos = (t) => { let n = 0; for (let i = 0; i < N; i++) if (pl.fora[i] > t) n++; return n; };
  const raioArena = (n) => R0 * (0.5 + 0.5 * Math.sqrt(n / N));
  const raioBola = (n) => clamp(R0 * 0.62 / Math.sqrt(Math.max(n, 1)), 0.42, 1.35);
  const quaseDe = (i, t) => pl.quases.find((q) => q.i === i && t >= q.t && t < q.t + 1.6);

  function passo(t, dt) {
    const n = vivos(t), R = raioArena(n), rb = raioBola(n);
    const parede = R * Math.cos(Math.PI / 8);
    const duelo = n === 2 && N > 1 && nv === 1;
    for (let i = 0; i < N; i++) {
      const b = bolas[i];
      b.r += (rb - b.r) * 0.05;
      if (pl.fora[i] <= t) {
        if (!b.saiu) {
          b.saiu = true;
          const d = Math.hypot(b.x, b.z) || 1;
          const s = i === vice ? 16 : 13;
          b.vx = (b.x / d) * s; b.vz = (b.z / d) * s; b.vy = 7; b.tOut = t;
          if (i === vice) { const w = bolas[vencedor]; const dd = Math.hypot(b.x - w.x, b.z - w.z) || 1; b.vx = ((b.x - w.x) / dd) * s; b.vz = ((b.z - w.z) / dd) * s; }
        }
        b.x += b.vx * dt; b.z += b.vz * dt; b.vy -= 22 * dt; b.y = Math.max(-30, b.y + b.vy * dt);
        continue;
      }
      const q = quaseDe(i, t);
      if (duelo) {
        const alvoX = i === vencedor ? -R * 0.28 : R * 0.28;
        b.vx += (alvoX - b.x) * 3 * dt - b.vx * 2.5 * dt; b.vz += (0 - b.z) * 3 * dt - b.vz * 2.5 * dt;
        b.vx += (rv() - 0.5) * 3 * dt; b.vz += (rv() - 0.5) * 3 * dt;
      } else if (q) {
        const u = t - q.t, d = Math.hypot(b.x, b.z) || 1;
        if (u < 0.35) { b.vx = (b.x / d) * 14; b.vz = (b.z / d) * 14; }
        else if (u < 1.05) { b.vx = (b.x / d) * 0.4 + (rv() - 0.5) * 3; b.vz = (b.z / d) * 0.4 + (rv() - 0.5) * 3; }
        else { b.vx = (-b.x / d) * 9; b.vz = (-b.z / d) * 9; }
      } else {
        b.vx += (rv() - 0.5) * 9 * dt; b.vz += (rv() - 0.5) * 9 * dt;
        const v = Math.hypot(b.vx, b.vz), alvo = n > 40 ? 3.2 : 4.4;
        if (v > 0) { const f = lerp(v, alvo, 0.03) / v; b.vx *= f; b.vz *= f; }
      }
      b.x += b.vx * dt; b.z += b.vz * dt;
      const d = Math.hypot(b.x, b.z), lim = parede - b.r * (q && t - q.t > 0.3 && t - q.t < 1.05 ? 0.05 : 1);
      if (d > lim) {
        const nx = b.x / d, nz = b.z / d;
        b.x = nx * lim; b.z = nz * lim;
        const vn = b.vx * nx + b.vz * nz;
        if (vn > 0) { b.vx -= 2 * vn * nx; b.vz -= 2 * vn * nz; }
      }
    }
    if (!duelo) {
      for (let i = 0; i < N; i++) {
        const a = bolas[i]; if (pl.fora[i] <= t) continue;
        for (let j = i + 1; j < N; j++) {
          const b = bolas[j]; if (pl.fora[j] <= t) continue;
          const dx = b.x - a.x, dz = b.z - a.z, dd = dx * dx + dz * dz, mn = a.r + b.r;
          if (dd < mn * mn && dd > 1e-6) {
            const d = Math.sqrt(dd), nx = dx / d, nz = dz / d, sobra = (mn - d) / 2;
            a.x -= nx * sobra; a.z -= nz * sobra; b.x += nx * sobra; b.z += nz * sobra;
            const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
            if (rel < 0) { a.vx += rel * nx; a.vz += rel * nz; b.vx -= rel * nx; b.vz -= rel * nz; if (rel < -2.5 && agora - t < 0.08) M.sons.push(['bump', Math.min(1, -rel / 9)]); }
          }
        }
      }
    }
  }

  const M = { pos: {}, sons: [], eventos: pl.quases.map((q) => ({ t: q.t + 0.4, tipo: 'quase' })),
    fora: pl.fora, fim: p.dur,
    desenha(ctx, W, H, t) {
      const dt = 1 / 60;
      agora = t;
      let guarda = 0;
      while (tsim + dt <= t && guarda++ < 6000) { passo(tsim, dt); tsim += dt; }
      const n = vivos(t), R = raioArena(n);
      const hs = 2.2; // altura da grade
      const pts = [];
      for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + Math.PI / 8; pts.push([Math.cos(a) * R0 * 1.12, 0, Math.sin(a) * R0 * 1.12], [Math.cos(a) * R0 * 1.12, hs, Math.sin(a) * R0 * 1.12]); }
      cam.ajusta(pts, W, H, { l: W * 0.02, r: W * 0.02, t: H * 0.03, b: H * 0.03 });
      const oct = (raio, y) => Array.from({ length: 8 }, (_, k) => { const a = k * TAU / 8 + Math.PI / 8; return cam.p(Math.cos(a) * raio, y, Math.sin(a) * raio); });
      // lona externa
      const ext = oct(R0 * 1.12, 0);
      ctx.fillStyle = '#1b1e22'; ctx.beginPath(); ext.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
      // área de luta
      const ar = oct(R, 0);
      const g = ctx.createLinearGradient(0, ar[5][1], 0, ar[1][1]);
      g.addColorStop(0, '#3a3f45'); g.addColorStop(1, '#5b6168');
      ctx.fillStyle = g; ctx.beginPath(); ar.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = p.acento; ctx.lineWidth = Math.max(3, W * 0.004); ctx.stroke();
      // grade de trás
      const base = oct(R0 * 1.12, 0), topo = oct(R0 * 1.12, hs);
      const grade = (frente) => {
        for (let k = 0; k < 8; k++) {
          const k2 = (k + 1) % 8;
          const midZ = Math.sin((k + 0.5) * TAU / 8 + Math.PI / 8);
          if ((midZ < 0) !== frente) continue;
          ctx.fillStyle = frente ? 'rgba(20,22,26,.18)' : 'rgba(20,22,26,.55)';
          ctx.beginPath(); ctx.moveTo(...base[k].slice(0, 2)); ctx.lineTo(...base[k2].slice(0, 2)); ctx.lineTo(...topo[k2].slice(0, 2)); ctx.lineTo(...topo[k].slice(0, 2)); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = frente ? 'rgba(220,225,230,.25)' : 'rgba(220,225,230,.45)'; ctx.lineWidth = 2; ctx.stroke();
        }
        for (let k = 0; k < 8; k++) {
          const z = Math.sin(k * TAU / 8 + Math.PI / 8);
          if ((z < 0) !== frente) continue;
          ctx.strokeStyle = '#c9ced4'; ctx.lineWidth = Math.max(3, W * 0.004);
          ctx.beginPath(); ctx.moveTo(base[k][0], base[k][1]); ctx.lineTo(topo[k][0], topo[k][1]); ctx.stroke();
        }
      };
      grade(false);
      // bolas
      const lista = bolas.map((b, i) => ({ b, i })).filter(({ b, i }) => !(pl.fora[i] <= t && t - b.tOut > 1.6)).sort((a, c) => c.b.z - a.b.z);
      for (const { b, i } of lista) {
        const [sx, sy, s] = cam.p(b.x, 0, b.z);
        if (b.y > -0.5 && Math.hypot(b.x, b.z) < R0 * 1.2) sombra(ctx, sx, sy, b.r * s, b.r * s * 0.45, 0.35);
      }
      for (const { b, i } of lista) {
        const [bx, by, s] = cam.p(b.x, b.r + b.y, b.z);
        M.pos[i] = [bx, by];
        const out = pl.fora[i] <= t;
        esfera(ctx, bx, by, b.r * s, i, out ? clamp(1 - (t - b.tOut) / 1.6, 0, 1) : 1, false);
        const q = quaseDe(i, t);
        if (q && t - q.t > 0.3 && t - q.t < 1.1 && Math.floor(t * 10) % 2 === 0) { ctx.strokeStyle = p.acento; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, b.r * s + 6, 0, TAU); ctx.stroke(); }
      }
      grade(true);
      const usados = [];
      for (const { b, i } of [...lista].reverse()) {
        const out = pl.fora[i] <= t;
        const [bx, by, s] = cam.p(b.x, b.r * 2 + b.y + 0.35, b.z);
        if (out) { const u = t - b.tOut; if (n <= L) rotulo(ctx, `${p.names[i]} · FORA`, bx, by - u * 30, H * 0.034, { fundo: p.acento, alfa: clamp(1.4 - u, 0, 1) }); }
        else if (n <= L) rotuloLivre(ctx, usados, p.names[i], bx, by, clamp(b.r * s * 0.62, 15, H * 0.05));
      }
    },
  };
  return M;
}

// =====================================================================
// MODELO 2: APAGÃO (grade de nomes)
// =====================================================================
function apagao(p, rv) {
  const N = p.names.length, L = Math.min(N, LEGIVEL.apagao);
  const pl = planoPadrao(p, L, rv);
  // Momentos de reorganização: quando os vivos cruzam estes limites
  const nv = p.nv || 1;
  const limites = [L, 30, 16, 8, 4, 2].filter((x, k, a) => x < N && x > nv && a.indexOf(x) === k);
  const ordFora = [...Array(N).keys()].sort((a, b) => pl.fora[a] - pl.fora[b]);
  const layouts = [{ t: -1, ids: [...Array(N).keys()] }];
  limites.forEach((lim) => {
    const k = N - lim - 1; // índice da eliminação que deixa "lim" vivos
    if (k < 0) return;
    const t = pl.fora[ordFora[k]] + 0.5;
    if (t <= layouts[layouts.length - 1].t) return;
    layouts.push({ t, ids: [...Array(N).keys()].filter((i) => pl.fora[i] > t - 0.45) });
  });
  const grade = (n, W, H) => {
    let best = null;
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c), w = W / c, h = H / r;
      const s = Math.min(w / 4.2, h);
      if (!best || s > best.s) best = { c, r, w, h, s };
    }
    return best;
  };
  const rects = (lay, W, H, x0, y0) => {
    const g = grade(lay.ids.length, W, H);
    const tw = Math.min(g.w, g.s * 4.2), th = Math.min(g.h, g.s);
    const ox = x0 + (W - tw * g.c) / 2, oy = y0 + (H - th * g.r) / 2;
    const m = {};
    lay.ids.forEach((id, k) => { const c = k % g.c, r = Math.floor(k / g.c); m[id] = [ox + c * tw, oy + r * th, tw, th]; });
    return m;
  };
  const M = { pos: {}, sons: [], eventos: pl.quases.map((q) => ({ t: q.t + 0.4, tipo: 'quase' })),
    fora: pl.fora, fim: p.dur,
    desenha(ctx, W, H, t) {
      let li = 0; while (li + 1 < layouts.length && layouts[li + 1].t <= t) li++;
      const area = [W * 0.01, H * 0.02, W * 0.98, H * 0.96];
      const atual = rects(layouts[li], area[2], area[3], area[0], area[1]);
      const ant = li > 0 ? rects(layouts[li - 1], area[2], area[3], area[0], area[1]) : atual;
      const u = li > 0 ? saiCubica((t - layouts[li].t) / 0.8) : 1;
      for (const id of layouts[li].ids) {
        const a = ant[id] || atual[id], b = atual[id];
        let [x, y, w, h] = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)];
        const gap = Math.max(2, h * 0.08); x += gap / 2; y += gap / 2; w -= gap; h -= gap;
        M.pos[id] = [x + w / 2, y + h / 2];
        const out = pl.fora[id] <= t, du = t - pl.fora[id];
        const q = pl.quases.find((q) => q.i === id && t >= q.t && t < q.t + 1.4);
        // vira a placa ao apagar
        let esc = 1; if (out && du < 0.45) esc = Math.abs(Math.cos(du / 0.45 * Math.PI));
        const vivo = !out || du < 0.22;
        ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(1, esc);
        let fundo = vivo ? cor(id, 40) : '#1d2024';
        if (q && Math.floor((t - q.t) * 9) % 2 === 0) fundo = '#2a2d31';
        if (!out && N > 1 && layouts[li].ids.length <= 2) fundo = cor(id, 44);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, -w / 2 + 3, -h / 2 + 5, w, h, h * 0.18); ctx.fill();
        ctx.fillStyle = fundo; rr(ctx, -w / 2, -h / 2, w, h, h * 0.18); ctx.fill();
        if (vivo) { const gl = ctx.createLinearGradient(0, -h / 2, 0, h / 2); gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); ctx.fillStyle = gl; rr(ctx, -w / 2, -h / 2, w, h, h * 0.18); ctx.fill(); }
        const px = textoAjustado(ctx, p.names[id], w * 0.88, h * 0.52);
        ctx.fillStyle = vivo ? '#fff' : 'rgba(255,255,255,.28)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.names[id], 0, px * 0.05);
        if (!vivo) { ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-w * 0.4, 0); ctx.lineTo(w * 0.4, 0); ctx.stroke(); }
        ctx.restore();
      }
    },
  };
  return M;
}

// =====================================================================
// MODELO 3: PLINKO (cesto de ouro)
// =====================================================================
function plinko(p, rv) {
  const N = p.names.length, D = p.dur, ord = p.order;
  const nvP = Math.min(p.nv || 1, N);
  const L = Math.min(N, Math.max(LEGIVEL.plinko, nvP + 1));
  const fora = new Float64Array(N).fill(Infinity);
  const LINHAS = 10, BASE = 7, OURO = 3; // 14 posições horizontais (h = -7..6)
  const rodadas = [];
  let cursor = 0;
  const nIntro = Math.max(0, N - L);
  const introFim = nIntro ? Math.min(5.5, D * 0.36) : 0;
  if (nIntro) rodadas.push({ t0: 0.2, t1: introFim, ids: [...Array(N).keys()], fora: ord.slice(0, nIntro) });
  cursor = nIntro;
  const R = Math.max(1, Math.min({ rapido: 1, medio: 2, longo: 3, emocao: 4 }[p.tempo] || 2, L - nvP));
  const tamanhos = [];
  for (let k = 0; k <= R; k++) tamanhos.push(Math.max(nvP, Math.round(nvP * Math.pow(L / nvP, 1 - k / R))));
  tamanhos[0] = L; tamanhos[R] = nvP;
  for (let k = R - 1; k >= 1; k--) if (tamanhos[k] <= tamanhos[k + 1]) tamanhos[k] = tamanhos[k + 1] + 1;
  for (let k = 1; k < R; k++) if (tamanhos[k] >= tamanhos[k - 1]) tamanhos[k] = tamanhos[k - 1] - 1;
  const ini = introFim + 0.4, durR = (D - ini) / R;
  for (let k = 0; k < R; k++) {
    const vivos = ord.slice(cursor);
    const nf = tamanhos[k] - tamanhos[k + 1];
    rodadas.push({ t0: ini + k * durR, t1: ini + (k + 1) * durR, ids: vivos, fora: ord.slice(cursor, cursor + nf), final: k === R - 1 });
    cursor += nf;
  }
  // Trajetórias
  const caminho = (alvoCesto, ini) => {
    let h = ini; const hs = [h];
    const opc = alvoCesto === OURO ? [-1, 0] : [(alvoCesto - 3) * 2 - 1, (alvoCesto - 3) * 2];
    const alvo = opc.find((x) => ((x - ini) % 2 + 2) % 2 === LINHAS % 2) ?? opc[0];
    for (let k = 0; k < LINHAS; k++) {
      const resta = LINHAS - k - 1;
      const c = [h - 1, h + 1].filter((x) => Math.abs(alvo - x) <= resta && x >= -7 && x <= 6);
      h = c.length ? c[Math.floor(rv() * c.length)] : h + Math.sign(alvo - h);
      hs.push(h);
    }
    return hs;
  };
  const quedas = [];
  rodadas.forEach((rd, ri) => {
    const sai = new Set(rd.fora);
    const dur = rd.t1 - rd.t0;
    const tq = Math.min(2.6, dur * (rd.final ? 0.75 : 0.5));
    const nb = rd.ids.length;
    const simult = rd.final && nb <= 6;
    const stag = simult ? 0 : Math.min(0.35, (dur - tq - 0.4) / Math.max(1, nb));
    const embaralha = [...rd.ids].sort(() => rv() - 0.5);
    embaralha.forEach((id, k) => {
      let cesto = OURO;
      if (sai.has(id)) {
        const quase = rd.final || rv() < 0.3;
        cesto = quase ? (rv() < 0.5 ? 2 : 4) : [0, 1, 2, 4, 5, 6][Math.floor(rv() * 6)];
      }
      const st = simult ? rd.t1 - tq - 0.15 : rd.t0 + 0.15 + k * stag;
      const q = { id, ri, cesto, t0: st, tq, hs: caminho(cesto, rv() < 0.5 ? -1 : 0), sai: sai.has(id), slot: 0, k, nb };
      quedas.push(q);
      if (q.sai) fora[id] = st + tq;
    });
  });
  // posição de empilhamento dentro do cesto
  const contagem = {};
  quedas.forEach((q) => { const k = `${q.ri}:${q.cesto}`; q.slot = contagem[k] = (contagem[k] || 0) + 1; });
  const M = { pos: {}, sons: [], eventos: [],
    fora, fim: D,
    desenha(ctx, W, H, t) {
      const topo = H * 0.07, alt = H * 0.91;
      const esp = Math.min(W * 0.84 / 14, alt / (LINHAS + 3.2));
      const cx = W / 2 - esp * 0.5, x = (h) => cx + (h + 0.5) * esp, yl = (k) => topo + esp * 0.8 + k * esp;
      const yc = yl(LINHAS) + esp * 0.4, hc = esp * 2.1;
      const rd = rodadas.reduce((a, r, i) => (t >= r.t0 - 0.3 ? i : a), 0);
      const nBolas = rodadas[rd]?.ids.length || 1;
      const rb = esp * (nBolas > 30 ? 0.2 : 0.3);
      // tabuleiro
      const bx = x(-7) - esp * 0.6, bw = esp * 15.2;
      ctx.fillStyle = '#16191c'; rr(ctx, bx - esp * 0.3, topo - esp * 0.3, bw + esp * 0.6, yc + hc - topo + esp * 0.6, esp * 0.6); ctx.fill();
      const gt = ctx.createLinearGradient(0, topo, 0, yc + hc); gt.addColorStop(0, '#2a2f35'); gt.addColorStop(1, '#1e2226');
      ctx.fillStyle = gt; rr(ctx, bx, topo, bw, yc + hc - topo, esp * 0.5); ctx.fill();
      for (let k = 0; k < LINHAS; k++) for (let h = -7; h <= 6; h++) {
        if (((h - k) % 2 + 2) % 2) continue;
        const px = x(h) + esp * 0.5, py = yl(k) + esp * 0.5;
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(px + 2, py + 3, esp * 0.1, 0, TAU); ctx.fill();
        const gp = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, esp * 0.11); gp.addColorStop(0, '#f3f5f7'); gp.addColorStop(1, '#8b939c');
        ctx.fillStyle = gp; ctx.beginPath(); ctx.arc(px, py, esp * 0.1, 0, TAU); ctx.fill();
      }
      // cestos
      for (let c = 0; c < BASE; c++) {
        const x0 = x(-7 + c * 2), w = esp * 2;
        const ouro = c === OURO;
        ctx.fillStyle = ouro ? '#c99a2e' : '#3a3f45';
        rr(ctx, x0 + 3, yc, w - 6, hc, esp * 0.25); ctx.fill();
        if (ouro) { const go = ctx.createLinearGradient(0, yc, 0, yc + hc); go.addColorStop(0, 'rgba(255,240,180,.55)'); go.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = go; rr(ctx, x0 + 3, yc, w - 6, hc, esp * 0.25); ctx.fill(); }
        ctx.fillStyle = ouro ? '#1a1400' : 'rgba(255,255,255,.4)'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        textoAjustado(ctx, ouro ? 'OURO' : 'FORA', w * 0.8, esp * 0.42);
        ctx.fillText(ouro ? 'OURO' : 'FORA', x0 + w / 2, yc + hc - esp * 0.25);
      }
      // bolas
      const rotulos = [];
      for (const q of quedas) {
        if (q.ri !== rd) continue;
        const u = (t - q.t0) / q.tq;
        let px, py, ap = 1;
        if (u < 0) { ap = rodadas[rd].final ? 1 : 0; px = cx + esp * 0.5 + (q.k - (q.nb - 1) / 2) * Math.min(esp * 2.6, esp * 13 / Math.max(1, q.nb)); py = topo - esp * 0.1; }
        else if (u < 1) {
          const f = u * (LINHAS + 1), k = Math.floor(f), w = f - k;
          const ha = q.hs[Math.min(k, LINHAS)], hb = k + 1 <= LINHAS ? q.hs[k + 1] : ha;
          px = lerp(x(ha), x(hb), w) + esp * 0.5;
          if (rodadas[rd].final && k === 0) px = lerp(cx + esp * 0.5 + (q.k - (q.nb - 1) / 2) * Math.min(esp * 2.6, esp * 13 / Math.max(1, q.nb)), px, w);
          if (q.ultLinha !== k) { q.ultLinha = k; M.sons.push(['tick', 0.25]); }
          py = k < LINHAS ? lerp(yl(k), yl(k + 1), w) + esp * 0.5 - Math.sin(w * Math.PI) * esp * 0.35 : lerp(yl(LINHAS), yc + hc * 0.6, w);
        } else {
          const c = q.cesto, x0 = x(-7 + c * 2);
          const por = Math.max(1, Math.floor((esp * 2 - 6) / (rb * 2)));
          const sl = q.slot - 1;
          px = x0 + 3 + rb + (sl % por) * rb * 2 + ((esp * 2 - 6) - por * rb * 2) / 2;
          py = yc + hc - esp * 0.75 - rb - Math.floor(sl / por) * rb * 1.7;
          if (q.sai) ap = clamp(1 - (u - 1) * q.tq / 1.2, 0.25, 1);
        }
        M.pos[q.id] = [px, py];
        esfera(ctx, px, py, rb, q.id, ap, q.sai && u >= 1);
        if (ap > 0.3 && nBolas <= L) rotulos.push([p.names[q.id], px, py - rb - esp * 0.35, q.sai && u >= 1]);
      }
      const usados = []; for (const [nm, lx, ly, sai] of rotulos) rotuloLivre(ctx, usados, nm, lx, ly, esp * (rodadas[rd].final ? 0.58 : 0.42), { alfa: sai ? 0.5 : 1, fundo: sai ? 'rgba(10,12,14,.6)' : 'rgba(10,12,14,.82)' });
    },
  };
  return M;
}

// =====================================================================
// MODELO 4: CORRIDA DE BOLINHAS
// =====================================================================
function corrida(p, rv) {
  const N = p.names.length, D = p.dur, L = Math.min(N, LEGIVEL.corrida);
  const pl = planoPadrao(p, L, rv);
  const voltas = D <= 25 ? 1 : 2;
  const rank = new Float64Array(N); p.order.forEach((id, k) => { rank[id] = (N - 1 - k) / Math.max(1, N - 1); });
  const fase = p.names.map(() => [rv() * TAU, rv() * TAU, 0.6 + rv() * 0.9, 0.3 + rv() * 0.5]);
  const faixa = p.names.map(() => (rv() - 0.5) * 1.5);
  const vencedor = p.order[N - 1];
  const vice = (p.nv || 1) === 1 && N > 1 ? p.order[N - 2] : -1;
  const Lr = 14, Rr = 6, Wt = 4; // reta, raio, largura
  const per = 2 * Lr + TAU * Rr;
  const ponto = (u, lado) => { // u em [0,1)
    let s = ((u % 1) + 1) % 1 * per;
    const off = lado * Wt / 2;
    if (s < Lr) return [-Lr / 2 + s, Rr + off];
    s -= Lr; if (s < Math.PI * Rr) { const a = Math.PI / 2 - s / Rr; return [Lr / 2 + Math.cos(a) * (Rr + off), Math.sin(a) * (Rr + off)]; }
    s -= Math.PI * Rr; if (s < Lr) return [Lr / 2 - s, -Rr - off];
    s -= Lr; const a = -Math.PI / 2 - s / Rr; return [-Lr / 2 + Math.cos(a) * (Rr + off), Math.sin(a) * (Rr + off)];
  };
  const prog = (i, t) => {
    const x = clamp(t / D, 0, 1);
    const base = voltas * (0.04 + 0.96 * x);
    const [f1, f2, w1, w2] = fase[i];
    const ruido = Math.sin(t * w1 + f1) * 0.6 + Math.sin(t * w2 * 1.7 + f2) * 0.4;
    let v = base - voltas * 0.07 * Math.pow(x, 1.2) * rank[i] - voltas * 0.025 * Math.sin(Math.PI * x) * ruido;
    const e = pl.fora[i];
    if (e < Infinity && N > 1 && i !== vice) v -= voltas * 0.06 * suave((t - (e - 2.2)) / 2.2);
    for (const q of pl.quases) if (q.i === i) {
      const g = Math.exp(-Math.pow((t - (q.t + 1)) / 1.4, 2));
      v += voltas * (i === vencedor ? -0.05 : 0.07) * g;
    }
    if (i === vencedor) v += voltas * 0.02 * suave((x - 0.9) / 0.1);
    return v;
  };
  const congela = new Float64Array(N).fill(NaN);
  const cam = camera(50, 40);
  const M = { pos: {}, sons: [], eventos: pl.quases.map((q) => ({ t: q.t + 0.4, tipo: 'quase' })),
    fora: pl.fora, fim: D,
    desenha(ctx, W, H, t) {
      const pts = [[-Lr / 2 - Rr - Wt, 0, -Rr - Wt], [Lr / 2 + Rr + Wt, 0, -Rr - Wt], [-Lr / 2 - Rr - Wt, 0, Rr + Wt], [Lr / 2 + Rr + Wt, 0, Rr + Wt]];
      cam.ajusta(pts, W, H, { l: W * 0.17, r: W * 0.02, t: H * 0.04, b: H * 0.04 });
      // gramado e pista
      const contorno = (lado) => { const a = []; for (let k = 0; k <= 120; k++) { const [x, z] = ponto(k / 120, lado); a.push(cam.p(x, 0, z)); } return a; };
      const ext = contorno(1.15), int = contorno(-1.15);
      ctx.fillStyle = '#1e2a22'; ctx.beginPath(); ext.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3b4047'; ctx.beginPath(); ext.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      int.slice().reverse().forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
      [ext, int].forEach((c) => { ctx.beginPath(); c.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); });
      ctx.fillStyle = '#26342a'; ctx.beginPath(); int.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
      // linha de chegada xadrez
      for (let k = 0; k < 8; k++) for (let j = 0; j < 2; j++) {
        const l0 = -1.15 + (k / 8) * 2.3, l1 = -1.15 + ((k + 1) / 8) * 2.3;
        const u0 = j * 0.004, u1 = (j + 1) * 0.004;
        const a = ponto(u0, l0), b = ponto(u0, l1), c = ponto(u1, l1), d = ponto(u1, l0);
        ctx.fillStyle = (k + j) % 2 ? '#fff' : '#111';
        ctx.beginPath(); [a, b, c, d].forEach(([x, z], m) => { const [X, Y] = cam.p(x, 0.01, z); m ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath(); ctx.fill();
      }
      // bolinhas
      const vivos = [];
      const itens = [];
      const rb = N > 40 ? 0.42 : 0.62;
      for (let i = 0; i < N; i++) {
        const out = pl.fora[i] <= t;
        if (out && isNaN(congela[i])) congela[i] = prog(i, pl.fora[i]);
        const pr = out ? congela[i] : Math.min(prog(i, t), voltas);
        const lado = clamp(faixa[i] + Math.sin(t * 0.7 + fase[i][0]) * 0.15, -0.85, 0.85);
        let [x, z] = ponto(pr, lado);
        let y = rb, alfa = 1;
        if (out) {
          const u = t - pl.fora[i];
          if (i === vice) { alfa = 1; }
          else { const [cx, cz] = ponto(pr, -2.2); x = lerp(x, cx, suave(u / 0.8)); z = lerp(z, cz, suave(u / 0.8)); y = rb + Math.sin(clamp(u / 0.8, 0, 1) * Math.PI) * 1.6; alfa = clamp(1 - (u - 0.6) / 1, 0, 1); }
          if (alfa <= 0) continue;
        } else vivos.push({ i, pr });
        itens.push({ i, x, y, z, alfa, out });
      }
      itens.sort((a, b) => b.z - a.z);
      for (const it of itens) { const [sx, sy, s] = cam.p(it.x, 0, it.z); sombra(ctx, sx, sy, rb * s, rb * s * 0.45, 0.3 * it.alfa); }
      for (const it of itens) { const [sx, sy, s] = cam.p(it.x, it.y, it.z); esfera(ctx, sx, sy, rb * s, it.i, it.alfa, it.out && it.i !== vice); it.sx = sx; it.sy = sy; it.s = s; M.pos[it.i] = [sx, sy]; }
      vivos.sort((a, b) => b.pr - a.pr);
      const lideres = new Set(vivos.slice(0, 5).map((v) => v.i));
      const usados = [];
      for (const it of [...itens].reverse()) {
        if (it.out) { if (it.alfa > 0.2 && it.i !== vice && vivos.length <= L) rotulo(ctx, `${p.names[it.i]} · FORA`, it.sx, it.sy - rb * it.s - 14, H * 0.03, { fundo: p.acento, alfa: it.alfa }); continue; }
        if (vivos.length <= L || lideres.has(it.i)) rotuloLivre(ctx, usados, p.names[it.i], it.sx, it.sy - rb * it.s - H * 0.03, H * 0.03);
      }
      // placar lateral
      const lx = W * 0.01, ly = H * 0.03, lw = W * 0.18;
      ctx.fillStyle = 'rgba(10,12,14,.75)'; rr(ctx, lx, ly, lw, H * 0.055 * 6, 12); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.max(12, H * 0.02)}px ${FONTE}`; ctx.fillText(voltas > 1 ? `Volta ${Math.min(voltas, Math.floor(Math.max(0, vivos[0] ? vivos[0].pr : 0)) + 1)} de ${voltas}` : 'Posições', lx + 14, ly + H * 0.03);
      vivos.slice(0, 5).forEach((v, k) => {
        const yy = ly + H * 0.055 * (k + 1.5);
        ctx.fillStyle = cor(v.i, 55); ctx.beginPath(); ctx.arc(lx + 22, yy, H * 0.011, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; textoAjustado(ctx, `${k + 1}. ${p.names[v.i]}`, lw - 46, Math.max(12, H * 0.03), 700);
        ctx.fillText(`${k + 1}. ${p.names[v.i]}`, lx + 38, yy);
      });
    },
  };
  return M;
}

// =====================================================================
// MODELO 5: ROLETA
// =====================================================================
function roleta(p, rv) {
  const N = p.names.length, D = p.dur, ord = p.order;
  const nvR = Math.min(p.nv || 1, N);
  const L = Math.min(N, Math.max(LEGIVEL.roleta, nvR + 2));
  const vencedores = new Set(ord.slice(N - nvR));
  const fora = new Float64Array(N).fill(Infinity);
  const nIntro = Math.max(0, N - L);
  const introFim = nIntro ? Math.min(5, D * 0.3) : 0;
  for (let k = 0; k < nIntro; k++) fora[ord[k]] = 0.4 + (introFim - 0.4) * Math.pow((k + 1) / nIntro, 0.85);
  const S = Math.max(1, Math.min({ rapido: 1, medio: 2, longo: 3, emocao: 4 }[p.tempo] || 2, L - nvR));
  const ini = introFim + 0.5, durG = (D - ini) / S;
  const giros = [];
  let theta = ini * 0.6, cursor = nIntro;
  const angulos = (vivosIds) => { const n = vivosIds.length; const m = {}; vivosIds.forEach((id, k) => { m[id] = [k / n * TAU, (k + 1) / n * TAU]; }); return m; };
  const posOrd = new Int32Array(N); ord.forEach((id, k) => { posOrd[id] = k; });
  for (let k = 0; k < S; k++) {
    const vivos = [...Array(N).keys()].filter((i) => posOrd[i] >= cursor);
    const final = k === S - 1;
    const alvo = final ? ord[N - 1] : ord[cursor];
    const ang = angulos(vivos)[alvo];
    const largura = ang[1] - ang[0];
    const emocao = final && (p.tempo === 'emocao' || p.tempo === 'longo');
    const off = emocao ? -0.4 * largura : (rv() - 0.5) * 0.6 * largura;
    const centro = (ang[0] + ang[1]) / 2 + off;
    const t0 = ini + k * durG, t1 = t0 + durG * (final ? 1 : 0.8);
    const voltas = 3 + Math.round(durG / 4);
    let fim = -Math.PI / 2 - centro;
    while (fim < theta + voltas * TAU) fim += TAU;
    giros.push({ t0, t1, de: theta, ate: fim, alvo, final, emocao, largura });
    theta = fim;
    if (!final) { fora[alvo] = t1 + 0.1; cursor++; }
    else vivos.forEach((i) => { if (!vencedores.has(i)) fora[i] = D; });
  }
  const eventosRoleta = giros.filter((g) => g.emocao).map((g) => ({ t: g.t0 + 0.86 * (g.t1 - g.t0), tipo: 'quase' }));
  const anguloEm = (t) => {
    if (t < giros[0].t0) return t * 0.6;
    for (const g of giros) {
      if (t < g.t0) return g.de;
      if (t < g.t1) {
        const u = (t - g.t0) / (g.t1 - g.t0);
        if (g.emocao) {
          // passa do ponto, entra no vizinho e volta devagar
          const extra = g.largura * 0.55;
          if (u < 0.86) return g.de + (g.ate + extra - g.de) * (1 - Math.pow(1 - u / 0.86, 4));
          return g.ate + extra * (1 - suave((u - 0.86) / 0.14));
        }
        return g.de + (g.ate - g.de) * (1 - Math.pow(1 - u, 3.2));
      }
    }
    return giros[giros.length - 1].ate;
  };
  const M = { pos: {}, sons: [], eventos: eventosRoleta,
    fora, fim: D,
    desenha(ctx, W, H, t) {
      const R = Math.min(W * 0.42, H * 0.4), cx = W / 2, cy = H * 0.05 + R * 1.14;
      // pesos das fatias (encolhem ao sair)
      const pesos = []; let soma = 0;
      for (let i = 0; i < N; i++) { const w = fora[i] > t ? 1 : 1 - suave((t - fora[i]) / 0.5); if (w > 0.001) { pesos.push([i, w]); soma += w; } }
      const th = anguloEm(t);
      const ponteiro = (((-Math.PI / 2 - th) % TAU) + TAU) % TAU;
      let sob = -1;
      // espessura 3D
      ctx.fillStyle = '#0b0c0e'; ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.06, R * 1.06, R * 1.06, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2b2f35'; ctx.beginPath(); ctx.arc(cx, cy, R * 1.05, 0, TAU); ctx.fill();
      let a = 0;
      const vivosN = pesos.filter(([i]) => fora[i] > t).length;
      for (const [i, w] of pesos) {
        const da = (w / soma) * TAU;
        const a0 = th + a, a1 = th + a + da;
        if (ponteiro >= a && ponteiro < a + da) sob = i;
        const out = fora[i] <= t;
        const vence = t >= D && fora[i] > D;
        ctx.fillStyle = out ? '#3a3e44' : vence ? p.acento : cor(i, 46 + (i % 2) * 8);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
        if (vivosN <= 40 && da > 0.05) {
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(a0 + da / 2);
          M.pos[i] = [cx + Math.cos(a0 + da / 2) * R * 0.62, cy + Math.sin(a0 + da / 2) * R * 0.62];
          const px = textoAjustado(ctx, p.names[i], R * 0.68, Math.min(R * 0.1, R * da * 0.46));
          ctx.fillStyle = out ? 'rgba(255,255,255,.3)' : '#fff'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
          ctx.fillText(p.names[i], R * 0.93, px * 0.04);
          ctx.restore();
        }
        a += da;
      }
      if (sob !== M.ultSob) { M.ultSob = sob; M.sons.push(['tick', 0.5]); }
      const gb = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
      gb.addColorStop(0, 'rgba(255,255,255,.18)'); gb.addColorStop(0.6, 'rgba(255,255,255,0)'); gb.addColorStop(1, 'rgba(0,0,0,.25)');
      ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
      // pinos do aro
      for (let k = 0; k < 24; k++) { const aa = th + k * TAU / 24; ctx.fillStyle = '#d8dde3'; ctx.beginPath(); ctx.arc(cx + Math.cos(aa) * R * 1.025, cy + Math.sin(aa) * R * 1.025, R * 0.012, 0, TAU); ctx.fill(); }
      // centro
      ctx.fillStyle = '#16181b'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.16, 0, TAU); ctx.fill();
      ctx.strokeStyle = p.acento; ctx.lineWidth = R * 0.025; ctx.stroke();
      // ponteiro
      const py = cy - R * 1.08;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.moveTo(cx - R * 0.07 + 3, py - R * 0.06 + 5); ctx.lineTo(cx + R * 0.07 + 3, py - R * 0.06 + 5); ctx.lineTo(cx + 3, py + R * 0.12 + 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.acento; ctx.beginPath(); ctx.moveTo(cx - R * 0.07, py - R * 0.06); ctx.lineTo(cx + R * 0.07, py - R * 0.06); ctx.lineTo(cx, py + R * 0.12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      // aviso do giro
      const g = giros.find((g) => t >= g.t0 && t < g.t1 + 1.2);
      if (g) {
        const msg = g.final ? (nvR > 1 ? 'Giro final: o ponteiro marca o 1º lugar' : 'Giro final: quem o ponteiro marcar, ganha') : 'Quem o ponteiro marcar, sai';
        rotulo(ctx, msg, cx, Math.min(H * 0.97, cy + R * 1.15), Math.max(14, H * 0.03), { fundo: 'rgba(10,12,14,.7)' });
        if (!g.final && t >= g.t1) rotulo(ctx, `${p.names[g.alvo]} · FORA`, cx, cy, Math.max(18, H * 0.05), { fundo: p.acento });
      }
    },
  };
  return M;
}

const MOTORES = { octogono, apagao, plinko, corrida, roleta };
const INTRO = 3; // segundos de abertura com todos os nomes

// =====================================================================
// Palco: abertura, listas laterais, revelação (1 ou vários), som
// =====================================================================
export function criaPalco(canvas, { aoMudarRestam, aoRevelar, som = null, listas = true } = {}) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, motor = null, dados = null, t0 = 0, ultimoRestam = -1, revelado = false, confete = [];
  let modoEspera = true, rodando = true, tAnt = -1, fotoInicial = null, nuvem = null, somUlt = {}, rufou = false;
  const ajusta = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    fotoInicial = null; nuvem = null;
  };
  const ro = new ResizeObserver(ajusta); ro.observe(canvas); ajusta();

  const toca = (tipo, vol = 1, intervalo = 0.05) => {
    if (!som) return;
    const agora = performance.now() / 1000;
    if (somUlt[tipo] && agora - somUlt[tipo] < intervalo) return;
    somUlt[tipo] = agora; som.toca(tipo, vol);
  };

  // Geometria: palco central e listas nas laterais (telas largas)
  function geometria() {
    const topo = H * 0.1;
    const comListas = listas && W / H >= 1.3 && W >= 640;
    const lw = comListas ? Math.round(W * 0.16) : 0;
    return { comListas, lw, palco: [lw, topo, W - 2 * lw, H - topo - H * 0.015] };
  }

  function fundo(t) {
    const g = ctx.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, Math.max(W, H) * 0.75);
    g.addColorStop(0, '#22262b'); g.addColorStop(1, '#0c0d0f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.05;
    for (let k = 0; k < 3; k++) {
      const x = W * (0.2 + 0.3 * k) + Math.sin(t * 0.3 + k) * W * 0.05;
      const gl = ctx.createLinearGradient(x, 0, x, H); gl.addColorStop(0, '#fff'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.moveTo(x - W * 0.02, 0); ctx.lineTo(x + W * 0.02, 0); ctx.lineTo(x + W * 0.12, H); ctx.lineTo(x - W * 0.12, H); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Listas laterais ----------
  function listasLaterais(G, tm) {
    const N = dados.names.length;
    const y0 = G.palco[1], h = G.palco[3], lw = G.lw, pad = Math.max(8, lw * 0.06);
    const vivos = [], fora = [];
    for (let i = 0; i < N; i++) {
      if (tm < 0) { if (tm + INTRO > (i / N) * 0.9) vivos.push(i); }
      else if (motor.fora[i] > tm) vivos.push(i); else fora.push(i);
    }
    fora.sort((a, b) => motor.fora[b] - motor.fora[a]);
    const painel = (x, titulo, cor, lista, novo) => {
      ctx.fillStyle = 'rgba(255,255,255,.045)'; rr(ctx, x + 6, y0, lw - 12, h, 14); ctx.fill();
      let tp = Math.min(H * 0.032, 40);
      ctx.font = `800 ${tp}px ${FONTE}`;
      const lt = ctx.measureText(`${titulo} 000`).width;
      if (lt > lw - pad * 2 - 12) tp = Math.max(11, tp * (lw - pad * 2 - 12) / lt);
      ctx.font = `800 ${tp}px ${FONTE}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = cor; ctx.fillText(titulo, x + pad + 6, y0 + tp * 1.1);
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.textAlign = 'right'; ctx.fillText(String(lista.length), x + lw - pad - 6, y0 + tp * 1.1);
      const area = h - tp * 2.4, base = y0 + tp * 2.3;
      if (!lista.length) return;
      // tamanho e colunas que cabem
      let melhor = null;
      for (let c = 1; c <= 3; c++) {
        const linhas = Math.ceil(lista.length / c);
        let fs = Math.min(H * 0.04, area / linhas / 1.28);
        const larg = (lw - pad * 2 - 12) / c;
        ctx.font = `800 ${fs}px ${FONTE}`;
        const maior = Math.max(...lista.slice(0, 60).map((i) => ctx.measureText(dados.names[i]).width));
        if (maior > larg * 0.96) fs *= (larg * 0.96) / maior;
        if (!melhor || fs > melhor.fs) melhor = { c, fs, larg };
      }
      let { c, fs, larg } = melhor;
      let mostra = lista;
      if (fs < 10) { fs = 10; c = 1; larg = lw - pad * 2 - 12; mostra = lista.slice(0, Math.floor(area / (fs * 1.28)) - 1); }
      const linhas = Math.ceil(mostra.length / c);
      ctx.font = `800 ${fs}px ${FONTE}`; ctx.textAlign = 'left';
      mostra.forEach((i, k) => {
        const col = Math.floor(k / linhas), lin = k % linhas;
        const x1 = x + pad + 6 + col * larg, y1 = base + lin * fs * 1.28 + fs * 0.6;
        let a = 1;
        if (novo && tm >= 0) { const d = tm - motor.fora[i]; if (d < 0.6) { a = clamp(d / 0.25, 0, 1); ctx.fillStyle = `rgba(224,49,59,${0.35 * (1 - d / 0.6)})`; rr(ctx, x1 - 4, y1 - fs * 0.62, larg - 4, fs * 1.24, 6); ctx.fill(); } }
        ctx.globalAlpha = a; ctx.fillStyle = cor;
        ctx.fillText(dados.names[i], x1, y1);
        ctx.globalAlpha = 1;
      });
      if (mostra.length < lista.length) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillText(`+ ${lista.length - mostra.length}`, x + pad + 6, base + mostra.length * fs * 1.28 + fs * 0.6); }
    };
    painel(0, 'Participando', '#ffffff', vivos, false);
    painel(W - lw, 'Eliminados', '#ff5a64', fora, true);
  }

  // ---------- Abertura: todos os nomes, depois cada um vai para o seu lugar ----------
  function abertura(G, T) {
    const [px, py, pw, ph] = G.palco;
    const N = dados.names.length;
    if (!fotoInicial) {
      const off = document.createElement('canvas');
      off.width = Math.max(1, Math.round(pw * dpr)); off.height = Math.max(1, Math.round(ph * dpr));
      const oc = off.getContext('2d'); oc.setTransform(dpr, 0, 0, dpr, 0, 0);
      try { motor.desenha(oc, pw, ph, 0); } catch (e) { console.error(e); }
      fotoInicial = off;
    }
    if (!nuvem) {
      let best = null;
      for (let c = 1; c <= N; c++) { const r = Math.ceil(N / c), cw = pw / c, chh = ph / r; const sz = Math.min(cw / 5, chh); if (!best || sz > best.sz) best = { c, r, cw, chh, sz }; }
      ctx.font = `800 10px ${FONTE}`;
      const maior = Math.max(...dados.names.map((n) => ctx.measureText(n).width)) / 10;
      const fs = Math.min(best.chh * 0.55, (best.cw * 0.9) / maior, H * 0.09);
      nuvem = { ...best, fs, pos: dados.names.map((_, i) => [px + (i % best.c + 0.5) * best.cw, py + (Math.floor(i / best.c) + 0.5) * best.chh]) };
    }
    const u = suave((T - 1.7) / 1.25);
    if (T > 2.0) { ctx.globalAlpha = suave((T - 2.0) / 1.0); ctx.drawImage(fotoInicial, px, py, pw, ph); ctx.globalAlpha = 1; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < N; i++) {
      const ap = clamp((T - (i / N) * 0.9) / 0.25, 0, 1);
      if (ap <= 0) continue;
      const [x0, y0] = nuvem.pos[i];
      const alvo = motor.pos[i] ? [px + motor.pos[i][0], py + motor.pos[i][1]] : [px + pw / 2, py + ph / 2];
      const x = lerp(x0, alvo[0], u), y = lerp(y0, alvo[1], u);
      const fs = nuvem.fs * lerp(1, 0.55, u) * (1 + 0.04 * Math.sin(T * 6 + i));
      ctx.globalAlpha = ap * (1 - suave((T - 2.55) / 0.45));
      ctx.font = `800 ${fs}px ${FONTE}`;
      ctx.fillStyle = '#fff'; ctx.fillText(dados.names[i], x, y);
    }
    ctx.globalAlpha = 1;
  }

  function revelacao(T) {
    const N = dados.names.length, nv = Math.min(dados.nv || 1, N);
    const u = T - (INTRO + motor.fim + 0.7);
    if (u < 0) return;
    const vencedores = dados.order.slice(N - nv).reverse(); // 1º, 2º, ...
    if (!revelado) {
      revelado = true;
      const rv = mulberry(dados.seed + ':confete');
      confete = Array.from({ length: 180 }, () => ({ x: rv() * W, y: -rv() * H * 0.5, vy: 120 + rv() * 220, vx: (rv() - 0.5) * 80, r: rv() * TAU, vr: (rv() - 0.5) * 8, c: rv() < 0.35 ? dados.acento : rv() < 0.5 ? '#ffd166' : '#ffffff', s: 7 + rv() * 9 }));
      toca('fanfarra', 1, 1); toca('aplausos', 0.8, 1);
      aoRevelar && aoRevelar(vencedores);
    }
    const a = suave(u / 0.6);
    ctx.fillStyle = `rgba(8,9,11,${0.78 * a})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const titulo = dados.rotuloGanhador || (nv > 1 ? 'VENCEDORES' : 'GANHOU');
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = `800 ${Math.max(18, H * 0.045)}px ${FONTE}`;
    if (nv === 1) {
      ctx.fillText(titulo, W / 2, H * 0.3);
      const esc = 0.85 + 0.15 * saiCubica(u / 0.5);
      ctx.save(); ctx.translate(W / 2, H * 0.5); ctx.scale(esc, esc);
      const nome = dados.names[vencedores[0]];
      const px = textoAjustado(ctx, nome, W * 0.92, Math.min(H * 0.24, W * 0.16), 900);
      ctx.lineWidth = px * 0.08; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(nome, 0, 0);
      ctx.fillStyle = '#fff'; ctx.fillText(nome, 0, 0);
      ctx.restore();
      if (dados.premio) { ctx.fillStyle = dados.acento; const pp = textoAjustado(ctx, dados.premio, W * 0.85, Math.max(20, H * 0.06), 800); ctx.fillText(dados.premio, W / 2, H * 0.5 + Math.min(H * 0.24, W * 0.16) * 0.7 + pp); }
    } else {
      ctx.fillText(`${titulo}${dados.premio ? ` · ${dados.premio}` : ''}`, W / 2, H * 0.12);
      const area = H * 0.76, fs = Math.min(H * 0.13, (area / nv) * 0.72);
      vencedores.forEach((id, k) => {
        const ap = clamp((u - k * 0.25) / 0.4, 0, 1);
        ctx.globalAlpha = a * ap;
        const y = H * 0.2 + (k + 0.5) * (area / nv);
        ctx.fillStyle = k === 0 ? '#ffd166' : 'rgba(255,255,255,.7)';
        ctx.font = `900 ${fs * 0.75}px ${FONTE}`; ctx.textAlign = 'right'; ctx.fillText(`${k + 1}º`, W * 0.3, y);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; textoAjustado(ctx, dados.names[id], W * 0.6, fs, 900); ctx.fillText(dados.names[id], W * 0.33, y);
      });
    }
    ctx.globalAlpha = 1;
    const dt = 1 / 60;
    for (const c of confete) {
      c.y += c.vy * dt; c.x += c.vx * dt; c.r += c.vr * dt;
      if (c.y > H + 20) c.y = -20;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); ctx.restore();
    }
  }

  function seloTeste() {
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.25);
    ctx.font = `900 ${Math.min(W * 0.2, H * 0.3)}px ${FONTE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillText('TESTE', 0, 0);
    ctx.restore();
  }

  function espera(t) {
    const cx = W / 2, cy = H * 0.62, R = Math.min(W, H) * 0.22;
    ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const r2 = R * (1 + k * 0.35), rot = t * 0.15 * (k % 2 ? -1 : 1);
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) { const a = rot + j * TAU / 8 + Math.PI / 8; const x = cx + Math.cos(a) * r2, y = cy + Math.sin(a) * r2 * 0.45; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }

  function sons(T) {
    const pulo = tAnt < 0 || T - tAnt > 0.5 || T < tAnt;
    const tm = T - INTRO, tmAnt = tAnt - INTRO;
    if (!pulo) {
      if (tAnt < 0.05 && T >= 0.05) toca('aparece', 0.8, 1);
      if (tAnt < 1.7 && T >= 1.7) toca('voa', 0.9, 1);
      let saiu = 0;
      for (let i = 0; i < motor.fora.length; i++) if (motor.fora[i] > tmAnt && motor.fora[i] <= tm) saiu++;
      if (saiu) toca('sai', saiu > 3 ? 0.5 : 0.9, saiu > 3 ? 0.12 : 0.07);
      for (const e of motor.eventos || []) if (e.t > tmAnt && e.t <= tm) toca(e.tipo, 1, 0.3);
      for (const [tipo, v] of motor.sons) toca(tipo, v, tipo === 'tick' ? 0.035 : 0.06);
      const rev = motor.fim + 0.7;
      if (!rufou && motor.fim >= 8 && tm >= rev - 2.6 && tm < rev) { rufou = true; toca('rufar', 0.9, 3); }
    }
    motor.sons.length = 0;
    tAnt = T;
  }

  function quadro() {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const T = (performance.now() - t0) / 1000;
    fundo(T);
    if (modoEspera || !motor) { espera(T); return; }
    const G = geometria();
    const tm = T - INTRO;
    if (dados.teste) seloTeste();
    if (tm < 0) abertura(G, T);
    else {
      ctx.save(); ctx.translate(G.palco[0], G.palco[1]);
      ctx.beginPath(); ctx.rect(-G.lw, -G.palco[1], W, H); ctx.clip();
      try { motor.desenha(ctx, G.palco[2], G.palco[3], Math.min(tm, motor.fim + 0.6)); } catch (e) { console.error(e); }
      ctx.restore();
    }
    if (G.comListas) listasLaterais(G, tm);
    let n = 0; for (let i = 0; i < motor.fora.length; i++) if (motor.fora[i] > Math.max(tm, 0)) n++;
    if (n !== ultimoRestam) { ultimoRestam = n; aoMudarRestam && aoMudarRestam(n, dados.names.length); }
    sons(T);
    revelacao(T);
  }
  requestAnimationFrame(quadro);

  return {
    mostra(d, decorridoMs = 0) {
      dados = { acento: '#e0313b', nv: 1, ...d };
      const rv = mulberry(dados.seed + ':visual' + (dados.rodada || ''));
      motor = MOTORES[dados.modelo](dados, rv);
      t0 = performance.now() - decorridoMs;
      revelado = false; confete = []; ultimoRestam = -1; modoEspera = false; tAnt = -1; fotoInicial = null; nuvem = null; rufou = false;
    },
    espera() { modoEspera = true; motor = null; dados = null; t0 = performance.now(); },
    duracaoTotal() { return motor ? INTRO + motor.fim + 0.7 : 0; },
    defineSom(s) { som = s; },
    destroi() { rodando = false; ro.disconnect(); },
  };
}
export const DURACAO_ABERTURA = INTRO;
