// Conexão com o tablet: busca, redes de confiança e uso sem cabo. Quem decide o que vale é serve.py (classificar_rede).
const TIPO={confiavel:['Confiável','sucesso','check'],publica:['Pública, liberada','atencao','wifi'],recusada:['Não liberada','erro','fechar'],nova:['Rede nova','atencao','wifi']};
export function criarConexao({estado,api,ui,conectado,render,avisar,abrirDialogo,aoMudar,aoConectar}) {
  const {html,btn,card,secao,field,tag,ico}=ui;
  let busca=null, perguntada='';
  const wifi=()=>estado.tablet?.wifi, nomeDe=r=>r.nome||(r.fio?'Rede com fio':'Wi-Fi '+r.rede+'.x');
  const pular=()=>document.querySelector('#dialogo').close();
  const junta=t=>{ estado.tablet={...estado.tablet,...t}; };

  function perguntar() {
    const w=wifi(); perguntada=w.id;
    if (w.aberta) return perigo();
    abrirDialogo('Você confia neste Wi‑Fi?','<p>O Mac entrou em uma rede que o Tablekids ainda não conhece. Só nas redes liberadas ele procura o tablet sem cabo.</p>'+
      field('Nome para esta rede','<input id="rede-nome" maxlength="40" placeholder="Casa dos avós" autocomplete="off" value="'+html(w.nome)+'">')+
      '<div class="escolhas">'+btn('Confio: é de casa ou da família','rede-tipo',{value:'confiavel',icon:'check',cls:'primario'})+btn('É público ou não conheço','rede-perigo',{icon:'wifi'})+'</div>');
  }
  function perigo(nome='') {
    abrirDialogo('Perigo: '+(wifi().aberta?'Wi‑Fi sem senha':'rede desconhecida'),'<div class="aviso erro" role="alert">'+ico('cadeado')+'<span>Outras pessoas nesta rede podem tentar chegar ao tablet. O mais seguro é usar o cabo ou esperar um Wi‑Fi de confiança.</span></div>'+
      '<input id="rede-nome" type="hidden" value="'+html(nome)+'"><div class="escolhas">'+btn('Não liberar','rede-tipo',{value:'recusada',cls:'primario'})+btn('Liberar mesmo assim','rede-tipo',{value:'publica',cls:'perigo'})+'</div>');
  }
  /** Ao abrir o painel no Mac, ou quando ele troca de rede. Pergunta uma vez por rede. */
  function verificar() {
    const w=wifi(); if (api.local&&w?.tipo==='nova'&&w.id!==perguntada&&!document.querySelector('#dialogo').open) perguntar();
  }
  const passos=l=>l.length?'<ul>'+l.map(p=>'<li>'+ico(p.ok?'check':'fechar')+'<span>'+html(p.texto)+'</span></li>').join('')+'</ul>':'';
  const achado=()=>!busca||busca.andando||busca.achou?'':'<div class="aviso atencao passos-busca" role="status"><strong>'+html(busca.texto)+'</strong>'+passos(busca.passos)+'</div>';
  const quando=ms=>{ const d=new Date(ms), hoje=new Date().toDateString()===d.toDateString(); return (hoje?'hoje':'em '+d.toLocaleDateString('pt-BR',{day:'numeric',month:'short'}))+' às '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); };
  const guardadas=()=>(estado.tablet?.pendentes?.length||0)+(estado.tablet?.fila?.length||0);
  /** Faixa no alto de todas as telas. O painel continua aberto e editável; aqui só se diz o que está acontecendo. */
  function faixa() {
    const t=estado.tablet; if (!t||estado.carregando||estado.login) return '';
    const n=guardadas(), linha=(icone,titulo,texto,acoes='',cls='')=>'<div class="faixa '+cls+'" role="status">'+ico(icone)+'<div><strong>'+titulo+'</strong>'+(texto?'<small>'+texto+'</small>':'')+'</div>'+(acoes?'<div class="acoes">'+acoes+'</div>':'')+'</div>';
    if (!t.macEncontrado) return linha('wifi','Mac não encontrado','Você vê tudo como estava. Para mudar algo, ligue o Mac com o Tablekids aberto.');
    if (busca?.andando) return linha('girar','Procurando o tablet…','No cabo e no Wi-Fi. Leva alguns segundos.','','andando');
    if (!conectado()) return linha('tela','Tablet não conectado',(t.vistoEm?'Mostrando como estava '+quando(t.vistoEm)+'. ':'')+(n?(n===1?'1 alteração guardada.':n+' alterações guardadas.'):'O que você mudar fica guardado.'),(n?btn('Ver','fila-ver'):'')+(api.buscarTablet?btn('Reconectar','buscar-tablet',{icon:'girar',cls:'primario'}):''));
    if (t.falhas?.length) return linha('fechar','Uma alteração não deu certo',html(t.falhas.join(' ')),btn('Entendi','fila-limpar'),'ruim');
    if (t.enviando||n) return linha('girar','Enviando o que ficou guardado…',html(t.fila?.[0]?.texto||''),'','andando');
    return '';
  }
  function pintarFaixa() { const e=document.querySelector('#faixa'), novo=faixa(); if (e.dataset.v!==novo) { e.dataset.v=novo; e.innerHTML=novo; } }
  async function reconectar() {
    if (busca?.andando) return;
    busca={andando:true}; aoMudar();
    try { busca=await api.buscarTablet(); }
    catch(e) { busca=null; avisar(e.message); }
    estado.tablet=await api.obterTablet().catch(()=>estado.tablet);
    if (busca?.achou) { const n=busca.enviadas; busca=null; await aoConectar(); avisar('Tablet conectado.'+(n?' Enviando '+(n===1?'1 alteração.':n+' alterações.'):'')); return; }
    aoMudar();
    if (busca&&location.hash!=='#ajustes'&&!document.querySelector('#dialogo').open) abrirDialogo(busca.texto,'<div class="passos-busca">'+passos(busca.passos)+'</div>'+(api.local?'<p><a class="btn" href="#ajustes" data-action="dialogo-fechar">'+ico('ajustes')+'Abrir Ajustes</a></p>':''));
  }

  function view(estadoConexao) {
    const t=estado.tablet, w=wifi(), cabo=t.conexao==='cabo', on=conectado(), outras=(t.redes||[]);
    const agora=!w?'':'<div class="rede-agora"><div><small>'+(api.local?'Rede do Mac agora':'Rede do Mac')+'</small><strong>'+html(nomeDe(w))+'</strong></div>'+tag(...TIPO[w.tipo])+
      (api.local?'<div class="acoes">'+(w.tipo==='confiavel'||w.tipo==='publica'?btn('Mudar','rede-perguntar',{disabled:!!busca?.andando}):btn('Liberar esta rede','rede-perguntar',{icon:'wifi',cls:'primario',disabled:!!busca?.andando}))+'</div>':'')+'</div>';
    return card('Conexão','<p class="muted">'+html(t.aviso||'O tablet está pronto para receber mudanças.')+' '+(on?'Se a conexão cair, ela só volta quando você tocar em Reconectar.':'O painel não procura o tablet sozinho.')+'</p>'+agora+
      '<p class="acoes">'+(!t.macEncontrado||!api.buscarTablet?'':on?btn('Desconectar','desconectar',{icon:'fechar'}):btn('Reconectar','buscar-tablet',{icon:'girar',cls:'primario',disabled:!!busca?.andando}))+
        (api.local&&cabo?btn('Usar sem cabo nesta rede','wifi',{icon:'wifi',disabled:!w||['nova','recusada'].includes(w.tipo)}):'')+
        (api.local&&on&&t.appAntigo?btn('Atualizar o app do tablet','app-atualizar',{icon:'instalar'}):'')+'</p>'+achado()+
      (api.local?secao('sem-cabo','Como conectar sem cabo','<ol class="lista-passos"><li>Coloque o Mac e o tablet no mesmo Wi-Fi e libere a rede aqui.</li><li>No tablet, segure o cadeado e digite a senha dos adultos.</li><li>Toque em <b>Liberar Wi-Fi</b> e responda se confia na rede.</li><li>Se o tablet perguntar, marque <b>Sempre permitir nesta rede</b> e toque em <b>Permitir</b>.</li><li>Volte aqui e toque em <b>Reconectar</b>.</li></ol>'+
          '<p class="aviso">'+ico('ajustes')+'<span>Se o botão <b>Liberar Wi-Fi</b> não aparecer, o app do tablet é antigo. Nesse caso, uma vez só: toque em Abrir Configurações, Sistema, Opções do desenvolvedor, e ligue a <b>Depuração por Wi-Fi</b>. Se aparecer “Ação bloqueada pelo administrador de TI”, libere as opções do desenvolvedor deste tablet no Family Link, no celular do responsável.</span></p>')+
        (outras.length?secao('redes','Redes salvas','<ul class="app-lista">'+outras.map((r,i)=>'<li class="app-item rede"><div class="meta"><strong>'+html(nomeDe(r))+'</strong></div>'+tag(...TIPO[r.tipo])+'<div class="acoes">'+btn('Esquecer '+nomeDe(r),'rede-esquecer',{icon:'menos',glyph:true,value:i})+'</div></li>').join('')+'</ul>',tag(String(outras.length))):''):''),tag(...estadoConexao));
  }
  const actions={
    'rede-perguntar':()=>perguntar(),
    'rede-perigo'(){ const n=document.querySelector('#rede-nome').value; pular(); perigo(n); },
    async 'rede-tipo'(tipo){
      const nome=document.querySelector('#rede-nome').value; pular();
      junta(await api.classificarRede({acao:tipo,nome})); busca=null; render();
      avisar(tipo==='recusada'?'Rede não liberada. Use o cabo nela.':conectado()?'Rede liberada. Tablet conectado.':'Rede liberada no Mac. Agora libere no tablet.');
    },
    'rede-esquecer'(i){
      const r=estado.tablet.redes[i];
      abrirDialogo('Esquecer '+nomeDe(r)+'?','<p>O painel deixa de procurar o tablet nessa rede. Para voltar a usá-la, será preciso liberar de novo.</p>',async()=>{ perguntada=wifi()?.id||''; junta(await api.classificarRede({acao:'esquecer',id:r.id,rede:r.rede})); render(); },'Esquecer');
    },
    'buscar-tablet'(){ reconectar(); }, // sem esperar: o painel continua usável enquanto procura
    async desconectar(){ busca=null; estado.tablet={...estado.tablet,...await api.desconectarTablet()}; aoMudar(true); avisar('Tablet desconectado.'); },
    'fila-ver'(){
      const t=estado.tablet, item=(texto,extra='')=>'<li class="app-item rede"><div class="meta"><strong>'+html(texto)+'</strong></div>'+extra+'</li>';
      abrirDialogo('Guardado para enviar','<p>Tudo isto vai para o tablet assim que ele conectar.</p><ul class="app-lista">'+t.pendentes.map(p=>item(p)).join('')+t.fila.map(x=>item(x.texto,'<div class="acoes">'+btn('Tirar da lista','fila-tirar',{icon:'fechar',glyph:true,value:x.id})+'</div>')).join('')+'</ul>');
    },
    async 'fila-tirar'(id){ document.querySelector('#dialogo').close(); estado.tablet={...estado.tablet,...await api.mexerFila({tirar:id})}; await aoConectar(); avisar('Tirado da lista. Não será feito.'); },
    async 'fila-limpar'(){ estado.tablet={...estado.tablet,...await api.mexerFila({limpar:true})}; aoMudar(); },
    async wifi(){ junta(await api.usarWifi()); render(); avisar('Pronto. Pode tirar o cabo.'); },
    async 'app-atualizar'(_,el){ el.disabled=true; el.textContent='Atualizando…'; try { junta(await api.atualizarApp()); avisar('App do tablet atualizado.'); } finally { render(); } }
  };
  return {view,actions,verificar,pintarFaixa,guardadas};
}
