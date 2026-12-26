// Puxar para atualizar, em qualquer aba: dedo na tela, ou roda do mouse e trackpad no Mac.
// O gesto só vale quando começa com a página já no topo, para não disparar no fim de uma rolagem.
const LIMITE=72, RODA=320;
export function criarPuxar({main, pode, atualizar}) {
  const sinal=document.createElement('div');
  sinal.className='puxar'; sinal.setAttribute('aria-hidden','true');
  sinal.innerHTML='<span class="ico" style="--icone:url(../compartilhado/icones/girar.svg)"></span>';
  document.body.append(sinal);
  let toque=null, ocupado=false, roda=null, solta;
  const noTopo=()=>document.scrollingElement.scrollTop<=0;
  // Fora do gesto: imagem do tablet, controles de arrastar, menu e áreas que rolam sozinhas.
  const livre=alvo=>{
    if (ocupado||!noTopo()||!(alvo instanceof Element)||!pode()||alvo.closest('dialog,.nav,[data-field="visor"],input[type=range],select')) return false;
    for (let e=alvo; e&&e!==document.body; e=e.parentElement) if (e.scrollTop>0) return false;
    return true;
  };
  function mostrar(d, junto=true) {
    const p=Math.min(1,d/LIMITE);
    sinal.classList.toggle('pronto',p===1); sinal.style.opacity=String(p);
    sinal.style.transform='translate(-50%,'+(d-44)+'px) rotate('+Math.round(p*270)+'deg)';
    main.style.transform=junto&&d?'translateY('+d+'px)':'';
  }
  function voltar() {
    sinal.classList.add('volta'); main.classList.add('puxar-volta'); mostrar(0);
    clearTimeout(solta); solta=setTimeout(()=>{ sinal.classList.remove('volta'); main.classList.remove('puxar-volta'); },320);
  }
  async function disparar() {
    if (ocupado) return;
    ocupado=true; sinal.classList.add('volta'); main.classList.add('puxar-volta'); mostrar(LIMITE,false); sinal.classList.add('girando');
    try { await atualizar(); } finally { sinal.classList.remove('girando'); ocupado=false; voltar(); }
  }
  document.addEventListener('touchstart',e=>{
    toque=e.touches.length===1&&livre(e.target)?{x:e.touches[0].clientX,y:e.touches[0].clientY,d:0,certo:false}:null;
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if (toque&&document.body.classList.contains('arrastando')) toque=null; // segurou um app para arrastar
    if (!toque) return;
    const dx=e.touches[0].clientX-toque.x, dy=e.touches[0].clientY-toque.y;
    if (!toque.certo) {
      if (Math.hypot(dx,dy)<8) return;
      if (e.touches.length>1||dy<=Math.abs(dx)||!noTopo()) { toque=null; return; }
      toque.certo=true;
    }
    if (e.cancelable) e.preventDefault();
    toque.d=dy<=0?0:130*(1-Math.exp(-dy/150)); // resiste cada vez mais, como no iPhone
    mostrar(toque.d);
  },{passive:false});
  const fim=ok=>{ const t=toque; toque=null; if (t?.certo) ok&&t.d>=LIMITE?disparar():voltar(); };
  document.addEventListener('touchend',()=>fim(true));
  document.addEventListener('touchcancel',()=>fim(false));
  document.addEventListener('wheel',e=>{
    if (e.ctrlKey) return;
    if (!roda||e.timeStamp-roda.t>220) roda={soma:0,vale:livre(e.target)};
    roda.t=e.timeStamp;
    if (!roda.vale||ocupado) return;
    if (e.deltaY>0||!noTopo()) { roda.vale=false; if (roda.soma) voltar(); return; }
    roda.soma-=e.deltaY*(e.deltaMode===1?16:1);
    if (roda.soma>=RODA) { roda.vale=false; clearTimeout(roda.fim); disparar(); return; }
    if (roda.soma>24) mostrar(LIMITE*.95*roda.soma/RODA);
    const r=roda; clearTimeout(roda.fim); roda.fim=setTimeout(()=>{ if (r.vale&&r.soma&&!ocupado) voltar(); r.vale=false; },220);
  },{passive:true});
  return {disparar};
}
