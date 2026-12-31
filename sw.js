const PREFIX='activity-radar-';
const CACHE=PREFIX+'shell-v6-10-canonical-entry';
const ENTRY='./';
const ENTRY_ALIAS='./index.html';
const SHELL=[ENTRY,'./style.css','./app.mjs','./model.mjs','./manifest.webmanifest','./icon-192.png','./icon-512.png','./vendor/leaflet.js','./vendor/leaflet.css','./data-land.json','./events.json','./release.json'];
async function valid(response, path) {
  if (!response.ok || response.redirected) return false;
  const type = (response.headers.get('content-type')||'').split(';')[0].trim();
  if (path.endsWith('.json') || path.endsWith('.webmanifest')) {
    if (type!=='application/json' && !(path.endsWith('.webmanifest') && type==='application/manifest+json')) return false;
    try {
      const data=await response.clone().json();
      return path==='./events.json'?Array.isArray(data.events):path==='./release.json'?typeof data.version==='string':true;
    } catch { return false; }
  }
  if (path.endsWith('.css')) return type==='text/css';
  if (path.endsWith('.png')) return type==='image/png';
  if (/\.m?js$/.test(path)) return ['text/javascript','application/javascript'].includes(type);
  return type==='text/html' && (await response.clone().text()).includes('<div id="app">');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const resources=await Promise.all(SHELL.map(async path=>{
    const response=await fetch(path,{cache:'reload'});
    if(!await valid(response,path))throw Error('Invalid shell: '+path);
    return [path,response];
  }));
  // Hosts can redirect index.html to the directory. The validated canonical page
  // also serves as the offline entry for explicit index.html navigation.
  const entry=resources.find(([path])=>path===ENTRY)[1];
  resources.push([ENTRY_ALIAS,entry.clone()]);
  const cache=await caches.open(CACHE);
  await Promise.all(resources.map(([path,response])=>cache.put(path,response)));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()) if(name.startsWith(PREFIX)&&name!==CACHE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==location.origin)return;
  const relative='./'+url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if(event.request.mode!=='navigate'&&!SHELL.includes(relative))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const fresh=await fetch(event.request);
      if(!await valid(fresh,event.request.mode==='navigate'?'./index.html':relative)){if(event.request.mode==='navigate')return fresh;throw Error('Invalid resource');}
      await cache.put(event.request,fresh.clone());
      return fresh;
    }catch{
      const saved=await cache.match(event.request,{ignoreSearch:true});
      if(saved&&relative==='./events.json'){const headers=new Headers(saved.headers);headers.set('X-Activity-Radar-Cache','stale');return new Response(saved.body,{status:saved.status,headers});}
      return saved ||
        (event.request.mode==='navigate'?await cache.match('./index.html'):null) ||
        new Response('',{status:503});
    }
  })());
});
