// Importação de planilhas (CSV, XLSX, XLS) e de nomes colados.
// Tudo acontece no navegador: nenhum dado é enviado para servidor.
import { nomeCurto } from './core.js';

const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------- Leitura ----------
let xlsxCarregando = null;
function carregaXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxCarregando) {
    xlsxCarregando = new Promise((ok, erro) => {
      const s = document.createElement('script');
      s.src = new URL('../vendor/xlsx.full.min.js', import.meta.url).href;
      s.onload = () => ok(window.XLSX);
      s.onerror = () => erro(new Error('Não consegui carregar o leitor de Excel.'));
      document.head.appendChild(s);
    });
  }
  return xlsxCarregando;
}

function parseCSV(texto) {
  texto = texto.replace(/^﻿/, '');
  const amostra = texto.split(/\r?\n/).slice(0, 10).join('\n');
  const conta = (c) => (amostra.match(new RegExp(c === '\t' ? '\t' : '\\' + c, 'g')) || []).length;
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

export async function lerArquivo(arquivo) {
  const nome = arquivo.name;
  const ext = nome.split('.').pop().toLowerCase();
  let matriz;
  if (ext === 'csv' || ext === 'txt') {
    const buf = await arquivo.arrayBuffer();
    let texto = new TextDecoder('utf-8').decode(buf);
    if (texto.includes('�')) texto = new TextDecoder('windows-1252').decode(buf);
    matriz = parseCSV(texto);
  } else if (['xlsx', 'xls', 'ods'].includes(ext)) {
    const XLSX = await carregaXLSX();
    const wb = XLSX.read(await arquivo.arrayBuffer(), { type: 'array', cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    matriz = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, dateNF: 'dd/mm/yyyy', defval: '' });
  } else if (ext === 'pdf') {
    throw new Error('PDF não dá para ler com segurança (o Sympla corta os textos). Exporte a lista em Excel ou CSV.');
  } else {
    throw new Error(`Formato .${ext} não suportado. Use Excel (.xlsx) ou CSV.`);
  }
  return montaTabela(nome, matriz);
}

export function tabelaDeTexto(texto, nome = 'Nomes colados') {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return { nome, headers: ['Nome'], linhas: linhas.map((l) => [l]) };
}

function montaTabela(nome, matriz) {
  matriz = matriz.map((l) => l.map((c) => String(c ?? '').trim()));
  let h = matriz.findIndex((l, i) => i < 25 && l.some((c) => /^(nome|primeiro nome|nome completo|participante|nome do participante)$/i.test(semAcento(c).replace(/[:*]/g, ''))));
  if (h < 0) h = matriz.findIndex((l, i) => i < 25 && l.some((c) => /nome|participante/i.test(c)));
  if (h < 0) {
    // Sem cabeçalho: cada linha é um nome (primeira coluna com texto)
    return { nome, headers: ['Nome'], linhas: matriz.filter((l) => l.some(Boolean)).map((l) => [l.find(Boolean)]) };
  }
  const headers = matriz[h].map((c, i) => c || `Coluna ${i + 1}`);
  const linhas = matriz.slice(h + 1)
    .filter((l) => l.some(Boolean))
    .filter((l) => semAcento(l.join('|')) !== semAcento(matriz[h].join('|')));
  return { nome, headers, linhas };
}

// ---------- Interpretação das colunas ----------
const R = {
  nome: /^(nome|primeiro nome|first name)$/,
  sobrenome: /^(sobrenome|ultimo nome|last name)$/,
  completo: /^(nome completo|participante|nome do participante|nome do comprador|name|full name)$/,
  ticket: /(n[ºo°.]*\s*(do\s+)?ingresso|codigo|ticket|inscricao|localizador)/,
  email: /e-?mail/,
  tel: /(telefone|celular|whats|fone|phone)/,
  doc: /(cpf|documento|^rg$)/,
  nasc: /nasc/,
  idade: /^idade$/,
  ignora: /(data|hora|valor|preco|pedido|pagamento|cupom|desconto|e-?mail|telefone|celular|whats|cpf|documento|nasc|^n[ºo°.]|codigo|ingresso n|localizador|endereco|cep|^nome|sobrenome|participante|comprador|^idade$|^id$)/,
};

function idadeDe(valor, hoje = new Date()) {
  const v = String(valor || '').trim();
  let d = null, m;
  if ((m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/))) {
    let a = +m[3]; if (a < 100) a += a > 30 ? 1900 : 2000;
    d = new Date(a, +m[2] - 1, +m[1]);
  } else if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})/))) d = new Date(+m[1], +m[2] - 1, +m[3]);
  else if (/^\d{5}$/.test(v)) d = new Date(Math.round((+v - 25569) * 864e5));
  if (!d || isNaN(d)) return null;
  let idade = hoje.getFullYear() - d.getFullYear();
  if (hoje.getMonth() < d.getMonth() || (hoje.getMonth() === d.getMonth() && hoje.getDate() < d.getDate())) idade--;
  return idade >= 0 && idade < 120 ? idade : null;
}

function mapeia(tabela) {
  const hs = tabela.headers.map((h) => semAcento(h).replace(/[:*]/g, '').trim());
  const acha = (re) => hs.findIndex((h) => re.test(h));
  const map = {
    nome: acha(R.nome), sobrenome: acha(R.sobrenome), completo: acha(R.completo),
    ticket: acha(R.ticket), email: acha(R.email), tel: acha(R.tel), doc: acha(R.doc),
    nasc: acha(R.nasc), idade: acha(R.idade),
  };
  if (map.nome < 0 && map.completo < 0) map.completo = hs.findIndex((h) => h.includes('nome'));
  // Colunas candidatas a filtro
  const n = tabela.linhas.length;
  map.cats = [];
  tabela.headers.forEach((h, i) => {
    if (R.ignora.test(hs[i])) return;
    const vals = new Set(tabela.linhas.map((l) => l[i] || '').filter(Boolean));
    if (vals.size >= 2 && vals.size <= 40 && (n < 12 || vals.size <= Math.max(6, n * 0.6))) map.cats.push(i);
  });
  return map;
}

// ---------- Junta tabelas em entradas ----------
export function processa(tabelas) {
  const entradas = [];
  const contatos = [];
  const colunasFiltro = {}; // coluna -> Set de valores
  let temIdade = false;
  tabelas.forEach((t, ti) => {
    const m = mapeia(t);
    const temBarra = {};
    m.cats.forEach((i) => { temBarra[i] = t.linhas.some((l) => (l[i] || '').includes(' | ')); });
    t.linhas.forEach((l) => {
      const completo = m.nome >= 0
        ? `${l[m.nome] || ''} ${m.sobrenome >= 0 ? l[m.sobrenome] || '' : ''}`.trim()
        : (l[m.completo >= 0 ? m.completo : 0] || '').trim();
      if (!completo) return;
      const attrs = {};
      m.cats.forEach((i) => {
        const col = t.headers[i];
        const v = (l[i] || '').trim();
        attrs[col] = v;
        (colunasFiltro[col] ||= new Set()).add(v);
        if (temBarra[i]) {
          const g = v.split(' | ')[0].trim();
          const cg = `${col} (grupo)`;
          attrs[cg] = g;
          (colunasFiltro[cg] ||= new Set()).add(g);
        }
      });
      let idade = null;
      if (m.idade >= 0) idade = parseInt(l[m.idade], 10);
      else if (m.nasc >= 0) idade = idadeDe(l[m.nasc]);
      if (Number.isFinite(idade)) { attrs.idade = idade; temIdade = true; }
      const tel = m.tel >= 0 ? (l[m.tel] || '').replace(/\D/g, '') : '';
      entradas.push({
        nome: nomeCurto(completo),
        nomeCompleto: completo.replace(/\s+/g, ' '),
        ingresso: m.ticket >= 0 ? (l[m.ticket] || '').trim() : '',
        tel4: tel ? tel.slice(-4) : '',
        origem: t.nome,
        attrs,
      });
      contatos.push({
        email: m.email >= 0 ? semAcento(l[m.email]) : '',
        tel: tel.length >= 8 ? tel.slice(-9) : '',
        doc: m.doc >= 0 ? (l[m.doc] || '').replace(/\D/g, '') : '',
      });
    });
  });
  entradas.forEach((e, i) => { e.id = 'P' + String(i + 1).padStart(4, '0'); });
  // Remove colunas de filtro inúteis (um só valor no total)
  const filtros = {};
  Object.entries(colunasFiltro).forEach(([c, set]) => {
    const vals = [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (vals.filter(Boolean).length >= 2) filtros[c] = vals;
  });
  // Grupos ("Tipo (grupo)") que repetem exatamente a coluna original não ajudam
  Object.keys(filtros).forEach((c) => {
    if (c.endsWith(' (grupo)')) {
      const base = c.slice(0, -8);
      if (filtros[base] && filtros[base].length === filtros[c].length) delete filtros[c];
    }
  });
  Object.values(entradas).forEach((e) => Object.keys(e.attrs).forEach((k) => { if (k !== 'idade' && !filtros[k]) delete e.attrs[k]; }));
  return { entradas, filtros, temIdade, duplicatas: achaDuplicatas(entradas, contatos) };
}

function achaDuplicatas(entradas, contatos) {
  const pai = entradas.map((_, i) => i);
  const raiz = (i) => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
  const motivos = {};
  const une = (a, b, motivo) => { const ra = raiz(a), rb = raiz(b); if (ra !== rb) pai[rb] = ra; (motivos[a] ||= new Set()).add(motivo); (motivos[b] ||= new Set()).add(motivo); };
  const indexa = (chave, motivo) => {
    const visto = {};
    entradas.forEach((e, i) => {
      const k = chave(e, contatos[i]);
      if (!k) return;
      if (visto[k] != null) une(visto[k], i, motivo); else visto[k] = i;
    });
  };
  indexa((e) => e.ingresso && semAcento(e.ingresso), 'mesmo nº de ingresso');
  indexa((e, c) => c.email, 'mesmo e-mail');
  indexa((e, c) => c.tel, 'mesmo telefone');
  indexa((e, c) => c.doc.length >= 8 && c.doc, 'mesmo documento');
  indexa((e) => semAcento(e.nomeCompleto).replace(/[^a-z ]/g, '').replace(/\s+/g, ' '), 'mesmo nome completo');
  const grupos = {};
  entradas.forEach((e, i) => { if (motivos[i]) (grupos[raiz(i)] ||= []).push(i); });
  return Object.values(grupos).filter((g) => g.length > 1).map((g) => ({
    ids: g.map((i) => entradas[i].id),
    motivos: [...new Set(g.flatMap((i) => [...(motivos[i] || [])]))],
    mesmoIngresso: g.every((i) => entradas[i].ingresso && semAcento(entradas[i].ingresso) === semAcento(entradas[g[0]].ingresso)),
  }));
}
