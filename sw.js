/* Cifra Smart: funciona sem internet depois do primeiro acesso. */
const V='cs-v42';
const CORE=["./", "index.html", "app.css", "app.js", "import.js", "vendor/supabase.js", "vendor/qrcode.min.js", "manifest.webmanifest", "assets/fonts/atkinson-hyperlegible-next-latin-400-normal.woff2", "assets/fonts/atkinson-hyperlegible-next-latin-700-normal.woff2", "assets/fonts/atkinson-hyperlegible-next-latin-800-normal.woff2", "assets/marca/icone-192.png", "assets/marca/icone-512.png", "assets/marca/icone-64.png", "assets/marca/icone-96.webp", "assets/marca/icone-app-180.png", "assets/marca/icone-app-192.png", "assets/marca/icone-app-512.png", "assets/marca/logo-560.webp", "assets/marca/wordmark-claro-72.webp", "assets/marca/wordmark-escuro-72.webp"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=='cs-offline').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(V).then(async c=>{
    const hit=(await c.match(e.request,{ignoreSearch:true}))||(await caches.match(e.request,{ignoreSearch:true}));
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>hit||Response.error());
    return hit||net;
  }));
});
