// Versão web de demonstração: guarda tudo só neste navegador. publicar-web.sh a coloca no lugar de api.js.
import * as s from './api-simulada.js';
export * from './api-simulada.js';
export const demonstracao = true;
const CASA = 'tablekids-v1:casa', VISUAL = 'tablekids-v1:visual';
export async function obterTablet() {
  const t = await s.obterTablet();
  return {...t, crianca:t.config.nome, casaAtiva:localStorage.getItem(CASA) !== '0', temSenha:false};
}
export async function usarTelaDaCrianca(ativa) { localStorage.setItem(CASA, ativa ? '1' : '0'); return {casaAtiva:ativa}; }
export async function obterVisual() { try { return JSON.parse(localStorage.getItem(VISUAL)) || {}; } catch { return {}; } }
export async function salvarVisual(visual, imagens) {
  localStorage.setItem(VISUAL, JSON.stringify(visual));
  if (visual.papel.tipo === 'foto') for (const k of ['deitado', 'emPe']) if (imagens[k]) localStorage.setItem(VISUAL + k, imagens[k]);
  return visual;
}
export const imagemVisual = qual => localStorage.getItem(VISUAL + qual) || '';
export async function mudarSenha(_, nova) { if (!/^\d{4,8}$/.test(nova)) throw new Error('A senha precisa ter de 4 a 8 números.'); return {salva:true}; }
export async function montarEspelho(alvo) { const i = new Image(); i.alt = 'Captura simulada do tablet'; i.src = URL.createObjectURL(await s.capturarTela()); alvo.replaceChildren(i); }
