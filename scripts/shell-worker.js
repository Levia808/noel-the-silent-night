// Embedded by release.mjs. Cache only the exact public shell, never an incoming navigation.
const build = 'BUILD_ID'
const entries = SHELL_ENTRIES
const name = 'noel-shell-' + build
const base = self.registration.scope
const shell = new Map(entries.map(file => [new URL(file.path, base).href, file]))
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name)
    for (const [url, item] of shell) {
      if(item.lazy)continue
      const source=item.path==='index.html'?base:url
      const options={credentials:'omit',redirect:'error',integrity:'sha256-'+item.integrity}
      const r=await fetch(source,{...options,cache:'force-cache'}).catch(()=>fetch(source,{...options,cache:'reload'}))
      if (r.status !== 200 || /no-store|private/i.test(r.headers.get('cache-control') || '') ||
        !item.mime.includes(r.headers.get('content-type')?.split(';')[0])) throw Error('Invalid public shell')
      await cache.put(url, r)
    }
    for (const client of await self.clients.matchAll({includeUncontrolled:true}))
      client.postMessage({ type:'noel-release', build })
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(
    keys.filter(k=>k.startsWith('noel-shell-') && k!==name).map(k=>caches.delete(k))
  )))
})
self.addEventListener('fetch', event => {
  const r = event.request
  if (r.method !== 'GET' || r.headers.has('authorization') || r.headers.has('range')) return
  const u = new URL(r.url)
  const home = new URL('index.html',base).href
  if (r.mode==='navigate' && [base,home].includes(u.origin+u.pathname)){
    event.respondWith(fetch(r).then(response=>{
      if(response.status>=500)throw Error('Host unavailable')
      return response
    }).catch(async()=> (await caches.match(home,{cacheName:name}))||Response.error()))
  } else if (shell.has(r.url) && r.url!==home) {
    event.respondWith(caches.match(r.url,{cacheName:name}).then(async hit=>{
      const item=shell.get(r.url)
      if(hit || !item.lazy)return hit||fetch(r)
      const res=await fetch(r,{integrity:'sha256-'+item.integrity})
      if(res.status===200 && !/private|no-store/i.test(res.headers.get('cache-control')||'') &&
        item.mime.includes(res.headers.get('content-type')?.split(';')[0])){
        const cache=await caches.open(name)
        await cache.put(r.url,res.clone()).catch(()=>console.warn('Opening cache unavailable'))
      }
      return res
    }))
  }
})
