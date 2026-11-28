import { hashLista, novaSemente, ordemDoSorteio, aplicaFiltro, descreveFiltro, MODELOS, TEMPOS, escolhaInteligente, mulberry } from './core.js';
import { lerArquivo, tabelaDeTexto, processa } from './importar.js';
import { criaPalco } from './palco.js';
import { canalLocal, canalRemoto, codigoSala, chaveControle } from './sync.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHAVE = 'pamplona-sorteio-v1';
const agoraISO = () => new Date().toISOString();
const dataBR = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

// ---------------- Estado ----------------
const novoEstado = () => ({
  versao: 1,
  evento: { nome: '', logo: '', acento: '#e0313b' },
  tabelas: [], // tabelas brutas: ficam só na memória (não vão para o armazenamento)
  arquivos: [],
  entradas: [], filtros: {}, temIdade: false, duplicatas: [], removidos: [],
  congelada: null,
  sorteios: [novoSorteio(1)],
  sala: null,
});
function novoSorteio(n) {
  return { id: `S${n}`, premio: '', marca: '', marcaLogo: '', modelo: 'auto', tempo: 'auto', filtro: { todos: true }, resultados: [] };
}
let E = carrega();
function carrega() {
  try { const s = JSON.parse(localStorage.getItem(CHAVE)); if (s && s.versao === 1) return { ...novoEstado(), ...s, tabelas: [] }; } catch {}
  return novoEstado();
}
function salva() {
  const { tabelas, ...resto } = E;
  try { localStorage.setItem(CHAVE, JSON.stringify(resto)); }
  catch { aviso('Não consegui salvar neste navegador (memória cheia?). Baixe uma cópia do evento.', true); }
}
const lista = () => { const fora = new Set(E.removidos); return E.entradas.filter((e) => !fora.has(e.id)); };
const porId = () => Object.fromEntries(E.entradas.map((e) => [e.id, e]));

// ---------------- Telão (canais) ----------------
let estadoTelao = null, inicioEm = 0;
const local = canalLocal((m) => { if (m?.tipo === 'ola') enviaTelao(); });
let remoto = null;
function conectaSala() {
  if (!E.sala) return;
  remoto && remoto.fecha();
  remoto = canalRemoto({
    sala: E.sala.codigo, papel: 'controle', chave: E.sala.chave,
    aoReceber(m) { if (m?.tipo === 'contagem') { E.sala.telas = m.telas; desenhaSala(); } },
    aoStatus(s) { E.sala.status = s; desenhaSala(); },
  });
  enviaTelao();
}
function enviaTelao() {
  if (!estadoTelao) estadoTelao = estadoEspera();
  const msg = { tipo: 'estado', estado: estadoTelao, decorrido: estadoTelao.modo === 'sorteio' ? Date.now() - inicioEm : 0 };
  local.envia(msg);
  remoto && remoto.envia(msg);
}
function estadoEspera() {
  const prox = E.sorteios.findIndex((s) => !vencedorConfirmado(s));
  const s = E.sorteios[prox];
  return {
    modo: 'espera', evento: eventoTelao(),
    titulo: E.evento.nome || 'Sorteio',
    sub: s ? `Próximo: sorteio ${prox + 1} de ${E.sorteios.length}${s.premio ? ` · ${s.premio}` : ''}` : 'Obrigado!',
  };
}
const eventoTelao = () => ({ nome: E.evento.nome, logo: E.evento.logo, acento: E.evento.acento });

// ---------------- Prévia ----------------
const previa = criaPalco($('previa'), {
  aoMudarRestam(n, total) { $('previaRestam').hidden = !(n > 1 && total > 1); $('previaRestam').textContent = `Restam ${n}`; },
  aoRevelar() { $('previaRestam').hidden = true; revelado = true; desenhaAoVivo(); },
});
let revelado = true;

// ---------------- Mensagens ----------------
function aviso(txt, erro = false) {
  const m = $('msgImport'); m.hidden = !txt; m.textContent = txt || ''; m.classList.toggle('erro', erro);
}
function desenhaStatus() {
  const s = [];
  s.push(`<span>${E.congelada ? `<b class="ok">●</b> ${E.congelada.total} na lista congelada` : `${lista().length} participantes`}</span>`);
  const n = E.sala?.telas;
  s.push(`<span>${E.sala ? `Telão remoto: ${n ? `${n} conectado${n > 1 ? 's' : ''}` : 'aguardando'}` : 'Telão: só nesta máquina'}</span>`);
  $('status').innerHTML = s.join('');
}

// ---------------- 1. Evento ----------------
$('evNome').addEventListener('input', (e) => { E.evento.nome = e.target.value; salva(); estadoTelao = null; enviaTelao(); });
$('evCor').addEventListener('input', (e) => { E.evento.acento = e.target.value; salva(); estadoTelao = null; enviaTelao(); });
$('evLogo').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  E.evento.logo = await reduzImagem(f, 900); salva(); desenhaEvento(); estadoTelao = null; enviaTelao();
  e.target.value = '';
});
$('evLogoTira').addEventListener('click', () => { E.evento.logo = ''; salva(); desenhaEvento(); estadoTelao = null; enviaTelao(); });
function desenhaEvento() {
  $('evNome').value = E.evento.nome; $('evCor').value = E.evento.acento || '#e0313b';
  $('evLogoPrev').hidden = !E.evento.logo; $('evLogoTira').hidden = !E.evento.logo;
  if (E.evento.logo) $('evLogoPrev').src = E.evento.logo;
}
function reduzImagem(arquivo, max) {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); ok(c.toDataURL('image/png'));
    };
    img.onerror = erro; img.src = URL.createObjectURL(arquivo);
  });
}
$('btnExporta').addEventListener('click', () => baixa(`evento-${slug(E.evento.nome)}.json`, JSON.stringify({ ...E, tabelas: undefined, sala: null }, null, 1)));
$('arqEvento').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { const s = JSON.parse(await f.text()); if (s.versao !== 1) throw 0; E = { ...novoEstado(), ...s, tabelas: [], sala: null }; salva(); tudo(); }
  catch { alert('Arquivo de evento inválido.'); }
  e.target.value = '';
});
let confirmaNovo = 0;
$('btnNovo').addEventListener('click', (e) => {
  if (Date.now() - confirmaNovo > 4000) { confirmaNovo = Date.now(); e.target.textContent = 'Toque de novo para apagar tudo'; setTimeout(() => { e.target.textContent = 'Começar evento novo'; }, 4000); return; }
  E = novoEstado(); salva(); estadoTelao = null; tudo(); enviaTelao();
});
const slug = (s) => (s || 'sorteio').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sorteio';
function baixa(nome, conteudo, tipo = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// ---------------- 2. Participantes ----------------
const soltar = $('soltar');
soltar.addEventListener('click', () => $('arqs').click());
soltar.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('arqs').click(); } });
soltar.addEventListener('dragover', (e) => { e.preventDefault(); soltar.classList.add('ativo'); });
soltar.addEventListener('dragleave', () => soltar.classList.remove('ativo'));
soltar.addEventListener('drop', (e) => { e.preventDefault(); soltar.classList.remove('ativo'); importa([...e.dataTransfer.files]); });
$('arqs').addEventListener('change', (e) => { importa([...e.target.files]); e.target.value = ''; });
$('btnColar').addEventListener('click', () => {
  const t = $('colarTexto').value.trim(); if (!t) return;
  E.tabelas.push(tabelaDeTexto(t)); $('colarTexto').value = ''; reprocessa();
});
async function importa(arquivos) {
  aviso('');
  for (const f of arquivos) {
    try { const t = await lerArquivo(f); if (!t.linhas.length) throw new Error(`"${f.name}" não tem linhas com nomes.`); E.tabelas.push(t); }
    catch (err) { aviso(err.message || String(err), true); }
  }
  reprocessa();
}
function reprocessa() {
  if (E.congelada) return;
  const r = processa(E.tabelas);
  E.entradas = r.entradas; E.filtros = r.filtros; E.temIdade = r.temIdade; E.duplicatas = r.duplicatas;
  E.arquivos = E.tabelas.map((t) => ({ nome: t.nome, linhas: t.linhas.length }));
  // Mesmo nº de ingresso = mesma pessoa: mantém só o primeiro. O resto fica para você decidir.
  E.removidos = r.duplicatas.filter((g) => g.mesmoIngresso).flatMap((g) => g.ids.slice(1));
  E.sorteios.forEach((s) => { s.filtro = { todos: true }; });
  salva(); desenhaPart(); desenhaSorteios(); desenhaStatus();
}
function desenhaPart() {
  const travado = !!E.congelada;
  $('partEditavel').hidden = travado;
  const semTabelas = !E.tabelas.length && E.arquivos.length && !travado;
  $('listaArqs').innerHTML = E.arquivos.map((a, i) => `<li><span><b>${esc(a.nome)}</b> · ${a.linhas} linhas</span>${E.tabelas.length ? `<button class="btn pequeno" data-tira="${i}" type="button">Tirar</button>` : ''}</li>`).join('')
    + (semTabelas ? '<li>Para editar a lista, importe as planilhas de novo (os arquivos originais não ficam salvos).</li>' : '');
  const L = lista();
  const cols = Object.keys(E.filtros);
  $('resumoPart').innerHTML = E.entradas.length ? `
    <div class="resumo"><span class="grande">${L.length}</span><span>participantes${E.removidos.length ? ` · ${E.removidos.length} fora por duplicata` : ''}</span></div>
    <div class="colunas">${cols.length || E.temIdade ? `Informações para filtrar: ${cols.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}${E.temIdade ? '<span class="chip">Idade</span>' : ''}` : 'A planilha só traz nomes: o filtro "Quem participa" fica travado em Todos.'}</div>` : '';
  // Duplicatas
  const P = porId();
  const fora = new Set(E.removidos);
  $('dups').innerHTML = E.duplicatas.length && !travado ? `<div class="dups"><h3>Possíveis duplicatas (${E.duplicatas.length})</h3><p class="dica">Desmarque quem não deve concorrer. O mesmo nº de ingresso já vem com só o primeiro marcado.</p>
    ${E.duplicatas.map((g) => `<div class="grupo"><div class="motivo">${esc(g.motivos.join(', '))}</div>${g.ids.map((id) => `<label><input type="checkbox" data-dup="${id}" ${fora.has(id) ? '' : 'checked'}> ${esc(P[id]?.nomeCompleto)}${P[id]?.ingresso ? ` · ingresso ${esc(P[id].ingresso)}` : ''} <span class="dica" style="margin:0">(${esc(P[id]?.origem)})</span></label>`).join('')}</div>`).join('')}
    <div class="acoes"><button class="btn pequeno" id="btnSoPrimeiro" type="button">Manter só o primeiro de cada grupo</button></div></div>` : '';
  // Congelar
  const feitos = E.sorteios.some((s) => s.resultados.length);
  $('acoesCongela').innerHTML = travado
    ? `<div class="congelada"><b>Lista congelada</b> em ${dataBR(E.congelada.em)} com ${E.congelada.total} participantes.<br>Impressão digital (SHA-256): <span class="hash">${E.congelada.hash}</span>${feitos ? '' : '<div class="acoes"><button class="btn pequeno" id="btnDescongela" type="button">Descongelar para editar</button></div>'}</div>`
    : L.length ? `<button class="btn primario" id="btnCongela" type="button">Congelar lista (${L.length})</button><span class="dica" style="align-self:center;margin:0">Depois de congelada, a lista não muda. É ela que garante a auditoria.</span>` : '';
}
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset.tira != null) { E.tabelas.splice(+t.dataset.tira, 1); reprocessa(); }
  if (t.id === 'btnSoPrimeiro') { E.removidos = E.duplicatas.flatMap((g) => g.ids.slice(1)); salva(); desenhaPart(); desenhaSorteios(); desenhaStatus(); }
  if (t.id === 'btnCongela') {
    const L = lista();
    E.congelada = { hash: hashLista(L), em: agoraISO(), total: L.length };
    salva(); tudo(); estadoTelao = null; enviaTelao();
  }
  if (t.id === 'btnDescongela') { E.congelada = null; salva(); tudo(); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.dup) {
    const s = new Set(E.removidos); t.checked ? s.delete(t.dataset.dup) : s.add(t.dataset.dup);
    E.removidos = [...s]; salva(); desenhaPart(); desenhaSorteios(); desenhaStatus();
  }
});

// ---------------- 3. Sorteios ----------------
$('qtdSorteios').addEventListener('change', (e) => {
  const n = clampN(parseInt(e.target.value, 10) || 1, 1, 30);
  if (n === E.sorteios.length) { e.target.value = n; return; }
  while (E.sorteios.length < n) E.sorteios.push(novoSorteio(proxId()));
  while (E.sorteios.length > n && !E.sorteios[E.sorteios.length - 1].resultados.length) E.sorteios.pop();
  e.target.value = E.sorteios.length; salva(); desenhaSorteios(); desenhaAoVivo();
});
const clampN = (x, a, b) => Math.max(a, Math.min(b, x));
const proxId = () => Math.max(0, ...E.sorteios.map((s) => parseInt(s.id.slice(1), 10))) + 1;
const opcoes = (obj, sel, auto) => `<option value="auto" ${sel === 'auto' ? 'selected' : ''}>${auto}</option>` + Object.entries(obj).map(([k, v]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${typeof v === 'string' ? v : `${v.nome} (${v.s < 60 ? `${v.s}s` : '1min'})`}</option>`).join('');
function desenhaSorteios() {
  $('qtdSorteios').value = E.sorteios.length;
  const focoId = document.activeElement?.closest?.('#listaSorteios') ? document.activeElement.id : null;
  const L = lista();
  const cols = Object.entries(E.filtros);
  $('listaSorteios').innerHTML = E.sorteios.map((s, i) => {
    const feito = s.resultados.length > 0;
    const f = s.filtro || { todos: true };
    const temFiltro = cols.length || E.temIdade;
    const n = aplicaFiltro(L, f).length;
    const conta = (col, v) => L.filter((e) => String(e.attrs?.[col] ?? '') === v).length;
    return `<div class="cartao" data-s="${i}">
      <h3>Sorteio ${i + 1}<small>${feito ? 'já sorteado: configurações travadas' : ''}</small></h3>
      <div class="campos3">
        <div><label for="pr${i}">Prêmio</label><input type="text" id="pr${i}" data-campo="premio" value="${esc(s.premio)}" placeholder="Ex.: Kimono Cornerman" ${feito ? 'disabled' : ''}></div>
        <div><label for="ma${i}">Marca (quem oferece)</label><input type="text" id="ma${i}" data-campo="marca" value="${esc(s.marca)}" placeholder="Opcional" ${feito ? 'disabled' : ''}></div>
        <div><label for="mo${i}">Modelo da animação</label><select id="mo${i}" data-campo="modelo" ${feito ? 'disabled' : ''}>${opcoes(MODELOS, s.modelo, 'Escolha inteligente')}</select></div>
        <div><label for="te${i}">Tempo</label><select id="te${i}" data-campo="tempo" ${feito ? 'disabled' : ''}>${opcoes(TEMPOS, s.tempo, 'Escolha inteligente')}</select></div>
      </div>
      <div class="acoes" style="margin-top:10px">${s.marcaLogo ? `<img src="${esc(s.marcaLogo)}" alt="Logo da marca" style="max-height:36px;background:#1a1c1f;padding:3px 6px;border-radius:6px">` : ''}
        <label class="btn pequeno" for="ml${i}">${s.marcaLogo ? 'Trocar logo da marca' : 'Logo da marca (opcional)'}</label><input type="file" id="ml${i}" data-logo-marca="${i}" accept="image/*" hidden ${feito ? 'disabled' : ''}>
        ${s.marcaLogo && !feito ? `<button class="btn pequeno" data-tira-marca="${i}" type="button">Remover logo</button>` : ''}</div>
      <div class="quem"><b>Quem participa</b>
        ${!temFiltro ? '<label class="op"><input type="checkbox" checked disabled> Todos</label> <span class="trava">A lista não tem outras informações além do nome, então todos participam.</span>' : `
        <label class="op"><input type="checkbox" data-todos="${i}" ${f.todos ? 'checked' : ''} ${feito ? 'disabled' : ''}> Todos</label>
        ${f.todos ? '' : cols.map(([col, vals]) => `<fieldset><legend>${esc(col)}</legend><div class="ops">${vals.map((v) => `<label class="op"><input type="checkbox" data-cat="${i}" data-col="${esc(col)}" value="${esc(v)}" ${(f.cat?.[col] || []).includes(v) ? 'checked' : ''} ${feito ? 'disabled' : ''}> Só ${esc(v || '(em branco)')} <span class="dica" style="margin:0">${conta(col, v)}</span></label>`).join('')}</div></fieldset>`).join('')
        + (E.temIdade ? `<fieldset><legend>Idade</legend><div class="idade">de <input type="number" min="0" max="120" data-idade="${i}" data-lim="min" value="${f.idade?.min ?? ''}" aria-label="Idade mínima" ${feito ? 'disabled' : ''}> até <input type="number" min="0" max="120" data-idade="${i}" data-lim="max" value="${f.idade?.max ?? ''}" aria-label="Idade máxima" ${feito ? 'disabled' : ''}> anos</div></fieldset>` : '')}`}
        <div class="conta ${n ? '' : 'zero'}">${n} participa${n === 1 ? '' : 'm'}${f.todos ? '' : ` · ${esc(descreveFiltro(f))}`}</div>
      </div></div>`;
  }).join('');
  if (focoId && document.getElementById(focoId)) document.getElementById(focoId).focus();
}
$('listaSorteios').addEventListener('input', (e) => {
  const t = e.target, i = +t.closest('[data-s]')?.dataset.s;
  if (t.dataset.campo && (t.dataset.campo === 'premio' || t.dataset.campo === 'marca')) { E.sorteios[i][t.dataset.campo] = t.value; salva(); desenhaAoVivo(); estadoTelao = estadoTelao?.modo === 'espera' ? null : estadoTelao; if (!estadoTelao) enviaTelao(); }
});
$('listaSorteios').addEventListener('change', async (e) => {
  const t = e.target, i = +t.closest('[data-s]')?.dataset.s;
  const s = E.sorteios[i]; if (!s) return;
  if (t.dataset.campo === 'premio' || t.dataset.campo === 'marca') return; // já salvo no "input"
  if (t.dataset.campo === 'modelo' || t.dataset.campo === 'tempo') s[t.dataset.campo] = t.value;
  if (t.dataset.todos != null) s.filtro = t.checked ? { todos: true } : { todos: false, cat: {}, idade: {} };
  if (t.dataset.cat != null) {
    const col = t.dataset.col; s.filtro.cat ||= {};
    const set = new Set(s.filtro.cat[col] || []); t.checked ? set.add(t.value) : set.delete(t.value);
    s.filtro.cat[col] = [...set];
  }
  if (t.dataset.idade != null) { s.filtro.idade ||= {}; s.filtro.idade[t.dataset.lim] = t.value === '' ? null : +t.value; }
  if (t.dataset.logoMarca != null && t.files[0]) { s.marcaLogo = await reduzImagem(t.files[0], 500); }
  salva(); desenhaSorteios(); desenhaAoVivo();
});
$('listaSorteios').addEventListener('click', (e) => {
  const i = e.target.dataset.tiraMarca; if (i == null) return;
  E.sorteios[+i].marcaLogo = ''; salva(); desenhaSorteios();
});

// ---------------- 4. Telão ----------------
$('btnTelaoLocal').addEventListener('click', () => {
  const w = window.open('telao.html', 'telao-pamplona', 'popup,width=1280,height=720');
  if (!w) alert('O navegador bloqueou a janela. Permita pop-ups para este site ou abra /sorteio/telao.html em outra aba.');
  setTimeout(enviaTelao, 1200);
});
$('btnSala').addEventListener('click', () => {
  if (E.sala && !confirm('Criar um código novo? O telão conectado com o código atual vai parar de receber.')) return;
  E.sala = { codigo: codigoSala(), chave: chaveControle(), telas: 0 }; salva(); conectaSala(); desenhaSala();
});
function desenhaSala() {
  const el = $('infoSala');
  if (!E.sala) { el.hidden = true; desenhaStatus(); return; }
  const link = `${location.origin}${location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/')}telao#sala=${E.sala.codigo}`;
  el.hidden = false;
  el.innerHTML = `<div class="sala"><span class="dica" style="margin:0">Código do telão</span><span class="codigo">${esc(E.sala.codigo)}</span>
    <span class="link">No outro aparelho, abra <b>${esc(location.host)}/sorteio/telao</b> e digite o código, ou use o link direto:<br><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></span>
    <span class="dica" style="margin:0">${E.sala.status === 'conectado' ? `Servidor conectado · ${E.sala.telas || 0} telão(ões) assistindo` : E.sala.status === 'desconectado' ? 'Sem conexão com o servidor, tentando de novo…' : 'Conectando…'}</span>
    <div class="acoes" style="margin-top:4px"><button class="btn pequeno" id="btnCopia" type="button">Copiar link</button><button class="btn pequeno" id="btnFechaSala" type="button">Encerrar código</button></div></div>`;
  desenhaStatus();
}
document.addEventListener('click', async (e) => {
  if (e.target.id === 'btnCopia') {
    const link = e.target.closest('.sala').querySelector('a').href;
    try { await navigator.clipboard.writeText(link); e.target.textContent = 'Link copiado'; } catch { e.target.textContent = 'Copie o link acima'; }
  }
  if (e.target.id === 'btnFechaSala') { remoto && remoto.fecha(); remoto = null; E.sala = null; salva(); desenhaSala(); }
});
$('linksDemo').innerHTML = Object.entries(MODELOS).map(([k, v]) => `<a class="btn pequeno" href="telao.html?demo=${k}&n=40&tempo=medio" target="_blank" rel="noopener">${v}</a>`).join('') + '<span class="dica" style="margin:0;align-self:center">Na demonstração, Espaço ou Enter recomeça.</span>';

// ---------------- 5. Ao vivo ----------------
const vencedorConfirmado = (s) => s.resultados.some((r) => r.confirmado);
let atual = null; // índice do sorteio na tela
function sorteia(i) {
  if (!E.congelada) { alert('Congele a lista de participantes antes de sortear.'); return; }
  const s = E.sorteios[i];
  const excluidos = s.resultados.filter((r) => r.ausente).map((r) => r.ganhador);
  const L = lista();
  const eleg = aplicaFiltro(L, s.filtro, excluidos);
  if (!eleg.length) { alert('Ninguém participa deste sorteio com esse filtro.'); return; }
  const semente = novaSemente();
  const tentativa = s.resultados.length + 1;
  const chave = `${s.id}#${tentativa}`;
  const ids = eleg.map((e) => e.id).sort();
  const ordem = ordemDoSorteio(ids, semente, E.congelada.hash, chave);
  const usados = E.sorteios.flatMap((x) => x.resultados.map((r) => r.modelo));
  const auto = escolhaInteligente(i, E.sorteios.length, ids.length, usados, mulberry(semente + ':auto'));
  const modelo = s.modelo === 'auto' ? auto.modelo : s.modelo;
  const tempo = s.tempo === 'auto' ? auto.tempo : s.tempo;
  const r = { tentativa, chave, semente, em: agoraISO(), elegiveis: ids.length, filtro: descreveFiltro(s.filtro), excluidos, modelo, tempo, ganhador: ordem[ordem.length - 1], ausente: false, confirmado: false };
  s.resultados.push(r); salva();
  const P = porId();
  const pos = Object.fromEntries(ids.map((id, k) => [id, k]));
  estadoTelao = {
    modo: 'sorteio', evento: eventoTelao(),
    sorteio: { rotulo: `Sorteio ${i + 1} de ${E.sorteios.length}`, premio: s.premio, marca: s.marca, marcaLogo: s.marcaLogo },
    palco: { names: ids.map((id) => P[id].nome), order: ordem.map((id) => pos[id]), seed: semente, modelo, tempo, dur: TEMPOS[tempo].s },
  };
  inicioEm = Date.now(); atual = i; revelado = false;
  // Libera os botões mesmo se a prévia estiver pausada (aba em segundo plano)
  setTimeout(() => { if (atual === i && !revelado) { revelado = true; desenhaAoVivo(); } }, (TEMPOS[tempo].s + 1) * 1000);
  enviaTelao();
  previa.mostra({ ...estadoTelao.palco, acento: E.evento.acento, premio: s.premio }, 0);
  desenhaAoVivo(); desenhaSorteios();
  $('secAoVivo').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function voltaEspera() {
  atual = null; estadoTelao = estadoEspera(); enviaTelao(); previa.espera(); $('previaRestam').hidden = true; desenhaAoVivo();
}
function desenhaAoVivo() {
  const P = porId();
  if (!E.congelada) { $('painelAoVivo').innerHTML = '<p class="dica">Congele a lista de participantes (passo 2) para liberar os sorteios.</p>'; return; }
  $('painelAoVivo').innerHTML = E.sorteios.map((s, i) => {
    const ult = s.resultados[s.resultados.length - 1];
    const emCurso = atual === i && !revelado;
    const aus = s.resultados.filter((r) => r.ausente);
    const mostraGanhador = ult && !ult.ausente && (atual !== i || revelado);
    const nome = ult ? P[ult.ganhador] : null;
    return `<div class="item-sorteio ${atual === i ? 'atual' : ''}">
      <div class="topo"><b>${i + 1}. ${esc(s.premio || 'Prêmio sem nome')}</b><span class="meta">${s.marca ? `${esc(s.marca)} · ` : ''}${esc(s.modelo === 'auto' ? 'Escolha inteligente' : MODELOS[s.modelo])} · ${esc(s.tempo === 'auto' ? 'tempo inteligente' : TEMPOS[s.tempo].nome)}</span></div>
      ${aus.length ? `<div class="ausentes">Ausentes: ${aus.map((r) => esc(P[r.ganhador]?.nome)).join(', ')}</div>` : ''}
      ${emCurso ? '<div class="meta">Sorteando no telão…</div>' : ''}
      ${mostraGanhador ? `<div class="ganhador"><div class="det">${ult.confirmado ? 'Ganhador(a) confirmado(a)' : 'Ganhador(a)'}</div><div class="nome">${esc(nome?.nome)}</div>
        <div class="det">${esc(nome?.nomeCompleto)}${nome?.ingresso ? ` · ingresso ${esc(nome.ingresso)}` : ''}${nome?.tel4 ? ` · tel. final ${esc(nome.tel4)}` : ''}</div>
        <div class="det">Semente ${esc(ult.semente)} · ${esc(MODELOS[ult.modelo])}, ${esc(TEMPOS[ult.tempo].nome)} · ${ult.elegiveis} concorrendo</div></div>
        ${ult.confirmado ? '' : `<div class="confirma"><button class="btn primario pequeno" data-confirma="${i}" type="button">Confirmar ganhador</button><button class="btn pequeno" data-ausente="${i}" type="button">Ausente: sortear de novo</button></div>`}` : ''}
      ${!emCurso && (!ult || ult.ausente) ? `<div><button class="btn ${ult ? '' : 'primario'}" data-sorteia="${i}" type="button">${ult ? 'Sortear de novo' : 'Sortear'}</button></div>` : ''}
      ${ult?.confirmado ? '' : ''}
    </div>`;
  }).join('') + `<div class="acoes"><button class="btn pequeno" id="btnEspera" type="button">Telão: tela de espera</button></div>`;
}
$('painelAoVivo').addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset.sorteia != null) sorteia(+t.dataset.sorteia);
  if (t.dataset.ausente != null) {
    const s = E.sorteios[+t.dataset.ausente]; s.resultados[s.resultados.length - 1].ausente = true; salva(); sorteia(+t.dataset.ausente);
  }
  if (t.dataset.confirma != null) {
    const s = E.sorteios[+t.dataset.confirma]; s.resultados[s.resultados.length - 1].confirmado = true; salva(); desenhaAoVivo();
  }
  if (t.id === 'btnEspera') voltaEspera();
});

// ---------------- 6. Relatório ----------------
function auditoria() {
  return {
    formato: 'pamplona-sorteio-auditoria-v1',
    gerado_em: agoraISO(),
    evento: E.evento.nome,
    metodo: 'Ordem = Fisher-Yates sobre os ids elegíveis em ordem alfabética; cada número vem de SHA-256("semente|hashLista|chave|k") com amostragem por rejeição. O último da ordem é o ganhador.',
    lista: { hash: E.congelada?.hash, congelada_em: E.congelada?.em, total: E.congelada?.total, participantes: lista().map((e) => ({ id: e.id, nome: e.nome, attrs: e.attrs })) },
    sorteios: E.sorteios.map((s, i) => ({ numero: i + 1, id: s.id, premio: s.premio, marca: s.marca, filtro: s.filtro, tentativas: s.resultados.map((r) => ({ ...r, ganhador_nome: porId()[r.ganhador]?.nome })) })),
  };
}
$('btnAudit').addEventListener('click', () => {
  if (!E.congelada) { alert('Ainda não há lista congelada.'); return; }
  baixa(`auditoria-${slug(E.evento.nome)}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(auditoria(), null, 1));
});
$('btnRel').addEventListener('click', () => {
  const el = $('relatorio');
  if (!E.congelada) { el.hidden = false; el.innerHTML = '<p class="dica">Ainda não há lista congelada.</p>'; return; }
  const P = porId();
  el.hidden = false;
  el.innerHTML = `<div class="relatorio"><h3>${esc(E.evento.nome || 'Sorteio')}: relatório de auditoria</h3>
    <p>Gerado em ${dataBR(agoraISO())}. Lista congelada em ${dataBR(E.congelada.em)} com ${E.congelada.total} participantes.<br>Impressão digital da lista (SHA-256): <span class="hash">${E.congelada.hash}</span></p>
    <p>Como o ganhador é escolhido: para cada sorteio, uma semente aleatória de 128 bits é gerada no clique. Os ids elegíveis são embaralhados (Fisher-Yates) com números tirados de SHA-256("semente|impressão da lista|chave|k"). O último da ordem ganha. A animação só encena essa ordem. Refaça em ${esc(location.host)}/sorteio/verificar com o arquivo de auditoria.</p>
    ${E.sorteios.map((s, i) => `<h3>Sorteio ${i + 1}: ${esc(s.premio || 'sem nome')}</h3>${s.marca ? `<p>Oferecimento: ${esc(s.marca)}</p>` : ''}
      <div class="scroll"><table><thead><tr><th>Tentativa</th><th>Data e hora</th><th>Quem participa</th><th>Concorrendo</th><th>Semente</th><th>Ganhador(a)</th><th>Situação</th></tr></thead><tbody>
      ${s.resultados.map((r) => `<tr><td>${r.tentativa}</td><td>${dataBR(r.em)}</td><td>${esc(r.filtro)}${r.excluidos.length ? ` (sem ${r.excluidos.length} ausente${r.excluidos.length > 1 ? 's' : ''})` : ''}</td><td>${r.elegiveis}</td><td class="hash">${esc(r.semente)}</td><td>${esc(P[r.ganhador]?.nome)}${P[r.ganhador]?.ingresso ? `<br><small>ingresso ${esc(P[r.ganhador].ingresso)}</small>` : ''}</td><td>${r.ausente ? 'Ausente' : r.confirmado ? 'Confirmado' : 'Sorteado'}</td></tr>`).join('') || '<tr><td colspan="7">Ainda não sorteado</td></tr>'}
      </tbody></table></div>`).join('')}
    <details><summary>Lista congelada (${E.congelada.total})</summary><div class="scroll"><table><thead><tr><th>Id</th><th>Nome</th><th>Ingresso</th></tr></thead><tbody>${lista().map((e) => `<tr><td>${e.id}</td><td>${esc(e.nome)}</td><td>${esc(e.ingresso)}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="acoes"><button class="btn pequeno" type="button" onclick="window.print()" style="color:#111;border-color:#111">Imprimir ou salvar PDF</button></div></div>`;
});

// ---------------- Início ----------------
function tudo() { desenhaEvento(); desenhaPart(); desenhaSorteios(); desenhaAoVivo(); desenhaSala(); desenhaStatus(); }
tudo();
if (E.sala) conectaSala();
estadoTelao = estadoEspera(); enviaTelao();
