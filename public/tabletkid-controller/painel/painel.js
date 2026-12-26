import * as api from './api.js';
import {criarPersonalizar} from './personalizar.js';
import {criarSenhas} from './senhas.js';
import {criarTempo} from './tempo.js';
import {criarAvisos} from './avisos.js';
import {criarConexao} from './conexao.js';
import {criarPuxar} from './atualizar.js';

const telas = {
  inicio:['Início','inicio'], 'ao-vivo':['Tela ao vivo','tela'], apps:['Apps','apps'], loja:['Loja','busca'],
  instalar:['Instalar','instalar'], jogos:['Meus jogos','jogos'], personalizar:['Personalizar','paleta'],
  tempo:['Tempo','relogio'], senhas:['Senhas','cadeado'],
  ajustes:['Ajustes','ajustes'], 'primeiro-uso':['Primeiro uso','externo']
};
if (api.podeInstalar===false) delete telas.instalar;
if (!api.abrirNoTablet) delete telas.loja;
const main = document.querySelector('#conteudo');
const dialogo = document.querySelector('#dialogo');
const nav = document.querySelector('#navegacao');
const aviso = document.querySelector('#mensagem');
const clone = value => JSON.parse(JSON.stringify(value));
const html = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const slug = value => /^[a-z0-9-]+$/.test(value || '') ? value : 'apps';
const ico = id => '<span class="ico" aria-hidden="true" style="--icone:url(../compartilhado/icones/'+slug(id)+'.svg)"></span>';
const btn = (label, action, {icon, cls='', value='', disabled=false, glyph=false, pressed, title, accessibleName}={}) =>
  '<button type="button" class="btn '+cls+(glyph?' icone':'')+'" data-action="'+action+'"'+
  (value!==''?' data-value="'+html(value)+'"':'')+(disabled?' disabled':'')+
  (pressed===undefined?'':' aria-pressed="'+pressed+'"')+(glyph||accessibleName?' aria-label="'+html(accessibleName||label)+'"':'')+
  (glyph?' data-dica="'+html(title||label)+'"':title?' title="'+html(title)+'"':'')+'>'+(icon?ico(icon):'')+(glyph?'':html(label))+'</button>';
const link = (label, route, icon, cls='btn') => !Object.hasOwn(telas,route) ? '' : '<a class="'+cls+'" href="#'+route+'">'+ico(icon)+html(label)+(cls==='atalho'?ico('seta-direita'):'')+'</a>';
const tag = (label, type='offline', icon) => '<span class="pilula '+type+'">'+(icon?ico(icon):'')+html(label)+'</span>';
const heading = (title, text, actions='') => '<header class="titulo"><div><h1>'+title+'</h1><p>'+text+'</p></div>'+(actions?'<div class="acoes">'+actions+'</div>':'')+'</header>';
const icoApp = a => a.icone.startsWith('/') ? '<img class="icone-real" src="'+html(a.icone)+'" alt="" width="56" height="56">' : ico(a.icone);
const field = (label, control) => '<label class="campo"><span>'+label+'</span>'+control+'</label>';
const opt = (value,label,current) => '<option value="'+html(value)+'"'+(value===current?' selected':'')+'>'+html(label)+'</option>';
const asset = (id,file) => '../tablet/temas/'+slug(id)+'/'+encodeURIComponent(file);
const nfmt = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
const estado = {
  loja:{q:'',achados:null,instalacao:null}, aberto:'',
  tablet:null, apps:[], jogos:[], temas:[],
  busca:'', grupo:'', appAberto:'', arrastando:false, upload:{}, passo:0,
  espelho:{ativo:false,orientacao:'deitado',ampliada:false}, carregando:true
};
const modoSistema = matchMedia('(prefers-color-scheme: dark)');
let modo = localStorage.getItem('tablekids-v1:modo') || 'sistema';
let timer;
let tarefa = false;
let operacaoDialogo;
main.classList.add('conteudo');

function rota() {
  const id = location.hash.slice(1);
  return Object.hasOwn(telas,id) ? id : 'inicio';
}
function conexao() {
  if (!estado.tablet) return ['Carregando','offline','tela'];
  if (!estado.tablet.macEncontrado) return ['Mac não encontrado','atencao','wifi'];
  if (estado.tablet.conexao === 'desconectado') return ['Não conectado','offline','tela'];
  return estado.tablet.conexao === 'cabo' ? ['Conectado por cabo','sucesso','cabo'] : ['Conectado por Wi-Fi','sucesso','wifi'];
}
/** Dá para mudar as coisas: com o Mac no ar, o que for feito sem o tablet fica guardado e vai depois. */
const pode = () => !!estado.tablet?.macEncontrado;
const conectado = () => !!estado.tablet?.macEncontrado && estado.tablet.conexao !== 'desconectado';
function atualizarModo() {
  document.documentElement.dataset.modo = modo==='sistema' ? (modoSistema.matches?'escuro':'claro') : modo;
}
function escreverAviso(texto) {
  clearTimeout(timer);
  aviso.textContent = texto;
  timer = setTimeout(() => { aviso.textContent = ''; }, 3600);
}
function feito(texto) {
  if (conectado()) return escreverAviso(texto);
  escreverAviso('Guardado. Vai para o tablet quando ele conectar.');
  api.obterTablet().then(t=>{ estado.tablet=t; vinculo.pintarFaixa(); }).catch(()=>{}); // a faixa conta o que está guardado
}
function cabecalho() {
  document.querySelector('#topo').innerHTML =
    '<a href="#inicio" class="brand"><img src="../marca/favicon.svg?v=2" alt="" width="56" height="56"><b>Tablekids <small>Controller</small></b></a>'+
    '<div class="topo-acao">'+tag(...conexao())+btn('Atualizar tudo','atualizar',{icon:'girar',glyph:true,cls:'so-largo'})+(conectado()&&api.desconectarTablet?btn('Desconectar','desconectar',{cls:'so-largo'}):'')+btn('Abrir menu','menu',{icon:'menu',glyph:true}).replace('<button ','<button id="menu-mobile" aria-controls="navegacao" aria-expanded="'+(nav.dataset.aberto==='true')+'" ')+ '</div>';
  nav.innerHTML = Object.entries(telas).map(([id,[label,icon]]) =>
    '<a class="link" href="#'+id+'"'+(rota()===id?' aria-current="page"':'')+'>'+ico(icon)+label+'</a>').join('')+'<button type="button" class="link so-estreito" data-action="atualizar">'+ico('girar')+'Atualizar tudo</button>'+(conectado()&&api.desconectarTablet?'<button type="button" class="link so-estreito" data-action="desconectar">'+ico('fechar')+'Desconectar</button>':'');
}

function card(title, body, suffix='', className='') {
  return '<section class="card'+(className?' '+className:'')+'"><header><h2>'+title+'</h2>'+suffix+'</header>'+body+'</section>';
}
// Seção que abre no clique. As abertas são lembradas, para a tela não fechar tudo a cada mudança.
const abertas=new Set();
const secao=(id,title,body,suffix='')=>'<details class="card secao" data-secao="'+html(id)+'"'+(abertas.has(id)?' open':'')+'><summary><h2>'+title+'</h2><span class="secao-lado">'+suffix+ico('abrir')+'</span></summary><div class="secao-corpo">'+body+'</div></details>';
document.addEventListener('toggle',e=>{ const id=e.target.dataset?.secao; if(id&&e.target.isConnected) abertas[e.target.open?'add':'delete'](id); },true);
// A situação da conexão fica na faixa do alto (conexao.js), igual em todas as telas.
const alertaConexao=()=>'';
function inicio() {
  const {tablet}=estado;
  const estat = (label,value,icon)=>'<div class="estat">'+ico(icon)+'<div><strong>'+html(value)+'</strong><small>'+label+'</small></div></div>';
  return heading('Início','Acompanhe o tablet e escolha o que aparece na tela da criança.')+alertaConexao()+avisos.convite()+
    (api.demonstracao?'<p class="aviso" role="status">'+ico('olho')+'<span>Versão de demonstração. Os dados são de exemplo e nada aqui muda um tablet de verdade.</span></p>':'')+
    '<div class="painel-grade">'+card('Visão do tablet',
      '<div class="estatisticas">'+estat('Bateria',tablet.vistoEm===0?'—':tablet.bateria+'%','bateria')+
      estat('Espaço livre',tablet.vistoEm===0?'—':nfmt.format(tablet.livreGb)+' GB','espaco')+'</div>'+
      (tablet.macEncontrado&&tablet.vistoEm!==0&&!api.demonstracao?'<figure class="tela-agora'+(conectado()?'':' parada')+'"><img src="'+api.urlCaptura()+'" alt="'+(conectado()?'Tela do tablet agora':'Última imagem da tela do tablet')+'"></figure>':''),tag(tablet.nome,'offline','tela'))+
    card('Atalhos','<div class="atalhos">'+[['Tela ao vivo','ao-vivo','tela'],['Gerenciar apps','apps','apps'],['Loja','loja','busca'],['Personalizar','personalizar','paleta'],
    ['Instalar APK','instalar','instalar'],['Meus jogos','jogos','jogos']].map(row=>link(...row,'atalho')).join('')+'</div>')+'</div>';
}

function aoVivo() {
  const s=estado.espelho;
  return heading('Tela ao vivo',api.abrirNoTablet?'Toque na imagem para usar o tablet. Arraste para rolar.':'Acompanhe o tablet e envie comandos pela tela.')+alertaConexao()+
    (estado.aberto&&s.ativo?'<div class="aviso" role="status">'+ico('externo')+'<span>'+html(estado.aberto)+'</span>'+btn('Concluir','concluir',{cls:'primario'})+'</div>':'')+
    card('Espelho do tablet',
      '<div class="espelho '+(s.orientacao==='em-pe'?'em-pe ':'')+(s.ampliada?'gigante':'')+'" data-action="toque" data-field="visor">'+
      '<div id="espelho-feed" class="espelho-feed" data-field="espelho-feed">'+(!s.ativo&&!conectado()&&pode()&&estado.tablet.vistoEm&&!api.demonstracao?'<img class="parada" src="'+api.urlCaptura()+'" alt="Última imagem da tela do tablet">':'')+'</div>'+
      '<div class="espelho-copia" id="espelho-copia">'+ico('tela')+'<p>'+ (s.ativo?'Abrindo a imagem do tablet…':conectado()?'Espelho parado':'Sem imagem ao vivo')+'</p>'+
      '<small class="espelho-tema">'+(s.ativo?'Pode levar alguns segundos.':conectado()?'Toque em Iniciar espelho.':'Esta é a última imagem. Reconecte para usar o tablet por aqui.')+'</small></div>'+
      btn('Fechar tela cheia','ampliar',{icon:'fechar',glyph:true,cls:'sair-ampliada'})+'</div>'+
      '<div class="espelho-controls acoes">'+
      btn(s.ativo?'Parar espelho':'Iniciar espelho','espelho',{icon:'tela',cls:'primario',disabled:!conectado()})+
      btn('Voltar','comando',{icon:'seta-esquerda',value:'voltar',disabled:!s.ativo})+
      btn('Início','comando',{icon:'inicio',value:'inicio',disabled:!s.ativo})+
      btn('Girar','girar',{icon:'girar',disabled:!s.ativo})+
      btn('Captura','capturar',{icon:'camera',disabled:!s.ativo})+
      btn('Tela cheia','ampliar',{icon:'expandir',disabled:!s.ativo})+'</div>',
      tag(s.ativo?'Espelho iniciado':'Espelho parado',s.ativo?'sucesso':'offline'));
}
function filtrarApps() {
  const termo=estado.busca.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return estado.apps.filter(app=>
    (!estado.grupo || estado.grupo===app.categoria) &&
    app.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(termo));
}
/** Lista curta: ícone e nome. O toque abre as opções daquele app, uma linha por vez. */
function opcoesDoApp(app) {
  const off=!pode(), pasta=estudio.pastaDe(app.id);
  const op=(rotulo,acao,icon,extra={})=>'<span class="opcao-app">'+btn(rotulo,acao,{icon,value:app.id,glyph:true,disabled:off,accessibleName:rotulo+': '+app.nome,...extra})+'<small aria-hidden="true">'+rotulo+'</small></span>';
  return '<div class="app-opcoes"><p class="campo-ajuda">'+(app.apagando?'Será apagado quando o tablet conectar. Para desistir, abra Ver, no alto, e tire da lista.':(app.visivel?'Aparece para o '+html(estado.tablet.crianca)+(pasta?', na pasta '+html(pasta.nome):''):'Escondido do '+html(estado.tablet.crianca))+' · '+html(app.categoria)+' · '+nfmt.format(app.tamanhoMb)+' MB')+'</p>'+
    (app.apagando?'':'<div class="acoes">'+op(app.visivel?'Esconder':'Mostrar','visibilidade','olho',{cls:app.visivel?'':'primario'})+
    op(pasta?'Mudar de pasta':'Pôr em pasta','pasta','pasta',{disabled:off||!app.visivel,title:app.visivel?'':'Mostre o app antes de pôr em pasta'})+
    op('Categoria','agrupar','etiqueta')+
    (api.abrirNoTablet?op('Abrir no tablet','abrir','externo',{disabled:!conectado(),title:conectado()?'':'Abrir no tablet (precisa estar conectado)'}):'')+
    op('Apagar','remover','lixeira',{cls:'apaga',disabled:off||app.fabrica,title:app.fabrica?'Veio de fábrica: só dá para esconder':''})+'</div>')+'</div>';
}
function linhasApps() {
  const apps=filtrarApps();
  if (!apps.length) return '<p class="vazio" role="status">'+(estado.apps.length?'Nenhum app corresponde à busca.':'Ainda não há apps instalados.')+'</p>';
  return '<ul class="app-curta">'+apps.map(app=>{
    const aberto=estado.appAberto===app.id;
    return '<li class="'+(aberto?'aberto ':'')+(app.visivel&&!app.apagando?'':'oculto')+'"><button type="button" class="app-topo" data-action="app-abrir" data-value="'+html(app.id)+'" aria-expanded="'+aberto+'"><span class="app-icone">'+icoApp(app)+'</span><strong>'+html(app.nome)+'</strong>'+
      (app.apagando?'<small>apagar</small>':app.visivel?'':'<small>oculto</small>')+ico('abrir')+'</button>'+(aberto?opcoesDoApp(app):'')+'</li>';
  }).join('')+'</ul>';
}
function apps() {
  const grupos=[...new Set(estado.apps.map(item=>item.categoria))];
  return heading('Apps','Toque em um app para ver as opções dele.',link('Procurar na loja','loja','busca')+link('Instalar APK','instalar','instalar'))+
    '<div class="apps-grade">'+card('Na tela do '+html(estado.tablet.crianca),estudio.miniatura()+'<p class="acoes centro">'+link('REORGANIZAR','personalizar','mover','btn primario grande')+'</p>','','apps-tela')+
    card('Todos os apps',
      '<div class="ferramentas curtas"><input type="search" data-field="busca" aria-label="Buscar por nome" value="'+html(estado.busca)+'" placeholder="Buscar">'+
      (grupos.length>1?'<select data-field="grupo" aria-label="Categoria">'+opt('','Todas as categorias',estado.grupo)+grupos.map(g=>opt(g,g,estado.grupo)).join('')+'</select>':'')+'</div>'+
      '<div id="lista-apps">'+linhasApps()+'</div>',tag(estado.apps.filter(item=>item.visivel).length+' de '+estado.apps.length+' aparecem','offline','olho'))+'</div>';
}
function loja() {
  const l=estado.loja, i=l.instalacao, ocupado=i?.status==='instalando', off=!conectado(), semMac=!pode();
  return heading('Loja','Escolha os apps por aqui. Todo app novo fica oculto até você liberar em Apps.')+alertaConexao()+
    '<div class="pilha">'+card('Play Store','<p class="muted">A loja abre no tablet e aparece aqui, na Tela ao vivo. Você toca em Instalar pela imagem. Também aceita um link da Play Store.'+(off?' Precisa do tablet conectado.':'')+'</p>'+
      '<form class="busca-loja" data-action="play">'+field('Nome do app ou link','<input name="q" type="search" maxlength="200" placeholder="Netflix" autocomplete="off"'+(off?' disabled':'')+'>')+'<button class="btn primario" type="submit"'+(off?' disabled':'')+'>Procurar na Play Store</button></form><p role="alert" id="retorno-play"></p>')+
    card('Apps livres','<p class="muted">Catálogo F-Droid, de código aberto. Instala direto, sem conta Google. A busca funciona melhor em inglês.</p>'+
      '<form class="busca-loja" data-action="livre">'+field('O que procurar','<input name="q" type="search" required maxlength="80" value="'+html(l.q)+'" placeholder="puzzle" autocomplete="off"'+(semMac?' disabled':'')+'>')+'<button class="btn primario" type="submit"'+(semMac?' disabled':'')+'>Procurar</button></form>'+
      '<div class="acoes sugestoes">'+[['Quebra-cabeça','puzzle'],['Memória','memory game'],['Desenho','drawing'],['Matemática','math'],['Letras','alphabet'],['Música','piano']].map(([n,q])=>btn(n,'livre-sugestao',{value:q,disabled:semMac})).join('')+'</div><p role="alert" id="retorno-livre"></p>'+
      (i?.status?'<div class="aviso '+({erro:'erro',pronto:'sucesso'}[i.status]||'')+'" role="status"><span>'+html(ocupado?'Instalando. Apps grandes levam alguns minutos.':i.mensagem)+'</span>'+(i.status==='pronto'?link('Ver em Apps','apps','apps'):'')+'</div>':'')+
      (l.achados?l.achados.length?'<ul class="app-lista">'+l.achados.map(a=>'<li class="app-item"><span class="app-icone">'+(a.icone?'<img class="icone-real" src="'+html(a.icone)+'" alt="" width="56" height="56" loading="lazy">':ico('apps'))+'</span><div class="meta"><strong>'+html(a.nome)+'</strong><small>'+html(a.resumo)+'</small></div><div class="acoes"><a class="btn" href="'+html(a.url)+'" target="_blank" rel="noopener">Detalhes</a>'+
        (a.instalado?tag('Instalado','sucesso','check'):btn(ocupado&&i.id===a.id?'Instalando…':'Instalar','livre-instalar',{value:a.id,cls:'primario',disabled:semMac||ocupado,accessibleName:'Instalar '+a.nome}))+'</div></li>').join('')+'</ul>':'<p class="vazio">Nada encontrado. Tente outra palavra, em inglês.</p>':''))+'</div>';
}
async function mostrarNoTablet(pedido,texto) {
  const r=await api.abrirNoTablet(pedido);
  estado.aberto='play' in pedido&&!r.contas?'Falta entrar com uma conta Google no tablet. Faça isso na tela dele, uma vez só.':texto;
  if(rota()!=='ao-vivo') { location.hash='ao-vivo'; await new Promise(ok=>setTimeout(ok,60)); }
  if(!estado.espelho.ativo) await actions.espelho(); else render();
}
async function buscarLivres(q) {
  estado.loja={...estado.loja,q,achados:await api.buscarLoja(q)};
  if(rota()==='loja') render();
}
function instalar() {
  const u=estado.upload;
  const detail = u.status==='enviando' ?
    '<label>Instalando '+html(u.nome)+' <progress class="progress" data-field="progresso" max="100" value="'+u.perc+'">'+u.perc+'%</progress></label>'
    : u.status ? '<div class="aviso '+(u.status==='erro'?'erro':'sucesso')+'" role="'+(u.status==='erro'?'alert':'status')+'">'+ico(u.status==='erro'?'fechar':'check')+
      html(u.mensagem)+(u.status==='sucesso'?link('Ver em Apps','apps','apps'):'')+'</div>' : '';
  return heading('Instalar','Escolha um APK para instalar no tablet.')+alertaConexao()+
    card('Arquivo APK',detail+'<div class="upload" id="area-apk">'+ico('instalar')+
      '<h3>Selecione um APK</h3><p class="muted">No Mac, você também pode arrastar o arquivo para cá.</p>'+
      '<input data-field="apk" aria-label="Arquivo APK" id="arquivo-apk" class="so-leitor" type="file" accept=".apk,application/vnd.android.package-archive"'+(!pode()||u.status==='enviando'?' disabled':'')+'>'+
      btn('Escolher arquivo','arquivo',{cls:'primario',disabled:!pode()||u.status==='enviando'})+'</div>');
}
function jogos() {
  return heading('Meus jogos','Teste os jogos no navegador e envie os seus preferidos para o tablet.')+alertaConexao()+
    (estado.jogos.length?'<div class="jogos-grade">'+estado.jogos.map(jogo=>'<article class="card jogo">'+
    '<div class="capa-jogo" data-capa="'+slug(jogo.id)+'">'+ico(jogo.icone)+'</div><div><h2>'+html(jogo.nome)+'</h2>'+
    '<p>Versão '+html(jogo.versao)+'</p><p>'+html(jogo.descricao)+'</p></div><div class="acoes">'+
    btn('Testar aqui','testar',{value:jogo.id})+
    (jogo.enviado?tag('Enviado','sucesso','check'):btn('Enviar','jogo-enviar',{value:jogo.id,cls:'primario',disabled:!pode()}))+
    '</div></article>').join('')+'</div>':'<p class="vazio">Os jogos feitos por vocês vão aparecer aqui. O primeiro será o do ônibus.</p>');
}
const dia = ms => new Date(ms).toLocaleDateString('pt-BR',{day:'numeric',month:'short'});
function cardAparelhos() {
  if (api.demonstracao) return '';
  if (!api.local) return avisos.view()+secao('este-aparelho','Este aparelho','<p class="muted">Ao sair, será preciso um novo código do Mac para entrar.</p><p class="acoes">'+btn('Sair deste aparelho','sair')+'</p>');
  const p=estado.ponte;
  if (!p) return '';
  return secao('aparelhos','iPhones e outros aparelhos','<p class="muted">'+(p.ligada?'Abra <b>pamplona.ia.br/tabletkid-controller</b> no aparelho e digite um código gerado aqui. O Mac precisa ficar ligado, com o Tablekids aberto.':'Ligue para usar o painel no iPhone, em casa ou na rua.')+'</p>'+
    (p.ligada&&p.aparelhos.length?'<ul class="app-lista">'+p.aparelhos.map(a=>'<li class="app-item"><div class="meta"><strong>'+html(a.nome)+'</strong><small>Entrou em '+dia(a.criado)+' · usado em '+dia(a.visto)+(a.avisos?' · recebe avisos':a.situacao?' · avisos: '+html(a.situacao):'')+'</small></div><div class="acoes">'+btn('Remover '+a.nome,'aparelho-remover',{icon:'menos',glyph:true,value:a.id})+'</div></li>').join('')+'</ul>':'')+
    '<p class="acoes">'+(p.ligada?btn('Adicionar aparelho','aparelho-novo',{icon:'mais',cls:'primario',disabled:!p.conectada}):'')+btn(p.ligada?'Desligar acesso':'Ligar acesso','ponte',{value:p.ligada?'0':'1',cls:p.ligada?'':'primario'})+'</p>',
    tag(!p.ligada?'Desligado':p.conectada?'Ligado':'Sem internet',!p.ligada?'offline':p.conectada?'sucesso':'atencao'));
}
function telaEntrar() {
  return heading('Entrar','No Mac, abra Ajustes e toque em Adicionar aparelho para ver o código.')+
    card('Código do Mac','<form class="form" data-action="entrar">'+field('Código','<input name="codigo" required autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABCD-EFGH">')+
    field('Nome deste aparelho','<input name="nome" required maxlength="30" placeholder="iPhone da mamãe">')+
    '<div><button class="btn primario" type="submit">Entrar</button></div><p role="alert" id="retorno-entrar"></p></form>'+
    '<p class="muted">No iPhone, adicione antes esta página à Tela de Início (Compartilhar, Adicionar à Tela de Início) e entre por lá.</p>')+
    '<p class="acoes"><a class="btn" href="../demo/">Ver demonstração</a></p>';
}
function ajustes() {
  const s=estado.tablet;
  return heading('Ajustes','Configure a conexão e o acesso da família.')+
    '<div class="painel-grade"><div class="pilha">'+vinculo.view(conexao())+cardAparelhos()+
    (api.abrirNoTablet?secao('conf-tablet','Apps e configurações do tablet','<p class="muted">Abra qualquer coisa do tablet e use por aqui, na Tela ao vivo. No próprio tablet, segure o cadeado e digite a senha.</p><p class="acoes">'+btn('Configurações do tablet','abrir',{value:'com.android.settings',icon:'ajustes',disabled:!conectado()})+link('Todos os apps','apps','apps')+'</p>'):'')+
    secao('tela-crianca','Tela da criança','<p class="muted">'+(s.casaAtiva?'O tablet abre direto na tela com ícones grandes.':'O tablet está usando a tela de fábrica.')+'</p><p class="acoes">'+
      btn(s.casaAtiva?'Voltar à tela de fábrica':'Usar a tela da criança','casa',{value:s.casaAtiva?'0':'1',cls:s.casaAtiva?'':'primario',disabled:!pode()})+'</p>',tag(s.casaAtiva?'Em uso':'Desligada',s.casaAtiva?'sucesso':'offline'))+
    '</div><div class="pilha">'+secao('atalhos-senha','Senhas e tempo de uso','<p class="acoes">'+link('Senhas','senhas','cadeado')+link('Tempo','tempo','relogio')+'</p>')+
    secao('aparencia','Aparência do painel',field('Modo de cor','<select data-field="modo">'+
      [['sistema','Usar configuração do sistema'],['claro','Claro'],['escuro','Escuro']].map(e=>opt(...e,modo)).join('')+'</select>'))+
    secao('family-link','Google Family Link','<p class="muted">Gerencie as regras da conta Google da criança.</p><p class="acoes"><a class="btn" href="https://families.google.com/familylink/" target="_blank" rel="noopener">'+ico('externo')+'Abrir Family Link</a></p>')+
    '</div></div>';
}
const passos=[
  ['Ligue o Mac e o tablet','Mantenha os dois ligados durante a preparação.'],
  ['Conecte o tablet','Use o cabo USB ou conecte o tablet e o Mac à mesma rede Wi-Fi.'],
  ['Abra o painel no iPhone','No painel do Mac, abra Ajustes, ligue o acesso e toque em Adicionar aparelho. No iPhone, abra pamplona.ia.br/tabletkid-controller e digite o código.'],
  ['Escolha os apps visíveis','Use a tela Apps para escolher o que aparece e em que ordem.']
];
function primeiroUso() {
  const p=estado.passo;
  return heading('Primeiro uso','Prepare o tablet em quatro passos.')+
    '<div class="card passo"><p class="muted">Passo '+(p+1)+' de '+passos.length+'</p><h2>'+passos[p][0]+'</h2><p>'+passos[p][1]+'</p><div class="acoes">'+
    btn('Anterior','passo',{value:p-1,icon:'seta-esquerda',disabled:p===0})+
    (p===passos.length-1?link('Ir para Apps','apps','apps','btn primario'):btn('Próximo','passo',{value:p+1,icon:'seta-direita',cls:'primario'}))+'</div></div>';
}
const estudio=criarPersonalizar({estado,api,pode,feito,render,abrirDialogo,avisar:t=>escreverAviso(t),ui:{html,btn,card,secao,field,opt,heading,tag,ico,icoApp,asset,alertaConexao}});
const senhas=criarSenhas({estado,api,pode,feito,render,avisar:t=>escreverAviso(t),ui:{html,btn,secao,field,opt,heading,tag,alertaConexao}});
const tempo=criarTempo({estado,api,conectado,pode,feito,render,abrirDialogo,avisar:t=>escreverAviso(t),ui:{html,btn,card,secao,field,opt,heading,tag,ico,alertaConexao}});
const avisos=criarAvisos({api,render,avisar:t=>escreverAviso(t),ui:{btn,card:(t,b,x)=>secao('avisos',t,b,x),tag,html}});
const vinculo=criarConexao({estado,api,conectado,render,abrirDialogo,
  aoMudar:tudo=>{ if (estado.arrastando) return; cabecalho(); vinculo.pintarFaixa(); if (tudo||rota()==='ajustes') redesenhar(); },
  aoConectar:()=>trazer(),avisar:t=>escreverAviso(t),ui:{html,btn,card,secao,field,tag,ico}});
const views={tempo:tempo.view,senhas:senhas.view,inicio,'ao-vivo':aoVivo,apps,instalar,jogos,personalizar:estudio.view,ajustes,loja,'primeiro-uso':primeiroUso};
function render({focus,reset=false}={}) {
  const id=rota();
  const existingFeed=main.querySelector('#espelho-feed');
  if (reset) window.scrollTo(0,0);
  document.title=telas[id][0]+' · Tablekids Controller';
  cabecalho(); vinculo.pintarFaixa();
  main.setAttribute('aria-busy',String(estado.carregando));
  main.innerHTML = estado.carregando ? '<p class="carregando" role="status">Carregando painel…</p>' :
    estado.login ? telaEntrar() :
    estado.erro ? heading('Painel indisponível','Não foi possível carregar os dados.')+
    '<p class="aviso erro" role="alert">'+html(estado.erro)+'</p>'+btn('Tentar de novo','recarregar',{cls:'primario'}) : views[id]();
  if (id==='ao-vivo'&&estado.espelho.ativo&&existingFeed) main.querySelector('#espelho-feed')?.replaceWith(existingFeed);
  if (focus==='main') main.focus({preventScroll:true});
  if (focus && focus!=='main') main.querySelector(focus)?.focus({preventScroll:true});
}
async function carregar() {
  estado.carregando=true;
  estado.erro='';
  estado.login=false;
  render();
  try {
    [estado.tablet,estado.apps,estado.jogos,estado.temas]=await Promise.all([api.obterTablet(),api.listarApps(),api.listarJogos(),api.listarTemas()]);
    await Promise.all([estudio.carregar(),tempo.carregar(),avisos.carregar()]);
    estado.ponte=await api.verPonte?.();
  } catch(error) { estado.erro=error.message; estado.login=!!error.login; }
  estado.carregando=false;
  render();
  if(estado.tablet) { tempo.atualizar(); vinculo.verificar(); }
}
/** Redesenha sem perder a rolagem, o que foi digitado nos formulários nem o campo em uso. */
function redesenhar() {
  const y=document.scrollingElement.scrollTop, foco=document.activeElement, chave=main.contains(foco)&&(foco.dataset.field?'[data-field="'+CSS.escape(foco.dataset.field)+'"]':foco.name?'[name="'+CSS.escape(foco.name)+'"]':'');
  const cursor=chave&&/^(text|search)$/.test(foco.type)?[foco.selectionStart,foco.selectionEnd]:null;
  const escritos=[...main.querySelectorAll('form input[name]')].map(i=>[i.form.dataset.action,i.name,i.value]);
  render();
  for (const [a,n,v] of escritos) { const i=main.querySelector('form[data-action="'+a+'"] input[name="'+n+'"]'); if (i) i.value=v; }
  if (chave) { const e=main.querySelector(chave); e?.focus({preventScroll:true}); if (cursor) e?.setSelectionRange?.(...cursor); }
  document.scrollingElement.scrollTop=y;
}
/** Busca os dados e redesenha no lugar, sem a tela de carregamento. */
async function trazer() {
  const [tablet,lista]=await Promise.all([api.obterTablet(),api.listarApps(),estudio.carregar(),tempo.carregar()]);
  estado.tablet=tablet; estado.apps=lista; ultimaBusca=Date.now();
  if (estado.arrastando||dialogo.open) return;
  redesenhar(); tempo.atualizar();
}
const livreParaMudar=()=>!tarefa&&!dialogo.open&&!estado.arrastando&&estado.upload.status!=='enviando'&&!document.body.classList.contains('segurando');
let buscando=null, ultimaBusca=0;
/** Busca tudo de novo sem fechar a tela. Edições ainda não enviadas (Personalizar e Tempo) continuam como estão. */
async function atualizarTudo() {
  if (estado.carregando||estado.erro||estado.login||!estado.tablet) return carregar();
  const antes=estado.apps, ids=new Set(antes.map(a=>a.id));
  try {
    const tablet=await api.obterTablet();
    const [lista,jogos,temas,ponte]=await Promise.all([api.listarApps(),api.listarJogos(),api.listarTemas(),api.verPonte?.(),estudio.carregar(),tempo.carregar(),avisos.carregar()]);
    while (tarefa) await new Promise(ok=>setTimeout(ok,150));
    Object.assign(estado,{tablet,jogos,temas,ponte});
    if (estado.apps===antes) estado.apps=lista; // se algo mudou nesse meio-tempo, vale o mais novo
    ultimaBusca=Date.now();
    redesenhar(); tempo.atualizar(); vinculo.verificar();
    const novos=ids.size?estado.apps.filter(a=>!ids.has(a.id)).length:0;
    escreverAviso(!tablet.macEncontrado?'Mac não encontrado. Mostrando os últimos dados.':!conectado()?'Tablet não conectado. Mostrando os últimos dados.':novos?'Atualizado. '+(novos===1?'1 app novo.':novos+' apps novos.'):'Tudo atualizado.');
  } catch(error) { if (error.login) return carregar(); escreverAviso(error.message); }
}
/** Ao entrar em uma aba que mostra apps, ou ao voltar ao painel: procura apps instalados ou removidos por fora. */
async function conferirApps() {
  if (buscando||!conectado()||estado.carregando||estado.erro||!['apps','personalizar'].includes(rota())||!livreParaMudar()||Date.now()-ultimaBusca<4000) return;
  const antes=estado.apps; ultimaBusca=Date.now();
  buscando=api.listarApps().then(lista=>{
    if (!conectado()||!livreParaMudar()||estado.apps!==antes||JSON.stringify(lista)===JSON.stringify(antes)) return;
    estado.apps=lista; if (['apps','personalizar'].includes(rota())) redesenhar();
  }).catch(()=>{}).finally(()=>{ buscando=null; });
}
/** segurar: a ação só acontece depois de 2 segundos com o botão apertado. */
function abrirDialogo(title, content, action, label='Confirmar', segurar=false) {
  operacaoDialogo=action;
  dialogo.innerHTML='<form data-action="dialogo"><h2 id="titulo-dialogo">'+html(title)+'</h2>'+content+
    '<p id="retorno-dialogo" role="alert"></p><div class="acoes">'+btn(action?'Cancelar':'Fechar','dialogo-fechar')+
    (action?(segurar?'<button type="button" class="btn perigo segurar" data-segurar><span>'+html(label)+'</span></button>':'<button class="btn primario" type="submit">'+html(label)+'</button>'):'')+'</div></form>';
  dialogo.showModal();
}
const atualizaApps = async (promessa, mensagem, focus) => {
  estado.apps=await promessa;
  if(estado.grupo&&!estado.apps.some(app=>app.categoria===estado.grupo)) estado.grupo='';
  render({focus});
  if (mensagem) feito(mensagem);
};
const appPorId=id=>estado.apps.find(app=>app.id===id);

async function arquivo(file) {
  if (!file || !pode() || estado.upload.status==='enviando') return;
  estado.upload={status:'enviando',nome:file.name,perc:0};
  render();
  try {
    const app=await api.instalarApk(file, value=>{
      estado.upload.perc=value;
      const progress=main.querySelector('progress');
      if(progress) { progress.value=value; progress.textContent=value+'%'; }
    });
    estado.apps=await api.listarApps();
    estado.upload={status:'sucesso',mensagem:app.guardado?app.nome+' está guardado. Instala quando o tablet conectar.':'Instalação concluída. '+app.nome+' está em Apps e foi mantido oculto.'};
  } catch(error) { estado.upload={status:'erro',mensagem:error.message}; }
  if (rota()==='instalar') render({focus:'[data-action="arquivo"]'});
}

const arrasto={feito:false};
/** Posição na imagem do tablet, de 0 a 1. */
function pontoNaTela(elem,cx,cy) {
  const media=elem.querySelector('video,canvas,img'), r=elem.getBoundingClientRect(), emPe=estado.espelho.orientacao==='em-pe';
  const w=media?.videoWidth || media?.naturalWidth || media?.width || (emPe?600:1024), h=media?.videoHeight || media?.naturalHeight || media?.height || (emPe?1024:600);
  const e=Math.min(r.width/w,r.height/h);
  return [(cx-(r.left+(r.width-w*e)/2))/(w*e),(cy-(r.top+(r.height-h*e)/2))/(h*e)];
}
const actions={
  menu() {
    const open=nav.dataset.aberto!=='true';
    nav.dataset.aberto=String(open);
    document.querySelector('#menu-mobile').setAttribute('aria-expanded',String(open));
    if(open) nav.querySelector('[aria-current]')?.focus();
  },
  recarregar:carregar,
  atualizar() { nav.dataset.aberto='false'; cabecalho(); setTimeout(puxar.disparar); },
  async casa(valor) { estado.tablet={...estado.tablet,...await api.usarTelaDaCrianca(valor==='1')}; render({focus:'[data-action="casa"]'}); feito(valor==='1'?'Tela da criança ligada.':'Tela de fábrica de volta.'); },
  async espelho() {
    const s=estado.espelho;
    if(s.ativo) {
      estado.espelho={...s,...await api.pararEspelho(),ampliada:false};
    } else {
      estado.espelho={...s,...await api.iniciarEspelho()};
    }
    render({focus:'[data-action="espelho"]'});
    if(estado.espelho.ativo) api.montarEspelho(main.querySelector('#espelho-feed'),motivo=>{ estado.espelho.ativo=false; render(); escreverAviso(motivo); });
  },
  abrir(id) { const a=appPorId(id); return mostrarNoTablet({id},(a?a.nome:'Configurações')+' está aberto no tablet.'); },
  async concluir() {
    estado.aberto=''; await api.enviarComando('inicio',{fim:true});
    if(estado.espelho.ativo) estado.espelho={...estado.espelho,...await api.pararEspelho(),ampliada:false};
    estado.apps=await api.listarApps(); location.hash='apps';
  },
  'livre-sugestao':q=>buscarLivres(q),
  async 'livre-instalar'(id) {
    estado.loja.instalacao=await api.instalarDaLoja(id,estado.loja.achados?.find(a=>a.id===id)?.nome); render();
    while(estado.loja.instalacao.status==='instalando') { await new Promise(ok=>setTimeout(ok,1500)); estado.loja.instalacao=await api.estadoDaLoja(); }
    if(estado.loja.instalacao.status==='pronto'&&conectado()) { estado.apps=await api.listarApps(); estado.loja.achados?.forEach(a=>{ if(a.id===id) a.instalado=true; }); }
    if(rota()==='loja') render();
  },
  async comando(valor) { await api.enviarComando(valor); escreverAviso('Comando enviado: '+(valor==='inicio'?'início':valor)+'.'); },
  async toque(value,elem,event) {
    if (!estado.espelho.ativo || event.target.closest('button') || arrasto.feito) { arrasto.feito=false; return; }
    const [x,y]=pontoNaTela(elem,event.clientX,event.clientY);
    if (x<0||x>1||y<0||y>1) return;
    await api.enviarComando('toque',{x,y});
    escreverAviso('Toque enviado.');
  },
  async girar() {
    await api.enviarComando('girar');
  },
  async capturar() {
    const blob=await api.capturarTela();
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');
    anchor.href=url;
    anchor.download='tablekids-captura.'+(blob.type==='image/png'?'png':'svg');
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    escreverAviso('Captura salva.');
  },
  ampliar() {
    estado.espelho.ampliada=!estado.espelho.ampliada;
    const visor=main.querySelector('[data-field="visor"]');
    visor.classList.toggle('gigante',estado.espelho.ampliada);
    (estado.espelho.ampliada?visor.querySelector('button'):main.querySelector('.espelho-controls [data-action="ampliar"]')).focus();
  },
  'app-abrir'(id) {
    estado.appAberto=estado.appAberto===id?'':id;
    document.querySelector('#lista-apps').innerHTML=linhasApps();
    document.querySelector('[data-action="app-abrir"][data-value="'+CSS.escape(id)+'"]').focus({preventScroll:true});
  },
  visibilidade(id) {
    const app=appPorId(id);
    return atualizaApps(api.mudarVisibilidade(id,!app.visivel),app.visivel?app.nome+' não aparece mais.':app.nome+' agora aparece.','[data-action="visibilidade"][data-value="'+CSS.escape(id)+'"]');
  },
  pasta(id) { estudio.porEmPasta(appPorId(id)); },
  agrupar(id) {
    const app=appPorId(id);
    const grupos=[...new Set(estado.apps.map(item=>item.categoria))];
    abrirDialogo('Categoria de '+app.nome,
      field('Nome da categoria','<input name="categoria" value="'+html(app.categoria)+'" list="categorias" maxlength="40" required autofocus>')+
      '<datalist id="categorias">'+grupos.map(g=>'<option value="'+html(g)+'">').join('')+'</datalist>',
      form=>atualizaApps(api.salvarCategorias([{id,categoria:form.get('categoria')}]),'Categoria atualizada.'),'Salvar');
  },
  remover(id) {
    const app=appPorId(id);
    abrirDialogo('Apagar '+app.nome+'?','<div class="apagar-app"><span class="app-icone">'+icoApp(app)+'</span><p><strong>Essa ação não pode ser desfeita.</strong> O app e tudo o que foi salvo nele somem do tablet.'+(conectado()?'':' O tablet não está conectado: o app será apagado quando ele conectar.')+'</p></div>'+
      '<p class="campo-ajuda">Para apagar, segure Confirmar por 2 segundos.</p>',async()=>{ estado.appAberto=''; await atualizaApps(api.desinstalarApp(id),app.nome+' foi apagado.','[data-field="busca"]'); },'Confirmar',true);
  },
  arquivo() { document.querySelector('#arquivo-apk').click(); },
  async testar(id) {
    const jogo=await api.testarJogo(id);
    const opcoes=[...new Set(['planeta','folha','quebra-cabeca',jogo.icone])];
    const nomes={planeta:'Planeta',folha:'Folha','quebra-cabeca':'Peça'};
    abrirDialogo(jogo.nome,'<p>Teste de capa. Escolha o símbolo que aparece nesta capa.</p><div class="capa-jogo">'+ico(jogo.icone)+'</div>'+
      '<div class="acoes">'+opcoes.map(icon=>btn(nomes[icon]||icon,'palpite',{icon,value:icon===jogo.icone?'certo':'tentar'})).join('')+
      '</div><p id="retorno-jogo" role="status"></p>');
  },
  palpite(value) { document.querySelector('#retorno-jogo').textContent=value==='certo'?'Você encontrou o símbolo.':'Olhe a capa e tente de novo.'; },
  async 'jogo-enviar'(id) {
    await api.enviarJogo(id);
    [estado.apps,estado.jogos]=await Promise.all([api.listarApps(),api.listarJogos()]);
    render({focus:'main'});
    escreverAviso('Jogo enviado ao tablet.');
  },
  passo(value) { estado.passo=Number(value); render({focus:'main'}); },
  'dialogo-fechar'() { dialogo.close(); },
  async ponte(v) { estado.ponte=await api.ligarPonte(v==='1'); render({focus:'[data-action="ponte"]'}); escreverAviso(v!=='1'?'Acesso desligado.':estado.ponte.conectada?'Acesso ligado.':'Ainda sem ligação com o site. Confira a internet.'); },
  async 'aparelho-novo'() {
    const {codigo}=await api.convidarAparelho();
    abrirDialogo('Código do aparelho','<p class="codigo-aparelho">'+codigo+'</p><p>No aparelho, abra <b>pamplona.ia.br/tabletkid-controller</b> e digite este código. Vale por 10 minutos e serve uma vez.</p>');
    dialogo.addEventListener('close',async()=>{ estado.ponte=await api.verPonte(); if(rota()==='ajustes') render(); },{once:true});
  },
  'aparelho-remover'(id) {
    abrirDialogo('Remover '+estado.ponte.aparelhos.find(a=>a.id===id).nome+'?','<p>Ele deixa de controlar o tablet na hora.</p>',async()=>{ estado.ponte=await api.removerAparelho(id); render(); },'Remover');
  },
  async sair() { await avisos.desligar().catch(()=>{}); await api.sair(); location.reload(); },
  ...estudio.actions, ...senhas.actions, ...tempo.actions, ...avisos.actions, ...vinculo.actions
};

document.addEventListener('click',async event=>{
  const target=event.target.closest('[data-action]');
  if(!target||target.tagName==='FORM'||target.disabled||tarefa) return;
  const action=actions[target.dataset.action];
  if(!action) return;
  tarefa=true;
  try { if(await action(target.dataset.value,target,event)==='recarregar') await carregar(); }
  catch(error) { escreverAviso(error.message); }
  finally { tarefa=false; }
});
document.addEventListener('input',event=>{
  const input=event.target;
  const key=input.dataset.field;
  if(key==='busca') {
    estado.busca=input.value;
    document.querySelector('#lista-apps').innerHTML=linhasApps();
  }
  if(['range','color'].includes(input.type)) estudio.mexer(input);
  if(key==='s-numeros') senhas.mexer(input);
});
document.addEventListener('change',async event=>{
  const input=event.target;
  const key=input.dataset.field;
  if(!key) return;
  try {
    if(key==='apk') { await arquivo(input.files[0]); return; }
    if(key==='modo') { modo=input.value; localStorage.setItem('tablekids-v1:modo',modo); atualizarModo(); }
    if(key==='grupo') { estado.grupo=input.value; document.querySelector('#lista-apps').innerHTML=linhasApps(); }
    if(key==='conexao') {
      input.disabled=true;
      try { estado.tablet=await api.atualizarConexao(input.value); }
      finally { render({focus:'[data-field="conexao"]'}); }
    }
    if(key!=='s-numeros') senhas.mexer(input);
    tempo.mexer(input);
    if(key==='p-foto') await estudio.escolherFoto(input);
    else if(!['range','color'].includes(input.type)) estudio.mexer(input);
  } catch(error) { escreverAviso(error.message); }
});
// Segurar para confirmar: vale para dedo, mouse e teclado. Soltar antes cancela.
{
  let seguro=null;
  const comecar=b=>{
    if (seguro||b.disabled||tarefa) return;
    document.body.classList.add('segurando'); b.classList.add('cheio');
    seguro={b,relogio:setTimeout(async()=>{
      const op=operacaoDialogo; soltar(true); b.disabled=true; tarefa=true;
      try { await op(new FormData(b.form)); dialogo.close(); }
      catch(error) { document.querySelector('#retorno-dialogo').textContent=error.message; b.disabled=false; b.classList.remove('cheio'); }
      finally { tarefa=false; }
    },2000)};
  };
  const soltar=completo=>{ if (!seguro) return; clearTimeout(seguro.relogio); if (completo!==true) seguro.b.classList.remove('cheio'); seguro=null; document.body.classList.remove('segurando'); };
  dialogo.addEventListener('pointerdown',e=>{ const b=e.target.closest('[data-segurar]'); if (b&&!e.button) comecar(b); });
  for (const tipo of ['pointerup','pointercancel','blur']) window.addEventListener(tipo,soltar);
  dialogo.addEventListener('pointermove',e=>{ if (seguro&&!document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-segurar]')) soltar(); });
  dialogo.addEventListener('contextmenu',e=>{ if (e.target.closest('[data-segurar]')) e.preventDefault(); });
  dialogo.addEventListener('keydown',e=>{ const b=e.target.closest('[data-segurar]'); if (b&&(e.key==='Enter'||e.key===' ')) { e.preventDefault(); if (!e.repeat) comecar(b); } });
  dialogo.addEventListener('keyup',soltar); dialogo.addEventListener('close',soltar);
}
document.addEventListener('submit',async event=>{
  const form=event.target;
  const action=form.dataset.action;
  if(!['dialogo','entrar','play','livre'].includes(action)) return;
  event.preventDefault();
  if(action==='dialogo'&&form.querySelector('[data-segurar]')) return;
  if(tarefa) return;
  tarefa=true;
  const submit=event.submitter;
  if(submit) submit.disabled=true;
  const formData=new FormData(form);
  try {
    if(action==='dialogo'&&operacaoDialogo) { await operacaoDialogo(formData); dialogo.close(); }
    if(action==='play') await mostrarNoTablet({play:formData.get('q')},'A Play Store está aberta no tablet. Toque na imagem para instalar.');
    if(action==='livre') await buscarLivres(formData.get('q').trim());
    if(action==='entrar') { await api.entrar(formData.get('codigo'),formData.get('nome')); carregar(); }
  } catch(error) { document.querySelector({entrar:'#retorno-entrar',play:'#retorno-play',livre:'#retorno-livre',dialogo:'#retorno-dialogo'}[action]).textContent=error.message; }
  finally { tarefa=false; if(submit) submit.disabled=false; }
});
document.addEventListener('dragover',event=>{
  const item=event.target.closest('#area-apk');
  if(!item) return;
  event.preventDefault();
  if(pode()) item.classList.add('arrastando');
});
document.addEventListener('dragleave',event=>{
  const item=event.target.closest('#area-apk');
  if(item&&!item.contains(event.relatedTarget)) item.classList.remove('arrastando');
});
document.addEventListener('drop',async event=>{
  const item=event.target.closest('#area-apk');
  if(!item) return;
  event.preventDefault();
  item.classList.remove('arrastando');
  try { await arquivo(event.dataTransfer.files[0]); }
  catch(error) { escreverAviso(error.message); }
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&estado.espelho.ampliada) actions.ampliar();
  if(event.key==='Escape'&&nav.dataset.aberto==='true') {
    actions.menu();
    document.querySelector('#menu-mobile').focus();
  }
});
document.querySelector('.skip').addEventListener('click',event=>{
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange',()=>{
  if(location.hash==='#conteudo') return;
  if(rota()!=='ao-vivo'&&estado.espelho.ativo) {
    estado.espelho={ativo:false,orientacao:'deitado',ampliada:false};
    api.pararEspelho().catch(error=>escreverAviso(error.message));
  }
  nav.dataset.aberto='false';
  render({focus:'main',reset:true});
  conferirApps();
});
window.addEventListener('storage',async event=>{
  if(!['tablekids-v1:apps','tablekids-v1:config'].includes(event.key)||estado.carregando||estado.erro) return;
  try {
    [estado.tablet,estado.apps]=await Promise.all([api.obterTablet(),api.listarApps()]);
    if(!['instalar','ao-vivo'].includes(rota())&&!dialogo.open) render();
  } catch(error) { escreverAviso(error.message); }
});
modoSistema.addEventListener('change',atualizarModo);
atualizarModo();
carregar();

// A imagem vem com o tamanho real da tela: o visor acompanha quando o tablet gira.
document.addEventListener('tamanho',event=>{
  estado.espelho.orientacao=event.detail.w>event.detail.h?'deitado':'em-pe';
  main.querySelector('.espelho')?.classList.toggle('em-pe',estado.espelho.orientacao==='em-pe');
});
// No iPhone o ícone reabre a página antiga, da memória: depois de um tempo fora, busca a versão atual.
let saiu=0;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) saiu=Date.now();
  else if(!api.local&&!api.demonstracao&&saiu&&Date.now()-saiu>6e5&&['inicio','ajustes'].includes(rota())&&!tarefa&&!dialogo.open) location.reload();
  else conferirApps();
});
const puxar=criarPuxar({main,atualizar:atualizarTudo,pode:()=>livreParaMudar()&&!estado.espelho.ampliada&&nav.dataset.aberto!=='true'});
// Lê a situação que o Mac já conhece. Se a conexão cair, a tela fica como está; ninguém procura o tablet até um adulto pedir.
setInterval(async()=>{
  if(document.hidden||tarefa||dialogo.open||estado.arrastando||estado.carregando||estado.erro||estado.login||estado.upload.status==='enviando') return;
  const marca=t=>[t.conexao,t.macEncontrado,t.wifi?.id,t.arrumadoEm,t.pendentes?.length,t.fila?.length,t.enviando].join();
  const antes=estado.tablet, ligadoAntes=conectado(), agora=await api.obterTablet().catch(error=>error.login?'login':null);
  if(tarefa||dialogo.open||estado.arrastando||!agora) return;
  if(agora==='login') return carregar();
  estado.tablet=agora;
  if(marca(antes)===marca(agora)) { tempo.atualizar(); if(Date.now()-ultimaBusca>3e4) conferirApps(); return; }
  if(ligadoAntes&&!conectado()) {
    if(estado.espelho.ativo) estado.espelho={...estado.espelho,ativo:false,ampliada:false};
    escreverAviso(agora.macEncontrado?'Tablet não conectado.':'Mac não encontrado.');
  }
  await trazer().catch(()=>{});
  vinculo.verificar();
},8000);

// Arrastar ou girar a roda do mouse sobre a imagem rola a tela do tablet.
if(api.abrirNoTablet) {
  const visorDe=e=>estado.espelho.ativo&&!e.target.closest('button')&&e.target.closest('[data-field="visor"]');
  const limita=v=>Math.min(1,Math.max(0,v));
  const arrastar=(a,b,ms)=>api.enviarComando('arrastar',{x:limita(a[0]),y:limita(a[1]),x2:limita(b[0]),y2:limita(b[1]),ms}).catch(x=>escreverAviso(x.message));
  let inicio=null, roda=0, espera;
  document.addEventListener('pointerdown',e=>{ const v=visorDe(e); arrasto.feito=false; inicio=v?{v,x:e.clientX,y:e.clientY,t:e.timeStamp}:null; });
  document.addEventListener('pointerup',e=>{
    if(!inicio||Math.hypot(e.clientX-inicio.x,e.clientY-inicio.y)<14) { inicio=null; return; }
    arrasto.feito=true; arrastar(pontoNaTela(inicio.v,inicio.x,inicio.y),pontoNaTela(inicio.v,e.clientX,e.clientY),e.timeStamp-inicio.t); inicio=null;
  });
  document.addEventListener('wheel',e=>{
    const v=visorDe(e); if(!v) return; e.preventDefault(); roda+=e.deltaY; const p=pontoNaTela(v,e.clientX,e.clientY);
    clearTimeout(espera); espera=setTimeout(()=>{ const d=Math.max(-.6,Math.min(.6,roda/600)); roda=0; arrastar([p[0],.5+d/2],[p[0],.5-d/2],260); },140);
  },{passive:false});
}
