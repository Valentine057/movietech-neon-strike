const CACHE = 'neon-strike-v1.0.3';
const ASSETS = ['./','./index.html','./style.css','./game.js?v=1.0.3','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys()) if(key.startsWith('neon-strike-')&&key!==CACHE) await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(event.request.mode==='navigate'){
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try { const res=await fetch(event.request); if(res.ok&&res.headers.get('content-type')?.includes('text/html')) return res; }catch{}
    return (await cache.match('./index.html'))||Response.error();
  })());
 } else {
  event.respondWith((async()=> (await caches.match(event.request))||fetch(event.request))());
 }
});
