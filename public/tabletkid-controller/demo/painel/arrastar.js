// Arrastar apps na prévia do tablet, como na tela inicial do iPhone: com o mouse é clicar e puxar; com o dedo, segurar e puxar.
// Ao lado de um app, abre espaço; em cima dele, forma uma pasta; na borda, vira a página. As contas usam a posição real de cada item.
const SEGURAR=320, ABRIR=170, JUNTAR=380, VIRAR=650;
export function criarArrastar({modelo, livre}) {
  let a=null, clicou=0, pousando=false;
  const vibrar=t=>{ if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(t); };
  const mola='cubic-bezier(.2,.9,.25,1.08)', calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const no=(g,k)=>[...g.children].find(e=>e.dataset.k===k);
  /** Ponto na escala do tablet (1024 por 600), tirando a redução da prévia. */
  const ponto=e=>{ const r=a.tela.getBoundingClientRect(), s=r.width/a.tela.offsetWidth; return [(e.clientX-r.left)/s,(e.clientY-r.top)/s,s]; };

  document.addEventListener('pointerdown',e=>{
    const el=e.target.closest?.('#pt .pt-item'); if (!el||e.button||a||pousando||!livre()) return;
    a={el,x:e.clientX,y:e.clientY,id:e.pointerId,ultimo:e,ativo:false};
    if (e.pointerType!=='mouse') a.espera=setTimeout(iniciar,SEGURAR);
  });
  document.addEventListener('pointermove',e=>{
    if (!a||e.pointerId!==a.id) return;
    a.ultimo=e;
    if (a.ativo) return mover();
    const d=Math.hypot(e.clientX-a.x,e.clientY-a.y);
    if (e.pointerType==='mouse') { if (d>5) { iniciar(); mover(); } } else if (d>10) cancelar();
  });
  document.addEventListener('pointerup',e=>{ if (a&&e.pointerId===a.id) a.ativo?soltar():cancelar(); });
  document.addEventListener('pointercancel',e=>{ if (a&&e.pointerId===a.id) a.ativo?desistir():cancelar(); });
  document.addEventListener('keydown',e=>{ if (e.key==='Escape'&&a?.ativo) { e.stopImmediatePropagation(); desistir(); } },true);
  document.addEventListener('touchmove',e=>{ if (a?.ativo&&e.cancelable) e.preventDefault(); },{passive:false});
  document.addEventListener('contextmenu',e=>{ if (e.target.closest?.('#pt .pt-item')) e.preventDefault(); });
  document.addEventListener('click',e=>{ if (Date.now()-clicou<350&&e.target.closest?.('#pt')) { e.stopImmediatePropagation(); e.preventDefault(); } },true);
  function cancelar() { clearTimeout(a.espera); a=null; }

  function iniciar() {
    clearTimeout(a.espera);
    const tela=a.el.closest('.pt-tela'), pasta=a.el.closest('.pt-aberta'), icone=a.el.querySelector('.pt-ic,.pt-pasta');
    Object.assign(a,{ativo:true,tela,k:a.el.dataset.k,pasta:pasta?.dataset.pasta||'',grade:a.el.parentElement});
    a.lista=a.pasta?modelo.daPasta(a.pasta):modelo.itens();
    a.item=a.lista.find(i=>modelo.chave(i)===a.k);
    a.fantasma=document.createElement('div'); a.fantasma.className='pt-fantasma'; a.fantasma.append(icone.cloneNode(true));
    a.fantasma.style.setProperty('--s',getComputedStyle(icone).width); tela.append(a.fantasma);
    a.meio=parseFloat(getComputedStyle(icone).width)/2;
    tela.classList.add('mexendo'); a.el.classList.add('vaga'); document.body.classList.add('arrastando'); modelo.comecou();
    vibrar(12);
    a.bordas=setInterval(rolar,16); mover();
  }
  function mover() {
    const [x,y]=ponto(a.ultimo); a.px=x; a.py=y;
    a.fantasma.style.transform='translate('+(x-a.meio)+'px,'+(y-a.meio)+'px)';
    if (a.pasta) {
      const c=a.tela.querySelector('.pt-aberta .pt-cartao'), r=c.getBoundingClientRect(), {clientX:cx,clientY:cy}=a.ultimo;
      if (cx<r.left||cx>r.right||cy<r.top||cy>r.bottom) sair();
    }
    mirar();
  }
  /** Puxou para fora da pasta: o app volta a ficar solto, logo depois dela. */
  function sair() {
    const antes=a.pasta; a.pasta=''; const r=modelo.tirar(antes,a.item); a.lista=r.lista; a.item=r.item;
    a.tela.querySelector('.pt-aberta').classList.add('fechando');
    a.grade=a.tela.querySelector('.pt-area .pt-grade'); a.k=modelo.chave(a.item); a.fora=true; desenhar();
  }
  const limpar=()=>{ clearTimeout(a.relogio); a.mira=''; if (a.alvo) { no(a.grade,a.alvo)?.classList.remove('junta'); a.alvo=''; } };
  /** Decide o que o app está fazendo ali, e só age se ficar um instante no lugar. */
  function mirar() {
    const gx=a.grade.offsetLeft+(a.grade.offsetParent===a.tela?0:somaX()), gy=a.grade.offsetTop+(a.grade.offsetParent===a.tela?0:somaY());
    const x=a.px-gx, y=a.py-gy, W=a.tela.offsetWidth, g=modelo.grade(a.lista.length);
    let mira='', faz, tempo=ABRIR;
    if (!a.pasta&&g.paginas>1&&(a.px<54||a.px>W-54)) {
      const passo=a.px<54?-1:1; if (modelo.pagina()+passo>=0&&modelo.pagina()+passo<g.paginas) { mira='pagina'+passo+modelo.pagina(); tempo=VIRAR; faz=()=>virar(passo,g); }
    } else {
      const el=[...a.grade.children].find(e=>!e.classList.contains('sobra')&&x>=e.offsetLeft&&x<e.offsetLeft+e.offsetWidth&&y>=e.offsetTop&&y<e.offsetTop+e.offsetHeight);
      if (el&&el.dataset.k!==a.k) {
        const k=el.dataset.k, dx=x-el.offsetLeft-el.offsetWidth/2, i=a.lista.findIndex(v=>modelo.chave(v)===k), alvo=a.lista[i];
        const juntar=!a.pasta&&!a.item.grupo&&Math.abs(dx)<Math.min(el.offsetWidth*.3,a.meio*.72);
        if (juntar) { mira='junta'+k; tempo=alvo.grupo?200:JUNTAR; faz=()=>{ a.alvo=k; el.classList.add('junta'); vibrar(8); }; }
        else { mira=(dx<0?'antes':'depois')+k; faz=()=>levar(k,dx>0); }
      } else if (!el&&a.lista.length>1&&modelo.chave(a.lista.at(-1))!==a.k&&x>0&&y>0) {
        const u=[...a.grade.children].filter(e=>!e.classList.contains('sobra')).sort((m,n)=>+m.style.order-+n.style.order).at(-1);
        if (u&&(y>u.offsetTop+u.offsetHeight||y>u.offsetTop&&x>u.offsetLeft+u.offsetWidth)) { mira='fim'; faz=()=>levar(u.dataset.k,true); }
      }
    }
    if (mira===a.mira) return;
    limpar(); a.mira=mira; if (faz) a.relogio=setTimeout(()=>a?.ativo&&faz(),tempo);
  }
  // A grade fica dentro de áreas próprias (e a pasta, dentro do cartão): soma o caminho até a tela.
  function soma(p) { let v=0; for (let e=a.grade.offsetParent; e&&e!==a.tela; e=e.offsetParent) v+=p(e); return v; }
  const somaX=()=>soma(e=>e.offsetLeft-e.scrollLeft), somaY=()=>soma(e=>e.offsetTop-e.scrollTop);
  function levar(k,depois) {
    const de=a.lista.indexOf(a.item); a.lista.splice(de,1);
    a.lista.splice(a.lista.findIndex(v=>modelo.chave(v)===k)+(depois?1:0),0,a.item); a.mira=''; desenhar();
  }
  function virar(passo,g) {
    modelo.virar(passo); a.lista.splice(a.lista.indexOf(a.item),1);
    a.lista.splice(Math.min(a.lista.length,passo>0?modelo.pagina()*g.cabe:(modelo.pagina()+1)*g.cabe-1),0,a.item); a.mira=''; desenhar(); mirar();
  }
  /** Reposiciona sem recriar: o elemento tocado não pode sair da página, ou o iPhone perde o dedo. Cada um desliza até o lugar novo. */
  function desenhar() {
    const antes=new Map([...a.grade.children].map(e=>[e.dataset.k,[e.offsetLeft,e.offsetTop]])), g=modelo.grade(a.lista.length);
    const faixa=a.pasta?a.lista:a.lista.slice(modelo.pagina()*g.cabe,(modelo.pagina()+1)*g.cabe), usa=new Set(faixa.map(modelo.chave));
    if (!a.pasta) a.grade.style.gridTemplateColumns='repeat('+Math.min(g.colunas,Math.max(1,a.lista.length))+','+g.cw+'px)';
    for (const e of [...a.grade.children]) if (!usa.has(e.dataset.k)) { if (e===a.el) e.classList.add('sobra'); else e.remove(); }
    faixa.forEach((i,n)=>{
      const k=modelo.chave(i); let e=no(a.grade,k);
      if (!e) { a.grade.insertAdjacentHTML('beforeend',modelo.item(i)); e=a.grade.lastElementChild; }
      e.classList.remove('sobra'); e.classList.toggle('vaga',k===a.k); e.style.order=n;
    });
    if (calmo()) return;
    for (const e of a.grade.children) { const p=antes.get(e.dataset.k); if (!p) continue; const x=p[0]-e.offsetLeft, y=p[1]-e.offsetTop; if (x||y) e.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'none'}],{duration:260,easing:mola}); }
  }
  /** Com rolagem, perto do alto ou de baixo a lista anda sozinha. */
  function rolar() {
    const c=a?.pasta?null:a?.grade.closest('.pt-area.rola'); if (!c) return;
    const y=a.py-c.offsetTop, v=y<50?-1:y>c.offsetHeight-50?1:0; if (!v) return;
    const s=c.scrollTop; c.scrollTop+=v*7; if (c.scrollTop!==s) mirar();
  }
  function fechar() { clearInterval(a.bordas); limpar(); document.body.classList.remove('arrastando'); clicou=Date.now(); const f=a; a=null; return f; }
  function desistir() { const f=fechar(); f.fantasma.remove(); modelo.terminou(null); }
  function soltar() {
    const alvo=a.alvo, destino=no(a.grade,alvo||a.k), sx=somaX(), sy=somaY(), f=fechar();
    const fim=()=>{ pousando=false; f.fantasma.remove(); modelo.terminou({lista:f.lista,item:f.item,pasta:f.pasta,alvo,k:f.k}); };
    if (!destino||calmo()) return fim();
    const s=destino.querySelector('.pt-ic,.pt-pasta'); let x=f.grade.offsetLeft+sx+destino.offsetLeft+s.offsetLeft-(s.offsetParent===destino?0:destino.offsetLeft), y=f.grade.offsetTop+sy+destino.offsetTop+s.offsetTop-(s.offsetParent===destino?0:destino.offsetTop);
    if (f.grade.offsetParent===f.tela) { x-=sx; y-=sy; }
    pousando=true; setTimeout(fim,200); // tempo fixo: com a janela escondida, a animação não avisa que acabou
    f.fantasma.animate([{transform:f.fantasma.style.transform},{transform:'translate('+x+'px,'+y+'px) scale('+(alvo?.4:1)+')',opacity:alvo?.3:1}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
  }
  return {ativo:()=>!!a?.ativo||pousando};
}
