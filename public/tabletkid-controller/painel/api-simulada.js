// Contrato simulado do painel. As rotas e os textos da interface vivem em painel.js.
const NS = 'tablekids-v1:';
let source;
const wait = (time = 130) => new Promise(resolve => setTimeout(resolve, time));
const json = async url => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Não foi possível ler os dados do painel.');
  return response.json();
};
const copy = value => JSON.parse(JSON.stringify(value));
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(NS + key)) ?? copy(fallback); }
  catch { return copy(fallback); }
}
function write(key, value) {
  localStorage.setItem(NS + key, JSON.stringify(value));
  return copy(value);
}
async function base() {
  if (!source) {
    source = Promise.all([
      json('dados/tablet.json'), json('dados/apps.json'), json('dados/jogos.json'),
      json('dados/temas.json'), json('../tablet/dados/config.json')
    ]).catch(error => { source = null; throw error; });
  }
  return source;
}
export async function obterTablet() {
  const [tablet, , , , config] = await base();
  return {...read('tablet', tablet), config: read('config', config)};
}
async function ligado() {
  const tablet = await obterTablet();
  if (!tablet.macEncontrado) throw new Error('Mac não encontrado. Confira se ele está ligado e na mesma rede Wi-Fi.');
  if (tablet.conexao === 'desconectado') throw new Error('Tablet desconectado. Conecte o tablet e tente de novo.');
  return tablet;
}
export async function atualizarConexao(conexao) {
  const [tablet] = await base();
  await wait();
  if (!['wifi','cabo','desconectado','sem-mac'].includes(conexao)) throw new Error('Escolha uma conexão válida.');
  const next = {...tablet, macEncontrado:conexao !== 'sem-mac', conexao:conexao === 'sem-mac' ? 'desconectado' : conexao};
  write('tablet', next);
  return obterTablet();
}
export async function listarApps() {
  const [, apps] = await base();
  return read('apps', apps);
}
async function mudarApps(change) {
  await ligado();
  await wait();
  return write('apps', change(await listarApps()));
}
export async function mudarVisibilidade(id, visivel) {
  return mudarApps(apps => apps.map(app => app.id === id ? {...app, visivel:Boolean(visivel)} : app));
}
export async function reordenarApps(ids) {
  return mudarApps(apps => {
    const index = new Map(apps.map(app => [app.id, app]));
    const ordered = [];
    for (const id of ids) {
      if (index.has(id)) { ordered.push(index.get(id)); index.delete(id); }
    }
    return [...ordered, ...index.values()];
  });
}
export async function salvarCategorias(alteracoes) {
  const categorias = new Map(alteracoes.map(item => [item.id, item.categoria.trim()]));
  return mudarApps(apps => apps.map(app => categorias.has(app.id) ? {...app, categoria:categorias.get(app.id) || 'Sem categoria'} : app));
}
export async function desinstalarApp(id) {
  return mudarApps(apps => apps.filter(app => app.id !== id));
}
export async function instalarApk(file, report = () => {}) {
  await ligado();
  if (!file || !/\.apk$/i.test(file.name) || !file.size) throw new Error('Escolha um arquivo APK válido e tente de novo.');
  if (file.size > 1024 * 1024 * 1024 || /(?:corrompido|invalido)/i.test(file.name)) {
    throw new Error('Não foi possível instalar este APK. Confira o arquivo e tente novamente.');
  }
  for (const value of [10, 36, 62, 88, 100]) { await wait(165); report(value); }
  const id = 'apk-' + Date.now();
  const app = {id,nome:file.name.replace(/\.apk$/i,''),icone:'apps',categoria:'Instalados',tamanhoMb:Math.max(.1,Math.round(file.size/104857.6)/10),visivel:false};
  await mudarApps(apps => [...apps, app]);
  return app;
}
export async function listarJogos() {
  const [, , jogos] = await base();
  return jogos.map(jogo => ({...jogo, enviado:read('jogos-enviados',[]).includes(jogo.id)}));
}
export async function testarJogo(id) {
  const jogo = (await listarJogos()).find(item => item.id === id);
  if (!jogo) throw new Error('Este jogo não foi encontrado.');
  return {...jogo, teste:'reconhecer-capa'};
}
export async function enviarJogo(id) {
  await ligado();
  const jogo = (await listarJogos()).find(item => item.id === id);
  if (!jogo) throw new Error('Este jogo não foi encontrado.');
  await mudarApps(apps => apps.some(app => app.id === 'jogo-' + id) ? apps :
    [...apps, {id:'jogo-' + id,nome:jogo.nome,icone:jogo.icone,categoria:'Jogos da família',visivel:true,tamanhoMb:16}]);
  write('jogos-enviados',[...new Set([...read('jogos-enviados',[]),id])]);
  return jogo;
}
export async function listarTemas() {
  const [, , , themes] = await base();
  const templates = await Promise.all(themes.map(async tema => ({
    ...tema, dados:await json('../tablet/temas/' + encodeURIComponent(tema.id) + '/tema.json')
  })));
  return [...templates, ...read('temas-salvos',[])];
}
export async function salvarTema(theme) {
  await wait();
  const id = 'meu-' + Date.now();
  const saved = {...copy(theme), id, dados:{...copy(theme.dados), id, nome:theme.nome}};
  write('temas-salvos',[...read('temas-salvos',[]),saved]);
  return saved;
}
export async function enviarParaTablet(draft) {
  await ligado();
  await wait(460);
  const {config} = await obterTablet();
  return write('config',{
    ...config,nome:draft.nome,temaId:draft.tema.id,temaOrigem:draft.origem,tema:copy(draft.tema),
    origemPersonagem:draft.origemPersonagem || draft.origem,rotuloPersonagem:draft.rotuloPersonagem
  });
}
export async function iniciarEspelho() {
  await ligado(); await wait(180);
  return {ativo:true,orientacao:'deitado'};
}
export async function pararEspelho() { await wait(); return {ativo:false}; }
export async function enviarComando(comando, detalhes = {}) {
  await ligado();
  return {aceito:true,comando,detalhes};
}
export async function capturarTela() {
  await ligado();
  return new Blob([
    '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="600" viewBox="0 0 1024 600"><rect width="1024" height="600" fill="#211E31"/><text x="512" y="306" text-anchor="middle" font-family="sans-serif" font-size="34" fill="#F7F2EB">Captura simulada do tablet</text></svg>'
  ], {type:'image/svg+xml'});
}
export async function mudarSenha(atual, nova) {
  await wait();
  if (!/^\d{4}$/.test(nova)) throw new Error('A nova senha precisa ter quatro números.');
  const {config} = await obterTablet();
  if (atual !== config.senha) throw new Error('A senha atual não confere.');
  write('config',{...config,senha:nova});
  return {salva:true};
}
