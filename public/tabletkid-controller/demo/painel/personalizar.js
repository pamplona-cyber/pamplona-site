// Aba Personalizar. A prévia usa a mesma conta de layout do app do tablet (Casa.java, método grade()).
import {criarArrastar} from './arrastar.js';
export const PADRAO = {
  tamanho:132, formato:'original', nomes:true, posicao:'centro', navegacao:'paginas', animacao:'suave',
  papel:{tipo:'fabrica',tema:''}, corTexto:'#ffffff', corCartao:'#ffffff', widgets:[], personagem:'expedicao-lunar', grupos:[]
};
const WIDGETS = [['saudacao','Saudação com o nome'],['relogio','Relógio'],['data','Data'],['bateria','Bateria'],['personagem','Personagem'],['tempo','Tempo restante']];
const ANIMACOES = [['suave','Deslizar suave'],['pular','Pular'],['zoom','Aproximar'],['montar','Montar as peças'],['nenhuma','Sem animação']];
const copia = v => JSON.parse(JSON.stringify(v));

const PADROES=[['degrade','Degradê'],['bolinhas','Bolinhas'],['listras','Listras'],['ondas','Ondas'],['estrelas','Estrelas'],['confete','Confete'],['xadrez','Xadrez']];
function pintar(W,H,{tipo,c1,c2}) {
  const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d'), t=Math.PI*2;
  let semente=7; const sorte=()=>(semente=semente*16807%2147483647)/2147483647;
  x.fillStyle=c1; x.fillRect(0,0,W,H); x.fillStyle=x.strokeStyle=c2; x.globalAlpha=.55;
  const estrela=(cx,cy,R)=>{ x.beginPath(); for(let i=0;i<10;i++) { const q=i%2?R*.45:R, a=i*Math.PI/5; x.lineTo(cx+q*Math.sin(a),cy-q*Math.cos(a)); } x.fill(); };
  if (tipo==='degrade') { const g=x.createLinearGradient(0,0,W*.6,H); g.addColorStop(0,c1); g.addColorStop(1,c2); x.globalAlpha=1; x.fillStyle=g; x.fillRect(0,0,W,H); }
  if (tipo==='bolinhas') for(let j=0;j*52<H+52;j++) for(let i=0;i*60<W+60;i++) { x.beginPath(); x.arc(i*60+(j%2?30:0),j*52,11,0,t); x.fill(); }
  if (tipo==='listras') { x.lineWidth=34; for(let i=-H;i<W+H;i+=96) { x.beginPath(); x.moveTo(i,-20); x.lineTo(i+H+40,H+20); x.stroke(); } }
  if (tipo==='ondas') { x.lineWidth=9; for(let y=20;y<H+40;y+=54) { x.beginPath(); for(let i=0;i<=W;i+=8) x.lineTo(i,y+13*Math.sin(i/38)); x.stroke(); } }
  if (tipo==='estrelas') for(let j=0;j*92<H+92;j++) for(let i=0;i*104<W+104;i++) estrela(i*104+(j%2?52:0),j*92+20,j%3?17:11);
  if (tipo==='confete') for(let i=0;i<W*H/5200;i++) { x.save(); x.translate(sorte()*W,sorte()*H); x.rotate(sorte()*t); if(i%3) x.fillRect(-9,-4,18,8); else { x.beginPath(); x.arc(0,0,6,0,t); x.fill(); } x.restore(); }
  if (tipo==='xadrez') for(let j=0;j*64<H;j++) for(let i=j%2;i*64<W;i+=2) x.fillRect(i*64,j*64,64,64);
  return c.toDataURL('image/jpeg',.9);
}

// Peças de montar: cada app tem sempre a mesma cor. Casa.java faz a mesma conta e o mesmo desenho (classe Bloco).
const PECAS=['#e23b2e','#f7b500','#1f7ae0','#2fa84f','#f5822a','#8a4fd3','#14a5b8','#ec5a9c'];
export const corPeca=id=>{ let h=0; for (const c of id) h=31*h+c.charCodeAt(0)|0; return PECAS[Math.abs(h%PECAS.length)]; };
export const peca=cor=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="'+cor+'"><rect x="11" y="2" width="20" height="18" rx="4"/><rect x="40" y="2" width="20" height="18" rx="4"/><rect x="69" y="2" width="20" height="18" rx="4"/><rect x="2" y="13" width="96" height="85" rx="9"/></g><g fill="#fff" opacity=".35"><rect x="11" y="2" width="20" height="4" rx="2"/><rect x="40" y="2" width="20" height="4" rx="2"/><rect x="69" y="2" width="20" height="4" rx="2"/><rect x="5" y="15" width="90" height="4" rx="2"/></g><rect x="2" y="88" width="96" height="10" rx="5" opacity=".2"/></svg>')+'")';

export function grade(v, W, H, n) {
  const deitado=W>H, topo=v.widgets.length?108:64, cw=Math.max(v.tamanho*1.4,112), ch=v.tamanho+(v.nomes?38:0)+26;
  const conta=setas=>{
    const aw=W-(setas&&deitado?224:32), ah=H-topo-16-(setas&&!deitado?116:0);
    return {colunas:Math.max(1,Math.floor(aw/cw)),linhas:Math.max(1,Math.floor(ah/ch))};
  };
  let r=conta(false);
  if (v.navegacao==='rolagem') return {...r,cabe:Math.max(n,1),paginas:1,topo,cw,ch};
  if (n>r.colunas*r.linhas) r=conta(true);
  const cabe=r.colunas*r.linhas;
  return {...r,cabe,paginas:Math.max(1,Math.ceil(n/cabe)),topo,cw,ch};
}

export function criarPersonalizar({estado, api, ui, pode, feito, avisar, abrirDialogo, render}) {
  const {html,btn,card,secao,field,opt,heading,tag,ico,icoApp,asset,alertaConexao}=ui;
  const padrao={tipo:'bolinhas',c1:'#bfe3ea',c2:'#ffffff'}, livres={q:'',achados:null};
  let cenarios=[];
  let salvo=copia(PADRAO), v=copia(PADRAO), historico=[], lado='deitado', pagina=0, foto=null, lembrado='', versao=Date.now(), ordem=null, aberta='', nova='', miniPagina=0;
  const copiaCom=(x,grupos)=>({...copia(x),grupos});
  const alterado=()=>!!foto||ordemMudou()||JSON.stringify(v)!==JSON.stringify(salvo);
  const lembrar=chave=>{ if(chave&&chave===lembrado) return; lembrado=chave||''; historico.push({v:copia(v),foto,ordem}); if(historico.length>40) historico.shift(); };

  /** Os apps na ordem do rascunho; sem mudança aqui, na ordem do tablet. */
  function ordenados() {
    if (!ordem) return estado.apps;
    const lugar=new Map(ordem.map((id,i)=>[id,i]));
    return estado.apps.map((a,i)=>[a,lugar.get(a.id)??1e4+i]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
  }
  const vistos=l=>l.filter(a=>a.visivel).map(a=>a.id).join();
  const ordemMudou=()=>!!ordem&&vistos(ordenados())!==vistos(estado.apps);
  function itens() {
    const postos=new Set(), lista=[], todos=ordenados().filter(a=>a.visivel);
    for (const app of todos) {
      const g=v.grupos.find(x=>x.apps.includes(app.id));
      if (!g) lista.push({app});
      else if (!postos.has(g.id)) { postos.add(g.id); lista.push({grupo:g,apps:todos.filter(a=>g.apps.includes(a.id))}); }
    }
    return lista;
  }
  const chave=i=>i.grupo?'g:'+i.grupo.id:'a:'+i.app.id;
  const mesma=i=>i.apps.length===i.grupo.apps.length&&i.apps.every(a=>i.grupo.apps.includes(a.id)); // a ordem dentro da pasta é a da lista geral
  /** Guarda no rascunho a arrumação que está na lista. Pasta com um app só deixa de ser pasta. */
  function aplicar(lista) {
    const visiveis=lista.flatMap(i=>i.grupo?i.apps:[i.app]).map(a=>a.id), escondido=new Set(estado.apps.filter(a=>!a.visivel).map(a=>a.id)), naTela=new Set(visiveis);
    const pastas=lista.filter(i=>i.grupo&&i.apps.length>1).map(i=>({...i.grupo,apps:mesma(i)?i.grupo.apps:[...i.apps.map(a=>a.id),...i.grupo.apps.filter(id=>escondido.has(id))]})), ids=new Set(pastas.map(g=>g.id));
    v.grupos=[...pastas,...v.grupos.filter(g=>!ids.has(g.id)&&!g.apps.some(id=>naTela.has(id)))];
    ordem=[...visiveis,...ordenados().map(a=>a.id).filter(id=>!naTela.has(id))];
  }
  /** Nome de saída para uma pasta nova, pelo tipo dos apps. */
  const unico=nome=>{ let n=nome; for (let i=2; v.grupos.some(g=>g.nome===n); i++) n=nome+' '+i; return n; };
  function sugerir(apps) {
    const t=apps.map(a=>a.id+' '+a.nome).join(' ').toLowerCase(), todos=re=>apps.every(a=>re.test((a.id+' '+a.nome).toLowerCase()));
    return todos(/netflix|disney|wbd|hbo|youtube|video|prime/)?'Filmes':todos(/music|sound|spotify|piano/)?'Música':todos(/color|draw|paint|pint|desenh/)?'Pintar':todos(/hero|spider|marvel|pjmasks|fight/)?'Heróis':todos(/calculator|camera|settings|documents|recorder/)?'Ferramentas':/khan|gcompris|learn|educa/.test(t)?'Aprender':'Jogos';
  }
  const arquivoFundo=(id,l)=>id.startsWith('k-')?'../tablet/cenarios/'+id+(l==='deitado'?'-deitado':'-em-pe')+'.png':asset(id,l==='deitado'?'fundo-deitado.svg':'fundo-em-pe.svg');
  const cartao=(ids,raio)=>v.formato==='bloco'?'background:'+peca(corPeca(ids)).replaceAll('"','&quot;')+' center/100% 100%':'border-radius:'+raio+';background:'+v.corCartao;
  function fundo(l) {
    if (v.papel.tipo==='tema') return arquivoFundo(v.papel.tema,l);
    if (v.papel.tipo==='foto') return foto?foto[l==='deitado'?'deitado':'emPe']:api.imagemVisual(l==='deitado'?'deitado':'emPe',versao);
    return 'fabrica-'+(l==='deitado'?'deitado':'em-pe')+'.jpg';
  }
  const raioDe=()=>({original:'0',quadrado:'12px',arredondado:v.tamanho*.26+'px',circulo:'50%'}[v.formato]);
  const desenhoDe=i=>i.grupo?'<span class="pt-pasta'+(v.formato==='bloco'?' peca':'')+'" style="'+cartao(i.grupo.id,v.tamanho*.24+'px')+'">'+i.apps.slice(0,4).map(icoApp).join('')+'</span>':
    v.formato==='original'?'<span class="pt-ic">'+icoApp(i.app)+'</span>':'<span class="pt-ic cartao'+(v.formato==='bloco'?' peca':'')+'" style="'+cartao(i.app.id,raioDe())+'">'+icoApp(i.app)+'</span>';
  const itemHtml=(i,k=0,fixo=false)=>'<div class="pt-item" data-k="'+html(chave(i))+'" style="--k:'+k+';order:'+k+'"'+(fixo?'':' tabindex="0" role="button" aria-label="'+html(i.grupo?'Pasta '+i.grupo.nome+', '+i.apps.length+' apps':i.app.nome)+'. Setas mudam de lugar."'+(i.grupo?' data-action="p-pasta" data-value="'+html(i.grupo.id)+'"':''))+'>'+desenhoDe(i)+(v.nomes?'<span class="pt-nome">'+html(i.grupo?i.grupo.nome:i.app.nome)+'</span>':'')+'</div>';
  /** Pasta aberta por cima da tela, como no tablet. */
  function pastaAberta(W) {
    const g=itens().find(i=>i.grupo?.id===aberta); if (!g) { aberta=''; return ''; }
    const tinta=v.formato!=='bloco'&&!claro(v.corCartao)?'#fff':'#1b2233', surgir=nova===aberta?' nova':''; nova='';
    return '<div class="pt-aberta'+surgir+'" data-action="p-fechar-pasta" data-pasta="'+html(g.grupo.id)+'"><div class="pt-cartao" data-action="p-nada" style="background:'+(v.formato==='bloco'?'#fff':v.corCartao)+';color:'+tinta+'"><button type="button" class="pt-titulo" data-action="p-pasta-nome" data-value="'+html(g.grupo.id)+'" aria-label="Mudar o nome da pasta '+html(g.grupo.nome)+'">'+html(g.grupo.nome)+ico('lapis')+'</button>'+
      '<div class="pt-grade" style="grid-template-columns:repeat('+Math.min(g.apps.length,W>600?5:3)+',160px);grid-auto-rows:168px;--s:112px">'+g.apps.map((app,k)=>itemHtml({app},k)).join('')+'</div></div></div>';
  }
  function tela(entra,fixo=false) {
    const W=lado==='deitado'?1024:600, H=lado==='deitado'?600:1024, todos=itens(), g=grade(v,W,H,todos.length), s=v.tamanho;
    pagina=Math.max(0,Math.min(pagina,g.paginas-1));
    const tem=w=>v.widgets.includes(w), agora=new Date();
    const texto=[tem('saudacao')&&'<b>Olá, '+html(estado.tablet.crianca)+'!</b>',tem('data')&&'<span>'+agora.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+'</span>'].filter(Boolean).join('');
    return '<div class="pt-tela '+lado+(claro(v.corTexto)?' sombra':'')+'" style="width:'+W+'px;height:'+H+'px;color:'+v.corTexto+';background-image:url(&quot;'+html(fundo(lado))+'&quot;)">'+
      (v.widgets.length?'<div class="pt-widgets">'+(tem('personagem')?'<img src="'+asset(v.personagem,'personagem.svg')+'" alt="">':'')+(texto?'<div>'+texto+'</div>':'')+
        (tem('relogio')?'<strong>'+agora.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'</strong>':'')+(tem('bateria')?'<em>'+ico('bateria')+(estado.tablet.bateria||0)+'%</em>':'')+(tem('tempo')?'<em>⏳ 1h20</em>':'')+'</div>':'')+
      '<div class="pt-area '+v.posicao+(v.navegacao==='rolagem'?' rola':'')+'" style="top:'+g.topo+'px;bottom:'+(lado==='em-pe'&&g.paginas>1?132:16)+'px"><div class="pt-grade '+(entra?'entra-'+v.animacao:'')+'" style="grid-template-columns:repeat('+Math.min(g.colunas,Math.max(1,todos.length))+','+g.cw+'px);grid-auto-rows:'+g.ch+'px;--s:'+s+'px">'+
      todos.slice(pagina*g.cabe,(pagina+1)*g.cabe).map((i,k)=>itemHtml(i,k,fixo)).join('')+'</div></div>'+
      (pagina>0?'<button type="button" class="pt-seta ini" data-action="'+(fixo?'p-mini':'p-pagina')+'" data-value="-1" aria-label="Página anterior">‹</button>':'')+
      (pagina<g.paginas-1?'<button type="button" class="pt-seta fim" data-action="'+(fixo?'p-mini':'p-pagina')+'" data-value="1" aria-label="Próxima página">›</button>':'')+'<span class="pt-cadeado">'+ico('cadeado')+'</span>'+(aberta&&!fixo?pastaAberta(W):'')+'</div>';
  }
  const claro=c=>{const [r,g,b]=c.slice(1).match(/../g).map(x=>parseInt(x,16));return r*.3+g*.59+b*.11>150;};
  function situacao() {
    return tag(alterado()?'Alterações pendentes':'Igual ao tablet',alterado()?'atencao':'sucesso',alterado()?'lapis':'check')+'<div class="acoes">'+
      btn('Desfazer','p-desfazer',{icon:'desfazer',disabled:!historico.length})+btn(estado.tablet.conexao==='desconectado'?'Salvar para enviar':'Enviar para o tablet','p-enviar',{icon:'seta-direita',cls:'primario',disabled:!pode()||!alterado()})+'</div>';
  }
  const resumo=()=>{const g=grade(v,1024,600,itens().length);return v.navegacao==='rolagem'?g.colunas+' por linha, com rolagem':g.colunas+' × '+g.linhas+' por página'+(g.paginas>1?', '+g.paginas+' páginas':'');};
  function atualizar(entra) {
    const alvo=document.querySelector('#pt'); if(!alvo) return;
    const y=alvo.querySelector('.pt-area.rola')?.scrollTop||0; alvo.innerHTML=tela(entra); ajustar(); const r=alvo.querySelector('.pt-area.rola'); if (r) r.scrollTop=y;
    document.querySelector('#situacao-editor').innerHTML=situacao();
    document.querySelector('#pt-resumo').textContent=resumo();
  }
  function ajustar() {
    for (const alvo of document.querySelectorAll('.pt-caixa')) {
      const t=alvo.firstElementChild, W=t.offsetWidth, H=t.offsetHeight, larg=Math.min(alvo.parentElement.clientWidth,W>H?1024:alvo.id==='pt'?380:260), e=larg/W;
      alvo.style.width=larg+'px'; alvo.style.height=H*e+'px'; t.style.transform='scale('+e+')';
    }
  }
  /** Retrato do que está valendo no tablet, para a tela Apps: sem o rascunho daqui. */
  function miniatura() {
    const meu=[v,ordem,foto,aberta,pagina,lado]; [v,ordem,foto,aberta,pagina,lado]=[salvo,null,null,'',miniPagina,'deitado'];
    let r; try { r=tela(false,true); miniPagina=pagina; } finally { [v,ordem,foto,aberta,pagina,lado]=meu; }
    requestAnimationFrame(ajustar);
    return '<div class="pt-moldura"><div class="pt-caixa" id="pt-mini">'+r+'</div></div>'+(alterado()?'<p class="campo-ajuda">Há mudanças em Personalizar que ainda não foram enviadas.</p>':'');
  }
  const seletor=(chave,lista,valor)=>'<select data-field="p-'+chave+'">'+lista.map(i=>opt(...i,valor)).join('')+'</select>';
  const marca=(campo,valor,rotulo,ligado)=>'<label class="opcao"><input type="checkbox" data-field="'+campo+'" value="'+html(valor)+'"'+(ligado?' checked':'')+'>'+rotulo+'</label>';

  function view() {
    requestAnimationFrame(ajustar);
    const sec=(titulo,corpo)=>secao('p-'+titulo,titulo,corpo);
    const papel=(id,nome,img,ligado)=>'<button type="button" data-action="p-papel" data-value="'+html(id)+'" aria-pressed="'+ligado+'"><img src="'+html(img)+'" alt="" width="640" height="400">'+html(nome)+'</button>';
    return heading('Personalizar','Monte a tela do '+html(estado.tablet.crianca)+' e confira antes de enviar.')+alertaConexao()+
      '<div class="editor-grade ptz">'+card('Prévia do tablet','<div class="modelo" aria-label="Orientação da prévia">'+btn('Deitado','p-lado',{value:'deitado',pressed:lado==='deitado'})+btn('Em pé','p-lado',{value:'em-pe',pressed:lado==='em-pe'})+'</div>'+
        '<p class="campo-ajuda dica-arrastar">'+ico('mover')+'<span>Arraste um app para mudar de lugar. Solte em cima de outro para criar uma pasta. No iPhone, segure o app antes de arrastar.</span></p><div class="pt-moldura"><div class="pt-caixa" id="pt">'+tela()+'</div></div><p class="campo-ajuda" id="pt-resumo" role="status">'+resumo()+'</p><div class="estudio-estado" id="situacao-editor">'+situacao()+'</div>','','previsao')+
      '<div class="pilha campos">'+sec('Temas','<div class="temas">'+papel('fabrica','Original do tablet','fabrica-deitado.jpg',v.papel.tipo==='fabrica')+estado.temas.map(t=>papel(t.id,t.nome,t.miniatura,v.papel.tipo==='tema'&&v.papel.tema===t.id)).join('')+
        (v.papel.tipo==='foto'?papel('foto','Seu fundo',foto?foto.deitado:api.imagemVisual('deitado',versao),true):'')+'</div>')+
      (cenarios.length?sec('Cenários','<div class="temas">'+cenarios.map(c=>papel(c.id,c.nome,arquivoFundo(c.id,'deitado'),v.papel.tipo==='tema'&&v.papel.tema===c.id)).join('')+'</div><p class="campo-ajuda">Arte de <a href="https://kenney.nl" target="_blank" rel="noopener">Kenney</a>, de uso livre.</p>'):'')+
      sec('Cores e padrões','<p class="campo-ajuda">Escolha as cores e o desenho. O fundo muda na hora.</p><div class="tres">'+field('Desenho',seletor('padrao-tipo',PADROES,padrao.tipo))+field('Cor do fundo','<input type="color" data-field="p-padrao-c1" value="'+padrao.c1+'">')+field('Cor do desenho','<input type="color" data-field="p-padrao-c2" value="'+padrao.c2+'">')+'</div><p class="acoes">'+btn('Usar este fundo','p-padrao')+'</p>')+
      sec(api.buscarImagens?'Foto ou imagem da internet':'Sua foto','<p class="acoes">'+btn('Usar uma foto','p-foto',{icon:'camera'})+'</p><input type="file" id="pt-foto" class="so-leitor" accept="image/*" data-field="p-foto" aria-label="Foto para o papel de parede">'+
        (api.buscarImagens?'<div class="busca-loja">'+field('Procurar imagens livres','<input type="search" id="pt-busca" maxlength="80" value="'+html(livres.q)+'" placeholder="dinosaur">')+btn('Procurar','p-imagens')+'</div><p class="campo-ajuda">Só imagens de uso livre, do Openverse. Funciona melhor em inglês. São 10 buscas novas por dia.</p>'+
          (livres.achados?livres.achados.length?'<div class="temas livres">'+livres.achados.map(x=>'<button type="button" data-action="p-imagem" data-value="'+html(x.id)+'" aria-label="Usar '+html(x.titulo||'imagem')+'"><img src="'+html(x.miniatura)+'" alt="" width="320" height="200" loading="lazy">'+html(x.titulo)+'</button>').join('')+'</div>':'<p class="vazio">Nada encontrado. Tente outra palavra.</p>':''):''))+
      sec('Tamanho dos apps','<div class="dial"><span aria-hidden="true">A</span><input type="range" min="72" max="220" step="4" data-field="p-tamanho" value="'+v.tamanho+'" aria-label="Tamanho dos apps"><span aria-hidden="true">A</span></div>'+
        '<div class="duas">'+field('Formato do ícone',seletor('formato',[['original','Original'],['quadrado','Quadrado'],['arredondado','Arredondado'],['circulo','Circular'],['bloco','Peça de montar']],v.formato))+marca('p-nomes','1','Mostrar nomes',v.nomes)+'</div>')+
      sec('Organização','<div class="duas">'+field('Passar de tela',seletor('navegacao',[['paginas','Páginas com setas'],['rolagem','Rolar para baixo']],v.navegacao))+field('Posição dos apps',seletor('posicao',[['topo','No alto'],['centro','No meio'],['baixo','Embaixo']],v.posicao))+'</div>'+
        '<p class="campo-ajuda">Para mudar a ordem, arraste os apps na prévia.</p>')+
      sec('Pastas',(v.grupos.length?'<ul class="app-lista">'+v.grupos.map(g=>'<li class="app-item"><div class="meta"><strong>'+html(g.nome)+'</strong><small>'+html(g.apps.map(id=>estado.apps.find(a=>a.id===id)?.nome).filter(Boolean).join(', '))+'</small></div><div class="acoes">'+
        btn('Editar '+g.nome,'p-grupo',{icon:'lapis',glyph:true,value:g.id})+btn('Desfazer pasta '+g.nome,'p-grupo-tirar',{icon:'fechar',glyph:true,value:g.id})+'</div></li>').join('')+'</ul>':'<p class="muted">Solte um app em cima de outro na prévia, ou crie aqui. No tablet, um toque abre a pasta.</p>')+
        '<p class="acoes">'+btn('Criar pasta','p-grupo',{icon:'mais',value:'novo'})+'</p>')+
      sec('Animação',field('Estilo ao trocar de tela',seletor('animacao',ANIMACOES,v.animacao))+'<p class="acoes">'+btn('Ver animação','p-animar')+'</p>')+
      sec('Widgets','<div class="pt-marcas">'+WIDGETS.map(([id,nome])=>marca('p-widget',id,nome,v.widgets.includes(id))).join('')+'</div>'+
        (v.widgets.includes('personagem')?field('Personagem',seletor('personagem',estado.temas.map(t=>[t.id,t.rotuloPersonagem]),v.personagem)):''))+
      sec('Cores','<div class="duas">'+field('Texto','<input type="color" data-field="p-corTexto" value="'+v.corTexto+'">')+field('Cartões e pastas','<input type="color" data-field="p-corCartao" value="'+v.corCartao+'">')+'</div>')+'</div></div>';
  }

  async function desenha(url,W,H,tipo,encaixe) {
    const im=new Image(); im.src=url; await im.decode();
    const c=document.createElement('canvas'); c.width=W; c.height=H;
    const iw=im.naturalWidth||W, ih=im.naturalHeight||H, e=Math[encaixe?'min':'max'](W/iw,H/ih);
    c.getContext('2d').drawImage(im,(W-iw*e)/2,(H-ih*e)/2,iw*e,ih*e);
    return c.toDataURL(tipo,.87);
  }
  async function imagens() {
    const r={};
    if (v.papel.tipo==='tema') { r.deitado=await desenha(arquivoFundo(v.papel.tema,'deitado'),1024,600,'image/jpeg'); r.emPe=await desenha(arquivoFundo(v.papel.tema,'em-pe'),600,1024,'image/jpeg'); }
    if (v.papel.tipo==='foto'&&foto) Object.assign(r,foto);
    if (v.widgets.includes('personagem')) r.personagem=await desenha(asset(v.personagem,'personagem.svg'),192,192,'image/png',true);
    return r;
  }
  const actions={
    'p-lado'(x){ lado=x; pagina=0; aberta=''; render({focus:'[data-action="p-lado"][data-value="'+x+'"]'}); },
    'p-pagina'(x){ pagina+=Number(x); atualizar(true); },
    'p-mini'(x){ miniPagina=Math.max(0,miniPagina+Number(x)); const e=document.querySelector('#pt-mini'); e.closest('.card').querySelector('.pt-moldura').outerHTML=miniatura(); },
    'p-nada'(){},
    'p-pasta'(id){ aberta=nova=id; atualizar(); document.querySelector('.pt-titulo')?.focus({preventScroll:true}); },
    'p-fechar-pasta'(){ const id=aberta; aberta=''; atualizar(); focarItem('g:'+id); },
    'p-pasta-nome'(id){
      const g=v.grupos.find(x=>x.id===id);
      abrirDialogo('Nome da pasta',field('Nome','<input name="nome" maxlength="24" value="'+html(g.nome)+'" required autofocus>'),form=>{ const n=form.get('nome').trim(); if (!n) throw new Error('Dê um nome à pasta.'); lembrar(); v.grupos.find(x=>x.id===id).nome=n; atualizar(); },'Salvar');
    },
    'p-animar'(){ atualizar(true); },
    'p-papel'(id){
      if (id==='foto') return; lembrar();
      const pecas=estado.temas.find(x=>x.id===id)?.dados.icones?.formato==='bloco';
      if (pecas) Object.assign(v,{formato:'bloco',animacao:'montar'}); else if (v.formato==='bloco') Object.assign(v,{formato:'arredondado',...(v.animacao==='montar'?{animacao:'suave'}:{})});
      if (id==='fabrica') Object.assign(v,{papel:{tipo:'fabrica',tema:''},corTexto:'#ffffff'});
      else if (id.startsWith('k-')) Object.assign(v,{papel:{tipo:'tema',tema:id},corTexto:'#17324a',corCartao:'#ffffff'});
      else { const t=estado.temas.find(x=>x.id===id).dados; Object.assign(v,{papel:{tipo:'tema',tema:id},corTexto:t.cores.texto.toLowerCase(),corCartao:t.cores.cartao.toLowerCase(),personagem:id}); }
      foto=null; render({focus:'[data-action="p-papel"][data-value="'+id+'"]'});
    },
    'p-padrao'(){ usarPadrao(); render({focus:'[data-action="p-padrao"]'}); },
    async 'p-imagens'(){ livres.q=document.querySelector('#pt-busca').value.trim(); if(!livres.q) return; livres.achados=await api.buscarImagens(livres.q); render({focus:'[data-action="p-imagens"]'}); },
    async 'p-imagem'(id){ avisar('Abrindo a imagem…'); await usarImagem(await api.baixarImagem(id)); avisar('Papel de parede trocado na prévia.'); },
    'p-foto'(){ document.querySelector('#pt-foto').click(); },
    'p-desfazer'(){ const h=historico.pop(); if(h){ v=h.v; foto=h.foto; ordem=h.ordem; } lembrado=''; render(); },
    async 'p-enviar'(_,el){
      el.disabled=true; el.textContent='Enviando…';
      try {
        const nova=ordemMudou()||JSON.stringify(v.grupos)!==JSON.stringify(salvo.grupos)?ordenados().map(a=>a.id):undefined;
        await api.salvarVisual(v,await imagens(),nova); if (nova) { estado.apps=[...ordenados()]; ordem=null; }
        salvo=copia(v); foto=null; historico=[]; versao=Date.now(); feito('Tela enviada ao tablet.');
      }
      finally { render(); }
    },
    'p-grupo'(id){
      const g=v.grupos.find(x=>x.id===id);
      abrirDialogo(g?'Editar pasta':'Criar pasta',field('Nome da pasta','<input name="nome" maxlength="24" value="'+html(g?.nome||'')+'" required autofocus>')+
        '<fieldset class="pt-escolha"><legend>Apps da pasta</legend>'+estado.apps.filter(a=>a.visivel).map(a=>'<label class="opcao"><input type="checkbox" name="app" value="'+html(a.id)+'"'+(g?.apps.includes(a.id)?' checked':'')+'>'+html(a.nome)+'</label>').join('')+'</fieldset>',
        form=>{
          const nome=form.get('nome').trim(), apps=form.getAll('app');
          if (!nome) throw new Error('Dê um nome à pasta.'); if (apps.length<2) throw new Error('Escolha pelo menos dois apps.');
          lembrar(); v.grupos.forEach(x=>{ if(x!==g) x.apps=x.apps.filter(a=>!apps.includes(a)); });
          const alvo=v.grupos.find(x=>x.id===id); if (alvo) Object.assign(alvo,{nome,apps}); else v.grupos.push({id:'g'+Date.now(),nome,apps});
          v.grupos=v.grupos.filter(x=>x.apps.length>1); render();
        },g?'Salvar':'Criar pasta');
    },
    'p-grupo-tirar'(id){ lembrar(); v.grupos=v.grupos.filter(g=>g.id!==id); render(); }
  };
  const focarItem=k=>[...document.querySelectorAll('#pt .pt-item')].find(e=>e.dataset.k===k)?.focus({preventScroll:true});
  // ---- Arrastar na prévia ----
  const arrastar=criarArrastar({livre:()=>pode(),modelo:{
    chave, itens, item:i=>itemHtml(i), pagina:()=>pagina, virar:n=>{ pagina+=n; },
    grade:n=>grade(v,lado==='deitado'?1024:600,lado==='deitado'?600:1024,n),
    daPasta:id=>itens().find(i=>i.grupo?.id===id).apps.map(app=>({app})),
    tirar(id,item) {
      const lista=itens(), i=lista.findIndex(x=>x.grupo?.id===id), g=lista[i], resto=g.apps.filter(a=>a.id!==item.app.id), solto={app:item.app};
      lista.splice(i,1,resto.length>1?{grupo:g.grupo,apps:resto}:{app:resto[0]},solto); return {lista,item:solto};
    },
    comecou:()=>{ estado.arrastando=true; },
    terminou(r) {
      estado.arrastando=false; if (!r) return atualizar();
      const antes=[JSON.stringify(v.grupos),vistos(ordenados())], volta={v:copia(v),foto,ordem}; let {lista}=r, abrir='';
      if (r.pasta) { const todos=itens(), g=todos.find(i=>i.grupo?.id===r.pasta); g.apps=lista.map(i=>i.app); lista=todos; }
      else if (r.alvo) {
        const alvo=lista.find(i=>chave(i)===r.alvo); lista=lista.filter(i=>i!==r.item);
        if (alvo.grupo) alvo.apps=[...alvo.apps,r.item.app];
        else { const apps=[alvo.app,r.item.app], grupo={id:'g'+Date.now(),nome:unico(sugerir(apps)),apps:apps.map(a=>a.id)}; lista[lista.indexOf(alvo)]={grupo,apps}; abrir=grupo.id; }
      }
      if (!r.pasta) aberta='';
      aplicar(lista);
      if (antes[0]!==JSON.stringify(v.grupos)||antes[1]!==vistos(ordenados())) { lembrado=''; historico.push(volta); }
      if (abrir) aberta=nova=abrir;
      atualizar(); if (abrir) avisar('Pasta criada. Toque no nome para mudar.');
    }
  }});
  /** Teclado: setas movem o app; Enter abre a pasta; Escape fecha. */
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape'&&aberta&&document.querySelector('#pt .pt-aberta')&&!document.querySelector('#dialogo').open) return actions['p-fechar-pasta']();
    const el=e.target.closest?.('#pt .pt-item'); if (!el||arrastar.ativo()||!pode()) return;
    if (e.key==='Enter'||e.key===' ') { e.preventDefault(); if (el.dataset.action) actions['p-pasta'](el.dataset.value); return; }
    const cols=getComputedStyle(el.parentElement).gridTemplateColumns.split(' ').length, passo={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.key]; if (!passo) return;
    e.preventDefault(); const pasta=el.closest('.pt-aberta')?.dataset.pasta, todos=itens(), g=pasta&&todos.find(i=>i.grupo?.id===pasta), lista=g?g.apps:todos, k=el.dataset.k, i=lista.findIndex(x=>(g?'a:'+x.id:chave(x))===k), para=i+passo;
    if (para<0||para>=lista.length) return;
    lembrar(); const [x]=lista.splice(i,1); lista.splice(para,0,x); aplicar(todos);
    if (!g) pagina=Math.floor(para/grade(v,lado==='deitado'?1024:600,lado==='deitado'?600:1024,todos.length).cabe);
    atualizar(); focarItem(k); avisar('Posição '+(para+1)+' de '+lista.length+'.');
  });
  // ---- Pastas pela tela Apps: valem na hora, sem mexer no rascunho que estiver aberto aqui ----
  const pastaDe=id=>salvo.grupos.find(g=>g.apps.includes(id));
  function porEmPasta(app) {
    const atual=pastaDe(app.id), outras=salvo.grupos.filter(g=>g!==atual), soltos=estado.apps.filter(a=>a.visivel&&a.id!==app.id&&!pastaDe(a.id));
    const op=(valor,nome,marcado)=>'<label class="opcao"><input type="radio" name="destino" value="'+html(valor)+'"'+(marcado?' checked':'')+'>'+html(nome)+'</label>';
    abrirDialogo('Pasta de '+app.nome,'<fieldset class="pt-escolha"><legend class="so-leitor">Onde fica</legend>'+(atual?op('fora','Tirar da pasta '+atual.nome,true):'')+outras.map((g,i)=>op(g.id,g.nome,!atual&&!i)).join('')+(soltos.length?op('nova','Criar uma pasta nova',!atual&&!outras.length):'')+'</fieldset>'+
      (soltos.length?'<div class="duas pasta-nova">'+field('Nome da pasta nova','<input name="nome" maxlength="24" placeholder="Jogos">')+field('Junto com','<select name="par">'+soltos.map(a=>opt(a.id,a.nome,'')).join('')+'</select>')+'</div>':''),
      async form=>{
        const destino=form.get('destino'), nome=form.get('nome')?.trim()||'Jogos', id='g'+Date.now();
        const mudar=grupos=>{
          const par=destino==='nova'?form.get('par'):'', l=grupos.map(g=>({...g,apps:g.apps.filter(a=>a!==app.id&&a!==par)}));
          if (destino==='nova') l.push({id,nome,apps:[par,app.id]}); else if (destino!=='fora') l.find(g=>g.id===destino)?.apps.push(app.id);
          return l.filter(g=>g.apps.length>1);
        };
        await api.salvarVisual(copiaCom(salvo,mudar(salvo.grupos)),{}); salvo.grupos=mudar(salvo.grupos); v.grupos=mudar(v.grupos); render(); feito('Pasta atualizada.');
      },'Salvar');
  }
  function mexer(input) {
    const chave=input.dataset.field?.replace(/^p-/,'');
    if (!input.dataset.field?.startsWith('p-')||chave==='foto') return;
    if (chave==='widget') { lembrar(); v.widgets=WIDGETS.map(w=>w[0]).filter(w=>w===input.value?input.checked:v.widgets.includes(w)); return render({focus:'[data-field="p-widget"][value="'+input.value+'"]'}); }
    if (chave.startsWith('padrao-')) { padrao[chave.slice(7)]=input.value; usarPadrao(); return atualizar(); }
    lembrar(chave);
    if (chave==='tamanho') v.tamanho=Number(input.value); else if (chave==='nomes') v.nomes=input.checked; else v[chave]=input.value;
    atualizar(chave==='animacao');
  }
  function usarPadrao() { lembrar('padrao'); foto={deitado:pintar(1024,600,padrao),emPe:pintar(600,1024,padrao)}; v.papel={tipo:'foto',tema:''}; v.corTexto=claro(padrao.c1)?'#1b2233':'#ffffff'; }
  async function usarImagem(url) { const nova={deitado:await desenha(url,1024,600,'image/jpeg'),emPe:await desenha(url,600,1024,'image/jpeg')}; lembrar(); foto=nova; v.papel={tipo:'foto',tema:''}; v.corTexto='#ffffff'; render(); }
  async function escolherFoto(input) {
    const f=input.files[0]; if(!f) return; const url=URL.createObjectURL(f);
    try { await usarImagem(url); }
    catch { throw new Error('Não consegui abrir esta foto. Tente uma imagem JPG ou PNG.'); }
    finally { URL.revokeObjectURL(url); }
  }
  async function carregar() { cenarios=await fetch('dados/cenarios.json').then(x=>x.json()).catch(()=>[]); const limpo=!alterado(); salvo={...copia(PADRAO),...await api.obterVisual()}; versao=Date.now(); if(limpo||!historico.length) { v=copia(salvo); ordem=null; } }
  addEventListener('resize',ajustar);
  return {view,actions,mexer,escolherFoto,carregar,miniatura,pastaDe,porEmPasta};
}
