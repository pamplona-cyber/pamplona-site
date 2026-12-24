// Avisos no iPhone e em outros aparelhos que entram pelo site (Web Push). O envio é do site: src/avisos.js no pamplona-site.
const TEM='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const APPLE=/iPhone|iPad/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const NA_TELA=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));

export function criarAvisos({api,ui,render,avisar}) {
  const {btn,card,tag}=ui, vale=!api.local&&!api.demonstracao;
  let info=null;
  const registro=async()=>{ await navigator.serviceWorker.register('avisos-sw.js'); return navigator.serviceWorker.ready; };
  async function carregar() {
    if(!vale) return;
    info=await api.verAvisos().catch(()=>null);
    if(info&&TEM) conferir(); // sem esperar: o painel abre mesmo se o navegador demorar
  }
  async function conferir() {
    const antes=info.ativo;
    try {
      const sub=await (await registro()).pushManager.getSubscription();
      if(!sub) info.ativo=false;
      else if(!info.ativo&&Notification.permission==='granted') info=await api.gravarAvisos(sub); // entrou de novo com outro código
    } catch(e) { console.warn('avisos',e); }
    if(antes!==info.ativo&&location.hash==='#ajustes') render();
  }
  function view() {
    if(!vale||!info) return '';
    const texto=t=>'<p class="muted">'+t+'</p>', titulo='Avisos';
    if(APPLE&&!NA_TELA) return card(titulo,texto('Para receber avisos no iPhone, abra o painel pelo ícone na Tela de Início. Se ainda não tem o ícone, toque em Compartilhar e em Adicionar à Tela de Início.'));
    if(!TEM) return card(titulo,texto(APPLE?'Os avisos precisam do iOS 16.4 ou mais novo.':'Este navegador não recebe avisos.'));
    if(Notification.permission==='denied') return card(titulo,texto('Os avisos estão bloqueados para o Tablekids. Libere em Ajustes do aparelho, Notificações, Tablekids.'),tag('Bloqueados','atencao'));
    return info.ativo?card(titulo,texto('Os pedidos de mais tempo chegam aqui, mesmo com o painel fechado. O Mac precisa estar ligado, com o Tablekids aberto.')+'<p class="acoes">'+btn('Enviar teste','avisos-teste')+btn('Desativar','avisos-desligar')+'</p>',tag('Ativados','sucesso','check'))
      :card(titulo,texto('Receba neste aparelho os pedidos de mais tempo, mesmo com o painel fechado.')+'<p class="acoes">'+btn('Ativar avisos','avisos-ligar',{cls:'primario'})+'</p>',tag('Desativados','offline'));
  }
  async function desligar() { const s=TEM&&await (await navigator.serviceWorker.getRegistration('avisos-sw.js'))?.pushManager.getSubscription(); if(s) await s.unsubscribe(); }
  if(vale&&TEM) navigator.serviceWorker.addEventListener('message',e=>{ if(e.data==='tempo') location.hash='tempo'; });
  return {carregar,view,desligar,actions:{
    async 'avisos-ligar'() {
      // O pedido de permissão vem primeiro: o iPhone só o mostra logo depois do toque.
      if(await Notification.requestPermission()!=='granted') { render(); return avisar('Sem a permissão, os avisos não chegam.'); }
      const pm=(await registro()).pushManager, antiga=await pm.getSubscription();
      if(antiga) await antiga.unsubscribe();
      info=await api.gravarAvisos(await pm.subscribe({userVisibleOnly:true,applicationServerKey:bytes(info.chave)}));
      render(); avisar('Avisos ativados.');
    },
    async 'avisos-teste'() { await api.testarAvisos(); avisar('Teste enviado.'); },
    async 'avisos-desligar'() { await desligar(); info=await api.gravarAvisos(null); render(); avisar('Avisos desativados.'); }
  }};
}
