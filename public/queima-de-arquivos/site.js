(() => {
'use strict';
const $ = s => document.querySelector(s);
const modal = $('dialog'), check = $('input[name=ciencia]'), form = $('form');
const submit = $('[type=submit]'), message = $('#message');
function resetForm() {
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
  submit.disabled = !check.checked;
  message.textContent = '';
};
form.onsubmit = e => {
  if (!modal.open || !check.checked || submit.disabled) {
    e.preventDefault();
    return;
  }
  submit.disabled = true;
  // Só desmarcar depois de o navegador capturar os campos do formulário.
  setTimeout(() => {
    check.checked = false;
    if (!modal.open) return;
    message.textContent = 'Download solicitado. Confira os downloads do navegador e descompacte o ZIP para começar.';
    message.scrollIntoView({block:'nearest'});
  },0);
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
