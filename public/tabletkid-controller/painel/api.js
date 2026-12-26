// Ações reais do painel. A versão de demonstração do designer está em api-simulada.js.
// No Mac fala com serve.py; no site (meta tk-base), com a ponte, que exige entrada por código.
const BASE = document.querySelector('meta[name=tk-base]')?.content || '/api/';
export const local = BASE === '/api/', podeInstalar = local;
let ultimo, fluxo;
async function pedir(caminho, corpo) {
  let r;
  try {
    r = await fetch(BASE + caminho, corpo === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json','X-Tablekids':'1'}, body:JSON.stringify(corpo)});
  } catch { throw Object.assign(new Error('Mac não encontrado. Confira se o painel está aberto no Mac.'), {semMac:true}); }
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(dados.erro || 'Algo deu errado. Tente de novo.'), {login:dados.login === true, semMac:r.status === 503 || (!local && r.status === 504)});
  return dados;
}
// O que foi visto por último fica neste aparelho: sem o Mac, o painel ainda abre e mostra como estava.
const GUARDA = 'tablekids-ultimo:';
const guardar = (k, v) => { try { localStorage.setItem(GUARDA + k, JSON.stringify(v)); } catch {} return v; };
const guardado = k => { try { return JSON.parse(localStorage.getItem(GUARDA + k)); } catch { return null; } };
async function ver(caminho) {
  try { return guardar(caminho, await pedir(caminho)); }
  catch (erro) { const v = erro.semMac && guardado(caminho); if (v) return v; throw erro; }
}
const json = async url => (await fetch(url)).json();
export async function obterTablet() {
  try {
    const config = ultimo?.config || await json('../tablet/dados/config.json');
    const t = guardar('tablet', await pedir('tablet'));
    ultimo = {...t, config:{...config, nome:t.crianca}};
  } catch (erro) {
    if (erro.login) throw erro;
    if (!ultimo) { const t = guardado('tablet'); if (!t || !erro.semMac) throw erro; ultimo = {...t, config:{nome:t.crianca}}; }
    ultimo = {...ultimo, macEncontrado:false, conexao:'desconectado'};
  }
  return ultimo;
}
export const listarApps = async () => comIcones(await ver('apps'));
const comIcones = apps => apps.map(a => ({...a, icone:BASE + a.icone.slice(5)}));
export const mudarVisibilidade = (id, visivel) => pedir('visibilidade', {id, visivel:Boolean(visivel)}).then(comIcones);
export const reordenarApps = ids => pedir('ordem', {ids}).then(comIcones);
export const salvarCategorias = alteracoes => pedir('categorias', {alteracoes}).then(comIcones);
export const desinstalarApp = id => pedir('desinstalar', {id}).then(comIcones);
export const usarTelaDaCrianca = ativa => pedir('casa', {ativa});
export function instalarApk(file, progresso = () => {}) {
  if (!file || !/\.apk$/i.test(file.name) || !file.size) return Promise.reject(new Error('Escolha um arquivo APK. XAPK e APKS não funcionam aqui.'));
  return new Promise((ok, falha) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api/instalar'); x.setRequestHeader('X-Tablekids', '1'); x.responseType = 'json';
    x.upload.onprogress = e => progresso(Math.round(e.loaded / e.total * 60));
    x.upload.onload = () => progresso(70);
    x.onload = () => x.status === 200 ? (progresso(100), ok(x.response)) : falha(new Error(x.response?.erro || 'A instalação falhou.'));
    x.onerror = () => falha(new Error('Mac não encontrado. Confira se o painel está aberto no Mac.'));
    x.send(file);
  });
}
// Meus jogos entra quando o primeiro jogo da família virar app.
export const listarJogos = async () => [];
export const testarJogo = async () => { throw new Error('Este jogo não foi encontrado.'); };
export const enviarJogo = testarJogo;
export async function listarTemas() {
  return Promise.all((await json('dados/temas.json')).map(async t => ({...t, dados:await json('../tablet/temas/' + encodeURIComponent(t.id) + '/tema.json')})));
}
export const obterVisual = () => ver('visual');
export const salvarVisual = (visual, imagens, ordem) => pedir('visual', {visual, imagens, ordem});
export const imagemVisual = (qual, versao) => BASE + 'visual/imagem?n=' + qual + '&v=' + versao;
export const enviarComando = (comando, detalhes = {}) => pedir('comando', {comando, ...detalhes});
export const urlCaptura = () => BASE + 'captura?' + Date.now();
export const entrar = (codigo, nome) => pedir('entrar', {codigo, nome});
export const sair = () => pedir('sair', {}).finally(() => { for (const k of Object.keys(localStorage)) if (k.startsWith(GUARDA)) localStorage.removeItem(k); });
export const verAvisos = () => local ? null : pedir('avisos');
export const gravarAvisos = assinatura => pedir('avisos', {assinatura});
export const contarAvisos = situacao => pedir('avisos/situacao', {situacao});
export const testarAvisos = () => pedir('avisos/teste', {});
export const verPonte = () => local ? pedir('ponte') : null;
export const ligarPonte = ligada => pedir('ponte', {ligada});
export const convidarAparelho = () => pedir('ponte/convite', {});
export const removerAparelho = id => pedir('ponte/remover', {id});
export const abrirNoTablet = d => pedir('abrir', d);
export const buscarLoja = q => pedir('loja/buscar', {q});
export const instalarDaLoja = (id, nome) => pedir('loja/instalar', {id, nome});
export const estadoDaLoja = () => pedir('loja/estado');
export const buscarImagens = q => pedir('imagens/buscar', {q});
export const baixarImagem = async id => (await pedir('imagens/baixar', {id})).imagem;
export const usarWifi = () => pedir('wifi', {});
export const classificarRede = d => pedir('rede', d);
export const buscarTablet = () => pedir('buscar', {});
export const desconectarTablet = () => pedir('desconectar', {});
export const mexerFila = d => pedir('fila', d);
export const atualizarApp = () => pedir('atualizar-app', {});
export const salvarSenha = d => pedir('senha', d);
export const verTempo = () => ver('tempo');
export const salvarTempo = d => pedir('tempo', d);
export const tempoAcao = (acao, minutos = 0) => pedir('tempo/acao', {acao, minutos});
export async function capturarTela() {
  const r = await fetch(BASE + 'captura');
  if (!r.ok) throw new Error((await r.json()).erro);
  return r.blob();
}

// ---- Tela ao vivo: H.264 do scrcpy, decodificado pelo navegador ----
export const iniciarEspelho = () => pedir('espelho/iniciar', {});
export async function pararEspelho() { fluxo?.abort(); fluxo = null; return pedir('espelho/parar', {}).catch(() => ({ativo:false})); }
// O tablet não avisa que os quadros já vêm em ordem, e o navegador segura os últimos à espera.
// Liga o aviso (bitstream_restriction, sem reordenação) no fim do cabeçalho SPS.
function semEspera(sps) {
  const bits = [...sps].map(b => b.toString(2).padStart(8, '0')).join('').replace(/10*$/, '');
  if (!bits.endsWith('0')) return sps;
  let b = bits.slice(0, -1) + '1' + '111' + '000010001'.repeat(2) + '1' + '010' + '1';
  b = b.padEnd(Math.ceil(b.length / 8) * 8, '0');
  return Uint8Array.from(b.match(/.{8}/g), x => parseInt(x, 2));
}
export async function montarEspelho(alvo, aoCair) {
  fluxo?.abort(); const este = fluxo = new AbortController();
  if (!('VideoDecoder' in window)) { // sem decodificador (ex.: iPhone por http): fotos em sequência
    const img = new Image(); alvo.replaceChildren(img);
    while (!este.signal.aborted) {
      try { const u = URL.createObjectURL(await capturarTela()); img.src = u; await img.decode(); URL.revokeObjectURL(u); } catch (e) { if (!este.signal.aborted) aoCair(e.message); return; }
    }
    return;
  }
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'); alvo.replaceChildren();
  let decod, config = '', cabeca = [], temChave = false, tempo = 0, resto = new Uint8Array(0), parado;
  const novo = () => new VideoDecoder({
    output(q) { if (!canvas.isConnected && !este.signal.aborted) alvo.replaceChildren(canvas); if (canvas.width !== q.displayWidth || canvas.height !== q.displayHeight) { canvas.width = q.displayWidth; canvas.height = q.displayHeight; alvo.dispatchEvent(new CustomEvent('tamanho', {bubbles:true, detail:{w:q.displayWidth, h:q.displayHeight}})); } ctx.drawImage(q, 0, 0); q.close(); },
    error(e) { console.error(e); temChave = false; config = ''; }
  });
  const junta = partes => { const r = new Uint8Array(partes.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of partes) { r.set(p, i); i += p.length; } return r; };
  const nal = n => { // n inclui o código inicial 00 00 00 01
    const i = n[2] === 1 ? 3 : 4, tipo = n[i] & 31;
    if (tipo === 7) { const c = 'avc1.' + [...n.slice(i + 1, i + 4)].map(b => b.toString(16).padStart(2, '0')).join(''), marca = c + n.join(); cabeca = [semEspera(n)]; if (marca !== config || decod?.state !== 'configured') { config = marca; if (decod && decod.state !== 'closed') decod.close(); decod = novo(); decod.configure({codec:c, optimizeForLatency:true}); temChave = false; } }
    else if (tipo === 8) cabeca.push(n);
    else if (tipo === 5 || tipo === 1) {
      if (!decod || decod.state !== 'configured' || (tipo === 1 && !temChave)) return;
      if (tipo === 5) temChave = true;
      decod.decode(new EncodedVideoChunk({type:tipo === 5 ? 'key' : 'delta', timestamp:tempo += 41666, data:tipo === 5 ? junta([...cabeca, n]) : n}));
    }
  };
  const separa = fim => {
    let ini = -1, i = 0; const b = resto;
    for (; i + 3 < b.length; i++) if (!b[i] && !b[i + 1] && !b[i + 2] && b[i + 3] === 1) { if (ini >= 0) nal(b.slice(ini, i)); ini = i; i += 3; }
    if (ini < 0) return;
    if (fim) { nal(b.slice(ini)); resto = new Uint8Array(0); } else resto = b.slice(ini);
  };
  try {
    const r = await fetch(BASE + 'espelho/video', {signal:este.signal});
    if (!r.ok) throw new Error((await r.json()).erro);
    const leitor = r.body.getReader();
    for (;;) {
      const {done, value} = await leitor.read(); if (done) break;
      clearTimeout(parado); resto = junta([resto, value]); separa(false);
      parado = setTimeout(() => separa(true), 60); // tela parada: mostra o último quadro
    }
    throw new Error('A transmissão terminou.');
  } catch (e) { if (!este.signal.aborted) aoCair(e.message); }
  finally { clearTimeout(parado); if (decod && decod.state !== 'closed') decod.close(); }
}
