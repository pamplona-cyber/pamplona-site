// Ponte do Tablekids Controller: liga o painel web ao Mac da família, que fala com o tablet.
// O Mac abre a conexão (nada entra na rede de casa). Aparelhos entram com código de uso único gerado no Mac.
// Aqui ficam hashes (da chave do Mac, dos códigos e das sessões) e, para quem ativou avisos, o endereço de
// notificação do aparelho. Nada do tablet é guardado.
import { DurableObject } from 'cloudflare:workers';
import { enviar, limparAssinatura, novasChaves } from './avisos.js';

const HASH_DO_MAC = '08cfc09cbd6b921e88436ff513246bdf9287b5046652b35746e27e760ffacfc4'; // sha256 de uma chave aleatória de 256 bits
const MIN = 60_000, DIA = 24 * 60 * MIN;
const VALE_CODIGO = 10 * MIN, VALE_SESSAO = 90 * DIA, MAX_ERROS = 8, MAX_CORPO = 8 << 20;

async function sha256(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const json = (dados, status = 200, extra = {}) => new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } });
const cookie = (v, idade) => ({ 'Set-Cookie': `tk_sessao=${v}; Path=/api/tablekids; HttpOnly; Secure; SameSite=Strict; Max-Age=${idade}` });

export class PonteTablekids extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.pedidos = new Map(); this.n = 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  mac() { return this.ctx.getWebSockets().filter((w) => w.readyState === 1).at(-1); }

  async fetch(req) {
    const url = new URL(req.url), rota = url.pathname.replace(/^\/api\/tablekids\//, '');
    if (rota === 'mac') return this.entraMac(req);
    // Só a própria página pode chamar, nunca outro site.
    const origem = req.headers.get('Origin'), sitio = req.headers.get('Sec-Fetch-Site');
    if ((origem && origem !== url.origin) || (sitio && !['same-origin', 'none'].includes(sitio)) || !['GET', 'POST'].includes(req.method)
      || (req.method === 'POST' && req.headers.get('X-Tablekids') !== '1')) return json({ erro: 'Acesso negado.' }, 403);
    if (Number(req.headers.get('Content-Length') || 0) > MAX_CORPO) return json({ erro: 'Arquivo grande demais.' }, 413);
    if (rota === 'entrar' && req.method === 'POST') return this.entrar(req);

    const token = /(?:^|;\s*)tk_sessao=([0-9a-f]{64})/.exec(req.headers.get('Cookie') || '')?.[1];
    const sessao = token && await sha256(token), sessoes = await this.sessoes();
    if (!sessao || !Object.hasOwn(sessoes, sessao)) return json({ erro: 'Entre com o código do Mac.', login: true }, 401);
    if (rota === 'sair' && req.method === 'POST') { await this.remover(sessao); return json({ ok: true }, 200, cookie('', 0)); }
    if (Date.now() - sessoes[sessao].visto > 60 * MIN) { sessoes[sessao].visto = Date.now(); await this.ctx.storage.put('sessoes', sessoes); }
    if (rota === 'avisos') return this.avisos(req, sessao, sessoes);
    if (rota === 'avisos/situacao' && req.method === 'POST') return this.situacao(req, sessao);
    if (rota === 'avisos/teste' && req.method === 'POST') return this.testarAviso(sessao, sessoes);
    return this.repassar(req, rota + url.search, sessao);
  }

  // ---- notificações: funcionam com o painel fechado ----
  async chaves() {
    let c = await this.ctx.storage.get('chavesAviso');
    if (!c) await this.ctx.storage.put('chavesAviso', c = await novasChaves());
    return c;
  }
  async avisos(req, sessao, sessoes) {
    if (req.method === 'POST') {
      let d; try { d = await req.json(); } catch { return json({ erro: 'Não entendi o pedido.' }, 400); }
      const a = d?.assinatura ? limparAssinatura(d.assinatura) : null;
      if (d?.assinatura && !a) return json({ erro: 'Este navegador usa um serviço de avisos que não conheço.' }, 400);
      sessoes = await this.sessoes(); if (!sessoes[sessao]) return json({ erro: 'Entre com o código do Mac.', login: true }, 401);
      if (a) { for (const s of Object.values(sessoes)) if (s.aviso?.endpoint === a.endpoint) delete s.aviso; sessoes[sessao].aviso = a; } else delete sessoes[sessao].aviso;
      await this.ctx.storage.put('sessoes', sessoes);
    }
    return json({ chave: (await this.chaves()).publica, ativo: !!sessoes[sessao].aviso });
  }
  // O aparelho conta por que não recebe avisos, para o Mac poder mostrar.
  async situacao(req, sessao) {
    let d; try { d = await req.json(); } catch { return json({ erro: 'Não entendi o pedido.' }, 400); }
    const nova = String(d?.situacao || '').slice(0, 120), s = await this.sessoes();
    if (s[sessao] && s[sessao].situacao !== nova) { s[sessao].situacao = nova; await this.ctx.storage.put('sessoes', s); }
    return json({ ok: true });
  }
  async testarAviso(sessao, sessoes) {
    if (!sessoes[sessao].aviso) return json({ erro: 'Ative os avisos neste aparelho.' }, 409);
    if (Date.now() - (this.ultimoTeste || 0) < 5000) return json({ erro: 'Espere alguns segundos e tente de novo.' }, 429);
    this.ultimoTeste = Date.now();
    const ok = await this.mandarAviso([sessao], { titulo: 'Avisos ativados', texto: 'É assim que o pedido de mais tempo vai chegar.' });
    return ok ? json({ ok: true }) : json({ erro: 'O aviso não foi aceito. Desative, ative de novo e repita o teste.' }, 502);
  }
  // Devolve quantos aparelhos aceitaram. Quem cancelou a permissão sai da lista.
  async mandarAviso(ids, dados) {
    const chaves = await this.chaves(), sessoes = await this.sessoes();
    const r = await Promise.all(ids.filter((id) => sessoes[id]?.aviso).map(async (id) => ({ id, para: sessoes[id].aviso.endpoint, status: await enviar(sessoes[id].aviso, dados, chaves) })));
    const mortos = r.filter((x) => x.status === 404 || x.status === 410);
    if (mortos.length) {
      const s = await this.sessoes();
      for (const x of mortos) if (s[x.id]?.aviso?.endpoint === x.para) delete s[x.id].aviso;
      await this.ctx.storage.put('sessoes', s);
    }
    return r.filter((x) => x.status >= 200 && x.status < 300).length;
  }
  // O Mac pode repetir o mesmo pedido (reabriu, a conexão caiu): cada um avisa uma vez só.
  async avisarPedido(m) {
    const em = Number(m.em); if (!(em > ((await this.ctx.storage.get('ultimoPedido')) || 0))) return;
    await this.ctx.storage.put('ultimoPedido', em);
    await this.mandarAviso(Object.keys(await this.sessoes()), { titulo: String(m.titulo).slice(0, 80), texto: String(m.texto).slice(0, 160) });
  }

  async entraMac(req) {
    const chave = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (req.headers.get('Upgrade') !== 'websocket' || await sha256(chave) !== HASH_DO_MAC) return new Response('Acesso negado', { status: 403 });
    for (const w of this.ctx.getWebSockets()) { try { w.close(4000, 'outro Mac entrou'); } catch {} }
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  // ---- entrada dos aparelhos ----
  async sessoes() {
    const s = (await this.ctx.storage.get('sessoes')) || {};
    for (const k of Object.keys(s)) if (Date.now() - s[k].visto > VALE_SESSAO) delete s[k];
    return s;
  }
  async entrar(req) {
    const convite = await this.ctx.storage.get('convite');
    if (!convite || convite.ate < Date.now()) return json({ erro: 'Não há código valendo. Gere um novo no painel do Mac, em Ajustes.' }, 403);
    let d; try { d = await req.json(); } catch { return json({ erro: 'Não entendi o pedido.' }, 400); }
    const codigo = String(d?.codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (await sha256(codigo) !== convite.hash) {
      if (++convite.erros >= MAX_ERROS) { await this.ctx.storage.delete('convite'); return json({ erro: 'Muitas tentativas. Gere um novo código no Mac.' }, 429); }
      await this.ctx.storage.put('convite', convite);
      return json({ erro: 'Código errado. Confira no painel do Mac.' }, 403);
    }
    const token = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const s = await this.sessoes();
    s[await sha256(token)] = { nome: String(d.nome || 'Aparelho').trim().slice(0, 30) || 'Aparelho', criado: Date.now(), visto: Date.now() };
    await this.ctx.storage.put('sessoes', s); await this.ctx.storage.delete('convite');
    return json({ ok: true }, 200, cookie(token, 365 * 24 * 3600));
  }
  async remover(id) {
    const s = await this.sessoes(); delete s[id]; await this.ctx.storage.put('sessoes', s);
    for (const [n, p] of this.pedidos) if (p.sessao === id) this.encerra(n, true); // corta também a tela ao vivo
  }

  // ---- repasse ao Mac ----
  async repassar(req, caminho, sessao) {
    const corpo = req.method === 'POST' ? await req.text() : undefined;
    if (corpo && corpo.length > MAX_CORPO) return json({ erro: 'Arquivo grande demais.' }, 413);
    const mac = this.mac(); if (!mac) return json({ erro: 'Mac não encontrado. Confira se ele está ligado e com o Tablekids aberto.', semMac: true }, 503);
    const id = this.n = (this.n + 1) % 0xffffffff;
    return new Promise((resolve) => {
      const p = { sessao, resolve, fluxo: null };
      p.prazo = setTimeout(() => { if (this.pedidos.has(id) && !p.fluxo) { this.encerra(id, true); resolve(json({ erro: 'O Mac demorou para responder. Tente de novo.' }, 504)); } }, 40_000);
      this.pedidos.set(id, p);
      try { mac.send(JSON.stringify({ id, m: req.method, c: caminho, corpo })); }
      catch { this.encerra(id); resolve(json({ erro: 'A conexão com o Mac caiu. Tente de novo.' }, 503)); }
    });
  }
  encerra(id, avisa) {
    const p = this.pedidos.get(id); if (!p) return;
    this.pedidos.delete(id); clearTimeout(p.prazo);
    try { p.fluxo?.close(); } catch {}
    if (avisa) try { this.mac()?.send(JSON.stringify({ cancela: id })); } catch {}
  }

  async webSocketMessage(ws, dados) {
    if (typeof dados !== 'string') { // pedaço de resposta: 4 bytes de id + conteúdo
      const id = new DataView(dados).getUint32(0), p = this.pedidos.get(id); if (!p?.fluxo) return;
      if (p.fluxo.desiredSize < -(4 << 20)) return this.encerra(id, true); // aparelho lento demais
      try { p.fluxo.enqueue(new Uint8Array(dados, 4)); } catch { this.encerra(id, true); }
      return;
    }
    let m; try { m = JSON.parse(dados); } catch { return; }
    if (m.ctl) return ws.send(JSON.stringify({ ctl: m.ctl, dados: await this.controle(m) }));
    const p = this.pedidos.get(m.id); if (!p) return;
    if (m.fim) return this.encerra(m.id);
    clearTimeout(p.prazo);
    const corpo = new ReadableStream({ start: (c) => { p.fluxo = c; }, cancel: () => { p.fluxo = null; this.encerra(m.id, true); } }, new ByteLengthQueuingStrategy({ highWaterMark: 1 << 20 }));
    p.resolve(new Response(corpo, { status: m.status, headers: { 'Content-Type': m.tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }));
  }
  // Pedidos do painel no Mac: gerar código, listar e remover aparelhos.
  async controle(m) {
    if (m.acao === 'convite') await this.ctx.storage.put('convite', { hash: String(m.hash), ate: Date.now() + VALE_CODIGO, erros: 0 });
    if (m.acao === 'remover') await this.remover(String(m.alvo));
    if (m.acao === 'avisar') await this.avisarPedido(m);
    return Object.entries(await this.sessoes()).map(([id, { aviso, ...s }]) => ({ id, ...s, avisos: !!aviso }));
  }
  caiu(ws) {
    if (this.mac() && this.mac() !== ws) return;
    for (const [id, p] of this.pedidos) { if (!p.fluxo) p.resolve(json({ erro: 'A conexão com o Mac caiu. Tente de novo.' }, 503)); this.encerra(id); }
  }
  webSocketClose(ws, codigo) { try { ws.close(codigo === 1005 || codigo === 1006 ? 1000 : codigo, 'fim'); } catch {} this.caiu(ws); }
  webSocketError(ws) { this.caiu(ws); }
}
