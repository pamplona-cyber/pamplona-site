import { hashLista, novaSemente, ordemPonderada, pesoDe, aplicaFiltro, descreveFiltro, MODELOS, TEMPOS, escolhaInteligente, mulberry, nomeTelao, nomeCortado } from './core.js';
import { lerArquivo, tabelaDeTexto, entradasDaTabela, consolida } from './importar.js';
import { criaPalco } from './palco.js';
import { criaSom } from './som.js';
import { canalLocal, canalRemoto, codigoSala, chaveControle } from './sync.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHAVE = 'pamplona-sorteio-v1';
const agoraISO = () => new Date().toISOString();
const dataBR = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
const pct = (x) => `${(x * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

// ---------------- Estado ----------------
const novoEstado = () => ({
  versao: 2,
  evento: { nome: '', logo: '', acento: '#e0313b' },
  arquivos: [], entradas: [], filtros: {}, temIdade: false, colCategoria: '', duplicatas: [], removidos: [],
  congelada: null, sorteios: [novoSorteio(1)], sala: null,
});
function novoSorteio(n) {
  return { id: `S${n}`, premio: '', marca: '', marcaLogo: '', modelo: 'auto', tempo: 'auto', filtro: { todos: true }, pesos: null, vencedores: 1, revelar: 'juntos', resultados: [] };
}
function migra(s) {
  // Eventos salvos na V1 continuam abrindo
  s.sorteios = (s.sorteios || []).map((x) => ({ ...novoSorteio(1), ...x, resultados: (x.resultados || []).map((r) => r.ganhadores ? r : {
    ...r, algoritmo: 'v1', tipo: 'principal', vencedores: 1, revelar: 'juntos', ganhadores: [r.ganhador], ausentes: r.ausente ? [r.ganhador] : [], confirmados: r.confirmado ? [r.ganhador] : [],
  }) }));
  s.versao = 2;
  return s;
}
let E = carrega();
function carrega() {
  try { const s = JSON.parse(localStorage.getItem(CHAVE)); if (s && (s.versao === 1 || s.versao === 2)) return { ...novoEstado(), ...migra(s) }; } catch {}
  return novoEstado();
}
function salva() {
  try { localStorage.setItem(CHAVE, JSON.stringify(E)); }
  catch { aviso('Não consegui salvar neste navegador (memória cheia?). Baixe uma cópia do evento.', true); }
}
const lista = () => { const fora = new Set(E.removidos); return E.entradas.filter((e) => !fora.has(e.id)); };
const porId = () => Object.fromEntries(E.entradas.map((e) => [e.id, e]));
function reconsolida() {
  const r = consolida(E.entradas);
  E.filtros = r.filtros; E.temIdade = r.temIdade; E.duplicatas = r.duplicatas;
  if (!E.colCategoria || !E.filtros[E.colCategoria]) E.colCategoria = r.colCategoria;
}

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
const ativos = (s) => { const fora = new Set(s.resultados.flatMap((r) => r.ausentes || [])); return s.resultados.flatMap((r) => r.ganhadores || []).filter((id) => !fora.has(id)); };
const completo = (s) => s.resultados.length > 0 && ativos(s).length >= (s.vencedores || 1);
function estadoEspera() {
  const prox = E.sorteios.findIndex((s) => !completo(s));
  const s = E.sorteios[prox];
  return {
    modo: 'espera', evento: eventoTelao(), titulo: E.evento.nome || 'Sorteio',
    sub: s ? `Próximo: sorteio ${prox + 1} de ${E.sorteios.length}${s.premio ? ` · ${s.premio}` : ''}` : 'Obrigado!',
  };
}
const eventoTelao = () => ({ nome: E.evento.nome, logo: E.evento.logo, acento: E.evento.acento });

// ---------------- Prévia e som ----------------
const somPrevia = criaSom(); somPrevia.liga(false);
const previa = criaPalco($('previa'), {
  som: somPrevia, listas: true,
  aoMudarRestam(n, total) { $('previaRestam').hidden = !(n > 1 && total > 1); $('previaRestam').textContent = `Restam ${n}`; },
  aoRevelar() { $('previaRestam').hidden = true; if (aoVivo) { aoVivo.revelado = true; desenhaAoVivo(); } },
});
$('somPrevia').addEventListener('change', (e) => { if (e.target.checked) somPrevia.destrava(); somPrevia.liga(e.target.checked); });

function aviso(txt, erro = false) { const m = $('msgImport'); m.hidden = !txt; m.textContent = txt || ''; m.classList.toggle('erro', erro); }
function desenhaStatus() {
  const n = E.sala?.telas;
  $('status').innerHTML = `<span>${E.congelada ? `<b class="ok">●</b> ${E.congelada.total} na lista congelada` : `${lista().length} participantes`}</span>`
    + `<span>${E.sala ? `Telão remoto: ${n ? `${n} conectado${n > 1 ? 's' : ''}` : 'aguardando'}` : 'Telão: só nesta máquina'}</span>`;
}

// ---------------- 1. Evento ----------------
$('evNome').addEventListener('input', (e) => { E.evento.nome = e.target.value; salva(); estadoTelao = null; enviaTelao(); });
$('evCor').addEventListener('input', (e) => { E.evento.acento = e.target.value; salva(); estadoTelao = null; enviaTelao(); });
$('evLogo').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  E.evento.logo = await reduzImagem(f, 900); salva(); desenhaEvento(); estadoTelao = null; enviaTelao(); e.target.value = '';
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
$('btnExporta').addEventListener('click', () => baixa(`evento-${slug(E.evento.nome)}.json`, JSON.stringify({ ...E, sala: null }, null, 1)));
$('arqEvento').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { const s = JSON.parse(await f.text()); if (s.versao !== 1 && s.versao !== 2) throw 0; E = { ...novoEstado(), ...migra(s), sala: null }; salva(); tudo(); }
  catch { alert('Arquivo de evento inválido.'); }
  e.target.value = '';
});
let confirmaNovo = 0;
$('btnNovo').addEventListener('click', (e) => {
  if (Date.now() - confirmaNovo > 4000) { confirmaNovo = Date.now(); e.target.textContent = 'Toque de novo para apagar tudo'; setTimeout(() => { e.target.textContent = 'Começar evento novo'; }, 4000); return; }
  E = novoEstado(); salva(); estadoTelao = null; aoVivo = null; tudo(); enviaTelao();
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
  adiciona(tabelaDeTexto(t, `Nomes colados ${E.arquivos.length + 1}`)); $('colarTexto').value = '';
});
async function importa(arquivos) {
  if (E.congelada) return;
  aviso('');
  for (const f of arquivos) {
    try {
      aviso(`Lendo ${f.name}…`);
      const t = await lerArquivo(f, (p) => aviso(`Lendo a imagem ${f.name}: ${p}%`));
      if (!t.linhas.length) throw new Error(`Não encontrei nomes em "${f.name}".`);
      adiciona(t);
      aviso(t.tipo === 'imagem' ? 'Imagem lida. Confira os nomes na revisão abaixo: a leitura de foto pode errar letras.' : t.tipo === 'pdf' ? 'PDF lido. Confira a revisão: o PDF do Sympla corta nomes longos.' : '');
    } catch (err) { aviso(err.message || String(err), true); }
  }
}
function adiciona(t) {
  let n = E.entradas.reduce((m, e) => Math.max(m, parseInt(e.id.slice(1), 10) || 0), 0);
  const novas = entradasDaTabela(t).map((e) => ({ ...e, id: 'P' + String(++n).padStart(4, '0') }));
  if (!novas.length) { aviso(`Não encontrei nomes em "${t.nome}".`, true); return; }
  E.entradas.push(...novas);
  E.arquivos.push({ nome: t.nome, linhas: novas.length, tipo: t.tipo || 'planilha' });
  reconsolida();
  const ja = new Set(E.removidos);
  E.duplicatas.filter((g) => g.mesmoIngresso).forEach((g) => g.ids.slice(1).forEach((id) => ja.add(id)));
  E.removidos = [...ja].filter((id) => E.entradas.some((e) => e.id === id));
  salva(); desenhaPart(); desenhaSorteios(); desenhaStatus();
}
function desenhaPart() {
  const travado = !!E.congelada;
  $('partEditavel').hidden = travado;
  $('listaArqs').innerHTML = E.arquivos.map((a, i) => `<li><span><b>${esc(a.nome)}</b> · ${a.linhas} ${a.linhas === 1 ? 'pessoa' : 'pessoas'}${a.tipo === 'imagem' ? ' · foto' : a.tipo === 'pdf' ? ' · PDF' : ''}</span>${travado ? '' : `<button class="btn pequeno" data-tira="${i}" type="button">Tirar</button>`}</li>`).join('');
  const L = lista();
  const cols = Object.keys(E.filtros);
  const cortados = E.entradas.filter((e) => e.cortado).length, numerados = E.entradas.filter((e) => e.numerado).length;
  $('resumoPart').innerHTML = E.entradas.length ? `
    <div class="resumo"><span class="grande">${L.length}</span><span>participantes${E.removidos.length ? ` · ${E.removidos.length} fora por duplicata` : ''}</span></div>
    <div class="colunas">${cols.length || E.temIdade ? `Informações para filtrar e dar peso: ${cols.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}${E.temIdade ? '<span class="chip">Idade</span>' : ''}` : 'A lista só traz nomes: "Quem participa" e os pesos ficam travados. Para liberar, use um arquivo com o tipo de ingresso ou preencha a categoria na revisão.'}</div>
    ${cortados ? `<div class="msg">${cortados} nome${cortados > 1 ? 's' : ''} cortado${cortados > 1 ? 's' : ''} no arquivo ("..."). Complete na revisão abaixo.</div>` : ''}
    ${numerados ? `<div class="colunas">Tirei a numeração do começo de ${numerados} nome${numerados > 1 ? 's' : ''}.</div>` : ''}` : '';
  desenhaRevisao();
  const P = porId(), fora = new Set(E.removidos);
  $('dups').innerHTML = E.duplicatas.length && !travado ? `<div class="dups"><h3>Possíveis duplicatas (${E.duplicatas.length})</h3><p class="dica">Desmarque quem não deve concorrer. O mesmo nº de ingresso já vem com só o primeiro marcado.</p>
    ${E.duplicatas.map((g) => `<div class="grupo"><div class="motivo">${esc(g.motivos.join(', '))}</div>${g.ids.map((id) => `<label><input type="checkbox" data-dup="${id}" ${fora.has(id) ? '' : 'checked'}> ${esc(P[id]?.nomeCompleto)}${P[id]?.ingresso ? ` · ingresso ${esc(P[id].ingresso)}` : ''} <span class="dica" style="margin:0">(${esc(P[id]?.origem)})</span></label>`).join('')}</div>`).join('')}
    <div class="acoes"><button class="btn pequeno" id="btnSoPrimeiro" type="button">Manter só o primeiro de cada grupo</button></div></div>` : '';
  const feitos = E.sorteios.some((s) => s.resultados.length);
  $('acoesCongela').innerHTML = travado
    ? `<div class="congelada"><b>Lista congelada</b> em ${dataBR(E.congelada.em)} com ${E.congelada.total} participantes.<br>Impressão digital (SHA-256): <span class="hash">${E.congelada.hash}</span>${feitos ? '' : '<div class="acoes"><button class="btn pequeno" id="btnDescongela" type="button">Descongelar para editar</button></div>'}</div>`
    : L.length ? `<button class="btn primario" id="btnCongela" type="button">Congelar lista (${L.length})</button><span class="dica" style="align-self:center;margin:0">Depois de congelada, a lista não muda. É ela que garante a auditoria.</span>` : '';
}
function desenhaRevisao() {
  const el = $('revisao');
  if (!E.entradas.length) { el.innerHTML = ''; return; }
  const travado = !!E.congelada;
  const col = E.colCategoria || 'Categoria';
  const vals = E.filtros[col] || [];
  const alerta = E.entradas.some((e) => e.cortado);
  const fora = new Set(E.removidos);
  el.innerHTML = `<details class="revisao" ${alerta && !travado ? 'open' : ''}><summary>Revisar a lista (${E.entradas.length})</summary>
    <p class="dica">Corrija nomes, preencha a categoria e tire quem não concorre. No telão aparece a coluna "No telão".</p>
    <datalist id="dlCat">${vals.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
    <div class="scroll"><table class="tab-rev"><thead><tr><th>#</th><th>Nome completo</th><th>No telão</th><th>${esc(col)}</th><th>Origem</th><th></th></tr></thead><tbody>
    ${E.entradas.map((e) => `<tr data-id="${e.id}" class="${e.cortado ? 'cortado' : ''} ${fora.has(e.id) ? 'fora' : ''}">
      <td>${e.id.slice(1).replace(/^0+/, '')}</td>
      <td><input type="text" data-rev="nome" value="${esc(e.nomeCompleto)}" aria-label="Nome completo" ${travado ? 'disabled' : ''}>${e.cortado ? '<small class="alerta">nome cortado</small>' : ''}</td>
      <td class="telao">${esc(e.nome)}</td>
      <td><input type="text" data-rev="cat" list="dlCat" value="${esc(e.attrs?.[col] ?? '')}" aria-label="${esc(col)}" ${travado ? 'disabled' : ''}></td>
      <td class="origem">${esc(e.origem)}</td>
      <td>${travado ? '' : `<button class="btn pequeno" data-rev-tira="${e.id}" type="button" aria-label="Tirar ${esc(e.nome)}">✕</button>`}</td></tr>`).join('')}
    </tbody></table></div>
    ${travado ? '' : '<div class="acoes"><button class="btn pequeno" id="btnAddPessoa" type="button">Adicionar pessoa</button></div>'}</details>`;
}
$('revisao').addEventListener('change', (e) => {
  const t = e.target, tr = t.closest('tr'); if (!tr || !t.dataset.rev) return;
  const ent = E.entradas.find((x) => x.id === tr.dataset.id); if (!ent) return;
  if (t.dataset.rev === 'nome') {
    ent.nomeCompleto = t.value.trim(); ent.nome = nomeTelao(ent.nomeCompleto); ent.cortado = nomeCortado(ent.nomeCompleto);
    tr.querySelector('.telao').textContent = ent.nome; tr.classList.toggle('cortado', ent.cortado);
    salva(); return;
  }
  if (t.dataset.rev === 'cat') {
    const col = E.colCategoria || 'Categoria';
    E.colCategoria = col; ent.attrs = { ...ent.attrs, [col]: t.value.trim() };
    reconsolida(); salva(); desenhaSorteios(); desenhaStatus();
    $('resumoPart').querySelector('.colunas') && desenhaResumoSo();
  }
});
function desenhaResumoSo() { const aberto = $('revisao').querySelector('details')?.open; desenhaPart(); if (aberto) $('revisao').querySelector('details').open = true; }
$('revisao').addEventListener('click', (e) => {
  const id = e.target.dataset.revTira;
  if (id) { E.entradas = E.entradas.filter((x) => x.id !== id); E.removidos = E.removidos.filter((x) => x !== id); reconsolida(); salva(); desenhaResumoSo(); desenhaSorteios(); desenhaStatus(); }
  if (e.target.id === 'btnAddPessoa') {
    const n = E.entradas.reduce((m, x) => Math.max(m, parseInt(x.id.slice(1), 10) || 0), 0) + 1;
    E.entradas.push({ id: 'P' + String(n).padStart(4, '0'), nome: '', nomeCompleto: '', cortado: false, numerado: false, ingresso: '', tel4: '', origem: 'Adicionado à mão', attrs: {}, chaves: {} });
    salva(); desenhaResumoSo();
    const inp = $('revisao').querySelector(`tr[data-id="P${String(n).padStart(4, '0')}"] input`); inp && inp.focus();
  }
});
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset.tira != null) {
    const arq = E.arquivos[+t.dataset.tira]; if (!arq) return;
    E.entradas = E.entradas.filter((x) => x.origem !== arq.nome); E.arquivos.splice(+t.dataset.tira, 1);
    reconsolida(); E.removidos = E.removidos.filter((id) => E.entradas.some((x) => x.id === id)); salva(); desenhaPart(); desenhaSorteios(); desenhaStatus();
  }
  if (t.id === 'btnSoPrimeiro') { E.removidos = E.duplicatas.flatMap((g) => g.ids.slice(1)); salva(); desenhaPart(); desenhaSorteios(); desenhaStatus(); }
  if (t.id === 'btnCongela') {
    const L = lista().filter((x) => x.nomeCompleto);
    const semNome = lista().length - L.length;
    if (semNome) { E.removidos.push(...lista().filter((x) => !x.nomeCompleto).map((x) => x.id)); }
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
// Lista "visível" para o hash: só o que define o sorteio (id, nome de exibição, categorias, idade)
const listaHash = (L) => L.map((e) => ({ id: e.id, nome: e.nome, attrs: e.attrs }));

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
const pesosAbertos = new Set();
function chances(eleg, pesos) {
  const tot = eleg.reduce((s, e) => s + pesoDe(e, pesos), 0);
  return { tot, de: (e) => (tot ? pesoDe(e, pesos) / tot : 0) };
}
function desenhaSorteios() {
  $('qtdSorteios').value = E.sorteios.length;
  const focoId = document.activeElement?.closest?.('#listaSorteios') ? document.activeElement.id : null;
  const L = lista();
  const cols = Object.entries(E.filtros);
  $('listaSorteios').innerHTML = E.sorteios.map((s, i) => {
    const feito = s.resultados.length > 0, dis = feito ? 'disabled' : '';
    const f = s.filtro || { todos: true };
    const temFiltro = cols.length || E.temIdade;
    const eleg = aplicaFiltro(L, f);
    const n = eleg.length;
    const conta = (col, v) => L.filter((e) => String(e.attrs?.[col] ?? '') === v).length;
    const pcol = s.pesos?.col || E.colCategoria;
    const ch = chances(eleg, s.pesos);
    const temPeso = s.pesos && Object.values(s.pesos.valores || {}).some((w) => w > 1);
    return `<div class="cartao" data-s="${i}">
      <h3>Sorteio ${i + 1}<small>${feito ? 'já sorteado: configurações travadas' : ''}</small></h3>
      <div class="campos3">
        <div><label for="pr${i}">Prêmio</label><input type="text" id="pr${i}" data-campo="premio" value="${esc(s.premio)}" placeholder="Ex.: Kimono Venum" ${dis}></div>
        <div><label for="ma${i}">Marca (quem oferece)</label><input type="text" id="ma${i}" data-campo="marca" value="${esc(s.marca)}" placeholder="Opcional" ${dis}></div>
        <div><label for="mo${i}">Modelo da animação</label><select id="mo${i}" data-campo="modelo" ${dis}>${opcoes(MODELOS, s.modelo, 'Escolha inteligente')}</select></div>
        <div><label for="te${i}">Tempo</label><select id="te${i}" data-campo="tempo" ${dis}>${opcoes(TEMPOS, s.tempo, 'Escolha inteligente')}</select></div>
        <div><label for="nv${i}">Vencedores</label><input type="number" id="nv${i}" data-campo="vencedores" min="1" max="20" value="${s.vencedores || 1}" ${dis}></div>
        <div ${(s.vencedores || 1) > 1 ? '' : 'hidden'}><label for="rv${i}">Como revelar</label><select id="rv${i}" data-campo="revelar" ${dis}><option value="juntos" ${s.revelar !== 'um' ? 'selected' : ''}>Juntos, num pódio</option><option value="um" ${s.revelar === 'um' ? 'selected' : ''}>Um por vez</option></select></div>
      </div>
      <div class="acoes" style="margin-top:10px">${s.marcaLogo ? `<img src="${esc(s.marcaLogo)}" alt="Logo da marca" class="mini-logo">` : ''}
        <label class="btn pequeno" for="ml${i}">${s.marcaLogo ? 'Trocar logo da marca' : 'Logo da marca (opcional)'}</label><input type="file" id="ml${i}" data-logo-marca="${i}" accept="image/*" hidden ${dis}>
        ${s.marcaLogo && !feito ? `<button class="btn pequeno" data-tira-marca="${i}" type="button">Remover logo</button>` : ''}
        <button class="btn pequeno" data-testa="${i}" type="button">Testar no telão</button></div>
      <div class="quem"><b>Quem participa</b>
        ${!temFiltro ? '<label class="op"><input type="checkbox" checked disabled> Todos</label> <span class="trava">A lista só tem nomes. Para filtrar ou dar peso, use um arquivo com o tipo de ingresso ou preencha a categoria na revisão.</span>' : `
        <label class="op"><input type="checkbox" data-todos="${i}" ${f.todos ? 'checked' : ''} ${dis}> Todos</label>
        ${f.todos ? '' : cols.map(([col, vals]) => `<fieldset><legend>${esc(col)}</legend><div class="ops">${vals.map((v) => `<label class="op"><input type="checkbox" data-cat="${i}" data-col="${esc(col)}" value="${esc(v)}" ${(f.cat?.[col] || []).includes(v) ? 'checked' : ''} ${dis}> Só ${esc(v || '(em branco)')} <span class="dica" style="margin:0">${conta(col, v)}</span></label>`).join('')}</div></fieldset>`).join('')
        + (E.temIdade ? `<fieldset><legend>Idade</legend><div class="idade">de <input type="number" min="0" max="120" data-idade="${i}" data-lim="min" value="${f.idade?.min ?? ''}" aria-label="Idade mínima" ${dis}> até <input type="number" min="0" max="120" data-idade="${i}" data-lim="max" value="${f.idade?.max ?? ''}" aria-label="Idade máxima" ${dis}> anos</div></fieldset>` : '')}`}
        <div class="conta ${n ? '' : 'zero'}">${n} participa${n === 1 ? '' : 'm'}${f.todos ? '' : ` · ${esc(descreveFiltro(f))}`}</div>
        ${cols.length ? `<details class="pesos" data-pesos="${i}" ${temPeso || pesosAbertos.has(i) ? 'open' : ''}><summary>Chances por categoria${temPeso ? ' (com peso)' : ''}</summary>
          <div class="campos-linha" style="margin:8px 0"><label for="pc${i}">Categoria</label><select id="pc${i}" data-pcol="${i}" ${dis}>${cols.map(([c]) => `<option ${c === pcol ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="ops">${(E.filtros[pcol] || []).map((v) => { const w = s.pesos?.col === pcol ? s.pesos.valores?.[v] || 1 : 1; const um = eleg.find((e) => String(e.attrs?.[pcol] ?? '') === v); return `<label class="op peso">${esc(v || '(em branco)')} <input type="number" min="1" max="10" value="${w}" data-peso="${i}" data-val="${esc(v)}" aria-label="Peso de ${esc(v)}" ${dis}>x <span class="dica" style="margin:0">${um ? pct(ch.de(um)) + ' cada' : 'fora'}</span></label>`; }).join('')}</div>
          <p class="dica">Peso 2x = o dobro de chance de cada pessoa daquela categoria. O peso entra no relatório e na verificação.</p></details>` : ''}
      </div></div>`;
  }).join('');
  if (focoId && document.getElementById(focoId)) document.getElementById(focoId).focus();
}
$('listaSorteios').addEventListener('input', (e) => {
  const t = e.target, i = +t.closest('[data-s]')?.dataset.s;
  if (t.dataset.campo === 'premio' || t.dataset.campo === 'marca') {
    E.sorteios[i][t.dataset.campo] = t.value; salva(); desenhaAoVivo();
    if (!estadoTelao || estadoTelao.modo === 'espera') { estadoTelao = null; enviaTelao(); }
  }
});
$('listaSorteios').addEventListener('change', async (e) => {
  const t = e.target, i = +t.closest('[data-s]')?.dataset.s;
  const s = E.sorteios[i]; if (!s) return;
  if (t.dataset.campo === 'premio' || t.dataset.campo === 'marca') return;
  if (t.dataset.campo === 'modelo' || t.dataset.campo === 'tempo' || t.dataset.campo === 'revelar') s[t.dataset.campo] = t.value;
  if (t.dataset.campo === 'vencedores') s.vencedores = clampN(parseInt(t.value, 10) || 1, 1, 20);
  if (t.dataset.todos != null) s.filtro = t.checked ? { todos: true } : { todos: false, cat: {}, idade: {} };
  if (t.dataset.cat != null) {
    const col = t.dataset.col; s.filtro.cat ||= {};
    const set = new Set(s.filtro.cat[col] || []); t.checked ? set.add(t.value) : set.delete(t.value);
    s.filtro.cat[col] = [...set];
  }
  if (t.dataset.idade != null) { s.filtro.idade ||= {}; s.filtro.idade[t.dataset.lim] = t.value === '' ? null : +t.value; }
  if (t.dataset.pcol != null) s.pesos = { col: t.value, valores: {} };
  if (t.dataset.peso != null) {
    const col = s.pesos?.col || E.colCategoria;
    if (!s.pesos || s.pesos.col !== col) s.pesos = { col, valores: {} };
    s.pesos.valores[t.dataset.val] = clampN(parseInt(t.value, 10) || 1, 1, 10);
  }
  if (t.dataset.logoMarca != null && t.files[0]) s.marcaLogo = await reduzImagem(t.files[0], 500);
  salva(); desenhaSorteios(); desenhaAoVivo();
});
$('listaSorteios').addEventListener('toggle', (e) => {
  const d = e.target.dataset?.pesos; if (d == null) return;
  e.target.open ? pesosAbertos.add(+d) : pesosAbertos.delete(+d);
}, true);
$('listaSorteios').addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset.tiraMarca != null) { E.sorteios[+t.dataset.tiraMarca].marcaLogo = ''; salva(); desenhaSorteios(); }
  if (t.dataset.testa != null) sorteia(+t.dataset.testa, { teste: true });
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
// aoVivo = { i, teste, r (tentativa), ids, ordem, rodada, revelado }
let aoVivo = null, ultimoTeste = null;
function sorteia(i, { teste = false, substitui = null } = {}) {
  const s = E.sorteios[i];
  if (!teste && !E.congelada) { alert('Congele a lista de participantes antes de sortear. Para ver como fica, use "Testar no telão".'); return; }
  const L = lista().filter((x) => x.nomeCompleto);
  const hashL = E.congelada?.hash || hashLista(listaHash(L));
  const fora = teste ? [] : [...s.resultados.flatMap((r) => r.ausentes || []), ...(substitui ? ativos(s) : [])];
  const eleg = aplicaFiltro(L, s.filtro, fora);
  if (!eleg.length) { alert('Ninguém participa deste sorteio com esse filtro.'); return; }
  const nv = substitui ? 1 : Math.min(s.vencedores || 1, eleg.length);
  const semente = novaSemente();
  const tentativa = s.resultados.length + 1;
  const chave = teste ? `${s.id}#teste` : `${s.id}#${tentativa}`;
  const pesos = s.pesos && Object.values(s.pesos.valores || {}).some((w) => w > 1) ? JSON.parse(JSON.stringify(s.pesos)) : null;
  const ordem = ordemPonderada(eleg.map((e) => ({ id: e.id, peso: pesoDe(e, pesos) })), semente, hashL, chave);
  const usados = E.sorteios.flatMap((x) => x.resultados.map((r) => r.modelo));
  const auto = escolhaInteligente(i, E.sorteios.length, eleg.length, usados, mulberry(semente + ':auto'));
  const modelo = s.modelo === 'auto' ? auto.modelo : s.modelo;
  const tempo = s.tempo === 'auto' ? auto.tempo : s.tempo;
  const revelar = nv > 1 ? s.revelar || 'juntos' : 'juntos';
  const ganhadores = ordem.slice(ordem.length - nv).reverse();
  const r = { tentativa, tipo: substitui ? 'substituto' : 'principal', substitui, chave, semente, em: agoraISO(), algoritmo: 'v2', elegiveis: eleg.length, filtro: descreveFiltro(s.filtro), filtroCfg: s.filtro, pesos, excluidos: fora, modelo, tempo, vencedores: nv, revelar, ganhadores, ausentes: [], confirmados: [] };
  if (teste) ultimoTeste = { i, r }; else s.resultados.push(r);
  salva();
  aoVivo = { i, teste, r, ordem, rodada: 0, revelado: false };
  mostraRodada();
  desenhaSorteios();
  $('secAoVivo').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function mostraRodada() {
  const { i, r, ordem, rodada, teste } = aoVivo;
  const s = E.sorteios[i];
  const P = porId();
  const um = r.revelar === 'um';
  const ord = um ? ordem.slice(0, ordem.length - rodada) : ordem;
  const ids = [...ord].sort();
  const pos = Object.fromEntries(ids.map((id, k) => [id, k]));
  const rotulo = `Sorteio ${i + 1} de ${E.sorteios.length}${r.vencedores > 1 ? (um ? ` · Vencedor ${rodada + 1} de ${r.vencedores}` : ` · ${r.vencedores} vencedores`) : ''}${r.tipo === 'substituto' ? ' · Substituto' : ''}`;
  estadoTelao = {
    modo: 'sorteio', evento: eventoTelao(),
    sorteio: { rotulo, premio: s.premio, marca: s.marca, marcaLogo: s.marcaLogo },
    palco: { names: nomesUnicos(ids.map((id) => P[id])), order: ord.map((id) => pos[id]), seed: r.semente, modelo: r.modelo, tempo: r.tempo, dur: TEMPOS[r.tempo].s, nv: um ? 1 : r.vencedores, teste, rodada },
  };
  inicioEm = Date.now(); aoVivo.revelado = false;
  enviaTelao();
  previa.mostra({ ...estadoTelao.palco, acento: E.evento.acento, premio: s.premio }, 0);
  const rodadaAtual = aoVivo;
  setTimeout(() => { if (aoVivo === rodadaAtual && !aoVivo.revelado) { aoVivo.revelado = true; desenhaAoVivo(); } }, (previa.duracaoTotal() + 0.5) * 1000);
  desenhaAoVivo();
}
// "T. Pamplona" repetido no mesmo sorteio: usa o primeiro nome inteiro; se ainda repetir, numera
function nomesUnicos(ents) {
  const conta = (arr) => arr.reduce((m, n) => ((m[n] = (m[n] || 0) + 1), m), {});
  let nomes = ents.map((e) => e.nome);
  let c = conta(nomes);
  nomes = nomes.map((n, k) => {
    if (c[n] < 2) return n;
    const partes = ents[k].nomeCompleto.split(' ').filter(Boolean);
    return partes.length > 1 ? `${partes[0]} ${n.split(' ').slice(1).join(' ')}` : n;
  });
  c = conta(nomes); const vistos = {};
  return nomes.map((n) => (c[n] < 2 ? n : `${n} (${(vistos[n] = (vistos[n] || 0) + 1)})`));
}
function voltaEspera() {
  aoVivo = null; estadoTelao = estadoEspera(); enviaTelao(); previa.espera(); $('previaRestam').hidden = true; desenhaAoVivo();
}
function linhaGanhador(i, r, id, k, P, semBotoes = false) {
  const e = P[id];
  const aus = r.ausentes.includes(id), conf = r.confirmados.includes(id);
  return `<div class="ganhador ${aus ? 'ausente' : ''}"><div class="det">${r.vencedores > 1 ? `${k + 1}º lugar` : 'Ganhador(a)'}${r.tipo === 'substituto' ? ' · substituto' : ''}${aus ? ' · ausente' : conf ? ' · confirmado' : ''}</div>
    <div class="nome">${esc(e?.nome)}</div><div class="det">${esc(e?.nomeCompleto)}${e?.ingresso ? ` · ingresso ${esc(e.ingresso)}` : ''}${e?.tel4 ? ` · tel. final ${esc(e.tel4)}` : ''}</div>
    ${aus || conf || semBotoes ? '' : `<div class="confirma"><button class="btn primario pequeno" data-confirma="${i}" data-id="${id}" data-t="${r.tentativa}" type="button">Confirmar</button><button class="btn pequeno" data-ausente="${i}" data-id="${id}" data-t="${r.tentativa}" type="button">Ausente: sortear substituto</button></div>`}</div>`;
}
function desenhaAoVivo() {
  const P = porId();
  let html = '';
  if (aoVivo?.teste) {
    const r = aoVivo.r;
    html += `<div class="item-sorteio atual teste"><div class="topo"><b>Teste do sorteio ${aoVivo.i + 1}</b><span class="meta">não entra no relatório</span></div>
      ${aoVivo.revelado ? `<div class="meta">Resultado do teste: ${r.ganhadores.map((id) => esc(P[id]?.nome)).join(', ')}</div>` : '<div class="meta">Testando no telão…</div>'}
      <div class="acoes"><button class="btn pequeno" data-testa-de-novo="${aoVivo.i}" type="button">Testar de novo</button></div></div>`;
  }
  if (!E.congelada) { $('painelAoVivo').innerHTML = html + '<p class="dica">Congele a lista de participantes (passo 2) para liberar os sorteios. Antes disso, dá para testar cada sorteio no telão.</p><div class="acoes"><button class="btn pequeno" id="btnEspera" type="button">Telão: tela de espera</button></div>'; return; }
  html += E.sorteios.map((s, i) => {
    const emCurso = aoVivo && !aoVivo.teste && aoVivo.i === i;
    const atual = emCurso && !aoVivo.revelado;
    const faltam = (s.vencedores || 1) - ativos(s).length;
    const rodadaPendente = emCurso && aoVivo.revelado && aoVivo.r.revelar === 'um' && aoVivo.rodada + 1 < aoVivo.r.vencedores;
    const mostra = s.resultados.map((r) => {
      const visiveis = emCurso && r === aoVivo.r ? (aoVivo.r.revelar === 'um' ? r.ganhadores.slice(0, aoVivo.rodada + (aoVivo.revelado ? 1 : 0)) : aoVivo.revelado ? r.ganhadores : []) : r.ganhadores;
      return visiveis.map((id) => linhaGanhador(i, r, id, r.ganhadores.indexOf(id), P, rodadaPendente)).join('');
    }).join('');
    return `<div class="item-sorteio ${emCurso ? 'atual' : ''}">
      <div class="topo"><b>${i + 1}. ${esc(s.premio || 'Prêmio sem nome')}</b><span class="meta">${s.marca ? `${esc(s.marca)} · ` : ''}${(s.vencedores || 1) > 1 ? `${s.vencedores} vencedores · ` : ''}${esc(s.modelo === 'auto' ? 'Escolha inteligente' : MODELOS[s.modelo])} · ${esc(s.tempo === 'auto' ? 'tempo inteligente' : TEMPOS[s.tempo].nome)}</span></div>
      ${atual ? '<div class="meta">Sorteando no telão…</div>' : ''}
      ${mostra}
      ${rodadaPendente ? `<div><button class="btn primario" data-proxima="${i}" type="button">Revelar o ${aoVivo.rodada + 2}º vencedor</button></div>` : ''}
      ${!atual && !rodadaPendente && !s.resultados.length ? `<div class="acoes"><button class="btn primario" data-sorteia="${i}" type="button">Sortear</button><button class="btn pequeno" data-testa="${i}" type="button">Testar</button></div>` : ''}
      ${!atual && !rodadaPendente && s.resultados.length && faltam > 0 && !s.resultados.some((r) => r.ganhadores.some((id) => !r.ausentes.includes(id) && !r.confirmados.includes(id))) ? `<div><button class="btn" data-substituto="${i}" type="button">Sortear substituto</button></div>` : ''}
    </div>`;
  }).join('') + '<div class="acoes"><button class="btn pequeno" id="btnEspera" type="button">Telão: tela de espera</button></div>';
  $('painelAoVivo').innerHTML = html;
}
$('painelAoVivo').addEventListener('click', (e) => {
  const t = e.target, d = t.dataset;
  if (d.sorteia != null) sorteia(+d.sorteia);
  if (d.testa != null) sorteia(+d.testa, { teste: true });
  if (d.testaDeNovo != null) sorteia(+d.testaDeNovo, { teste: true });
  if (d.proxima != null && aoVivo) { aoVivo.rodada++; mostraRodada(); }
  if (d.confirma != null) {
    const r = E.sorteios[+d.confirma].resultados.find((x) => x.tentativa === +d.t); r.confirmados.push(d.id); salva(); desenhaAoVivo();
  }
  if (d.ausente != null) {
    const i = +d.ausente, r = E.sorteios[i].resultados.find((x) => x.tentativa === +d.t);
    r.ausentes.push(d.id); salva(); sorteia(i, { substitui: d.id });
  }
  if (d.substituto != null) sorteia(+d.substituto, { substitui: 'pendente' });
  if (t.id === 'btnEspera') voltaEspera();
});

// ---------------- 6. Relatório ----------------
function auditoria() {
  return {
    formato: 'pamplona-sorteio-auditoria-v2',
    gerado_em: agoraISO(),
    evento: E.evento.nome,
    metodo: 'v2: os ids elegíveis em ordem alfabética são sorteados um a um, do 1º lugar para trás: a cada passo, um número uniforme em [0, soma dos pesos) tirado de SHA-256("semente|hashLista|chave|k") com amostragem por rejeição escolhe a pessoa. Sem peso, todos valem 1. v1 (eventos antigos): Fisher-Yates.',
    lista: { hash: E.congelada?.hash, congelada_em: E.congelada?.em, total: E.congelada?.total, participantes: listaHash(lista().filter((x) => x.nomeCompleto)) },
    sorteios: E.sorteios.map((s, i) => ({ numero: i + 1, id: s.id, premio: s.premio, marca: s.marca, filtro: s.filtro, vencedores: s.vencedores || 1, tentativas: s.resultados.map((r) => ({ ...r, ganhadores_nomes: (r.ganhadores || []).map((id) => porId()[id]?.nome) })) })),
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
    <p>Como os ganhadores são escolhidos: no clique, uma semente aleatória de 128 bits é gerada. Os participantes são sorteados um a um, do 1º lugar para trás, com números tirados de SHA-256("semente|impressão da lista|chave|k"). Com peso, cada pessoa vale o peso da sua categoria. A animação só encena esse resultado. Refaça em ${esc(location.host)}/sorteio/verificar com o arquivo de auditoria.</p>
    ${E.sorteios.map((s, i) => `<h3>Sorteio ${i + 1}: ${esc(s.premio || 'sem nome')}</h3>${s.marca ? `<p>Oferecimento: ${esc(s.marca)}</p>` : ''}
      <div class="scroll"><table><thead><tr><th>Tentativa</th><th>Data e hora</th><th>Quem participa</th><th>Peso</th><th>Concorrendo</th><th>Semente</th><th>Ganhador(es)</th></tr></thead><tbody>
      ${s.resultados.map((r) => `<tr><td>${r.tentativa}${r.tipo === 'substituto' ? ' (substituto)' : ''}</td><td>${dataBR(r.em)}</td><td>${esc(r.filtro)}${r.excluidos?.length ? ` (sem ${r.excluidos.length} já sorteado${r.excluidos.length > 1 ? 's' : ''} ou ausente${r.excluidos.length > 1 ? 's' : ''})` : ''}</td><td>${r.pesos ? esc(Object.entries(r.pesos.valores).filter(([, w]) => w > 1).map(([v, w]) => `${v} ${w}x`).join(', ')) : '—'}</td><td>${r.elegiveis}</td><td class="hash">${esc(r.semente)}</td><td>${r.ganhadores.map((id, k) => `${r.vencedores > 1 ? `${k + 1}º ` : ''}${esc(P[id]?.nome)}${P[id]?.ingresso ? ` <small>(${esc(P[id].ingresso)})</small>` : ''}${r.ausentes.includes(id) ? ' · ausente' : r.confirmados.includes(id) ? ' · confirmado' : ''}`).join('<br>')}</td></tr>`).join('') || '<tr><td colspan="7">Ainda não sorteado</td></tr>'}
      </tbody></table></div>`).join('')}
    <details><summary>Lista congelada (${E.congelada.total})</summary><div class="scroll"><table><thead><tr><th>Id</th><th>Nome</th><th>Ingresso</th></tr></thead><tbody>${lista().map((e) => `<tr><td>${e.id}</td><td>${esc(e.nome)}</td><td>${esc(e.ingresso)}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="acoes"><button class="btn pequeno" type="button" onclick="window.print()" style="color:#111;border-color:#111">Imprimir ou salvar PDF</button></div></div>`;
});

// ---------------- Início ----------------
function tudo() { desenhaEvento(); desenhaPart(); desenhaSorteios(); desenhaAoVivo(); desenhaSala(); desenhaStatus(); }
tudo();
if (E.sala) conectaSala();
estadoTelao = estadoEspera(); enviaTelao();
