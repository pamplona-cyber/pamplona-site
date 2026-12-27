import {criarArrastar} from './arrastar.js';
const BASE='/tabletkid-controller/', $=s=>document.querySelector(s), calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const ico=n=>'<span class="ic" style="--i:url('+BASE+'compartilhado/icones/'+n+'.svg)"></span>';

// ---- Topo: a cor do tema acompanha só a abertura ----
new IntersectionObserver(([e])=>$('.topo').classList.toggle('solto',!e.isIntersecting),{rootMargin:'-72px 0px 0px'}).observe($('.abre'));

// ---- Tablet da abertura: mesma grade, mesmas peças e o mesmo arrastar do painel ----
const TEMAS=[['blocos-de-montar','Blocos de montar','#8fd3f4','#17324a','#fff'],['expedicao-lunar','Expedição lunar','#e2def3','#28213e','#fbf6f0'],['vale-dos-dinossauros','Vale dos dinossauros','#fbe6cc','#3b2e22','#fffbf3'],['cidade-dos-herois','Cidade dos heróis','#28305e','#ffffff','#f3f5ff'],['mundo-dos-doces','Mundo dos doces','#ffe3ee','#5a2340','#fff'],['fundo-do-mar','Fundo do mar','#bfe3ea','#143a4c','#f4fcfc'],['fabrica-de-robos','Fábrica de robôs','#dde9f2','#1e3246','#fff'],['pista-de-corrida','Pista de corrida','#cfe8f3','#1d2a3a','#fff']];
const CORES=['#e23b2e','#e08a00','#1f7ae0','#2fa84f','#f0701a','#8a4fd3','#1295a8','#e0468c'];
const APPS=[['jogos','Jogos','jogos'],['desenhar','Desenhar','lapis'],['historias','Histórias','livro'],['musica','Música','musica'],['montar','Montar','caixa'],['planetas','Planetas','planeta'],['robos','Robôs','robo'],['fotos','Fotos','camera'],['encaixe','Quebra-cabeça','quebra-cabeca'],['bola','Bola','bola']].map(([id,nome,ic],i)=>({id,nome,ic,cor:CORES[i%8]}));
const peca=c=>'url(&quot;data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="'+c+'"><rect x="11" y="2" width="20" height="18" rx="4"/><rect x="40" y="2" width="20" height="18" rx="4"/><rect x="69" y="2" width="20" height="18" rx="4"/><rect x="2" y="13" width="96" height="85" rx="9"/></g><g fill="#fff" opacity=".35"><rect x="11" y="2" width="20" height="4" rx="2"/><rect x="40" y="2" width="20" height="4" rx="2"/><rect x="69" y="2" width="20" height="4" rx="2"/><rect x="5" y="15" width="90" height="4" rx="2"/></g><rect x="2" y="88" width="96" height="10" rx="5" opacity=".2"/></svg>')+'&quot;) center/100% 100%';
let tema=TEMAS[0], itens=APPS.map(app=>({app})), aberta='', pastas=0;
const chave=i=>i.grupo?'g:'+i.grupo.id:'a:'+i.app.id;
const figura=a=>'<span class="ap" style="--c:'+a.cor+'">'+ico(a.ic)+'</span>';
function item(i,k=0) {
  const bloco=tema[0]==='blocos-de-montar', cor=i.grupo?'#1f7ae0':i.app.cor, fundo=bloco?peca(cor):tema[4], nome=i.grupo?i.grupo.nome:i.app.nome;
  return '<div class="pt-item" data-k="'+chave(i)+'" style="--k:'+k+';order:'+k+'"'+(i.grupo?' role="button" tabindex="0" aria-label="Abrir a pasta '+nome+'"':'')+'><span class="'+(i.grupo?'pt-pasta':'pt-ic')+(bloco?' peca':'')+'" style="background:'+fundo+'">'+(i.grupo?i.apps.slice(0,4).map(figura).join(''):figura(i.app))+'</span><span class="pt-nome">'+nome+'</span></div>';
}
function desenhar(monta) {
  const g=itens.find(i=>i.grupo?.id===aberta), claro=tema[3]==='#ffffff', d=new Date();
  $('#pt').innerHTML='<div class="pt-tela'+(claro?' sombra':'')+(monta?' monta':'')+'" style="--s:128px;color:'+tema[3]+';background-image:url('+BASE+'tablet/temas/'+tema[0]+'/fundo-deitado.svg)"><div class="pt-widgets"><img src="'+BASE+'tablet/temas/'+tema[0]+'/personagem.svg" alt=""><div><b>Olá, Leo!</b><span>'+d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+'</span></div><strong>'+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'</strong></div>'+
    '<div class="pt-area"><div class="pt-grade" style="grid-template-columns:repeat('+Math.min(5,itens.length)+',180px);grid-auto-rows:200px">'+itens.map(item).join('')+'</div></div>'+
    (g?'<div class="pt-aberta" data-pasta="'+aberta+'"><div class="pt-cartao"><b>'+g.grupo.nome+'</b><div class="pt-grade" style="grid-template-columns:repeat('+Math.min(5,g.apps.length)+',160px);grid-auto-rows:176px;--s:112px">'+g.apps.map((app,k)=>item({app},k)).join('')+'</div></div></div>':'')+'</div>';
  ajustar();
}
const ajustar=()=>{ const t=$('.pt-tela'); if (t) t.style.transform='scale('+$('#pt').clientWidth/1024+')'; };
new ResizeObserver(ajustar).observe($('#pt'));
const arrastar=criarArrastar({livre:()=>true,modelo:{
  chave, itens:()=>[...itens], item:i=>item(i), pagina:()=>0, virar(){}, comecou(){},
  grade:n=>({colunas:5,cabe:99,paginas:1,cw:180}),
  daPasta:id=>itens.find(i=>i.grupo?.id===id).apps.map(app=>({app})),
  tirar(id,x) { const l=[...itens], i=l.findIndex(v=>v.grupo?.id===id), resto=l[i].apps.filter(a=>a.id!==x.app.id), solto={app:x.app}; l.splice(i,1,resto.length>1?{grupo:l[i].grupo,apps:resto}:{app:resto[0]},solto); return {lista:l,item:solto}; },
  terminou(r) {
    if (r?.pasta) itens=itens.map(i=>i.grupo?.id===r.pasta?{...i,apps:r.lista.map(x=>x.app)}:i);
    else if (r) {
      let l=r.lista; aberta='';
      if (r.alvo) { l=l.filter(i=>i!==r.item); const i=l.findIndex(v=>chave(v)===r.alvo), a=l[i];
        if (a.grupo) l[i]={...a,apps:[...a.apps,r.item.app]}; else { const id='p'+ ++pastas; l[i]={grupo:{id,nome:pastas>1?'Pasta '+pastas:'Pasta'},apps:[a.app,r.item.app]}; aberta=id; $('#dica').textContent='Pasta criada. Toque fora para fechar, ou puxe um app para tirar.'; } }
      itens=l;
    }
    desenhar();
  }
}});
const tocar=e=>{ if (arrastar.ativo()) return; const p=e.target.closest('.pt-item[data-k^="g:"]'); if (p) { aberta=p.dataset.k.slice(2); desenhar(); } else if (aberta&&!e.target.closest('.pt-cartao')) { aberta=''; desenhar(); } };
$('#pt').addEventListener('click',tocar);
$('#pt').addEventListener('keydown',e=>{ if ((e.key==='Enter'||e.key===' ')&&e.target.dataset.k?.startsWith('g:')) { e.preventDefault(); tocar(e); } });
document.addEventListener('keydown',e=>{ if (e.key==='Escape'&&aberta&&!arrastar.ativo()) { aberta=''; desenhar(); } });

$('#temas').innerHTML=TEMAS.map((t,i)=>'<button type="button" data-t="'+i+'" aria-pressed="'+!i+'"><img src="'+BASE+'tablet/temas/'+t[0]+'/fundo-deitado.svg" alt="" width="102" height="66"><span>'+t[1]+'</span></button>').join('');
const vestir=()=>{ const r=document.documentElement.style; r.setProperty('--tema',tema[2]); r.setProperty('--tema-tinta',tema[3]); $('meta[name=theme-color]').content=tema[2]; };
let envio;
$('#temas').addEventListener('click',e=>{
  const b=e.target.closest('button'); if (!b) return;
  tema=TEMAS[b.dataset.t]; for (const x of b.parentElement.children) x.setAttribute('aria-pressed',x===b);
  const p=$('.palco'); p.classList.remove('enviando'); void p.offsetWidth; p.classList.add('enviando'); clearTimeout(envio);
  envio=setTimeout(()=>{ p.classList.remove('enviando'); aberta=''; vestir(); desenhar(true); },calmo()||innerWidth<=1000?0:420);
});
vestir(); desenhar(true);

// ---- Tempo de uso ----
const DIAS={aula:{abre:8,fecha:20,total:4,vez:2,pausa:2},fds:{abre:9,fecha:21,total:5,vez:2,pausa:1},ferias:{abre:9,fecha:21,total:6,vez:2,pausa:1}};
let dia='aula', extra=false; const horas=n=>n+(n===1?' hora':' horas'), pc=h=>h/24*100+'%';
function tempo() {
  const d=DIAS[dia], u=[]; let h=d.abre, falta=d.total;
  while (falta>0) { const n=Math.min(falta,d.vez); u.push([h,n]); h+=n+d.pausa; falta-=n; } const fim=h-d.pausa;
  $('#regua').innerHTML='<div class="aberto" style="left:'+pc(d.abre)+';width:'+pc(d.fecha-d.abre)+'"></div>'+u.map(([a,n])=>'<div class="uso" style="left:'+pc(a)+';width:'+pc(n)+'">'+n+' h</div>').join('')+(extra?'<div class="uso extra" style="left:'+pc(fim+.08)+';width:'+pc(.75)+'" title="30 minutos liberados">+30</div>':'')+
    [0,d.abre,14,d.fecha,24].map(x=>'<small style="left:'+pc(x)+'">'+x+' h</small>').join('');
  $('#regras').innerHTML=[['Tablet liberado',d.abre+' h às '+d.fecha+' h'],['No dia todo',horas(d.total)+(extra?' e 30 min':'')],['De cada vez',horas(d.vez)],['Descanso',horas(d.pausa)]].map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('');
}
const PEDIDO=$('#pedido').innerHTML;
$('#dias').addEventListener('click',e=>{ const b=e.target.closest('button'); if (!b) return; dia=b.dataset.dia; extra=false; $('#pedido').innerHTML=PEDIDO; for (const x of b.parentElement.children) x.setAttribute('aria-pressed',x===b); tempo(); });
$('#pedido').addEventListener('click',e=>{ const r=e.target.dataset.pedido; if (!r) return; if (r==='volta') { extra=false; $('#pedido').innerHTML=PEDIDO; tempo(); return $('#pedido button').focus({preventScroll:true}); }
  extra=r==='sim'; tempo(); $('#pedido>div').innerHTML=extra?'<b>30 minutos liberados</b><span>O tempo extra vale só hoje e aparece em amarelo.</span>':'<b>Pedido recusado</b><span>O tablet continua com as regras do dia.</span>'; $('#pedido .acoes').innerHTML='<button type="button" class="botao claro" data-pedido="volta">Ver o pedido de novo</button>'; $('#pedido button').focus({preventScroll:true}); });
tempo();

// ---- Fila sem conexão ----
const MUDA=[['olho','Esconder um jogo'],['paleta','Trocar o tema'],['pasta','Criar uma pasta'],['relogio','Dar 15 minutos a mais']];
let ligado=false, fila=[0]; const foi=new Set();
function rede() {
  $('#rota').classList.toggle('fora',!ligado); $('#estado').textContent=ligado?'Conectado por Wi-Fi':'Tablet não conectado'; $('#ligar').textContent=ligado?'Desconectar':'Reconectar';
  $('#mudancas').innerHTML=MUDA.map(([i,t],n)=>'<button type="button" data-n="'+n+'"'+(fila.includes(n)?' disabled':'')+'>'+ico(i)+t+'</button>').join('');
  $('#fila').innerHTML=fila.map(n=>'<li class="'+(foi.has(n)?'foi':'')+'" style="animation:none">'+ico(foi.has(n)?'check':MUDA[n][0])+'<span>'+MUDA[n][1]+'</span><span>'+(foi.has(n)?'No tablet':'Guardado')+'</span></li>').join('')||'<li class="vazia">Nenhuma mudança esperando.</li>';
}
const enviar=()=>{ const n=fila.find(x=>!foi.has(x)); if (!ligado||n===undefined) return; foi.add(n); rede(); setTimeout(enviar,420); };
$('#mudancas').addEventListener('click',e=>{ const b=e.target.closest('button'); if (!b) return; fila.push(+b.dataset.n); rede(); $('#fila').lastElementChild.style.animation=''; ($('#mudancas button:not(:disabled)')||$('#ligar')).focus({preventScroll:true}); setTimeout(enviar,500); });
$('#ligar').addEventListener('click',()=>{ ligado=!ligado; if (!ligado) { fila=[]; foi.clear(); } rede(); setTimeout(enviar,400); });
rede();

// ---- Senhas: as mesmas figuras do aplicativo ----
const SENHAS={Bichos:'🐶 🐱 🐰 🦁 🐸 🐵 🐧 🐢 🦋',Comidas:'🍎 🍌 🍇 🍓 🍉 🍍 🥕 🌽 🍕',Veículos:'🚗 🚌 🚀 🚲 🚂 🚁 ⛵ 🚒 🚜',Formas:'● ■ ▲ ★ ♥ ◆ ⬢ ✚ ☾',Números:'1 2 3 4 5 6 7 8 9'}; let tipo='Bichos', dig=0, volta;
function senha() { $('#tipos').innerHTML=Object.keys(SENHAS).map(t=>'<button type="button" aria-pressed="'+(t===tipo)+'">'+t+'</button>').join(''); $('#teclas').innerHTML=SENHAS[tipo].split(' ').map(f=>'<button type="button">'+f+'</button>').join(''); pontos(); }
const pontos=()=>{ $('#pontos').innerHTML=dig<4?[0,1,2,3].map(i=>'<i class="'+(i<dig?'on':'')+'"></i>').join(''):'Entrou. Bom jogo!'; };
$('#tipos').addEventListener('click',e=>{ const b=e.target.closest('button'); if (!b) return; tipo=b.textContent; dig=0; senha(); [...$('#tipos').children].find(x=>x.textContent===tipo).focus({preventScroll:true}); });
$('#teclas').addEventListener('click',e=>{ if (!e.target.closest('button')||dig>=4) return; dig++; pontos(); clearTimeout(volta); if (dig===4) volta=setTimeout(()=>{ dig=0; pontos(); },1800); });
senha();

// ---- Comercial: em pé no celular, deitado no computador ----
{ const v=$('#filme video'), b=$('#filme button'), emPe=matchMedia('(max-width:760px)'); let comecou=false;
  const formato=()=>{ if (comecou) return; const f=emPe.matches?'comercial-vertical':'comercial'; v.src='/api/video/'+f+'.mp4'; v.poster=f+'.jpg'; };
  formato(); emPe.addEventListener('change',formato); v.controls=false; b.hidden=false;
  const inicio=()=>{ comecou=true; b.hidden=true; v.controls=true; };
  b.addEventListener('click',()=>{ inicio(); v.play().catch(()=>{}); v.focus({preventScroll:true}); }); v.addEventListener('play',inicio); }
