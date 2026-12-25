// Aba Senhas. As figuras e a ordem são as mesmas de Senha.java no tablet: cada uma vale um algarismo de 1 a 9.
const CORES=['#e5484d','#f08c00','#f5c400','#2f9e44','#12a5bc','#3063e0','#7c4ddb','#e64c9b','#7a5230'];
const TIPOS={
  numeros:['Números'], desenho:['Desenho de pontos'],
  formas:['Formas coloridas',['●','■','▲','★','♥','◆','⬢','✚','☾'],['Círculo','Quadrado','Triângulo','Estrela','Coração','Losango','Hexágono','Cruz','Lua']],
  cores:['Cores',Array(9).fill('●'),['Vermelho','Laranja','Amarelo','Verde','Turquesa','Azul','Roxo','Rosa','Marrom']],
  bichos:['Bichos',['🐶','🐱','🐰','🦁','🐸','🐵','🐧','🐢','🦋'],['Cachorro','Gato','Coelho','Leão','Sapo','Macaco','Pinguim','Tartaruga','Borboleta']],
  comidas:['Comidas',['🍎','🍌','🍇','🍓','🍉','🍍','🥕','🌽','🍕'],['Maçã','Banana','Uva','Morango','Melancia','Abacaxi','Cenoura','Milho','Pizza']],
  veiculos:['Veículos',['🚗','🚌','🚀','🚲','🚂','🚁','⛵','🚒','🚜'],['Carro','Ônibus','Foguete','Bicicleta','Trem','Helicóptero','Barco','Bombeiros','Trator']]
};
export function criarSenhas({estado,api,ui,conectado,avisar,render}) {
  const {html,btn,secao,field,opt,heading,tag,alertaConexao}=ui;
  const novo=quem=>({quem,passo:'',tipo:quem==='adultos'?'numeros':'bichos',embaralhar:false,atual:'',nova:'',repetir:'',erro:''});
  const f={adultos:novo('adultos'),crianca:novo('crianca')};
  const minimo=q=>q==='crianca'?3:4, limite=t=>t==='numeros'?8:9;
  const cor=(t,i)=>t==='formas'||t==='cores'?' style="color:'+CORES[i]+'"':'';
  function teclado(x,tipo) {
    const valor=x[x.passo];
    if (tipo==='numeros') return field('De '+minimo(x.quem)+' a 8 números','<input type="password" inputmode="numeric" maxlength="8" autocomplete="off" data-field="s-numeros" data-quem="'+x.quem+'" id="s-'+x.quem+'" value="'+html(valor)+'">');
    const [,figuras,nomes]=TIPOS[tipo], desenho=tipo==='desenho', p=n=>[(n-1)%3*100+50,Math.floor((n-1)/3)*100+50];
    return '<div class="teclado'+(desenho?' pontos':'')+'">'+(desenho?'<svg viewBox="0 0 300 300" aria-hidden="true"><polyline points="'+[...valor].map(n=>p(+n).join()).join(' ')+'"/></svg>':'')+
      [1,2,3,4,5,6,7,8,9].map(n=>'<button type="button" data-action="s-tecla" data-value="'+x.quem+':'+n+'"'+(desenho?' aria-pressed="'+valor.includes(n)+'"':'')+' aria-label="'+(desenho?'Ponto '+n:nomes[n-1])+'"'+cor(tipo,n-1)+'>'+(desenho?'<i></i>':figuras[n-1])+'</button>').join('')+'</div>'+
      '<p class="senha-feita" role="status">'+(desenho?(valor.length?valor.length+' pontos ligados':'Toque nos pontos na ordem do desenho'):[...valor].map(n=>'<span'+cor(tipo,n-1)+'>'+figuras[n-1]+'</span>').join('')||'Toque nas figuras, na ordem')+'</p>';
  }
  function editor(x,rotulo) {
    if (!x.passo) return '<div class="duas">'+field('Tipo de senha','<select data-field="s-tipo" data-quem="'+x.quem+'">'+Object.entries(TIPOS).map(([k,v])=>opt(k,v[0],x.tipo)).join('')+'</select>')+
      '<label class="opcao"><input type="checkbox" data-field="s-embaralhar" data-quem="'+x.quem+'"'+(x.embaralhar?' checked':'')+(x.tipo==='desenho'?' disabled':'')+'>Trocar as teclas de lugar</label></div>'+
      (TIPOS[x.tipo][1]?'<p class="senha-feita" aria-hidden="true">'+TIPOS[x.tipo][1].map((s,i)=>'<span'+cor(x.tipo,i)+'>'+s+'</span>').join('')+'</p>':'')+
      '<p class="acoes">'+btn(rotulo,'s-comecar',{value:x.quem,cls:'primario',disabled:!conectado()})+(x.quem==='crianca'&&estado.tablet.senhaCrianca?btn('Tirar a senha','s-tirar',{disabled:!conectado()}):'')+'</p>';
    const tipo=x.passo==='atual'?estado.tablet.tipoSenha:x.tipo;
    return '<h3>'+{atual:'Senha atual',nova:'Nova senha',repetir:'Repita a nova senha'}[x.passo]+'</h3>'+teclado(x,tipo)+(x.erro?'<p role="alert" class="aviso erro">'+html(x.erro)+'</p>':'')+
      '<p class="acoes">'+btn('Cancelar','s-cancelar',{value:x.quem})+(tipo==='numeros'?'':btn('Limpar','s-limpar',{value:x.quem,disabled:!x[x.passo]}))+btn(x.passo==='repetir'?'Salvar senha':'Continuar','s-seguir',{value:x.quem,cls:'primario'})+'</p>';
  }
  function view() {
    const t=estado.tablet, nome=html(t.crianca);
    return heading('Senhas','Escolha como os adultos e o '+nome+' desbloqueiam o tablet.')+alertaConexao()+'<div class="painel-grade iguais">'+
      secao('senha-adultos','Senha dos adultos','<p class="muted">Abre a área dos pais e libera tempo extra no tablet. Segure o cadeado para digitar.</p>'+editor(f.adultos,t.temSenha?'Trocar senha':'Criar senha'),tag(t.temSenha?TIPOS[t.tipoSenha][0]:'Sem senha',t.temSenha?'sucesso':'atencao','cadeado'))+
      secao('senha-crianca','Senha do '+nome,'<p class="muted">Aparece quando a tela acende. Se ele esquecer, segure o cadeado e use a senha dos adultos.</p>'+editor(f.crianca,t.senhaCrianca?'Trocar senha':'Criar senha'),tag(t.senhaCrianca?TIPOS[t.senhaCrianca][0]:'Desligada',t.senhaCrianca?'sucesso':'offline'))+'</div>';
  }
  const foco=x=>render({focus:x.passo?(document.querySelector('#s-'+x.quem)?'#s-'+x.quem:'[data-action="s-seguir"][data-value="'+x.quem+'"]'):'[data-action="s-comecar"][data-value="'+x.quem+'"]'});
  const abre=x=>{ render(); foco(x); };
  const actions={
    's-comecar'(q){ const x=f[q]; Object.assign(x,{atual:'',nova:'',repetir:'',erro:'',passo:q==='adultos'&&estado.tablet.temSenha?'atual':'nova'}); abre(x); },
    's-cancelar'(q){ f[q].passo=''; abre(f[q]); },
    's-limpar'(q){ f[q][f[q].passo]=''; render(); },
    's-tecla'(v){
      const [q,n]=v.split(':'), x=f[q], p=x.passo, tipo=p==='atual'?estado.tablet.tipoSenha:x.tipo; x.erro='';
      if (tipo==='desenho') {
        if (x[p].includes(n)) return;
        const a=+x[p].slice(-1), b=+n; // ao ligar dois pontos, o do meio entra junto, como no tablet
        if (a) { const [la,ca,lb,cb]=[(a-1)/3|0,(a-1)%3,(b-1)/3|0,(b-1)%3], m=(la+lb)/2*3+(ca+cb)/2+1; if ((la+lb)%2===0&&(ca+cb)%2===0&&!x[p].includes(m)) x[p]+=m; }
        x[p]+=n;
      } else if (x[p].length<limite(tipo)) x[p]+=n;
      render({focus:'[data-action="s-tecla"][data-value="'+v+'"]'});
    },
    async 's-seguir'(q){
      const x=f[q]; x.erro='';
      if (x.passo==='atual') x.passo=x.atual?'nova':(x.erro='Digite a senha atual.','atual');
      else if (x.passo==='nova') { if (x.tipo==='numeros'&&!/^\d*$/.test(x.nova)) x.erro='Use só números.'; else if (x.nova.length<minimo(q)) x.erro='Use pelo menos '+minimo(q)+'.'; else x.passo='repetir'; }
      else if (x.nova!==x.repetir) Object.assign(x,{erro:'As duas não ficaram iguais. Comece a nova senha outra vez.',nova:'',repetir:'',passo:'nova'});
      else {
        try { await api.salvarSenha({quem:q,tipo:x.tipo,embaralhar:x.embaralhar,atual:x.atual,nova:x.nova}); f[q]={...novo(q),tipo:x.tipo,embaralhar:x.embaralhar}; estado.tablet=await api.obterTablet(); avisar('Senha salva e enviada ao tablet.'); }
        catch(e) { Object.assign(x,{erro:e.message,atual:'',nova:'',repetir:'',passo:q==='adultos'&&estado.tablet.temSenha?'atual':'nova'}); }
      }
      abre(f[q]);
    },
    async 's-tirar'(){ await api.salvarSenha({quem:'crianca',remover:true}); estado.tablet=await api.obterTablet(); render(); avisar('O tablet abre sem senha.'); }
  };
  function mexer(input) {
    const c=input.dataset.field; if (!c?.startsWith('s-')) return; const x=f[input.dataset.quem];
    if (c==='s-numeros') x[x.passo]=input.value; else if (c==='s-tipo') { x.tipo=input.value; render({focus:'[data-field="s-tipo"][data-quem="'+x.quem+'"]'}); } else x.embaralhar=input.checked;
  }
  document.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.dataset?.field==='s-numeros') document.querySelector('[data-action="s-seguir"][data-value="'+e.target.dataset.quem+'"]').click(); });
  return {view,actions,mexer};
}
