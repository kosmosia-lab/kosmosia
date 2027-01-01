import boosters from './api/boosters.js'
import craft from './api/craft.js'
import facts from './api/facts.js'
import iss from './api/iss.js'
import launches from './api/launches.js'
import media from './api/media.js'
import nasa from './api/nasa.js'
import sats from './api/sats.js'
import tle from './api/tle.js'

const ROUTES = { boosters, craft, facts, iss, launches, media, nasa, sats, tle }

function runNodeHandler(handler, request, url, env) {
  return new Promise((resolve, reject) => {
    const headers = new Headers()
    let statusCode = 200
    let done = false

    const finish = (body = null) => {
      if (done) return
      done = true
      const empty = request.method === 'HEAD' || statusCode === 204 || statusCode === 304 || statusCode === 308
      resolve(new Response(empty ? null : body, { status: statusCode, headers }))
    }

    const req = {
      method: request.method,
      url: url.pathname + url.search,
      headers: Object.fromEntries(request.headers.entries()),
      query: Object.fromEntries(url.searchParams.entries()),
      env,
      origin: url.origin,
    }

    const res = {
      get statusCode() { return statusCode },
      set statusCode(code) { statusCode = code },
      setHeader(name, value) { headers.set(name, String(value)) },
      status(code) { statusCode = code; return res },
      json(body) {
        if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json; charset=utf-8')
        finish(JSON.stringify(body))
        return res
      },
      send(body) {
        if (typeof body === 'object' && body !== null) return res.json(body)
        finish(body)
        return res
      },
      end(body) {
        finish(body ?? null)
        return res
      },
    }

    Promise.resolve(handler(req, res)).then(() => finish(null)).catch(reject)
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request)
    }
    const name = url.pathname.slice(5).replace(/\/+$/, '')
    const handler = Object.hasOwn(ROUTES, name) ? ROUTES[name] : null
    if (!handler) {
      return new Response(JSON.stringify({ error: 'Unknown API endpoint' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
    try {
      return await runNodeHandler(handler, request, url, env)
    } catch (err) {
      console.error(JSON.stringify({ message: 'api error', route: name, error: err instanceof Error ? err.message : String(err) }))
      return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
  },
}
