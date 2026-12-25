// Avisos no iPhone e em outros aparelhos que entram pelo site (Web Push). O envio é do site: src/avisos.js no pamplona-site.
const TEM='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const APPLE=/iPhone|iPad/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const NA_TELA=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));

export function criarAvisos({api,ui,render,avisar}) {
  const {btn,card,tag,html}=ui, vale=!api.local&&!api.demonstracao;
  let info=null, falha='', contada='';
  const motivo=()=>APPLE&&!NA_TELA?'aberto pelo Safari, sem o ícone':!TEM?'navegador sem suporte':Notification.permission==='denied'?'bloqueados no aparelho':info.ativo?'':falha?'erro ao ativar: '+falha:'falta ativar no aparelho';
  const contar=()=>{ const m=motivo(); if(m!==contada) { contada=m; api.contarAvisos(m).catch(()=>{ contada=''; }); } };
  const prazo=(p,oque)=>Promise.race([p,new Promise((_,f)=>setTimeout(()=>f(Object.assign(new Error(oque+' não respondeu'),{demorou:true})),10000))]);
  const registro=async()=>{ await navigator.serviceWorker.register('avisos-sw.js'); return navigator.serviceWorker.ready; };
  async function carregar() {
    if(!vale) return;
    info=await api.verAvisos().catch(()=>null);
    if(!info) return;
    if(!TEM) return contar();
    conferir(); // sem esperar: o painel abre mesmo se o navegador demorar
  }
  async function conferir() {
    const antes=info.ativo;
    try {
      const sub=await (await registro()).pushManager.getSubscription();
      if(!sub) info.ativo=false;
      else if(!info.ativo&&Notification.permission==='granted') info=await api.gravarAvisos(sub); // entrou de novo com outro código
    } catch(e) { console.warn('avisos',e); }
    contar();
    if(antes!==info.ativo&&['','#inicio','#ajustes'].includes(location.hash)) render();
  }
  function view() {
    if(!vale||!info) return '';
    const texto=t=>'<p class="muted">'+t+'</p>', titulo='Avisos';
    if(APPLE&&!NA_TELA) return card(titulo,texto('Para receber avisos no iPhone, abra o painel pelo ícone na Tela de Início. Se ainda não tem o ícone, toque em Compartilhar e em Adicionar à Tela de Início.'));
    if(!TEM) return card(titulo,texto(APPLE?'Os avisos precisam do iOS 16.4 ou mais novo.':'Este navegador não recebe avisos.'));
    if(Notification.permission==='denied') return card(titulo,texto('Os avisos estão bloqueados para o Tablekids. Libere em Ajustes do aparelho, Notificações, Tablekids.'),tag('Bloqueados','atencao'));
    return info.ativo?card(titulo,texto('Os pedidos de mais tempo chegam aqui, mesmo com o painel fechado. O Mac precisa estar ligado, com o Tablekids aberto.')+'<p class="acoes">'+btn('Enviar teste','avisos-teste')+btn('Desativar','avisos-desligar')+'</p>',tag('Ativados','sucesso','check'))
      :card(titulo,texto('Receba neste aparelho os pedidos de mais tempo, mesmo com o painel fechado.')+(falha?'<p class="aviso erro" role="alert">Não deu para ativar: '+html(falha)+'</p>':'')+'<p class="acoes">'+btn('Ativar avisos','avisos-ligar',{cls:'primario'})+'</p>',tag('Desativados','offline'));
  }
  // Convite na tela Início, só quando basta um toque para ativar.
  const convite=()=>vale&&info&&TEM&&!info.ativo&&!(APPLE&&!NA_TELA)&&Notification.permission!=='denied'?'<div class="aviso convite"><span>Receba os pedidos de mais tempo neste aparelho.</span>'+btn('Ativar avisos','avisos-ligar',{cls:'primario'})+'</div>':'';
  async function desligar() { const s=TEM&&await (await navigator.serviceWorker.getRegistration('avisos-sw.js'))?.pushManager.getSubscription(); if(s) await s.unsubscribe(); }
  if(vale&&TEM) navigator.serviceWorker.addEventListener('message',e=>{ if(e.data==='tempo') location.hash='tempo'; });
  return {carregar,view,convite,desligar,actions:{
    async 'avisos-ligar'() {
      // O pedido de permissão vem primeiro: o iPhone só o mostra logo depois do toque.
      falha='';
      try {
        if(await Notification.requestPermission()!=='granted') throw new Error('o aparelho não deu a permissão');
        const pm=(await prazo(registro(),'O navegador')).pushManager, antiga=await pm.getSubscription();
        if(antiga) await antiga.unsubscribe();
        avisar('Ativando avisos…');
        // A primeira inscrição de um aparelho às vezes fica sem resposta; a seguinte costuma ser imediata.
        const inscrever=()=>prazo(pm.subscribe({userVisibleOnly:true,applicationServerKey:bytes(info.chave)}),'O serviço de avisos');
        const sub=await inscrever().catch(e=>{ if(e.demorou) return inscrever(); throw e; });
        info=await api.gravarAvisos(sub);
      } catch(e) { falha=e.message||e.name; }
      contar(); if(falha&&location.hash!=='#ajustes') location.hash='ajustes'; else render();
      avisar(falha?'Os avisos não foram ativados.':'Avisos ativados.');
    },
    async 'avisos-teste'() { await api.testarAvisos(); avisar('Teste enviado.'); },
    async 'avisos-desligar'() { await desligar(); info=await api.gravarAvisos(null); render(); avisar('Avisos desativados.'); }
  }};
}
