// Aba Personalizar. A prévia usa a mesma conta de layout do app do tablet (Casa.java, método grade()).
export const PADRAO = {
  tamanho:132, formato:'original', nomes:true, posicao:'centro', navegacao:'paginas', animacao:'suave',
  papel:{tipo:'fabrica',tema:''}, corTexto:'#ffffff', corCartao:'#ffffff', widgets:[], personagem:'expedicao-lunar', grupos:[]
};
const WIDGETS = [['saudacao','Saudação com o nome'],['relogio','Relógio'],['data','Data'],['bateria','Bateria'],['personagem','Personagem']];
const ANIMACOES = [['suave','Deslizar suave'],['pular','Pular'],['zoom','Aproximar'],['nenhuma','Sem animação']];
const copia = v => JSON.parse(JSON.stringify(v));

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

export function criarPersonalizar({estado, api, ui, conectado, avisar, abrirDialogo, render}) {
  const {html,btn,card,field,opt,heading,tag,ico,icoApp,asset,alertaConexao}=ui;
  let salvo=copia(PADRAO), v=copia(PADRAO), historico=[], lado='deitado', pagina=0, foto=null, lembrado='', versao=Date.now();
  const alterado=()=>!!foto||JSON.stringify(v)!==JSON.stringify(salvo);
  const lembrar=chave=>{ if(chave&&chave===lembrado) return; lembrado=chave||''; historico.push({v:copia(v),foto}); if(historico.length>40) historico.shift(); };

  function itens() {
    const postos=new Set(), lista=[];
    for (const app of estado.apps.filter(a=>a.visivel)) {
      const g=v.grupos.find(x=>x.apps.includes(app.id));
      if (!g) lista.push({app});
      else if (!postos.has(g.id)) { postos.add(g.id); lista.push({grupo:g,apps:estado.apps.filter(a=>a.visivel&&g.apps.includes(a.id))}); }
    }
    return lista;
  }
  function fundo(l) {
    if (v.papel.tipo==='tema') return asset(v.papel.tema,l==='deitado'?'fundo-deitado.svg':'fundo-em-pe.svg');
    if (v.papel.tipo==='foto') return foto?foto[l==='deitado'?'deitado':'emPe']:api.imagemVisual(l==='deitado'?'deitado':'emPe',versao);
    return 'fabrica-'+(l==='deitado'?'deitado':'em-pe')+'.jpg';
  }
  function tela(entra) {
    const W=lado==='deitado'?1024:600, H=lado==='deitado'?600:1024, todos=itens(), g=grade(v,W,H,todos.length), s=v.tamanho;
    pagina=Math.min(pagina,g.paginas-1);
    const raio={original:'0',quadrado:'12px',arredondado:s*.26+'px',circulo:'50%'}[v.formato], tem=w=>v.widgets.includes(w), agora=new Date();
    const figura=i=>i.grupo?'<span class="pt-pasta" style="border-radius:'+s*.24+'px;background:'+v.corCartao+'">'+i.apps.slice(0,4).map(icoApp).join('')+'</span>':
      v.formato==='original'?'<span class="pt-ic">'+icoApp(i.app)+'</span>':'<span class="pt-ic cartao" style="border-radius:'+raio+';background:'+v.corCartao+'">'+icoApp(i.app)+'</span>';
    const texto=[tem('saudacao')&&'<b>Olá, '+html(estado.tablet.crianca)+'!</b>',tem('data')&&'<span>'+agora.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+'</span>'].filter(Boolean).join('');
    return '<div class="pt-tela '+lado+(claro(v.corTexto)?' sombra':'')+'" style="width:'+W+'px;height:'+H+'px;color:'+v.corTexto+';background-image:url(&quot;'+html(fundo(lado))+'&quot;)">'+
      (v.widgets.length?'<div class="pt-widgets">'+(tem('personagem')?'<img src="'+asset(v.personagem,'personagem.svg')+'" alt="">':'')+(texto?'<div>'+texto+'</div>':'')+
        (tem('relogio')?'<strong>'+agora.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'</strong>':'')+(tem('bateria')?'<em>'+ico('bateria')+(estado.tablet.bateria||0)+'%</em>':'')+'</div>':'')+
      '<div class="pt-area '+v.posicao+(v.navegacao==='rolagem'?' rola':'')+'" style="top:'+g.topo+'px;bottom:'+(lado==='em-pe'&&g.paginas>1?132:16)+'px"><div class="pt-grade '+(entra?'entra-'+v.animacao:'')+'" style="grid-template-columns:repeat('+Math.min(g.colunas,Math.max(1,todos.length))+','+g.cw+'px);grid-auto-rows:'+g.ch+'px;--s:'+s+'px">'+
      todos.slice(pagina*g.cabe,(pagina+1)*g.cabe).map((i,k)=>'<div class="pt-item" style="--k:'+k+'">'+figura(i)+(v.nomes?'<span class="pt-nome">'+html(i.grupo?i.grupo.nome:i.app.nome)+'</span>':'')+'</div>').join('')+'</div></div>'+
      (pagina>0?'<button type="button" class="pt-seta ini" data-action="p-pagina" data-value="-1" aria-label="Página anterior">‹</button>':'')+
      (pagina<g.paginas-1?'<button type="button" class="pt-seta fim" data-action="p-pagina" data-value="1" aria-label="Próxima página">›</button>':'')+'<span class="pt-cadeado">'+ico('cadeado')+'</span></div>';
  }
  const claro=c=>{const [r,g,b]=c.slice(1).match(/../g).map(x=>parseInt(x,16));return r*.3+g*.59+b*.11>150;};
  function situacao() {
    return tag(alterado()?'Alterações pendentes':'Igual ao tablet',alterado()?'atencao':'sucesso',alterado()?'lapis':'check')+'<div class="acoes">'+
      btn('Desfazer','p-desfazer',{icon:'desfazer',disabled:!historico.length})+btn('Enviar para o tablet','p-enviar',{icon:'seta-direita',cls:'primario',disabled:!conectado()||!alterado()})+'</div>';
  }
  const resumo=()=>{const g=grade(v,1024,600,itens().length);return v.navegacao==='rolagem'?g.colunas+' por linha, com rolagem':g.colunas+' × '+g.linhas+' por página'+(g.paginas>1?', '+g.paginas+' páginas':'');};
  function atualizar(entra) {
    const alvo=document.querySelector('#pt'); if(!alvo) return;
    alvo.innerHTML=tela(entra); ajustar();
    document.querySelector('#situacao-editor').innerHTML=situacao();
    document.querySelector('#pt-resumo').textContent=resumo();
  }
  function ajustar() {
    const alvo=document.querySelector('#pt'); if(!alvo) return;
    const W=lado==='deitado'?1024:600, H=lado==='deitado'?600:1024, larg=Math.min(alvo.parentElement.clientWidth,lado==='deitado'?1024:380), e=larg/W;
    alvo.style.width=larg+'px'; alvo.style.height=H*e+'px'; alvo.firstElementChild.style.transform='scale('+e+')';
  }
  const seletor=(chave,lista,valor)=>'<select data-field="p-'+chave+'">'+lista.map(i=>opt(...i,valor)).join('')+'</select>';
  const marca=(campo,valor,rotulo,ligado)=>'<label class="opcao"><input type="checkbox" data-field="'+campo+'" value="'+html(valor)+'"'+(ligado?' checked':'')+'>'+rotulo+'</label>';

  function view() {
    requestAnimationFrame(ajustar);
    const papel=(id,nome,img,ligado)=>'<button type="button" data-action="p-papel" data-value="'+html(id)+'" aria-pressed="'+ligado+'"><img src="'+html(img)+'" alt="" width="640" height="400">'+html(nome)+'</button>';
    return heading('Personalizar','Monte a tela do '+html(estado.tablet.crianca)+' e confira antes de enviar.')+alertaConexao()+
      '<div class="editor-grade ptz">'+card('Prévia do tablet','<div class="modelo" aria-label="Orientação da prévia">'+btn('Deitado','p-lado',{value:'deitado',pressed:lado==='deitado'})+btn('Em pé','p-lado',{value:'em-pe',pressed:lado==='em-pe'})+'</div>'+
        '<div class="pt-moldura"><div id="pt">'+tela()+'</div></div><p class="campo-ajuda" id="pt-resumo" role="status">'+resumo()+'</p><div class="estudio-estado" id="situacao-editor">'+situacao()+'</div>','','previsao')+
      '<div class="pilha campos">'+
      card('Tamanho dos apps','<div class="dial"><span aria-hidden="true">A</span><input type="range" min="72" max="220" step="4" data-field="p-tamanho" value="'+v.tamanho+'" aria-label="Tamanho dos apps"><span aria-hidden="true">A</span></div>'+
        '<div class="duas">'+field('Formato do ícone',seletor('formato',[['original','Original'],['quadrado','Quadrado'],['arredondado','Arredondado'],['circulo','Circular']],v.formato))+marca('p-nomes','1','Mostrar nomes',v.nomes)+'</div>')+
      card('Organização','<div class="duas">'+field('Passar de tela',seletor('navegacao',[['paginas','Páginas com setas'],['rolagem','Rolar para baixo']],v.navegacao))+field('Posição dos apps',seletor('posicao',[['topo','No alto'],['centro','No meio'],['baixo','Embaixo']],v.posicao))+'</div>'+
        '<p class="campo-ajuda">A ordem dos apps é a da tela <a href="#apps">Apps</a>.</p>')+
      card('Animação',field('Estilo ao trocar de tela',seletor('animacao',ANIMACOES,v.animacao))+'<p class="acoes">'+btn('Ver animação','p-animar')+'</p>')+
      card('Widgets','<div class="pt-marcas">'+WIDGETS.map(([id,nome])=>marca('p-widget',id,nome,v.widgets.includes(id))).join('')+'</div>'+
        (v.widgets.includes('personagem')?field('Personagem',seletor('personagem',estado.temas.map(t=>[t.id,t.rotuloPersonagem]),v.personagem)):''))+
      card('Cores','<div class="duas">'+field('Texto','<input type="color" data-field="p-corTexto" value="'+v.corTexto+'">')+field('Cartões e grupos','<input type="color" data-field="p-corCartao" value="'+v.corCartao+'">')+'</div>')+'</div>'+
      card('Papel de parede','<div class="temas">'+papel('fabrica','Original do tablet','fabrica-deitado.jpg',v.papel.tipo==='fabrica')+estado.temas.map(t=>papel(t.id,t.nome,t.miniatura,v.papel.tipo==='tema'&&v.papel.tema===t.id)).join('')+
        (v.papel.tipo==='foto'?papel('foto','Sua foto',foto?foto.deitado:api.imagemVisual('deitado',versao),true):'')+'</div><p class="acoes">'+btn('Usar uma foto','p-foto',{icon:'camera'})+'</p><input type="file" id="pt-foto" class="so-leitor" accept="image/*" data-field="p-foto" aria-label="Foto para o papel de parede">','','temas-prontos')+
      card('Grupos de apps',(v.grupos.length?'<ul class="app-lista">'+v.grupos.map(g=>'<li class="app-item"><div class="meta"><strong>'+html(g.nome)+'</strong><small>'+html(g.apps.map(id=>estado.apps.find(a=>a.id===id)?.nome).filter(Boolean).join(', '))+'</small></div><div class="acoes">'+
        btn('Editar '+g.nome,'p-grupo',{icon:'lapis',glyph:true,value:g.id})+btn('Desfazer grupo '+g.nome,'p-grupo-tirar',{icon:'menos',glyph:true,value:g.id})+'</div></li>').join('')+'</ul>':'<p class="muted">Junte apps em uma pasta só. No tablet, um toque abre a pasta.</p>')+
        '<p class="acoes">'+btn('Criar grupo','p-grupo',{icon:'mais',value:'novo'})+'</p>','','temas-salvos')+'</div>';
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
    if (v.papel.tipo==='tema') { r.deitado=await desenha(asset(v.papel.tema,'fundo-deitado.svg'),1024,600,'image/jpeg'); r.emPe=await desenha(asset(v.papel.tema,'fundo-em-pe.svg'),600,1024,'image/jpeg'); }
    if (v.papel.tipo==='foto'&&foto) Object.assign(r,foto);
    if (v.widgets.includes('personagem')) r.personagem=await desenha(asset(v.personagem,'personagem.svg'),192,192,'image/png',true);
    return r;
  }
  const actions={
    'p-lado'(x){ lado=x; pagina=0; render({focus:'[data-action="p-lado"][data-value="'+x+'"]'}); },
    'p-pagina'(x){ pagina+=Number(x); atualizar(true); },
    'p-animar'(){ atualizar(true); },
    'p-papel'(id){
      if (id==='foto') return; lembrar();
      if (id==='fabrica') Object.assign(v,{papel:{tipo:'fabrica',tema:''},corTexto:'#ffffff'});
      else { const t=estado.temas.find(x=>x.id===id).dados; Object.assign(v,{papel:{tipo:'tema',tema:id},corTexto:t.cores.texto.toLowerCase(),corCartao:t.cores.cartao.toLowerCase(),personagem:id}); }
      foto=null; render({focus:'[data-action="p-papel"][data-value="'+id+'"]'});
    },
    'p-foto'(){ document.querySelector('#pt-foto').click(); },
    'p-desfazer'(){ const h=historico.pop(); if(h){ v=h.v; foto=h.foto; } lembrado=''; render(); },
    async 'p-enviar'(_,el){
      el.disabled=true; el.textContent='Enviando…';
      try { await api.salvarVisual(v,await imagens()); salvo=copia(v); foto=null; historico=[]; versao=Date.now(); avisar('Tela enviada ao tablet.'); }
      finally { render(); }
    },
    'p-grupo'(id){
      const g=v.grupos.find(x=>x.id===id);
      abrirDialogo(g?'Editar grupo':'Criar grupo',field('Nome do grupo','<input name="nome" maxlength="24" value="'+html(g?.nome||'')+'" required autofocus>')+
        '<fieldset class="pt-escolha"><legend>Apps do grupo</legend>'+estado.apps.filter(a=>a.visivel).map(a=>'<label class="opcao"><input type="checkbox" name="app" value="'+html(a.id)+'"'+(g?.apps.includes(a.id)?' checked':'')+'>'+html(a.nome)+'</label>').join('')+'</fieldset>',
        form=>{
          const nome=form.get('nome').trim(), apps=form.getAll('app');
          if (!nome) throw new Error('Dê um nome ao grupo.'); if (apps.length<2) throw new Error('Escolha pelo menos dois apps.');
          lembrar(); v.grupos.forEach(x=>{ if(x!==g) x.apps=x.apps.filter(a=>!apps.includes(a)); });
          const alvo=v.grupos.find(x=>x.id===id); if (alvo) Object.assign(alvo,{nome,apps}); else v.grupos.push({id:'g'+Date.now(),nome,apps});
          v.grupos=v.grupos.filter(x=>x.apps.length>1); render();
        },g?'Salvar grupo':'Criar grupo');
    },
    'p-grupo-tirar'(id){ lembrar(); v.grupos=v.grupos.filter(g=>g.id!==id); render(); }
  };
  function mexer(input) {
    const chave=input.dataset.field?.replace(/^p-/,'');
    if (!input.dataset.field?.startsWith('p-')||chave==='foto') return;
    if (chave==='widget') { lembrar(); v.widgets=WIDGETS.map(w=>w[0]).filter(w=>w===input.value?input.checked:v.widgets.includes(w)); return render({focus:'[data-field="p-widget"][value="'+input.value+'"]'}); }
    lembrar(chave);
    if (chave==='tamanho') v.tamanho=Number(input.value); else if (chave==='nomes') v.nomes=input.checked; else v[chave]=input.value;
    atualizar(chave==='animacao');
  }
  async function escolherFoto(input) {
    const f=input.files[0]; if(!f) return; const url=URL.createObjectURL(f);
    try { const nova={deitado:await desenha(url,1024,600,'image/jpeg'),emPe:await desenha(url,600,1024,'image/jpeg')}; lembrar(); foto=nova; v.papel={tipo:'foto',tema:''}; v.corTexto='#ffffff'; render(); }
    catch { throw new Error('Não consegui abrir esta foto. Tente uma imagem JPG ou PNG.'); }
    finally { URL.revokeObjectURL(url); }
  }
  async function carregar() { const limpo=!alterado(); salvo={...copia(PADRAO),...await api.obterVisual()}; if(limpo||!historico.length) v=copia(salvo); }
  addEventListener('resize',ajustar);
  return {view,actions,mexer,escolherFoto,carregar};
}
