// Conexão com o tablet: busca, redes de confiança e uso sem cabo. Quem decide o que vale é serve.py (classificar_rede).
const TIPO={confiavel:['Confiável','sucesso','check'],publica:['Pública, liberada','atencao','wifi'],recusada:['Não liberada','erro','fechar'],nova:['Rede nova','atencao','wifi']};
export function criarConexao({estado,api,ui,conectado,render,avisar,abrirDialogo}) {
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
  const achado=()=>!busca?'':busca.andando?'<p class="aviso" role="status">'+ico('wifi')+'<span>Procurando o tablet no cabo e no Wi-Fi…</span></p>':
    '<div class="aviso '+(busca.achou?'sucesso':'atencao')+' passos-busca" role="status"><strong>'+html(busca.texto)+'</strong>'+(busca.passos.length?'<ul>'+busca.passos.map(p=>'<li>'+ico(p.ok?'check':'fechar')+'<span>'+html(p.texto)+'</span></li>').join('')+'</ul>':'')+'</div>';

  function view(estadoConexao) {
    const t=estado.tablet, w=wifi(), cabo=t.conexao==='cabo', on=conectado(), outras=(t.redes||[]);
    const agora=!w?'':'<div class="rede-agora"><div><small>'+(api.local?'Rede do Mac agora':'Rede do Mac')+'</small><strong>'+html(nomeDe(w))+'</strong></div>'+tag(...TIPO[w.tipo])+
      (api.local?'<div class="acoes">'+(w.tipo==='confiavel'||w.tipo==='publica'?btn('Mudar','rede-perguntar',{disabled:!!busca?.andando}):btn('Liberar esta rede','rede-perguntar',{icon:'wifi',cls:'primario',disabled:!!busca?.andando}))+'</div>':'')+'</div>';
    return card('Conexão','<p class="muted">'+html(t.aviso||'O tablet está pronto para receber mudanças.')+'</p>'+agora+
      '<p class="acoes">'+(api.buscarTablet?btn('Buscar tablet','buscar-tablet',{icon:'busca',cls:!on&&w&&!['nova','recusada'].includes(w.tipo)?'primario':'',disabled:!!busca?.andando}):'')+
        (api.local&&cabo?btn('Usar sem cabo nesta rede','wifi',{icon:'wifi',disabled:!w||['nova','recusada'].includes(w.tipo)}):'')+
        (api.local&&on&&t.appAntigo?btn('Atualizar o app do tablet','app-atualizar',{icon:'instalar'}):'')+'</p>'+achado()+
      (api.local?secao('sem-cabo','Como conectar sem cabo','<ol class="lista-passos"><li>Coloque o Mac e o tablet no mesmo Wi-Fi e libere a rede aqui.</li><li>No tablet, segure o cadeado e digite a senha dos adultos.</li><li>Toque em <b>Liberar Wi-Fi</b> e responda se confia na rede.</li><li>Se o tablet perguntar, marque <b>Sempre permitir nesta rede</b> e toque em <b>Permitir</b>.</li><li>Volte aqui e toque em <b>Buscar tablet</b>.</li></ol>'+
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
    async 'buscar-tablet'(){
      busca={andando:true}; render();
      try { busca=await api.buscarTablet(); estado.tablet=await api.obterTablet(); } catch(e) { busca=null; throw e; }
      finally { render({focus:'[data-action="buscar-tablet"]'}); }
      if (busca.achou) return 'recarregar';
    },
    async wifi(){ junta(await api.usarWifi()); render(); avisar('Pronto. Pode tirar o cabo.'); },
    async 'app-atualizar'(_,el){ el.disabled=true; el.textContent='Atualizando…'; try { junta(await api.atualizarApp()); avisar('App do tablet atualizado.'); } finally { render(); } }
  };
  return {view,actions,verificar};
}
