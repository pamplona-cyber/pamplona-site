// Recebe os avisos com o painel fechado. Não guarda páginas nem intercepta nada.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let d={}; try { d=e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.titulo||'Tablekids',{body:d.texto||'Há um pedido novo no painel.',icon:'../marca/apple-touch-icon-180.png?v=2',tag:'tablekids',renotify:true,lang:'pt-BR'}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil((async()=>{
    const [aberta]=(await self.clients.matchAll({type:'window'})).filter(c=>c.url.startsWith(self.registration.scope));
    if(!aberta) return self.clients.openWindow(self.registration.scope+'#tempo');
    aberta.postMessage('tempo'); return aberta.focus();
  })());
});
