// Aba Tempo: situação de agora, pedidos da criança e regras. A conta é feita no tablet (Tempo.java).
const DIAS=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const copia=v=>JSON.parse(JSON.stringify(v));
export const duracao=min=>min<60?min+' min':Math.floor(min/60)+'h'+(min%60?String(min%60).padStart(2,'0'):'');
const hora=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const dataBr=s=>s.split('-').reverse().slice(0,2).join('/');
const MOTIVO={travado:'Bloqueado por você',cedo:'Fora do horário',tarde:'Fora do horário',dia:'O tempo de hoje acabou',pausa:'Em descanso',folga:'Dia sem tablet'};

export function criarTempo({estado,api,ui,conectado,pode,feito,avisar,abrirDialogo,render}) {
  const {html,btn,card,secao,field,opt,heading,tag,ico,alertaConexao}=ui;
  let salvo=null, r=null, tipo='';
  const mudou=()=>JSON.stringify(r)!==JSON.stringify(salvo), uso=()=>estado.tablet?.uso;
  const pedido=()=>{ const p=uso()?.pedido; return conectado()&&p?.status==='pendente'&&Date.now()-p.em<72e5?p:null; };
  const lista=(chave,i,itens,valor)=>{ if(!itens.some(x=>x[0]===valor)) itens=[...itens,[valor,duracao(valor)]].sort((a,b)=>a[0]-b[0]); return '<select data-field="t-'+chave+'" data-i="'+i+'">'+itens.map(([v,n])=>'<option value="'+v+'"'+(v===valor?' selected':'')+'>'+n+'</option>').join('')+'</select>'; };
  const tempos=(...m)=>m.map(x=>[x,duracao(x)]);
  const resumo=m=>m.total===0?'sem tablet':'das '+hora(m.inicio)+' às '+hora(m.fim)+(m.total>=1440?', sem limite no dia':', até '+duracao(m.total)+' no dia')+(m.pausa&&m.sessao<1440?', '+duracao(m.sessao)+' por vez e '+duracao(m.pausa)+' de descanso':'');

  function hoje() {
    const d=new Date(), s=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const id=salvo.datas.filter(x=>x.de<=s&&s<=x.ate).pop()?.modelo||(salvo.feriado&&salvo.feriados?.includes(s)?salvo.feriado:salvo.semana[d.getDay()]);
    return salvo.modelos.find(m=>m.id===id);
  }
  function agora() {
    const u=uso(), on=pode(), extras='<p class="acoes">'+[15,30,60].map(m=>btn('+ '+duracao(m),'t-extra',{value:m,disabled:!on})).join('')+btn('Livre hoje','t-extra',{value:1440,disabled:!on})+'</p>';
    const travar='<p class="acoes">'+(u?.travado?btn('Liberar o tablet','t-acao',{value:'soltar',cls:'primario',disabled:!on}):btn('Bloquear agora','t-acao',{value:'travar',icon:'cadeado',disabled:!on}))+'</p>';
    if (!salvo.ligado) return card('Agora','<p class="muted">Os limites estão desligados. O tablet pode ser usado a qualquer hora.</p>'+travar,tag(u?.travado?'Bloqueado':'Sem limites',u?.travado?'atencao':'offline','relogio'));
    const m=hoje(), usado=Math.floor((u?.usado||0)/60000), livre=!u?.motivo;
    const volta=u?.volta?new Date(u.volta):null, resta=Math.ceil((u?.resta||0)/60000);
    return card('Agora','<div class="tempo-hoje"><strong>'+duracao(usado)+'</strong><span>'+(m.total>=1440?'usados hoje':'de '+duracao(m.total)+' hoje')+'</span></div>'+
      (m.total>0&&m.total<1440?'<progress max="'+m.total+'" value="'+Math.min(usado,m.total)+'" aria-label="Tempo usado hoje"></progress>':'')+
      '<p>'+(!u?'O tablet ainda não informou o uso de hoje.':u.adulto?'Um adulto está usando. O tempo não está contando.':livre?(resta>=720?'Livre até amanhã.':(u.noExtra?'Usando tempo extra. ':'')+'Restam '+duracao(resta)+' antes da próxima parada.'):MOTIVO[u.motivo]+'.'+(volta?' Volta '+(volta.toDateString()===new Date().toDateString()?'':volta.toLocaleDateString('pt-BR',{weekday:'long'})+' ')+'às '+volta.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.':''))+'</p>'+
      '<p class="campo-ajuda">Regra de hoje: '+html(m.nome)+', '+resumo(m)+'.</p><h3>Dar tempo extra</h3>'+extras+travar+
      (u&&conectado()&&!u.guarda?'<p class="aviso atencao">'+ico('relogio')+'<span>O controle de tempo está parado no tablet. Abra a tela inicial dele para religar.</span></p>':''),
      tag(!conectado()?'Último dado':u?.adulto?'Uso de adulto':livre?'Liberado':'Bloqueado',!conectado()?'offline':livre?'sucesso':'atencao','relogio'));
  }
  const situacao=()=>tag(mudou()?'Alterações pendentes':'Regras salvas',mudou()?'atencao':'sucesso',mudou()?'lapis':'check')+'<div class="acoes">'+btn('Desfazer','t-desfazer',{icon:'desfazer',disabled:!mudou()})+btn('Salvar regras','t-salvar',{cls:'primario',disabled:!mudou()||!pode()})+'</div>';
  /** Um tipo de dia por vez. Os quatro primeiros são fixos; os criados aqui podem mudar de nome e ser apagados. */
  const FIXOS=['normal','fds','feriado','ferias'];
  const datasDe=id=>r.datas.map((d,i)=>[d,i]).filter(([d])=>d.modelo===id);
  function quando(m) {
    const dias=m.id==='feriado'||m.id==='ferias'?'':'<h3>Dias da semana</h3><div class="dias">'+DIAS.map((d,i)=>'<button type="button" class="btn" data-action="t-dia" data-value="'+i+'" aria-pressed="'+(r.semana[i]===m.id)+'" aria-label="'+d+'">'+d.slice(0,3)+'</button>').join('')+'</div>'+(m.id==='normal'?'<p class="campo-ajuda">Vale nos dias que não estão em outro tipo.</p>':'');
    if (m.id==='normal'||m.id==='fds') return dias;
    const lista=datasDe(m.id);
    return dias+(m.id==='feriado'?'<label class="opcao"><input type="checkbox" data-field="t-feriado"'+(r.feriado===m.id?' checked':'')+'>Usar em todos os feriados nacionais</label><h3>Outros feriados</h3>':m.id==='ferias'?'<h3>Períodos de férias</h3>':'<h3>Datas</h3>')+
      (lista.length?'<ul class="app-lista">'+lista.map(([d,i])=>'<li class="app-item rede"><div class="meta"><strong>'+html(d.nome||m.nome)+'</strong><small>'+dataBr(d.de)+(d.ate!==d.de?' a '+dataBr(d.ate):'')+'</small></div><div class="acoes">'+btn('Tirar '+(d.nome||'data'),'t-data-tirar',{icon:'menos',glyph:true,value:i})+'</div></li>').join('')+'</ul>':'<p class="muted">'+(m.id==='ferias'?'Nenhum período marcado.':'Nenhuma data marcada.')+'</p>')+
      '<p class="acoes">'+btn(m.id==='feriado'?'Adicionar feriado':m.id==='ferias'?'Adicionar período':'Adicionar data ou período','t-data',{icon:'mais'})+'</p>';
  }
  function porDias() {
    const i=r.modelos.findIndex(m=>m.id===tipo), m=r.modelos[i];
    return '<div class="tipos-dia">'+r.modelos.map(x=>'<button type="button" data-action="t-tipo" data-value="'+html(x.id)+'" aria-pressed="'+(x.id===tipo)+'"><strong>'+html(x.nome)+'</strong><small>'+(x.total===0?'Sem tablet':hora(x.inicio)+' às '+hora(x.fim)+(x.total>=1440?'':' · '+duracao(x.total)))+'</small></button>').join('')+
      '<button type="button" class="criar" data-action="t-modelo">'+ico('mais')+'<strong>Criar novo</strong></button></div>'+
      (!m?'<p class="campo-ajuda">Toque em um tipo de dia para ver e mudar as regras.</p>':'<div class="tipo-aberto">'+(FIXOS.includes(m.id)?'':field('Nome','<input maxlength="24" data-field="t-nome" data-i="'+i+'" value="'+html(m.nome)+'">'))+quando(m)+
        '<h3>Horários e limites</h3><div class="duas">'+field('Começa às','<input type="time" data-field="t-inicio" data-i="'+i+'" value="'+hora(m.inicio)+'">')+field('Termina às','<input type="time" data-field="t-fim" data-i="'+i+'" value="'+hora(m.fim)+'">')+
        field('Total no dia',lista('total',i,[[0,'Sem tablet'],...tempos(30,60,90,120,150,180,210,240,300,360,420,480,600),[1440,'Sem limite']],m.total))+
        field('Tempo por vez',lista('sessao',i,[...tempos(15,20,30,45,60,90,120,150,180,240),[1440,'Sem limite']],m.sessao))+
        field('Descanso entre as vezes',lista('pausa',i,[[0,'Sem descanso'],...tempos(15,30,45,60,90,120,150,180,240)],m.pausa))+'</div>'+
        (FIXOS.includes(m.id)?'':'<p class="acoes">'+btn('Apagar este tipo','t-modelo-tirar',{value:m.id})+'</p>')+'</div>');
  }
  function view() {
    if (!r) return heading('Tempo','Carregando.');
    return heading('Tempo','Defina quando e por quanto tempo o '+html(estado.tablet.crianca)+' usa o tablet.',btn(salvo.ligado?'Desligar limites':'Ligar limites','t-ligar',{cls:salvo.ligado?'':'primario',disabled:!pode()}))+alertaConexao()+
      '<div class="pilha tempo-pilha"><div id="tempo-agora">'+agora()+'</div>'+
      secao('por-dias','Bloqueio por dias',porDias())+
      secao('recado','Recado na tela de descanso',field('Frase que aparece quando o tempo acaba','<input maxlength="80" data-field="t-mensagem" value="'+html(r.mensagem)+'" placeholder="Vamos brincar de outra coisa?">'))+'</div>'+
      '<div class="estudio-estado barra-salvar" id="tempo-situacao"'+(mudou()?'':' hidden')+'>'+situacao()+'</div>';
  }
  const sit=()=>{ const e=document.querySelector('#tempo-situacao'); if(e) { e.innerHTML=situacao(); e.hidden=!mudou(); } };
  const limpo=v=>{ const c=copia(v); delete c.feriados; return c; };
  async function gravar(v,texto) { salvo=await api.salvarTempo(limpo(v)); estado.tablet=await api.obterTablet(); feito(texto); }
  async function acao(a,minutos,texto) { estado.tablet={...estado.tablet,...await api.tempoAcao(a,minutos)}; atualizar(); feito(texto); }
  const actions={
    async 't-ligar'(){ const l=!salvo.ligado; await gravar({...salvo,ligado:l},l?'Limites ligados no tablet.':'Limites desligados.'); r={...r,ligado:l}; render({focus:'[data-action="t-ligar"]'}); },
    't-extra':m=>acao('extra',+m,+m>=1440?'Tablet livre hoje.':'Mais '+duracao(+m)+' liberados.'),
    't-negar':()=>acao('negar',0,'Pedido respondido.'),
    't-acao':a=>acao(a,0,a==='travar'?'Tablet bloqueado.':'Tablet liberado.'),
    't-desfazer'(){ r=copia(salvo); render({focus:'main'}); },
    async 't-salvar'(){ await gravar(r,'Regras enviadas ao tablet.'); r=copia(salvo); render({focus:'main'}); },
    't-tipo'(id){ tipo=tipo===id?'':id; render({focus:'[data-action="t-tipo"][data-value="'+id+'"]'}); },
    't-dia'(d){
      if (tipo==='normal'&&r.semana[d]==='normal') return avisar('Para mudar este dia, abra o outro tipo e marque-o lá.');
      r.semana[d]=r.semana[d]===tipo?'normal':tipo; render({focus:'[data-action="t-dia"][data-value="'+d+'"]'});
    },
    't-modelo'(){ const m={...r.modelos[0],id:'m'+Date.now().toString(36),nome:'Novo tipo'}; r.modelos.push(m); tipo=m.id; render({focus:'[data-field="t-nome"]'}); document.querySelector('[data-field="t-nome"]')?.select(); },
    't-modelo-tirar'(id){
      r.modelos=r.modelos.filter(m=>m.id!==id); r.semana=r.semana.map(x=>x===id?'normal':x); r.datas=r.datas.filter(d=>d.modelo!==id); if(r.feriado===id) r.feriado=''; tipo='';
      render({focus:'[data-action="t-modelo"]'}); avisar('Tipo apagado. Toque em Salvar regras para valer no tablet.');
    },
    't-data'(){
      const h=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10), m=r.modelos.find(x=>x.id===tipo), um=tipo==='feriado';
      abrirDialogo(um?'Adicionar feriado':tipo==='ferias'?'Adicionar período de férias':'Adicionar data ou período',field('Nome','<input name="nome" maxlength="30" placeholder="'+(um?'Aniversário da cidade':tipo==='ferias'?'Férias de janeiro':'Passeio')+'" autofocus>')+
        (um?field('Dia','<input type="date" name="de" value="'+h+'" required>'):'<div class="duas">'+field('Primeiro dia','<input type="date" name="de" value="'+h+'" required>')+field('Último dia','<input type="date" name="ate" value="'+h+'" required>')+'</div>'),form=>{
        const d=Object.fromEntries(form); d.ate??=d.de; if(d.ate<d.de) throw new Error('O último dia precisa ser depois do primeiro.'); r.datas.push({...d,nome:d.nome.trim()||m.nome,modelo:m.id}); render();
      },'Adicionar');
    },
    't-data-tirar'(i){ r.datas.splice(i,1); render({focus:'[data-action="t-data"]'}); }
  };
  function mexer(input) {
    const c=input.dataset.field; if (!c?.startsWith('t-')) return; const chave=c.slice(2), i=+input.dataset.i, v=input.value;
    if (chave==='mensagem') r.mensagem=v; else if (chave==='feriado') r.feriado=input.checked?tipo:'';
    else if (chave==='nome') r.modelos[i].nome=v;
    else if (chave==='inicio'||chave==='fim') { if(!v) return; const [h,m]=v.split(':').map(Number); r.modelos[i][chave]=h*60+m||(chave==='fim'?1440:0); }
    else r.modelos[i][chave]=+v;
    if (chave==='mensagem'||chave==='feriado') sit(); else render({focus:'[data-field="'+c+'"]'});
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
