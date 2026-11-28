// Canal entre o controle e o(s) telão(ões).
// - Mesmo computador: BroadcastChannel (funciona offline).
// - Outro aparelho: WebSocket para /api/sala/<código> (Cloudflare Worker).

export function canalLocal(aoReceber) {
  if (!('BroadcastChannel' in window)) return { envia() {}, fecha() {} };
  const bc = new BroadcastChannel('pamplona-sorteio');
  bc.onmessage = (e) => aoReceber(e.data);
  return { envia: (m) => bc.postMessage(m), fecha: () => bc.close() };
}

export function canalRemoto({ sala, papel, chave = '', aoReceber, aoStatus }) {
  let ws = null, fechado = false, tentativa = 0, fila = [];
  const url = () => {
    const base = location.origin.replace(/^http/, 'ws');
    return `${base}/api/sala/${encodeURIComponent(sala)}?papel=${papel}${chave ? `&chave=${encodeURIComponent(chave)}` : ''}`;
  };
  const conecta = () => {
    if (fechado) return;
    aoStatus && aoStatus('conectando');
    try { ws = new WebSocket(url()); } catch (e) { return agenda(); }
    ws.onopen = () => {
      tentativa = 0; aoStatus && aoStatus('conectado');
      fila.splice(0).forEach((m) => ws.send(m));
    };
    ws.onmessage = (e) => { try { aoReceber(JSON.parse(e.data)); } catch {} };
    ws.onclose = () => { aoStatus && aoStatus('desconectado'); agenda(); };
    ws.onerror = () => {};
  };
  const agenda = () => { if (fechado) return; tentativa++; setTimeout(conecta, Math.min(8000, 500 * 2 ** Math.min(tentativa, 4))); };
  conecta();
  return {
    envia(m) {
      const s = JSON.stringify(m);
      if (ws && ws.readyState === 1) ws.send(s); else { fila = [s]; }
    },
    fecha() { fechado = true; ws && ws.close(); },
  };
}

export function codigoSala() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = new Uint8Array(6); crypto.getRandomValues(b);
  return Array.from(b, (x) => abc[x % abc.length]).join('');
}
export function chaveControle() {
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
