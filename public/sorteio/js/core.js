// Núcleo auditável do sorteador.
// Tudo aqui é determinístico: com a mesma lista congelada, a mesma semente e a
// mesma chave de sorteio, o resultado é sempre o mesmo, em qualquer aparelho.

// ---------- SHA-256 (implementação pura, funciona offline e fora de HTTPS) ----------
const K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);

export function sha256Bytes(bytes) {
  const l = bytes.length;
  const withPad = ((l + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(withPad);
  m.set(bytes); m[l] = 0x80;
  const bits = l * 8;
  const dv = new DataView(m.buffer);
  dv.setUint32(withPad - 4, bits >>> 0);
  dv.setUint32(withPad - 8, Math.floor(bits / 4294967296));
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const W = new Uint32Array(64);
  for (let off = 0; off < withPad; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15], b = W[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
  return out;
}
const enc = new TextEncoder();
export const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const sha256 = (str) => toHex(sha256Bytes(enc.encode(str)));

// ---------- Semente ----------
export function novaSemente() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return toHex(b);
}

// ---------- Lista congelada ----------
// Cada entrada: { id: "P001", nome: "Ana Souza", attrs: { "Tipo de ingresso": "...", idade: 31 } }
export function listaCanonica(entradas) {
  const ord = [...entradas].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return JSON.stringify(ord.map((e) => {
    const attrs = {};
    Object.keys(e.attrs || {}).sort().forEach((k) => { attrs[k] = e.attrs[k]; });
    return [e.id, e.nome, attrs];
  }));
}
export const hashLista = (entradas) => sha256(listaCanonica(entradas));

// ---------- Fluxo de números aleatórios auditável ----------
// bloco k = SHA-256("semente|hashLista|chave|k"); cada bloco rende 8 inteiros de 32 bits.
export class Fluxo {
  constructor(semente, hashL, chave) {
    this.base = `${semente}|${hashL}|${chave}|`;
    this.k = 0; this.buf = [];
  }
  u32() {
    if (!this.buf.length) {
      const b = sha256Bytes(enc.encode(this.base + this.k++));
      const dv = new DataView(b.buffer);
      for (let i = 7; i >= 0; i--) this.buf.push(dv.getUint32(i * 4));
    }
    return this.buf.pop();
  }
  // inteiro uniforme em [0, n) por amostragem com rejeição (sem viés)
  int(n) {
    const lim = Math.floor(4294967296 / n) * n;
    let x;
    do { x = this.u32(); } while (x >= lim);
    return x % n;
  }
}

// Ordem de eliminação: Fisher-Yates sobre os ids elegíveis em ordem alfabética de id.
// O último da ordem é o ganhador.
export function ordemDoSorteio(idsElegiveis, semente, hashL, chave) {
  const a = [...idsElegiveis].sort();
  const f = new Fluxo(semente, hashL, chave);
  for (let i = a.length - 1; i > 0; i--) {
    const j = f.int(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a; // a[a.length-1] = ganhador
}


// ---------- V2: sorteio ponderado e vários vencedores ----------
// pesos = { col: "Tipo de ingresso", valores: { "Signature": 2 } } (inteiros 1..10; padrão 1)
export function pesoDe(entrada, pesos) {
  if (!pesos || !pesos.col) return 1;
  const w = parseInt(pesos.valores?.[String(entrada.attrs?.[pesos.col] ?? '')], 10);
  return Number.isFinite(w) && w >= 1 ? Math.min(w, 10) : 1;
}
// Amostragem sequencial sem reposição, do 1º lugar para trás:
// a cada passo escolhe um número em [0, soma dos pesos restantes) e anda na lista
// (ids em ordem alfabética). O 1º escolhido é o 1º lugar. Devolve a ordem de
// eliminação: o último elemento é o 1º lugar, o penúltimo o 2º, e assim por diante.
export function ordemPonderada(itens, semente, hashL, chave) {
  const resto = [...itens].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const f = new Fluxo(semente, hashL, chave);
  let total = resto.reduce((s, x) => s + x.peso, 0);
  const escolhidos = [];
  while (resto.length) {
    let r = f.int(total), k = 0;
    while (r >= resto[k].peso) { r -= resto[k].peso; k++; }
    total -= resto[k].peso;
    escolhidos.push(resto.splice(k, 1)[0].id);
  }
  return escolhidos.reverse();
}

// Remove numeração no começo ("1.", "2)", "3 -", "04:") e espaços extras
export function limpaNome(s) {
  return String(s ?? '').replace(/^\s*(n[ºo°]\s*)?\d{1,4}\s*[.)\-–:º°]+\s*/i, '').replace(/\s+/g, ' ').trim();
}
export const nomeCortado = (s) => /(\.\.\.|…)\s*$/.test(String(s || '').trim()) || /(\.\.\.|…)/.test(String(s || ''));

// "Tiago Pamplona" -> "T. Pamplona"; "Antônio Mendonça de Barros Filho" -> "A. Barros Filho"
export function nomeTelao(completo) {
  const limpo = limpaNome(completo).replace(/(\.\.\.|…)/g, '').trim();
  const cap = (w) => w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1).toLocaleLowerCase('pt-BR');
  const partes = limpo.split(' ').filter((w) => w && !/^(da|de|do|das|dos|e|d')$/i.test(w));
  if (!partes.length) return '';
  if (partes.length === 1) return cap(partes[0]);
  let ult = cap(partes[partes.length - 1]);
  if (/^(filho|junior|júnior|neto|jr\.?|sobrinho|segundo|terceiro)$/i.test(ult) && partes.length > 2) ult = `${cap(partes[partes.length - 2])} ${ult}`;
  return `${partes[0].charAt(0).toLocaleUpperCase('pt-BR')}. ${ult}`;
}

// ---------- Filtros "Quem participa" ----------
// filtro = { todos: true } ou { todos:false, cat: { coluna: [valores] }, idade: {min, max} }
export function aplicaFiltro(entradas, filtro, excluir = []) {
  const fora = new Set(excluir);
  return entradas.filter((e) => {
    if (fora.has(e.id)) return false;
    if (!filtro || filtro.todos) return true;
    for (const [col, vals] of Object.entries(filtro.cat || {})) {
      if (vals && vals.length && !vals.includes(String(e.attrs?.[col] ?? ''))) return false;
    }
    if (filtro.idade && (filtro.idade.min != null || filtro.idade.max != null)) {
      const id = e.attrs?.idade;
      if (typeof id !== 'number') return false;
      if (filtro.idade.min != null && id < filtro.idade.min) return false;
      if (filtro.idade.max != null && id > filtro.idade.max) return false;
    }
    return true;
  });
}

export function descreveFiltro(filtro) {
  if (!filtro || filtro.todos) return 'Todos';
  const p = [];
  for (const [col, vals] of Object.entries(filtro.cat || {})) if (vals?.length) p.push(`${col}: ${vals.join(', ')}`);
  if (filtro.idade && (filtro.idade.min != null || filtro.idade.max != null))
    p.push(`Idade ${filtro.idade.min ?? '…'} a ${filtro.idade.max ?? '…'}`);
  return p.length ? p.join(' · ') : 'Todos';
}

// ---------- PRNG visual (não auditável, só para a encenação) ----------
export function mulberry(seedStr) {
  let s = parseInt(sha256(seedStr).slice(0, 8), 16) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Modelos e tempos ----------
export const MODELOS = {
  octogono: 'Octógono',
  apagao: 'Apagão',
  plinko: 'Plinko',
  corrida: 'Corrida de bolinhas',
  roleta: 'Roleta',
};
export const TEMPOS = {
  rapido: { nome: 'Rápido', s: 10 },
  medio: { nome: 'Médio', s: 25 },
  longo: { nome: 'Longo', s: 40 },
  emocao: { nome: 'Longo com emoção', s: 60 },
};

// Escolha inteligente: alterna modelos ainda não usados no evento e
// guarda o tempo mais longo para o último sorteio (o prêmio principal).
export function escolhaInteligente(indice, total, nElegiveis, usados, rnd) {
  const ordem = ['octogono', 'plinko', 'corrida', 'roleta', 'apagao'];
  let modelo = ordem.find((m) => !usados.includes(m)) || ordem[Math.floor(rnd() * ordem.length)];
  let tempo = 'medio';
  if (nElegiveis <= 3) tempo = 'rapido';
  else if (indice === total - 1) tempo = 'emocao';
  else if (nElegiveis > 60) tempo = 'longo';
  return { modelo, tempo };
}

// "Primeiro e último nome"
export function nomeCurto(nome, sobrenome = '') {
  const limpa = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const partes = limpa(`${limpa(nome)} ${limpa(sobrenome)}`).split(' ').filter(Boolean);
  if (!partes.length) return '';
  const cap = (w) => w.length <= 3 && /^(da|de|do|das|dos|e)$/i.test(w) ? w.toLowerCase()
    : w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1).toLocaleLowerCase('pt-BR');
  if (partes.length === 1) return cap(partes[0]);
  let ult = partes[partes.length - 1];
  if (/^(filho|junior|júnior|neto|jr\.?|sobrinho)$/i.test(ult) && partes.length > 2) ult = `${partes[partes.length - 2]} ${ult}`;
  return `${cap(partes[0])} ${ult.split(' ').map(cap).join(' ')}`;
}
