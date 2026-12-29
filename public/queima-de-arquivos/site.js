(() => {
'use strict';
const $ = s => document.querySelector(s);
const modal = $('dialog'), check = $('input[name=ciencia]'), form = $('form');
const submit = $('[type=submit]'), message = $('#message');
const filename = 'Queima-de-Arquivos-Mac-0.1.0.zip';
const expected = '537c2813a83f489925bb1e4646e98ade4d195da37472c272d9dc9ecd6dc67d34';

let request;
function resetForm() {
  if (request) request.abort();
  request = null;
  check.checked = check.disabled = false;
  submit.disabled = true;
  message.textContent = '';
}
document.querySelectorAll('[data-download]').forEach(button => button.addEventListener('click', () => {
  resetForm();
  modal.showModal();
  modal.scrollTop = 0;
  $('.close').focus({preventScroll:true});
}));
$('.close').onclick = () => modal.close();
modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
modal.addEventListener('close', resetForm);
check.onchange = () => {
  submit.disabled = !check.checked || !!request;
  message.textContent = '';
};
function inform(text) {
  message.textContent = text;
  message.scrollIntoView({block:'nearest'});
}
form.onsubmit = async e => {
  e.preventDefault();
  if (!modal.open || request || !check.checked || submit.disabled) return;
  const job = request = new AbortController();
  const timeout = setTimeout(() => job.abort(), 60000);
  check.disabled = submit.disabled = true;
  inform('Conferindo o arquivo…');
  try {
    const result = await fetch('/queima-de-arquivos/' + filename, {
      method:'POST',
      headers:{'X-Queima-Ciencia':check.value},
      signal:job.signal, mode:'same-origin', redirect:'error', cache:'no-store'});
    if (!result.ok) throw Error('download');
    const data = await result.arrayBuffer();
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    if (Array.from(hash, n => n.toString(16).padStart(2,'0')).join('') !== expected) throw Error('arquivo');
    if (job !== request || !modal.open || job.signal.aborted) return;
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([data], {type:'application/zip'}));
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url),60000);
    check.checked = false;
    inform('Download solicitado. Confira os downloads do navegador e descompacte o ZIP para começar.');
  } catch (error) {
    if (job === request && modal.open) inform('Não foi possível baixar e verificar esta versão. Tente novamente em instantes.');
  } finally {
    clearTimeout(timeout);
    if (job === request) {
      request = null;
      check.disabled = false;
      submit.disabled = !check.checked;
    }
  }
};
const examples = [
  ['caramelo.webp','IMG_3278.HEIC','Cachorro caramelo'],
  ['previsao.svg','Captura de tela.png','Captura da previsão do tempo'],
  ['quadra.webp','IMG_4036.JPG','Quadra ao entardecer']
];
const board = $('#mesa'), photo = $('#file'), img = $('#image'), summary = $('#summary');
const decisions = [], undo = $('#undo'), keep = $('#save'), discard = $('#discard'), reset = $('#reset');
function render(note) {
  const next = decisions.length, done = next === examples.length;
  const pending = decisions.filter(x => x === 'burnt').length;
  $('#counter').textContent = String(Math.min(next+1,3)).padStart(2,'0')+' / 03';
  undo.disabled = !next;
  keep.disabled = discard.disabled = photo.hidden = done;
  summary.hidden = !done;
  if (done) {
    $('#score').textContent = 'Manter · '+(next-pending)+'  /  Fila de exclusão · '+pending;
    reset.focus({preventScroll:true});
  } else {
    const [src,name,desc] = examples[next];
    img.src = src;
    img.alt = desc;
    $('figcaption').textContent = name;
  }
  $('#feedback').textContent = note + (done ? ' Nenhum arquivo foi alterado.' : ' Fila de exclusão · '+pending);
}
function decide(choice) {
  if (decisions.length === examples.length) return;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const copy = photo.cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelector('img').removeAttribute('id');
    copy.className = 'ghost '+choice;
    copy.setAttribute('aria-hidden','true');
    photo.after(copy);
    setTimeout(() => copy.remove(),240);
  }
  decisions.push(choice);
  render(choice === 'kept' ? 'Mantido.' : 'Na fila.');
}
keep.onclick = () => decide('kept');
discard.onclick = () => decide('burnt');
undo.onclick = () => {
  if (!decisions.length) return;
  decisions.pop();
  render('Devolvido à mesa.');
  board.focus({preventScroll:true});
};
reset.onclick = () => {
  decisions.length = 0;
  render('Novo lote.');
  board.focus({preventScroll:true});
};
document.addEventListener('keydown', e => {
  if (modal.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (!board.contains(document.activeElement) && document.activeElement !== document.body && document.activeElement !== $('.try')) return;
  const box = board.getBoundingClientRect();
  if (box.top < -20 || box.bottom > innerHeight+20) return;
  const action = {'1':keep,'2':discard,'z':undo}[e.key.toLowerCase()];
  if (action && !action.disabled) { e.preventDefault(); action.click(); }
});
render('Sua vez.');
})();
