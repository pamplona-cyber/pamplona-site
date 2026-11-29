// Efeitos sonoros gerados na hora pela Web Audio API: sem arquivos, funcionam offline.
// O navegador só libera o áudio depois de um clique: chame destrava() num clique.

export function criaSom() {
  let ctx = null, mestre = null, volume = 0.8, ligado = true, ruidoBuf = null;
  try { const v = parseFloat(localStorage.getItem('sorteio-volume')); if (Number.isFinite(v)) volume = v; } catch {}

  function inicia() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    mestre = ctx.createGain(); mestre.gain.value = volume;
    const comp = ctx.createDynamicsCompressor();
    mestre.connect(comp); comp.connect(ctx.destination);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  const env = (g, t, a, dur, pico) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  function osc(tipo, f0, f1, dur, pico, quando = 0) {
    const t = ctx.currentTime + quando, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, Math.min(0.01, dur / 4), dur, pico); o.connect(g); g.connect(mestre); o.start(t); o.stop(t + dur + 0.05);
  }
  function ruido(dur, pico, filtro = 'bandpass', f0 = 1000, f1 = f0, q = 1, quando = 0, ataque = 0.01) {
    const t = ctx.currentTime + quando, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruidoBuf; f.type = filtro; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, ataque, dur, pico); s.connect(f); f.connect(g); g.connect(mestre);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  const SONS = {
    tick: (v) => osc('triangle', 2200, 1500, 0.03, 0.12 * v),
    bump: (v) => { osc('sine', 170, 70, 0.09, 0.35 * v); ruido(0.03, 0.08 * v, 'highpass', 2500); },
    sai: (v) => { ruido(0.32, 0.25 * v, 'bandpass', 500, 2600, 1.2, 0, 0.05); osc('sine', 700, 160, 0.16, 0.12 * v, 0.12); },
    quase: (v) => { osc('sawtooth', 220, 200, 0.25, 0.08 * v); osc('sine', 330, 290, 0.35, 0.18 * v); osc('sine', 290, 520, 0.3, 0.18 * v, 0.4); ruido(0.35, 0.12 * v, 'bandpass', 2400, 600, 1, 0.38, 0.05); },
    aparece: (v) => { [880, 1175, 1568, 2093].forEach((f, k) => osc('sine', f, f, 0.35, 0.08 * v, k * 0.07)); },
    voa: (v) => ruido(0.9, 0.3 * v, 'bandpass', 300, 3500, 0.8, 0, 0.25),
    rufar: (v) => {
      const dur = 2.5; let t = 0, k = 0;
      while (t < dur) { const vel = 0.11 - 0.07 * (t / dur); ruido(0.06, (0.06 + 0.2 * (t / dur)) * v, 'bandpass', 1800, 1500, 0.9, t, 0.003); t += vel; k++; }
      osc('sine', 90, 60, 0.4, 0.4 * v, dur);
    },
    fanfarra: (v) => {
      const notas = [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.38]];
      notas.forEach(([f, q]) => { osc('sawtooth', f, f, 0.22, 0.07 * v, q); osc('square', f / 2, f / 2, 0.22, 0.03 * v, q); });
      [523, 659, 784, 1047].forEach((f) => { osc('sawtooth', f, f, 1.4, 0.05 * v, 0.55); osc('sine', f * 2, f * 2, 1.4, 0.03 * v, 0.55); });
    },
    aplausos: (v) => { for (let k = 0; k < 90; k++) { const q = Math.random() * 2.8; ruido(0.04 + Math.random() * 0.05, (0.05 + Math.random() * 0.08) * v * (1 - q / 3.2), 'bandpass', 1200 + Math.random() * 2500, 1500, 1.5, 0.1 + q, 0.002); } },
  };

  return {
    destrava() { const c = inicia(); if (c && c.state === 'suspended') c.resume(); return !!c; },
    toca(tipo, v = 1) {
      if (!ligado || !ctx || ctx.state !== 'running' || !SONS[tipo]) return;
      try { SONS[tipo](Math.max(0, Math.min(1.5, v))); } catch (e) { /* som nunca pode travar o sorteio */ }
    },
    volume(v) { if (v == null) return volume; volume = v; if (mestre) mestre.gain.value = v; try { localStorage.setItem('sorteio-volume', String(v)); } catch {} },
    liga(b) { if (b == null) return ligado; ligado = b; },
    ativo() { return !!ctx && ctx.state === 'running' && ligado; },
  };
}
