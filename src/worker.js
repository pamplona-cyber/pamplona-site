// Worker do pamplona.ia.br
// - Serve os arquivos estáticos de /public (site, sorteador e outros apps)
// - /api/sala/<CÓDIGO>: canal em tempo real entre o controle do sorteio e os telões
//   (um Durable Object por sala; guarda só o último estado da tela, que inclui
//   os NOMES de exibição, por no máximo 24 horas).
import { DurableObject } from 'cloudflare:workers';

import { video } from './video.js';

export { PonteTablekids } from './ponte.js';

const DIA = 24 * 60 * 60 * 1000;

async function sha256(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export class Sala extends DurableObject {
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Esperado WebSocket', { status: 426 });
    const url = new URL(req.url);
    const papel = url.searchParams.get('papel') === 'controle' ? 'controle' : 'telao';
    if (papel === 'controle') {
      const chave = url.searchParams.get('chave') || '';
      if (chave.length < 16) return new Response('Chave inválida', { status: 403 });
      const h = await sha256(chave);
      const guardado = await this.ctx.storage.get('chaveHash');
      if (guardado && guardado !== h) return new Response('Sala em uso por outro controle', { status: 403 });
      if (!guardado) await this.ctx.storage.put('chaveHash', h);
    }
    const par = new WebSocketPair();
    const [cliente, servidor] = Object.values(par);
    this.ctx.acceptWebSocket(servidor, [papel]);
    await this.ctx.storage.setAlarm(Date.now() + DIA);
    if (papel === 'telao') {
      const ult = await this.ctx.storage.get('ultimo');
      if (ult) servidor.send(this.atualiza(ult));
    }
    this.contagem();
    return new Response(null, { status: 101, webSocket: cliente });
  }

  // Ao reenviar um sorteio em andamento, soma o tempo que passou desde que chegou
  atualiza(ult) {
    try {
      const m = JSON.parse(ult.msg);
      if (m.estado?.modo === 'sorteio') m.decorrido = (m.decorrido || 0) + (Date.now() - ult.em);
      return JSON.stringify(m);
    } catch { return ult.msg; }
  }

  async webSocketMessage(ws, dados) {
    if (typeof dados !== 'string' || dados.length > 1_500_000) return;
    const [papel] = this.ctx.getTags(ws);
    let m; try { m = JSON.parse(dados); } catch { return; }
    if (papel === 'controle') {
      if (m.tipo !== 'estado') return;
      await this.ctx.storage.put('ultimo', { msg: dados, em: Date.now() });
      for (const t of this.ctx.getWebSockets('telao')) { try { t.send(dados); } catch {} }
    } else if (m.tipo === 'ola') {
      const ult = await this.ctx.storage.get('ultimo');
      if (ult) ws.send(this.atualiza(ult));
    }
  }

  async webSocketClose(ws, code) {
    try { ws.close(code, 'fim'); } catch {}
    this.contagem(ws);
  }
  async webSocketError(ws) { this.contagem(ws); }

  contagem(saindo) {
    const n = this.ctx.getWebSockets('telao').filter((w) => w !== saindo && w.readyState === 1).length;
    const msg = JSON.stringify({ tipo: 'contagem', telas: n });
    for (const c of this.ctx.getWebSockets('controle')) { try { c.send(msg); } catch {} }
  }

  async alarm() {
    for (const w of this.ctx.getWebSockets()) { try { w.close(1000, 'sala expirou'); } catch {} }
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // A confirmação é feita a cada download, sem salvar dados do visitante.
    const pacote = 'Queima-de-Arquivos-Mac-0.1.0.zip';
    if (url.pathname === '/queima-de-arquivos/' + pacote) {
      if (req.method !== 'POST' || req.headers.get('Origin') !== url.origin ||
          req.headers.get('X-Queima-Ciencia') !== 'v0.1.0') {
        return Response.redirect(new URL('/queima-de-arquivos/', url), 303);
      }
      const arquivo = await env.ASSETS.fetch(new Request(url.origin + url.pathname));
      if (!arquivo.ok) return arquivo;
      return new Response(arquivo.body, { headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="' + pacote + '"',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store'
      } });
    }
    const m = url.pathname.match(/^\/api\/sala\/([A-Z0-9]{4,12})$/);
    if (m) return env.SALA.get(env.SALA.idFromName(m[1])).fetch(req);
    if (url.pathname.startsWith('/api/tablekids/')) return env.PONTE.get(env.PONTE.idFromName('casa')).fetch(req);
    const v = url.pathname.match(/^\/api\/video\/(comercial|comercial-vertical)\.mp4$/);
    if (v) return video(req, env, v[1]);
    if (url.pathname.startsWith('/api/')) return new Response('Não encontrado', { status: 404 });
    return env.ASSETS.fetch(req);
  },
};
