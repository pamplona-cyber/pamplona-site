// Entrega os vídeos do Tablekids por trechos (HTTP 206). Os arquivos estáticos respondem sempre inteiros,
// e o Safari do iPhone se recusa a tocar vídeo sem resposta por trechos.
export async function video(req, env, nome) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const arq = await env.ASSETS.fetch(new Request(new URL('/tablekids/' + nome + '.mp4', req.url)));
  if (!arq.ok) return new Response('Não encontrado', { status: 404 });
  const dados = await arq.arrayBuffer(), total = dados.byteLength;
  const h = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=3600' };
  const responde = (status, corpo, extra) => new Response(req.method === 'HEAD' ? null : corpo, { status, headers: { ...h, ...extra } });
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range') || '');
  if (!m || (!m[1] && !m[2])) return responde(200, dados, { 'Content-Length': String(total) });
  const ini = m[1] ? +m[1] : Math.max(0, total - +m[2]);
  const fim = m[1] && m[2] ? Math.min(+m[2], total - 1) : total - 1;
  if (ini >= total || ini > fim) return new Response(null, { status: 416, headers: { ...h, 'Content-Range': 'bytes */' + total } });
  return responde(206, dados.slice(ini, fim + 1), { 'Content-Length': String(fim - ini + 1), 'Content-Range': `bytes ${ini}-${fim}/${total}` });
}
