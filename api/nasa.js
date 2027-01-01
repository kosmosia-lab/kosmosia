// Unified cached backend for Kosmosia educational data:
// - mode=feed (default): NASA APOD (with NASA Image Library fallback), JPL Near-Earth Asteroids (CAD),
//   NOAA Space Weather (Kp index & GOES X-ray flares), NASA EONET Earth events, Spaceflight News v4.
// - mode=explore: Indonesian Wikipedia summary (+ EN fallback) + NASA Image Library photos for an object.
// - mode=photos: NASA Image Library search.
// - mode=exoplanets: NASA Exoplanet Archive TAP API (pscomppars).
// Deliberately does NOT use api/_lib/guard.js because guard() redirects away query strings (308).

const UA = { 'User-Agent': 'KosmosiaEdu/1.0 (https://kosmosia.local)' }
const AU_KM = 149597870.7
const LD_PER_AU = 389.1703755

// ponytail: in-memory Map cache capped at 200 entries; swap for Redis/KV if multi-instance serverless.
const cache = new Map()
async function cached(key, ttlMs, fn) {
  const hit = cache.get(key)
  if (hit && hit.exp > Date.now()) return hit.val
  const val = await fn()
  if (val !== null && val !== undefined) {
    if (cache.size >= 200) cache.delete(cache.keys().next().value)
    cache.set(key, { val, exp: Date.now() + ttlMs })
  }
  return val
}

const cleanQ = (s, fallback = '') =>
  String(s || fallback).replace(/[^\p{L}\p{N}\s\-().,'’]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)

const clipText = (s, max) => {
  const t = String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  return `${cut.slice(0, Math.max(0, cut.lastIndexOf(' '))).replace(/[,;:.\s]+$/, '')}…`
}

async function getJson(url, ms = 8000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) })
  if (!r.ok) throw new Error(`${url.split('?')[0]} ${r.status}`)
  return r.json()
}

function mapNasaPhotos(data, limit = 4) {
  const items = data?.collection?.items || []
  const out = []
  for (const it of items) {
    const d = it?.data?.[0]
    const thumb = it?.links?.find((l) => l.render === 'image' && /^https?:\/\//i.test(l.href || ''))?.href
      || it?.links?.[0]?.href
    if (!d || !thumb || !/^https?:\/\//i.test(thumb)) continue
    out.push({
      id: String(d.nasa_id || ''),
      title: String(d.title || 'Foto NASA').slice(0, 140),
      date: String(d.date_created || '').slice(0, 10),
      center: String(d.center || 'NASA'),
      thumb: thumb.replace(/^http:\/\//i, 'https://'),
      description: clipText(d.description || d.description_508 || '', 520),
    })
    if (out.length >= limit) break
  }
  return out
}

async function fetchApod(apiKey) {
  return cached('feed:apod', 6 * 3600e3, async () => {
    const key = apiKey || (typeof process !== 'undefined' ? process.env?.NASA_API_KEY : '') || 'DEMO_KEY'
    try {
      const a = await getJson(`https://api.nasa.gov/planetary/apod?api_key=${encodeURIComponent(key)}`, 4000)
      if (a?.media_type === 'image' && a?.url) {
        return {
          title: a.title || 'Foto Astronomi Hari Ini',
          date: a.date || new Date().toISOString().slice(0, 10),
          explanation: clipText(a.explanation || '', 600),
          image: a.url,
          credit: a.copyright ? String(a.copyright).trim() : 'NASA APOD',
          source: 'NASA APOD',
          isApod: true,
        }
      }
    } catch { /* fallback below when DEMO_KEY times out or rate-limits */ }
    const data = await getJson('https://images-api.nasa.gov/search?q=James+Webb+nebula+galaxy&media_type=image&page_size=12', 8000)
    const photos = mapNasaPhotos(data, 12)
    if (!photos.length) return null
    const now = new Date()
    const dayOfYear = Math.floor((now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5)
    const p = photos[dayOfYear % photos.length]
    return {
      title: p.title,
      date: p.date || now.toISOString().slice(0, 10),
      explanation: clipText(p.description || 'Foto pilihan dari arsip resmi NASA Image and Video Library.', 600),
      image: p.thumb,
      credit: p.center || 'NASA',
      source: 'NASA Image Library',
      isApod: false,
    }
  })
}

async function fetchAsteroids() {
  return cached('feed:asteroids', 3600e3, async () => {
    const j = await getJson('https://ssd-api.jpl.nasa.gov/cad.api?date-min=now&dist-max=0.05&limit=12&sort=date', 8000)
    const fields = Array.isArray(j?.fields) ? j.fields : []
    const rows = Array.isArray(j?.data) ? j.data : []
    const idx = Object.fromEntries(fields.map((f, i) => [f, i]))
    return rows.map((r) => {
      const distAu = Number(r[idx.dist])
      const vRelKms = Number(r[idx.v_rel])
      const hMag = r[idx.h] !== undefined && r[idx.h] !== null ? Number(r[idx.h]) : null
      const estDiaM = hMag !== null && Number.isFinite(hMag)
        ? Math.round((1329 / Math.sqrt(0.14)) * Math.pow(10, -hMag / 5) * 1000)
        : null
      return {
        des: String(r[idx.des] || ''),
        date: String(r[idx.cd] || ''),
        distAu: Number.isFinite(distAu) ? +distAu.toFixed(5) : null,
        distKm: Number.isFinite(distAu) ? Math.round(distAu * AU_KM) : null,
        distLd: Number.isFinite(distAu) ? +(distAu * LD_PER_AU).toFixed(2) : null,
        vRelKms: Number.isFinite(vRelKms) ? +vRelKms.toFixed(2) : null,
        hMag,
        estDiaM,
      }
    })
  })
}

async function fetchWeather() {
  return cached('feed:weather', 15 * 60e3, async () => {
    const [kpRes, flareRes] = await Promise.allSettled([
      getJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', 8000),
      getJson('https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json', 8000),
    ])
    let kp = null
    if (kpRes.status === 'fulfilled' && Array.isArray(kpRes.value)) {
      const rows = kpRes.value.filter((x) => x && typeof x === 'object' && x.time_tag && Number.isFinite(Number(x.Kp)))
      const latest = rows[rows.length - 1]
      if (latest) {
        kp = {
          value: +Number(latest.Kp).toFixed(2),
          time: String(latest.time_tag),
          trend: rows.slice(-8).map((x) => ({ time: String(x.time_tag), kp: +Number(x.Kp).toFixed(2) })),
        }
      }
    }
    let flare = null
    if (flareRes.status === 'fulfilled' && Array.isArray(flareRes.value) && flareRes.value[0]) {
      const f = flareRes.value[0]
      flare = {
        currentClass: String(f.current_class || f.max_class || 'A0.0'),
        maxClass: String(f.max_class || f.current_class || 'A0.0'),
        beginTime: String(f.begin_time || f.time_tag || ''),
        maxTime: String(f.max_time || f.time_tag || ''),
        satellite: f.satellite ?? null,
      }
    }
    return kp || flare ? { kp, flare } : null
  })
}

async function fetchEvents() {
  return cached('feed:events', 3600e3, async () => {
    const j = await getJson('https://eonet.gsfc.nasa.gov/api/v3/events?limit=24&status=open', 8000)
    const raw = Array.isArray(j?.events) ? j.events : []
    const notable = raw.filter((e) => !/prescribed fire|\brx\b/i.test(String(e.title || '')))
    const picked = []
    const catCount = new Map()
    for (const e of notable) {
      const catId = String(e.categories?.[0]?.id || '')
      const count = catCount.get(catId) || 0
      if (count >= 2) continue
      picked.push(e)
      catCount.set(catId, count + 1)
      if (picked.length >= 8) break
    }
    const list = picked.length >= 5
      ? picked
      : [...picked, ...raw.filter((e) => !picked.includes(e))].slice(0, 8)
    return list.map((e) => {
      const cat = e.categories?.[0] || {}
      const geo = Array.isArray(e.geometry) ? e.geometry[e.geometry.length - 1] : null
      return {
        id: String(e.id || ''),
        title: String(e.title || ''),
        category: String(cat.title || 'Peristiwa Alam'),
        categoryId: String(cat.id || ''),
        date: String(geo?.date || '').slice(0, 10),
        coords: Array.isArray(geo?.coordinates) ? geo.coordinates : null,
        link: String(e.sources?.[0]?.url || e.link || ''),
      }
    })
  })
}

async function fetchNews() {
  return cached('feed:news', 15 * 60e3, async () => {
    const j = await getJson('https://api.spaceflightnewsapi.net/v4/articles/?limit=8', 8000)
    const list = Array.isArray(j?.results) ? j.results : []
    return list.map((a) => ({
      id: a.id,
      title: String(a.title || ''),
      summary: clipText(String(a.summary || '').replace(/^APOD Science APOD.*?Discover the cosmos!\s*/i, '').trim(), 240),
      source: String(a.news_site || ''),
      url: String(a.url || ''),
      image: /^https?:\/\//i.test(a.image_url || '') ? a.image_url : '',
      publishedAt: String(a.published_at || ''),
    }))
  })
}

async function wikiSummary(lang, title) {
  if (!title) return null
  try {
    const j = await getJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`, 6000)
    if (!j || j.type === 'disambiguation' || !j.extract) return null
    return {
      lang,
      title: String(j.title || title),
      description: String(j.description || ''),
      extract: String(j.extract || ''),
      thumbnail: /^https?:\/\//i.test(j.thumbnail?.source || '') ? j.thumbnail.source : '',
      url: String(j.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(j.title || title)}`),
    }
  } catch {
    return null
  }
}

async function fetchWiki(q, idTitle) {
  const target = idTitle || q
  let s = await wikiSummary('id', target)
  if (!s && idTitle && q && q.toLowerCase() !== idTitle.toLowerCase()) s = await wikiSummary('id', q)
  if (!s) {
    try {
      const sr = await getJson(
        `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${target} astronomi OR planet OR satelit OR bintang OR wahana OR galaksi`)}&srlimit=1&format=json`,
        6000,
      )
      const hit = sr?.query?.search?.[0]?.title
      if (hit) s = await wikiSummary('id', hit)
    } catch { /* fall through to English Wikipedia */ }
  }
  if (!s && q) s = await wikiSummary('en', q)
  return s
}

async function fetchPhotos(q, limit = 12) {
  const data = await getJson(`https://images-api.nasa.gov/search?q=${encodeURIComponent(q)}&media_type=image&page_size=${limit}`, 8000)
  return mapNasaPhotos(data, limit)
}

async function fetchExoplanets(filter, q) {
  const cleanSearch = String(q || '').replace(/[^A-Za-z0-9\s\-+]/g, '').trim().slice(0, 40)
  const fields = 'pl_name,hostname,sy_dist,pl_rade,pl_bmasse,pl_orbper,pl_eqt,pl_insol,disc_year,discoverymethod'
  let sql
  if (cleanSearch) {
    const up = cleanSearch.toUpperCase()
    sql = `select top 24 ${fields} from pscomppars where (upper(pl_name) like '%${up}%' or upper(hostname) like '%${up}%') and pl_rade is not null order by sy_dist asc`
  } else if (filter === 'hz') {
    sql = `select top 24 ${fields} from pscomppars where pl_rade between 0.5 and 2.2 and pl_insol between 0.2 and 2.0 and sy_dist is not null order by sy_dist asc`
  } else if (filter === 'near') {
    sql = `select top 24 ${fields} from pscomppars where sy_dist < 10 and pl_rade is not null order by sy_dist asc`
  } else {
    sql = `select ${fields} from pscomppars where pl_name in ('Proxima Cen b','TRAPPIST-1 d','TRAPPIST-1 e','TRAPPIST-1 f','Kepler-186 f','Kepler-452 b','TOI-700 d','K2-18 b','55 Cnc e','HD 189733 b','WASP-12 b','GJ 667 C c')`
  }
  const rows = await getJson(`https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${encodeURIComponent(sql)}&format=json`, 12000)
  const planets = (Array.isArray(rows) ? rows : []).map((r) => ({
    name: String(r.pl_name || ''),
    host: String(r.hostname || ''),
    distLy: r.sy_dist != null && Number.isFinite(Number(r.sy_dist)) ? +(Number(r.sy_dist) * 3.26156).toFixed(1) : null,
    radiusEarth: r.pl_rade != null && Number.isFinite(Number(r.pl_rade)) ? +Number(r.pl_rade).toFixed(2) : null,
    massEarth: r.pl_bmasse != null && Number.isFinite(Number(r.pl_bmasse)) ? +Number(r.pl_bmasse).toFixed(2) : null,
    periodDays: r.pl_orbper != null && Number.isFinite(Number(r.pl_orbper)) ? +Number(r.pl_orbper).toFixed(1) : null,
    tempK: r.pl_eqt != null && Number.isFinite(Number(r.pl_eqt)) ? Math.round(Number(r.pl_eqt)) : null,
    tempC: r.pl_eqt != null && Number.isFinite(Number(r.pl_eqt)) ? Math.round(Number(r.pl_eqt) - 273.15) : null,
    insol: r.pl_insol != null && Number.isFinite(Number(r.pl_insol)) ? +Number(r.pl_insol).toFixed(2) : null,
    habitable: r.pl_rade != null && r.pl_rade <= 2.2 && r.pl_insol != null && r.pl_insol >= 0.2 && r.pl_insol <= 2.0,
    year: r.disc_year ?? null,
    method: String(r.discoverymethod || ''),
  }))
  planets.sort((a, b) => (a.distLy ?? 1e9) - (b.distLy ?? 1e9))
  return { filter, query: cleanSearch, count: planets.length, planets }
}

async function fetchGravitationalWaves() {
  const FALLBACK = [
    { name: 'GW150914', date: '2015-09-14', m1: 35.6, m2: 30.6, mf: 63.1, energySolar: 3.1, distMly: 1400, catalog: 'GWTC-1' },
    { name: 'GW190521', date: '2019-05-21', m1: 95.3, m2: 69.0, mf: 156.3, energySolar: 8.0, distMly: 10800, catalog: 'GWTC-3' },
    { name: 'GW170814', date: '2017-08-14', m1: 30.6, m2: 25.2, mf: 53.2, energySolar: 2.6, distMly: 1960, catalog: 'GWTC-1' },
    { name: 'GW200311_115853', date: '2020-03-11', m1: 34.2, m2: 27.7, mf: 59.0, energySolar: 2.9, distMly: 3820, catalog: 'GWTC-3' },
  ]
  const gpsToDate = (gps) => {
    const ms = Date.UTC(1980, 0, 6) + (Number(gps) - 18) * 1000
    return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : ''
  }
  const mapEvent = (ev, catalog) => {
    const m1 = Number(ev.mass_1_source)
    const m2 = Number(ev.mass_2_source)
    const mf = Number(ev.final_mass_source)
    const dist = Number(ev.luminosity_distance)
    if (!Number.isFinite(m1) || !Number.isFinite(m2) || !Number.isFinite(mf) || m1 < 5 || m2 < 5 || mf <= 0) return null
    return {
      name: String(ev.commonName || ''),
      date: gpsToDate(ev.GPS),
      m1: +m1.toFixed(1),
      m2: +m2.toFixed(1),
      mf: +mf.toFixed(1),
      energySolar: Math.max(0.1, +(m1 + m2 - mf).toFixed(1)),
      distMly: Number.isFinite(dist) ? Math.round(dist * 3.26156) : null,
      gps: Number(ev.GPS) || 0,
      catalog,
    }
  }
  const [g1, g3] = await Promise.allSettled([
    getJson('https://gwosc.org/eventapi/json/GWTC-1-confident/', 9000),
    getJson('https://gwosc.org/eventapi/json/GWTC-3-confident/', 9000),
  ])
  const all = []
  if (g1.status === 'fulfilled') {
    for (const ev of Object.values(g1.value?.events || {})) {
      const m = mapEvent(ev, 'GWTC-1')
      if (m) all.push(m)
    }
  }
  if (g3.status === 'fulfilled') {
    for (const ev of Object.values(g3.value?.events || {})) {
      const m = mapEvent(ev, 'GWTC-3')
      if (m) all.push(m)
    }
  }
  if (!all.length) return { source: 'snapshot', events: FALLBACK }
  const seen = new Set()
  const dedup = all.filter((e) => {
    if (!e.name || seen.has(e.name)) return false
    seen.add(e.name)
    return true
  })
  const first = dedup.find((e) => e.name === 'GW150914')
  const rest = dedup.filter((e) => e.name !== 'GW150914').sort((a, b) => b.gps - a.gps)
  const picked = (first ? [first, ...rest.slice(0, 9)] : rest.slice(0, 10)).map(({ gps, ...r }) => r)
  return { source: 'LIGO / Virgo / KAGRA (GWOSC)', events: picked }
}

async function fetchPhenomena() {
  const [epicR, fbR, aurR, marsR, comR] = await Promise.allSettled([
    getJson('https://epic.gsfc.nasa.gov/api/natural', 8000),
    getJson('https://ssd-api.jpl.nasa.gov/fireball.api?limit=10&sort=-date', 8000),
    getJson('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json', 8000),
    fetchPhotos('Perseverance Mars surface Mastcam', 6),
    getJson('https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=full_name,pdes,q,e,per_y&sb-kind=c&sb-cdata=%7B%22AND%22:%5B%22q%7CLT%7C1.5%22,%22per_y%7CLT%7C20%22%5D%7D&limit=12', 8000),
  ])

  const epic = epicR.status === 'fulfilled' && Array.isArray(epicR.value)
    ? epicR.value.slice(0, 4).map((it) => {
      const d = String(it.date || '').slice(0, 10)
      const [y, m, day] = d.split('-')
      const pos = it.dscovr_j2000_position
      const distKm = pos ? Math.round(Math.hypot(pos.x, pos.y, pos.z)) : null
      return {
        id: String(it.image || ''),
        date: String(it.date || ''),
        caption: String(it.caption || 'Foto Bumi dari satelit DSCOVR NASA'),
        image: y && m && day && it.image ? `https://epic.gsfc.nasa.gov/archive/natural/${y}/${m}/${day}/jpg/${it.image}.jpg` : '',
        lat: it.centroid_coordinates?.lat ?? null,
        lon: it.centroid_coordinates?.lon ?? null,
        distKm,
      }
    }).filter((x) => x.image)
    : []

  const fireballs = fbR.status === 'fulfilled' && Array.isArray(fbR.value?.data)
    ? (() => {
      const idx = Object.fromEntries((fbR.value.fields || []).map((f, i) => [f, i]))
      return fbR.value.data.map((r) => {
        const lat = r[idx.lat] != null ? Number(r[idx.lat]) : null
        const lon = r[idx.lon] != null ? Number(r[idx.lon]) : null
        const latDir = r[idx['lat-dir']] || ''
        const lonDir = r[idx['lon-dir']] || ''
        return {
          date: String(r[idx.date] || ''),
          lat: lat !== null && Number.isFinite(lat) ? (latDir === 'S' ? -lat : lat) : null,
          lon: lon !== null && Number.isFinite(lon) ? (lonDir === 'W' ? -lon : lon) : null,
          altKm: r[idx.alt] != null ? Number(r[idx.alt]) : null,
          velKms: r[idx.vel] != null ? Number(r[idx.vel]) : null,
          impactKt: r[idx['impact-e']] != null ? Number(r[idx['impact-e']]) : null,
          energy: r[idx.energy] != null ? Number(r[idx.energy]) : null,
        }
      })
    })()
    : []

  let aurora = null
  if (aurR.status === 'fulfilled' && Array.isArray(aurR.value?.coordinates)) {
    const pts = []
    let maxProb = 0
    for (const c of aurR.value.coordinates) {
      const lon = c[0]
      const lat = c[1]
      const prob = c[2]
      if (prob > maxProb) maxProb = prob
      if (prob >= 8 && lon % 3 === 0 && lat % 2 === 0 && pts.length < 650) {
        pts.push([lon > 180 ? lon - 360 : lon, lat, prob])
      }
    }
    aurora = {
      obsTime: String(aurR.value['Observation Time'] || ''),
      forecastTime: String(aurR.value['Forecast Time'] || ''),
      maxProb,
      points: pts,
    }
  }

  const mars = marsR.status === 'fulfilled' ? (marsR.value || []).slice(0, 6) : []

  const comets = comR.status === 'fulfilled' && Array.isArray(comR.value?.data)
    ? comR.value.data.map((r) => ({
      name: String(r[0] || '').trim(),
      pdes: String(r[1] || '').trim(),
      qAu: r[2] != null ? +Number(r[2]).toFixed(3) : null,
      ecc: r[3] != null ? +Number(r[3]).toFixed(4) : null,
      periodYr: r[4] != null ? +Number(r[4]).toFixed(2) : null,
    }))
    : []

  return { fetchedAt: new Date().toISOString(), epic, fireballs, aurora, mars, comets }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const url = new URL(req.url || '/api/nasa', 'http://localhost')
  const mode = url.searchParams.get('mode') || 'feed'
  try {
    if (mode === 'phenomena') {
      const result = await cached('phenomena:v1', 3600e3, fetchPhenomena)
      res.setHeader('Cache-Control', 'public, max-age=1800')
      return res.status(200).json(result)
    }
    if (mode === 'gw') {
      const result = await cached('gw:bbh', 24 * 3600e3, fetchGravitationalWaves)
      res.setHeader('Cache-Control', 'public, max-age=3600')
      return res.status(200).json(result)
    }
    if (mode === 'exoplanets') {
      const f = ['famous', 'hz', 'near'].includes(url.searchParams.get('filter') || '') ? url.searchParams.get('filter') : 'famous'
      const q = String(url.searchParams.get('q') || '').replace(/[^A-Za-z0-9\s\-+]/g, '').trim().slice(0, 40)
      const result = await cached(`exo:${f}:${q.toLowerCase()}`, 24 * 3600e3, () => fetchExoplanets(f, q))
      res.setHeader('Cache-Control', 'public, max-age=3600')
      return res.status(200).json(result)
    }
    if (mode === 'photos') {
      const q = cleanQ(url.searchParams.get('q'), 'solar system') || 'solar system'
      const photos = await cached(`photos:${q.toLowerCase()}`, 6 * 3600e3, () => fetchPhotos(q, 12))
      res.setHeader('Cache-Control', 'public, max-age=1800')
      return res.status(200).json({ query: q, photos: photos || [] })
    }
    if (mode === 'explore') {
      const q = cleanQ(url.searchParams.get('q'))
      const idTitle = cleanQ(url.searchParams.get('idTitle'))
      if (!q && !idTitle) return res.status(400).json({ error: 'Missing q' })
      const key = `explore:${q.toLowerCase()}|${idTitle.toLowerCase()}`
      const result = await cached(key, 24 * 3600e3, async () => {
        const [wikiRes, photosRes] = await Promise.allSettled([
          fetchWiki(q || idTitle, idTitle),
          fetchPhotos(q || idTitle, 6),
        ])
        return {
          wiki: wikiRes.status === 'fulfilled' ? wikiRes.value : null,
          photos: photosRes.status === 'fulfilled' ? (photosRes.value || []).slice(0, 4) : [],
        }
      })
      res.setHeader('Cache-Control', 'public, max-age=3600')
      return res.status(200).json(result)
    }
    // mode=feed
    const [apod, asteroids, weather, events, news] = await Promise.allSettled([
      fetchApod(req.env?.NASA_API_KEY),
      fetchAsteroids(),
      fetchWeather(),
      fetchEvents(),
      fetchNews(),
    ])
    res.setHeader('Cache-Control', 'public, max-age=300')
    return res.status(200).json({
      fetchedAt: new Date().toISOString(),
      apod: apod.status === 'fulfilled' ? apod.value : null,
      asteroids: asteroids.status === 'fulfilled' ? asteroids.value || [] : [],
      weather: weather.status === 'fulfilled' ? weather.value : null,
      events: events.status === 'fulfilled' ? events.value || [] : [],
      news: news.status === 'fulfilled' ? news.value || [] : [],
    })
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).json({ error: String(err?.message || err) })
  }
}
