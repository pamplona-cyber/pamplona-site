// Importação de listas: Excel, CSV, PDF, imagem (OCR) ou nomes colados.
// Tudo acontece no navegador: nenhum arquivo é enviado para servidor.
// (A leitura de imagem baixa a biblioteca Tesseract.js do jsDelivr na primeira vez.)
import { sha256, limpaNome, nomeCortado, nomeTelao } from './core.js';

const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function carregaScript(src, global) {
  if (window[global]) return Promise.resolve(window[global]);
  return new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => ok(window[global]);
    s.onerror = () => erro(new Error('Não consegui carregar o leitor deste formato. Confira a internet.'));
    document.head.appendChild(s);
  });
}
const local = (f) => new URL(`../vendor/${f}`, import.meta.url).href;

// ---------- CSV ----------
function parseCSV(texto) {
  texto = texto.replace(/^﻿/, '');
  const amostra = texto.split(/\r?\n/).slice(0, 10).join('\n');
  const conta = (c) => amostra.split(c).length - 1;
  const delim = [';', ',', '\t'].sort((a, b) => conta(b) - conta(a))[0];
  const linhas = []; let linha = []; let campo = ''; let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; }
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === delim) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

// ---------- PDF: reconstrói a tabela pelas posições do texto ----------
async function lePDF(buf) {
  const pdfjs = await carregaScript(local('pdf.min.js'), 'pdfjsLib');
  pdfjs.GlobalWorkerOptions.workerSrc = local('pdf.worker.min.js');
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const ehNome = (s) => /^(nome|nome completo|participante)$/.test(semAcento(s));
  let cabecalho = null; const matriz = []; const soTexto = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n);
    const tc = await pg.getTextContent();
    const itens = tc.items.filter((it) => it.str && it.str.trim()).map((it) => ({ x: it.transform[4], y: it.transform[5], s: it.str.trim() }));
    itens.sort((a, b) => b.y - a.y || a.x - b.x);
    const linhas = []; let atual = null;
    for (const it of itens) {
      if (!atual || Math.abs(atual.y - it.y) > 3) { atual = { y: it.y, itens: [] }; linhas.push(atual); }
      atual.itens.push(it);
    }
    linhas.forEach((l) => soTexto.push([l.itens.map((i) => i.s).join(' ')]));
    const ic = linhas.findIndex((l) => l.itens.some((i) => ehNome(i.s)));
    if (ic < 0) continue;
    const cols = [...linhas[ic].itens].sort((a, b) => a.x - b.x);
    if (!cabecalho) { cabecalho = cols.map((c) => c.s); matriz.push(cabecalho); }
    const kNome = cols.findIndex((c) => ehNome(c.s));
    for (const l of linhas.slice(ic + 1)) {
      const txt = l.itens.map((i) => i.s).join(' ');
      if (/p[aá]gina\s*\d|gerado em/i.test(txt)) continue;
      const linha = cols.map(() => '');
      for (const it of l.itens) {
        let k = 0; for (let j = 0; j < cols.length; j++) if (it.x >= cols[j].x - 6) k = j;
        linha[k] = (linha[k] ? linha[k] + ' ' : '') + it.s;
      }
      if (linha[kNome]) matriz.push(linha);
    }
  }
  return cabecalho ? matriz : soTexto; // sem tabela: uma linha por linha de texto
}

// ---------- Imagem: OCR ----------
async function leImagem(arquivo, aoProgresso) {
  const T = await carregaScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js', 'Tesseract');
  const w = await T.createWorker('por', 1, { logger: (m) => { if (m.status === 'recognizing text' && aoProgresso) aoProgresso(Math.round(m.progress * 100)); } });
  try {
    const { data } = await w.recognize(arquivo);
    return data.text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 2 && /[a-zà-ú]/i.test(l)).map((l) => [l]);
  } finally { await w.terminate(); }
}

export async function lerArquivo(arquivo, aoProgresso) {
  const nome = arquivo.name;
  const ext = nome.split('.').pop().toLowerCase();
  let matriz, tipo = 'planilha';
  if (ext === 'csv' || ext === 'txt') {
    const buf = await arquivo.arrayBuffer();
    let texto = new TextDecoder('utf-8').decode(buf);
    if (texto.includes('�')) texto = new TextDecoder('windows-1252').decode(buf);
    matriz = parseCSV(texto);
  } else if (['xlsx', 'xls', 'ods'].includes(ext)) {
    const XLSX = await carregaScript(local('xlsx.full.min.js'), 'XLSX');
    const wb = XLSX.read(await arquivo.arrayBuffer(), { type: 'array', cellDates: true });
    matriz = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, dateNF: 'dd/mm/yyyy', defval: '' });
  } else if (ext === 'pdf') {
    matriz = await lePDF(await arquivo.arrayBuffer()); tipo = 'pdf';
  } else if (/^image\//.test(arquivo.type) || ['png', 'jpg', 'jpeg', 'webp', 'heic', 'bmp'].includes(ext)) {
    matriz = await leImagem(arquivo, aoProgresso); tipo = 'imagem';
  } else {
    throw new Error(`Formato .${ext} não suportado. Use Excel, CSV, PDF ou imagem.`);
  }
  const t = montaTabela(nome, matriz); t.tipo = tipo;
  return t;
}

export function tabelaDeTexto(texto, nome = 'Nomes colados') {
  // Aceita "Nome<TAB>Categoria" ou "Nome;Categoria" por linha
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\t|;/).map((c) => c.trim()));
  const temCat = linhas.some((l) => l.length > 1 && l[1]);
  return { nome, tipo: 'colado', headers: temCat ? ['Nome', 'Categoria'] : ['Nome'], linhas: linhas.map((l) => (temCat ? [l[0], l[1] || ''] : [l[0]])) };
}

function montaTabela(nome, matriz) {
  matriz = matriz.map((l) => l.map((c) => String(c ?? '').trim()));
  const ehCab = (c) => /^(nome|primeiro nome|nome completo|participante|nome do participante)$/i.test(semAcento(c).replace(/[:*]/g, ''));
  let h = matriz.findIndex((l, i) => i < 25 && l.some(ehCab));
  if (h < 0) h = matriz.findIndex((l, i) => i < 25 && l.some((c) => /nome|participante/i.test(c)));
  if (h < 0) return { nome, headers: ['Nome'], linhas: matriz.filter((l) => l.some(Boolean)).map((l) => [l.find(Boolean)]) };
  const headers = matriz[h].map((c, i) => c || `Coluna ${i + 1}`);
  const linhas = matriz.slice(h + 1).filter((l) => l.some(Boolean)).filter((l) => semAcento(l.join('|')) !== semAcento(matriz[h].join('|')));
  return { nome, headers, linhas };
}

// ---------- Interpretação das colunas ----------
const R = {
  nome: /^(nome|primeiro nome|first name)$/,
  sobrenome: /^(sobrenome|ultimo nome|last name)$/,
  completo: /^(nome completo|participante|nome do participante|nome do comprador|name|full name)$/,
  ticket: /(n[ºo°.]*\s*(do\s+)?ingresso|codigo|ticket|inscricao|localizador)/,
  email: /e-?mail/, tel: /(telefone|celular|whats|fone|phone)/, doc: /(cpf|documento|^rg$)/,
  nasc: /nasc/, idade: /^idade$/,
  ignora: /(data|hora|valor|preco|pedido|pagamento|cupom|desconto|e-?mail|telefone|celular|whats|cpf|documento|nasc|^n[ºo°.]|codigo|ingresso n|localizador|endereco|cep|^nome|sobrenome|participante|comprador|^idade$|^id$)/,
};
function idadeDe(valor, hoje = new Date()) {
  const v = String(valor || '').trim(); let d = null, m;
  if ((m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/))) { let a = +m[3]; if (a < 100) a += a > 30 ? 1900 : 2000; d = new Date(a, +m[2] - 1, +m[1]); }
  else if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})/))) d = new Date(+m[1], +m[2] - 1, +m[3]);
  else if (/^\d{5}$/.test(v)) d = new Date(Math.round((+v - 25569) * 864e5));
  if (!d || isNaN(d)) return null;
  let idade = hoje.getFullYear() - d.getFullYear();
  if (hoje.getMonth() < d.getMonth() || (hoje.getMonth() === d.getMonth() && hoje.getDate() < d.getDate())) idade--;
  return idade >= 0 && idade < 120 ? idade : null;
}
function mapeia(t) {
  const hs = t.headers.map((h) => semAcento(h).replace(/[:*]/g, '').trim());
  const acha = (re) => hs.findIndex((h) => re.test(h));
  const m = { nome: acha(R.nome), sobrenome: acha(R.sobrenome), completo: acha(R.completo), ticket: acha(R.ticket), email: acha(R.email), tel: acha(R.tel), doc: acha(R.doc), nasc: acha(R.nasc), idade: acha(R.idade) };
  if (m.nome < 0 && m.completo < 0) m.completo = Math.max(0, hs.findIndex((h) => h.includes('nome')));
  m.cats = [];
  t.headers.forEach((h, i) => {
    if (R.ignora.test(hs[i]) || i === m.nome || i === m.completo) return;
    const vals = new Set(t.linhas.map((l) => (l[i] || '').trim()).filter(Boolean));
    if (vals.size >= 1 && vals.size <= 40) m.cats.push(i);
  });
  return m;
}
const chaveContato = (v) => (v ? sha256('pamplona|' + v).slice(0, 16) : '');

// Converte uma tabela em entradas (sem id). Contatos viram chaves embaralhadas,
// usadas só para achar duplicatas; e-mail e telefone não ficam guardados.
export function entradasDaTabela(t) {
  const m = mapeia(t);
  const out = [];
  t.linhas.forEach((l) => {
    const bruto = m.nome >= 0 ? `${l[m.nome] || ''} ${m.sobrenome >= 0 ? l[m.sobrenome] || '' : ''}` : (l[m.completo] || '');
    const completo = limpaNome(bruto);
    if (!completo || completo.length < 2) return;
    const attrs = {};
    m.cats.forEach((i) => {
      const col = t.headers[i]; const v = (l[i] || '').trim();
      attrs[col] = v;
      if (v.includes(' | ')) attrs[`${col} (grupo)`] = v.split(' | ')[0].trim();
    });
    let idade = null;
    if (m.idade >= 0) idade = parseInt(l[m.idade], 10); else if (m.nasc >= 0) idade = idadeDe(l[m.nasc]);
    if (Number.isFinite(idade)) attrs.idade = idade;
    const tel = m.tel >= 0 ? (l[m.tel] || '').replace(/\D/g, '') : '';
    out.push({
      nome: nomeTelao(completo),
      nomeCompleto: completo,
      cortado: nomeCortado(bruto),
      numerado: limpaNome(bruto) !== bruto.replace(/\s+/g, ' ').trim(),
      ingresso: m.ticket >= 0 ? (l[m.ticket] || '').trim() : '',
      tel4: tel ? tel.slice(-4) : '',
      origem: t.nome,
      attrs,
      chaves: {
        email: chaveContato(m.email >= 0 ? semAcento(l[m.email]) : ''),
        tel: chaveContato(tel.length >= 8 ? tel.slice(-9) : ''),
        doc: chaveContato(m.doc >= 0 && (l[m.doc] || '').replace(/\D/g, '').length >= 8 ? (l[m.doc] || '').replace(/\D/g, '') : ''),
      },
    });
  });
  return out;
}

// Calcula filtros disponíveis, idade e duplicatas sobre todas as entradas
export function consolida(entradas) {
  const cols = {};
  let temIdade = false;
  entradas.forEach((e) => {
    Object.entries(e.attrs || {}).forEach(([k, v]) => { if (k === 'idade') { temIdade = true; return; } (cols[k] ||= new Set()).add(v); });
  });
  const filtros = {};
  Object.entries(cols).forEach(([c, set]) => {
    const vals = [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (vals.filter(Boolean).length >= 2 && vals.length <= 40) filtros[c] = vals;
  });
  Object.keys(filtros).forEach((c) => {
    if (c.endsWith(' (grupo)')) { const b = c.slice(0, -8); if (filtros[b] && filtros[b].length === filtros[c].length) delete filtros[c]; }
  });
  const pref = Object.keys(filtros).find((c) => /tipo|categoria|ingresso|lote|setor|modalidade/i.test(c)) || Object.keys(filtros)[0] || '';
  return { filtros, temIdade, colCategoria: pref, duplicatas: achaDuplicatas(entradas) };
}

function achaDuplicatas(entradas) {
  const pai = entradas.map((_, i) => i);
  const raiz = (i) => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
  const motivos = {};
  const une = (a, b, mot) => { const ra = raiz(a), rb = raiz(b); if (ra !== rb) pai[rb] = ra; (motivos[a] ||= new Set()).add(mot); (motivos[b] ||= new Set()).add(mot); };
  const indexa = (chave, mot) => { const visto = {}; entradas.forEach((e, i) => { const k = chave(e); if (!k) return; if (visto[k] != null) une(visto[k], i, mot); else visto[k] = i; }); };
  indexa((e) => e.ingresso && semAcento(e.ingresso), 'mesmo nº de ingresso');
  indexa((e) => e.chaves?.email, 'mesmo e-mail');
  indexa((e) => e.chaves?.tel, 'mesmo telefone');
  indexa((e) => e.chaves?.doc, 'mesmo documento');
  indexa((e) => semAcento(e.nomeCompleto).replace(/[^a-z ]/g, '').replace(/\s+/g, ' '), 'mesmo nome completo');
  const grupos = {};
  entradas.forEach((e, i) => { if (motivos[i]) (grupos[raiz(i)] ||= []).push(i); });
  return Object.values(grupos).filter((g) => g.length > 1).map((g) => ({
    ids: g.map((i) => entradas[i].id),
    motivos: [...new Set(g.flatMap((i) => [...(motivos[i] || [])]))],
    mesmoIngresso: g.every((i) => entradas[i].ingresso && semAcento(entradas[i].ingresso) === semAcento(entradas[g[0]].ingresso)),
  }));
}
