import { criaPalco } from './palco.js';
import { canalLocal, canalRemoto } from './sync.js';
import { novaSemente, ordemDoSorteio, TEMPOS, MODELOS, nomeTelao } from './core.js';
import { criaSom } from './som.js';

const $ = (id) => document.getElementById(id);
const som = criaSom();
const palco = criaPalco($('palco'), {
  som,
  aoMudarRestam(n, total) {
    $('restam').hidden = !(n > 1 && total > 1);
    $('restam').textContent = `Restam ${n}`;
  },
  aoRevelar() { $('restam').hidden = true; },
});

let ultimoEstado = null;
function aplica(estado, decorrido = 0) {
  if (!estado) return;
  ultimoEstado = estado;
  const ev = estado.evento || {};
  document.documentElement.style.setProperty('--acento', ev.acento || '#e0313b');
  const temLogo = !!ev.logo;
  $('logoEvento').hidden = !temLogo; if (temLogo) $('logoEvento').src = ev.logo;
  $('nomeEvento').textContent = temLogo ? '' : ev.nome || '';
  $('esperaLogo').hidden = !temLogo; if (temLogo) $('esperaLogo').src = ev.logo;
  if (estado.modo === 'sorteio') {
    const s = estado.sorteio;
    $('espera').hidden = true; $('hud').hidden = false;
    $('qual').textContent = s.rotulo || '';
    $('selo').hidden = !estado.palco?.teste;
    $('premio').textContent = s.premio || '';
    $('marca').hidden = !(s.marca || s.marcaLogo);
    $('marcaTexto').textContent = s.marcaLogo ? '' : s.marca || '';
    $('marcaLogo').hidden = !s.marcaLogo; if (s.marcaLogo) $('marcaLogo').src = s.marcaLogo;
    palco.mostra({ ...estado.palco, acento: ev.acento || '#e0313b', premio: s.premio }, decorrido);
  } else {
    palco.espera();
    $('hud').hidden = true; $('restam').hidden = true; $('espera').hidden = false; $('selo').hidden = true;
    $('esperaTitulo').textContent = estado.titulo || ev.nome || 'Sorteio';
    $('esperaSub').textContent = estado.sub || '';
  }
}
function recebe(m) {
  if (m?.tipo === 'estado') {
    const atraso = m.recebidoNoServidor ? 0 : 0;
    aplica(m.estado, (m.decorrido || 0) + atraso);
    $('ajuda').hidden = true;
  }
}

// ---------- Modo demonstração: telao.html?demo=octogono&n=40&tempo=medio ----------
const qs = new URLSearchParams(location.search);
if (qs.has('demo')) {
  const PRI = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Felipe', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Karina', 'Lucas', 'Marina', 'Natan', 'Olívia', 'Pedro', 'Queila', 'Rafael', 'Sofia', 'Tiago', 'Úrsula', 'Vitor', 'Wesley', 'Yasmin', 'Zeca', 'Bianca', 'Caio', 'Daniela', 'Enzo', 'Fernanda'];
  const ULT = ['Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Farias', 'Gomes', 'Holanda', 'Ibiapina', 'Jucá', 'Lima', 'Macedo', 'Nogueira', 'Oliveira', 'Pinheiro', 'Queiroz', 'Rocha', 'Sampaio', 'Teixeira', 'Uchoa', 'Vasconcelos', 'Xavier'];
  const n = Math.max(1, Math.min(400, parseInt(qs.get('n') || '40', 10)));
  const names = Array.from({ length: n }, (_, i) => nomeTelao(`${PRI[i % PRI.length]} ${ULT[(i * 7 + Math.floor(i / PRI.length)) % ULT.length]}`));
  const nv = Math.max(1, Math.min(n, parseInt(qs.get('v') || '1', 10)));
  const modelo = MODELOS[qs.get('demo')] ? qs.get('demo') : 'octogono';
  const tempo = TEMPOS[qs.get('tempo')] ? qs.get('tempo') : 'medio';
  const seed = qs.get('seed') || novaSemente();
  const ids = names.map((_, i) => String(i).padStart(4, '0'));
  const ord = ordemDoSorteio(ids, seed, 'demo', 'demo').map((x) => parseInt(x, 10));
  const estado = {
    modo: 'sorteio',
    evento: { nome: 'Demonstração', acento: qs.get('cor') ? '#' + qs.get('cor') : '#e0313b' },
    sorteio: { rotulo: `Demonstração · ${MODELOS[modelo]} · ${TEMPOS[tempo].nome}`, premio: 'Prêmio de exemplo', marca: 'Marca parceira' },
    palco: { names, order: ord, seed, modelo, tempo, dur: TEMPOS[tempo].s, nv, teste: qs.has('teste') },
  };
  aplica(estado, parseFloat(qs.get('t') || '0') * 1000);
  $('statusConexao').textContent = 'Demonstração (nomes fictícios)';
  document.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') aplica(estado, 0); });
} else {
  // ---------- Conexão ----------
  const hashSala = new URLSearchParams(location.hash.slice(1)).get('sala');
  if (hashSala) conectaRemoto(hashSala);
  else {
    const local = canalLocal(recebe);
    local.envia({ tipo: 'ola' });
    $('statusConexao').textContent = 'Conectado a este computador';
    setTimeout(() => { if (!ultimoEstado) $('ajuda').hidden = false; }, 2500);
  }
}
function conectaRemoto(sala) {
  sala = sala.toUpperCase().replace(/[^A-Z0-9]/g, '');
  history.replaceState(null, '', `#sala=${sala}`);
  const r = canalRemoto({
    sala, papel: 'telao', aoReceber: recebe,
    aoStatus(s) { $('statusConexao').textContent = s === 'conectado' ? `Sala ${sala} · conectado` : s === 'conectando' ? `Sala ${sala} · conectando…` : `Sala ${sala} · sem conexão, tentando de novo…`; },
  });
  r.envia({ tipo: 'ola' });
}
$('formSala').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('campoSala').value.trim();
  if (v.length >= 4) { $('ajuda').hidden = true; conectaRemoto(v); }
});
function ativaSom() {
  if (som.destrava()) { $('btnSom').textContent = som.liga() ? 'Som ligado' : 'Som desligado'; $('volume').hidden = false; $('volume').value = som.volume(); }
}
$('btnSom').addEventListener('click', () => {
  if (som.ativo() || $('btnSom').textContent === 'Som desligado') { som.liga(!som.liga()); }
  ativaSom();
});
$('volume').addEventListener('input', (e) => som.volume(parseFloat(e.target.value)));
$('btnTela').addEventListener('click', async () => {
  ativaSom();
  try { await document.documentElement.requestFullscreen(); } catch {}
});
document.addEventListener('fullscreenchange', () => { $('btnTela').hidden = !!document.fullscreenElement; });
let ocioso; document.addEventListener('mousemove', () => { document.body.classList.remove('limpo'); clearTimeout(ocioso); ocioso = setTimeout(() => document.body.classList.add('limpo'), 3000); });
