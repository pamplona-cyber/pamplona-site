// Notificações Web Push (RFC 8030, 8188, 8291 e 8292) só com a WebCrypto do próprio Worker.
// O conteúdo sai daqui cifrado para o aparelho: Apple, Google e Mozilla só entregam.
const txt = new TextEncoder();
export const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const junta = (...p) => { const r = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; };
const P256 = { name: 'ECDH', namedCurve: 'P-256' }, ASSINA = { name: 'ECDSA', namedCurve: 'P-256' };

// O site só envia para os serviços de notificação dos navegadores, nunca para um endereço qualquer.
const SERVICOS = /^([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
export function limparAssinatura(a) {
  try {
    const u = new URL(a.endpoint), p256dh = String(a.keys.p256dh), auth = String(a.keys.auth);
    if (u.protocol !== 'https:' || u.port || u.username || !SERVICOS.test(u.hostname) || u.href.length > 1000) return null;
    const p = deB64(p256dh);
    return p.length === 65 && p[0] === 4 && deB64(auth).length === 16 ? { endpoint: u.href, p256dh, auth } : null;
  } catch { return null; }
}

export async function novasChaves() {
  const par = await crypto.subtle.generateKey(ASSINA, true, ['sign', 'verify']);
  return { publica: b64(await crypto.subtle.exportKey('raw', par.publicKey)), privada: await crypto.subtle.exportKey('jwk', par.privateKey) };
}

async function derivar(sal, material, info, n) {
  const k = await crypto.subtle.importKey('raw', material, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, k, n * 8));
}
// "fixos" existe só para o teste com o exemplo da norma.
export async function cifrar(texto, { p256dh, auth }, fixos = {}) {
  const deles = deB64(p256dh), sal = fixos.sal || crypto.getRandomValues(new Uint8Array(16));
  const par = fixos.par || await crypto.subtle.generateKey(P256, true, ['deriveBits']);
  const minha = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', deles, P256, false, []) }, par.privateKey, 256));
  const ikm = await derivar(deB64(auth), comum, junta(txt.encode('WebPush: info\0'), deles, minha), 32);
  const chave = await crypto.subtle.importKey('raw', await derivar(sal, ikm, txt.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await derivar(sal, ikm, txt.encode('Content-Encoding: nonce\0'), 12);
  const corpo = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, junta(txt.encode(texto), [2])));
  return junta(sal, [0, 0, 16, 0, 65], minha, corpo);
}

export async function credencial(endpoint, chaves, agora = Date.now()) {
  const parte = (o) => b64(txt.encode(JSON.stringify(o)));
  const base = parte({ typ: 'JWT', alg: 'ES256' }) + '.' + parte({ aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: 'https://pamplona.ia.br' });
  const k = await crypto.subtle.importKey('jwk', chaves.privada, ASSINA, false, ['sign']);
  return `vapid t=${base}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, txt.encode(base)))}, k=${chaves.publica}`;
}

// Devolve o status do serviço de notificação; 0 se ele não respondeu.
export async function enviar(assinatura, dados, chaves) {
  try {
    const r = await fetch(assinatura.endpoint, {
      method: 'POST', body: await cifrar(JSON.stringify(dados), assinatura), redirect: 'manual', signal: AbortSignal.timeout(7000),
      headers: { Authorization: await credencial(assinatura.endpoint, chaves), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '1800', Urgency: 'high', Topic: 'tablekids' },
    });
    if (!r.ok) console.log('aviso recusado', r.status, (await r.text()).slice(0, 200)); else await r.body?.cancel();
    return r.status;
  } catch (e) { console.log('aviso não saiu', e.name); return 0; }
}
