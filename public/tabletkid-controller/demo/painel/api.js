// Versão web de demonstração: guarda tudo só neste navegador. publicar-web.sh a coloca no lugar de api.js.
import * as s from './api-simulada.js';
export * from './api-simulada.js';
export const demonstracao = true;
export const desconectarTablet = () => s.atualizarConexao('desconectado').then(obterTablet);
export const buscarTablet = () => s.atualizarConexao('cabo').then(() => ({achou:true, enviadas:0, texto:'Tablet conectado.', passos:[]}));
const CASA = 'tablekids-v1:casa', VISUAL = 'tablekids-v1:visual';
export async function obterTablet() {
  const t = await s.obterTablet();
  return {...t, crianca:t.config.nome, casaAtiva:localStorage.getItem(CASA) !== '0', temSenha:!!pega('senhas', {}).adultos, tipoSenha:pega('senhas', {}).adultos || 'numeros', senhaCrianca:pega('senhas', {}).crianca || '', uso:pega('uso', usoInicial())};
}
export async function usarTelaDaCrianca(ativa) { localStorage.setItem(CASA, ativa ? '1' : '0'); return {casaAtiva:ativa}; }
export async function obterVisual() { try { return JSON.parse(localStorage.getItem(VISUAL)) || {}; } catch { return {}; } }
export async function salvarVisual(visual, imagens, ordem) {
  if (ordem) await s.reordenarApps(ordem);
  localStorage.setItem(VISUAL, JSON.stringify(visual));
  if (visual.papel.tipo === 'foto') for (const k of ['deitado', 'emPe']) if (imagens[k]) localStorage.setItem(VISUAL + k, imagens[k]);
  return visual;
}
export const imagemVisual = qual => localStorage.getItem(VISUAL + qual) || '';
const guarda = (k, v) => localStorage.setItem('tablekids-v1:' + k, JSON.stringify(v)), pega = (k, v) => JSON.parse(localStorage.getItem('tablekids-v1:' + k)) || v;
export async function salvarSenha(d) { const s = pega('senhas', {}); s[d.quem] = d.remover ? '' : d.tipo; guarda('senhas', s); return {salva:true}; }
const dia = (id, nome, fim, total, sessao, pausa) => ({id, nome, inicio:480, fim, total, sessao, pausa});
export const verTempo = async () => pega('tempo', {ligado:true, mensagem:'', feriado:'feriado', datas:[], modelos:[dia('normal', 'Dia normal', 1200, 240, 120, 120), dia('fds', 'Final de semana', 1200, 240, 120, 120), dia('feriado', 'Feriado', 1260, 360, 120, 60), dia('ferias', 'Férias', 1260, 300, 120, 60)], semana:['fds', ...Array(5).fill('normal'), 'fds']});
export async function salvarTempo(d) { guarda('tempo', d); return d; }
export async function tempoAcao(acao, minutos) {
  const u = pega('uso', usoInicial());
  if (acao === 'travar' || acao === 'soltar') { u.travado = acao === 'travar'; u.motivo = u.travado ? 'travado' : ''; }
  else { u.pedido = null; if (acao === 'extra') Object.assign(u, {resta:u.resta + minutos * 6e4, travado:false, motivo:''}); }
  guarda('uso', u); return {uso:u};
}
const usoInicial = () => ({guarda:true, usado:48e5, resta:24e5, motivo:'', volta:0, travado:false, pedido:{minutos:30, em:Date.now(), status:'pendente'}});
export async function montarEspelho(alvo) { const i = new Image(); i.alt = 'Captura simulada do tablet'; i.src = URL.createObjectURL(await s.capturarTela()); alvo.replaceChildren(i); }
