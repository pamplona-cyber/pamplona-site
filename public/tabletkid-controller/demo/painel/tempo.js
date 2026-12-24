// Aba Tempo: situação de agora, pedidos da criança e regras. A conta é feita no tablet (Tempo.java).
const DIAS=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const copia=v=>JSON.parse(JSON.stringify(v));
export const duracao=min=>min<60?min+' min':Math.floor(min/60)+'h'+(min%60?String(min%60).padStart(2,'0'):'');
const hora=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const dataBr=s=>s.split('-').reverse().slice(0,2).join('/');
const MOTIVO={travado:'Bloqueado por você',cedo:'Fora do horário',tarde:'Fora do horário',dia:'O tempo de hoje acabou',pausa:'Em descanso',folga:'Dia sem tablet'};

export function criarTempo({estado,api,ui,conectado,avisar,abrirDialogo,render}) {
  const {html,btn,card,field,opt,heading,tag,ico,alertaConexao}=ui;
  let salvo=null, r=null;
  const mudou=()=>JSON.stringify(r)!==JSON.stringify(salvo), uso=()=>estado.tablet?.uso;
  const pedido=()=>{ const p=uso()?.pedido; return conectado()&&p?.status==='pendente'&&Date.now()-p.em<72e5?p:null; };
  const lista=(chave,i,itens,valor)=>{ if(!itens.some(x=>x[0]===valor)) itens=[...itens,[valor,duracao(valor)]].sort((a,b)=>a[0]-b[0]); return '<select data-field="t-'+chave+'" data-i="'+i+'">'+itens.map(([v,n])=>'<option value="'+v+'"'+(v===valor?' selected':'')+'>'+n+'</option>').join('')+'</select>'; };
  const tempos=(...m)=>m.map(x=>[x,duracao(x)]);
  const modelos=(chave,i,valor,extra=[])=>'<select data-field="t-'+chave+'" data-i="'+i+'">'+[...extra,...r.modelos.map(m=>[m.id,m.nome])].map(x=>opt(...x,valor)).join('')+'</select>';
  const resumo=m=>m.total===0?'sem tablet':'das '+hora(m.inicio)+' às '+hora(m.fim)+(m.total>=1440?', sem limite no dia':', até '+duracao(m.total)+' no dia')+(m.pausa&&m.sessao<1440?', '+duracao(m.sessao)+' por vez e '+duracao(m.pausa)+' de descanso':'');

  function hoje() {
    const d=new Date(), s=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const id=salvo.datas.filter(x=>x.de<=s&&s<=x.ate).pop()?.modelo||(salvo.feriado&&salvo.feriados?.includes(s)?salvo.feriado:salvo.semana[d.getDay()]);
    return salvo.modelos.find(m=>m.id===id);
  }
  function agora() {
    const u=uso(), on=conectado(), extras='<p class="acoes">'+[15,30,60].map(m=>btn('+ '+duracao(m),'t-extra',{value:m,disabled:!on})).join('')+btn('Livre hoje','t-extra',{value:1440,disabled:!on})+'</p>';
    const travar='<p class="acoes">'+(u?.travado?btn('Liberar o tablet','t-acao',{value:'soltar',cls:'primario',disabled:!on}):btn('Bloquear agora','t-acao',{value:'travar',icon:'cadeado',disabled:!on}))+'</p>';
    if (!salvo.ligado) return card('Agora','<p class="muted">Os limites estão desligados. O tablet pode ser usado a qualquer hora.</p>'+travar,tag(u?.travado?'Bloqueado':'Sem limites',u?.travado?'atencao':'offline','relogio'));
    const m=hoje(), usado=Math.floor((u?.usado||0)/60000), livre=!u?.motivo;
    const volta=u?.volta?new Date(u.volta):null, resta=Math.ceil((u?.resta||0)/60000);
    return card('Agora','<div class="tempo-hoje"><strong>'+duracao(usado)+'</strong><span>'+(m.total>=1440?'usados hoje':'de '+duracao(m.total)+' hoje')+'</span></div>'+
      (m.total>0&&m.total<1440?'<progress max="'+m.total+'" value="'+Math.min(usado,m.total)+'" aria-label="Tempo usado hoje"></progress>':'')+
      '<p>'+(!u?'O tablet ainda não informou o uso de hoje.':u.adulto?'Um adulto está usando. O tempo não está contando.':livre?(resta>=720?'Livre até amanhã.':(u.noExtra?'Usando tempo extra. ':'')+'Restam '+duracao(resta)+' antes da próxima parada.'):MOTIVO[u.motivo]+'.'+(volta?' Volta '+(volta.toDateString()===new Date().toDateString()?'':volta.toLocaleDateString('pt-BR',{weekday:'long'})+' ')+'às '+volta.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.':''))+'</p>'+
      '<p class="campo-ajuda">Regra de hoje: '+html(m.nome)+', '+resumo(m)+'.</p><h3>Dar tempo extra</h3>'+extras+travar+
      (u&&on&&!u.guarda?'<p class="aviso atencao">'+ico('relogio')+'<span>O controle de tempo está parado no tablet. Abra a tela inicial dele para religar.</span></p>':''),
      tag(!on?'Sem conexão':u?.adulto?'Uso de adulto':livre?'Liberado':'Bloqueado',!on?'offline':livre?'sucesso':'atencao','relogio'));
  }
  const situacao=()=>tag(mudou()?'Alterações pendentes':'Regras salvas',mudou()?'atencao':'sucesso',mudou()?'lapis':'check')+'<div class="acoes">'+btn('Desfazer','t-desfazer',{icon:'desfazer',disabled:!mudou()})+btn('Salvar regras','t-salvar',{cls:'primario',disabled:!mudou()||!conectado()})+'</div>';
  function view() {
    if (!r) return heading('Tempo','Carregando.');
    return heading('Tempo','Defina quando e por quanto tempo o '+html(estado.tablet.crianca)+' usa o tablet.',btn(salvo.ligado?'Desligar limites':'Ligar limites','t-ligar',{cls:salvo.ligado?'':'primario',disabled:!conectado()}))+alertaConexao()+
      '<div class="painel-grade iguais"><div class="pilha"><div id="tempo-agora">'+agora()+'</div>'+
      card('Dias da semana','<div class="semana">'+DIAS.map((d,i)=>field(d,modelos('semana',i,r.semana[i]))).join('')+'</div>'+field('Feriados nacionais',modelos('feriado',0,r.feriado,[['','Igual ao dia da semana']])))+
      card('Férias e datas especiais','<p class="muted">Valem mais que a semana e os feriados.</p>'+(r.datas.length?'<ul class="app-lista">'+r.datas.map((d,i)=>'<li class="app-item"><div class="meta"><strong>'+html(d.nome||'Data especial')+'</strong><small>'+dataBr(d.de)+(d.ate!==d.de?' a '+dataBr(d.ate):'')+' · '+html(r.modelos.find(m=>m.id===d.modelo)?.nome||'')+'</small></div><div class="acoes">'+btn('Tirar '+(d.nome||'data'),'t-data-tirar',{icon:'menos',glyph:true,value:i})+'</div></li>').join('')+'</ul>':'')+
        '<p class="acoes">'+btn('Adicionar data','t-data',{icon:'mais'})+'</p>')+
      card('Recado na tela de descanso',field('Frase que aparece quando o tempo acaba','<input maxlength="80" data-field="t-mensagem" value="'+html(r.mensagem)+'" placeholder="Vamos brincar de outra coisa?">'))+'</div>'+
      '<div class="pilha campos">'+card('Tipos de dia',r.modelos.map((m,i)=>'<fieldset class="modelo-dia"><legend class="so-leitor">'+html(m.nome)+'</legend>'+field('Nome','<input maxlength="24" data-field="t-nome" data-i="'+i+'" value="'+html(m.nome)+'">')+
        '<div class="duas">'+field('Começa às','<input type="time" data-field="t-inicio" data-i="'+i+'" value="'+hora(m.inicio)+'">')+field('Termina às','<input type="time" data-field="t-fim" data-i="'+i+'" value="'+hora(m.fim)+'">')+
        field('Total no dia',lista('total',i,[[0,'Sem tablet'],...tempos(30,60,90,120,150,180,210,240,300,360,420,480,600),[1440,'Sem limite']],m.total))+
        field('Tempo por vez',lista('sessao',i,[...tempos(15,20,30,45,60,90,120,150,180,240),[1440,'Sem limite']],m.sessao))+
        field('Descanso entre as vezes',lista('pausa',i,[[0,'Sem descanso'],...tempos(15,30,45,60,90,120,150,180,240)],m.pausa))+'</div>'+
        (r.modelos.length>1?'<p class="acoes">'+btn('Tirar este tipo','t-modelo-tirar',{value:i,accessibleName:'Tirar '+m.nome})+'</p>':'')+'</fieldset>').join('')+'<p class="acoes">'+btn('Criar tipo de dia','t-modelo',{icon:'mais'})+'</p>')+'</div></div>'+
      '<div class="estudio-estado barra-salvar" id="tempo-situacao"'+(mudou()?'':' hidden')+'>'+situacao()+'</div>';
  }
  const sit=()=>{ const e=document.querySelector('#tempo-situacao'); if(e) { e.innerHTML=situacao(); e.hidden=!mudou(); } };
  const limpo=v=>{ const c=copia(v); delete c.feriados; return c; };
  async function gravar(v,texto) { salvo=await api.salvarTempo(limpo(v)); estado.tablet=await api.obterTablet(); avisar(texto); }
  async function acao(a,minutos,texto) { estado.tablet={...estado.tablet,...await api.tempoAcao(a,minutos)}; atualizar(); avisar(texto); }
  const actions={
    async 't-ligar'(){ const l=!salvo.ligado; await gravar({...salvo,ligado:l},l?'Limites ligados no tablet.':'Limites desligados.'); r={...r,ligado:l}; render({focus:'[data-action="t-ligar"]'}); },
    't-extra':m=>acao('extra',+m,+m>=1440?'Tablet livre hoje.':'Mais '+duracao(+m)+' liberados.'),
    't-negar':()=>acao('negar',0,'Pedido respondido.'),
    't-acao':a=>acao(a,0,a==='travar'?'Tablet bloqueado.':'Tablet liberado.'),
    't-desfazer'(){ r=copia(salvo); render({focus:'main'}); },
    async 't-salvar'(){ await gravar(r,'Regras enviadas ao tablet.'); r=copia(salvo); render({focus:'main'}); },
    't-modelo'(){ const m=r.modelos[0]; r.modelos.push({...m,id:'m'+Date.now().toString(36),nome:'Novo tipo'}); render({focus:'[data-field="t-nome"][data-i="'+(r.modelos.length-1)+'"]'}); },
    't-modelo-tirar'(i){
      const id=r.modelos[i].id; if (r.semana.includes(id)||r.feriado===id||r.datas.some(d=>d.modelo===id)) throw new Error('Este tipo está em uso na semana, nos feriados ou em uma data.');
      r.modelos.splice(i,1); render({focus:'[data-action="t-modelo"]'});
    },
    't-data'(){
      const h=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
      abrirDialogo('Adicionar data',field('Nome','<input name="nome" maxlength="30" placeholder="Férias de janeiro" autofocus>')+'<div class="duas">'+field('Primeiro dia','<input type="date" name="de" value="'+h+'" required>')+field('Último dia','<input type="date" name="ate" value="'+h+'" required>')+'</div>'+
        field('Tipo de dia','<select name="modelo">'+r.modelos.map(m=>opt(m.id,m.nome,'ferias')).join('')+'</select>'),form=>{
        const d=Object.fromEntries(form); if(d.ate<d.de) throw new Error('O último dia precisa ser depois do primeiro.'); r.datas.push({...d,nome:d.nome.trim()}); render();
      },'Adicionar');
    },
    't-data-tirar'(i){ r.datas.splice(i,1); render({focus:'[data-action="t-data"]'}); }
  };
  function mexer(input) {
    const c=input.dataset.field; if (!c?.startsWith('t-')) return; const chave=c.slice(2), i=+input.dataset.i, v=input.value;
    if (chave==='mensagem') r.mensagem=v; else if (chave==='semana') r.semana[i]=v; else if (chave==='feriado') r.feriado=v;
    else if (chave==='nome') r.modelos[i].nome=v;
    else if (chave==='inicio'||chave==='fim') { if(!v) return; const [h,m]=v.split(':').map(Number); r.modelos[i][chave]=h*60+m||(chave==='fim'?1440:0); }
    else r.modelos[i][chave]=+v;
    if (chave==='nome') render(); else sit();
  }
  /** Aviso de pedido em qualquer tela, e a situação de agora, sem redesenhar o que está sendo editado. */
  function atualizar() {
    const p=pedido(); let e=document.querySelector('#pedido');
    if (!e) { e=document.createElement('div'); e.id='pedido'; e.setAttribute('role','status'); document.querySelector('.shell').before(e); }
    const novo=p?'<strong>'+html(estado.tablet.crianca)+' pediu mais '+duracao(p.minutos)+'</strong><div class="acoes">'+btn('Liberar '+duracao(p.minutos),'t-extra',{value:p.minutos,cls:'primario'})+btn('Agora não','t-negar')+'<a class="btn" href="#tempo">Outro tempo</a></div>':'';
    if (e.dataset.id!==String(p?.em||'')) { e.dataset.id=p?.em||''; e.innerHTML=novo; }
    const a=document.querySelector('#tempo-agora'); if (a&&salvo&&!a.contains(document.activeElement)) a.innerHTML=agora();
  }
  async function carregar() { if(!api.verTempo) return; const pendente=r&&mudou(); salvo=await api.verTempo(); if(!pendente) r=copia(salvo); }
  return {view,actions,mexer,carregar,atualizar};
}
