const site = 'https://merrychristmas.cc.cd'
const upstream = 'https://noel-atelier.noel-the-silent-night.workers.dev'
const paths = new Set(['redeem','recipient/resume','recipient/checkpoint','recipient/reveal','recipient/replay']
  .map(p => '/api/v1/' + p))

export default {
  async fetch(request, env) {
    const u = new URL(request.url)
    if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    const headers = new Headers({
      'Cache-Control':'private, no-store',
      'Vary':'Origin',
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer',
    })
    const fail = status => Response.json({error:{code:'SERVICE'}}, {status,headers})
    if (u.origin !== 'https://noel-silent-night.pages.dev' || u.search) return fail(404)
    const health = u.pathname === '/api/v1/health' && request.method === 'GET'
    if (!health && !paths.has(u.pathname)) return fail(404)
    if (!health && request.headers.get('Origin') !== site) return fail(403)
    headers.set('Access-Control-Allow-Origin',site)
    headers.set('Access-Control-Allow-Headers','Authorization, Content-Type')
    headers.set('Access-Control-Allow-Methods','POST')
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers})
    if (!health && request.method !== 'POST') return fail(405)
    const forwarded = new Headers({Origin:site})
    let body
    if (!health) {
      if (request.headers.get('Content-Type') !== 'application/json') return fail(415)
      if (!request.body || Number(request.headers.get('Content-Length')) > 4096) return fail(413)
      const auth = request.headers.get('Authorization') || ''
      if (!/^Bearer [a-zA-Z0-9_-]{43}$/.test(auth)) return fail(401)
      forwarded.set('Authorization',auth)
      forwarded.set('Content-Type','application/json')
      const ip = request.headers.get('CF-Connecting-IP')
      if (ip) forwarded.set('CF-Connecting-IP',ip)
      const data = new Uint8Array(4096)
      let offset = 0
      try {
        for await (const chunk of request.body) {
          if (offset + chunk.length > data.length) return fail(413)
          data.set(chunk,offset)
          offset += chunk.length
        }
      } catch { return fail(400) }
      body = data.slice(0,offset)
    }
    try {
      const response = await env.RECIPIENT.fetch(new Request(upstream + u.pathname,{
        method:request.method,body,headers:forwarded,redirect:'manual',signal:AbortSignal.timeout(12000)
      }))
      if (response.status>=300 && response.status<400 ||
        response.headers.get('Content-Type')?.split(';')[0]!=='application/json') return fail(502)
      headers.set('Content-Type','application/json')
      const after = response.headers.get('Retry-After')
      if(after)headers.set('Retry-After',after)
      return new Response(response.body,{status:response.status,headers})
    } catch { return fail(503) }
  }
}
