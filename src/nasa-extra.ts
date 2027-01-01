import { node } from './ui.ts'
import type { NasaPhoto } from './nasa.ts'

export interface FullAstroLib {
  Observer: new (lat: number, lon: number, elev: number) => unknown
  MoonPhase(date: Date): number
  Illumination(body: string, date: Date): { phase_fraction: number; geo_dist: number; mag: number }
  Elongation(body: string, date: Date): { elongation: number; visibility: string }
  SearchMoonQuarter(date: Date): { quarter: number; time: { date: Date } }
  NextMoonQuarter(q: { quarter: number; time: { date: Date } }): { quarter: number; time: { date: Date } }
  SearchGlobalSolarEclipse(date: Date): { kind: string; peak: { date: Date }; latitude: number; longitude: number }
  NextGlobalSolarEclipse(date: Date): { kind: string; peak: { date: Date }; latitude: number; longitude: number }
  SearchLunarEclipse(date: Date): { kind: string; peak: { date: Date }; sd_total: number; sd_partial: number }
  NextLunarEclipse(date: Date): { kind: string; peak: { date: Date }; sd_total: number; sd_partial: number }
  Equator(body: string, date: Date, observer: unknown, ofdate: boolean, aberration: boolean): { ra: number; dec: number; dist: number }
  Horizon(date: Date, observer: unknown, ra: number, dec: number, refraction: string): { altitude: number; azimuth: number }
  SearchRiseSet(body: string, observer: unknown, direction: number, dateStart: Date, limitDays: number): { date: Date } | null
  Seasons(year: number): { mar_equinox: { date: Date }; jun_solstice: { date: Date }; sep_equinox: { date: Date }; dec_solstice: { date: Date } }
  SearchLunarApsis(date: Date): { kind: number; dist_km: number; time: { date: Date } }
  NextLunarApsis(a: { kind: number; dist_km: number; time: { date: Date } }): { kind: number; dist_km: number; time: { date: Date } }
  SearchRelativeLongitude(body: string, targetRelLon: number, dateStart: Date): { date: Date }
  SiderealTime(date: Date): number
  DefineStar(body: string, raHours: number, decDeg: number, distLy: number): void
}

const fmt = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined || !Number.isFinite(n) ? '—' : n.toLocaleString('id-ID', { maximumFractionDigits: digits })

const fmtDate = (iso: string) => {
  const d = new Date(iso.includes(' ') && !iso.includes('T') ? iso.replace(' ', 'T') + 'Z' : iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

const fmtTime = (d: Date | null | undefined) =>
  d ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—'

const fmtDT = (d: Date) =>
  d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const compass = (az: number) => {
  const dirs = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut']
  return dirs[Math.round((((az % 360) + 360) % 360) / 45) % 8]
}

// ================= 1. Phenomena Section (inside Data NASA Live) =================
interface PhenomenaData {
  fetchedAt: string
  epic: { id: string; date: string; caption: string; image: string; lat: number | null; lon: number | null; distKm: number | null }[]
  fireballs: { date: string; lat: number | null; lon: number | null; altKm: number | null; velKms: number | null; impactKt: number | null; energy: number | null }[]
  aurora: { obsTime: string; forecastTime: string; maxProb: number; points: [number, number, number][] } | null
  mars: NasaPhoto[]
  comets: { name: string; pdes: string; qAu: number | null; ecc: number | null; periodYr: number | null }[]
}

function drawAuroraCanvas(canvas: HTMLCanvasElement, aurora: NonNullable<PhenomenaData['aurora']>) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const W = canvas.width
  const H = canvas.height
  ctx.fillStyle = '#0a0d13'
  ctx.fillRect(0, 0, W, H)

  // Grid + Equator + Polar circles
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.lineWidth = 1
  for (let lon = -180; lon <= 180; lon += 30) {
    const x = ((lon + 180) / 360) * W
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke()
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * H
    ctx.strokeStyle = lat === 0 ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.08)'
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
  }
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = 'rgba(94, 194, 155, 0.35)'
  for (const lat of [66.5, -66.5]) {
    const y = ((90 - lat) / 180) * H
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
  }
  ctx.setLineDash([])

  // Heatmap points
  for (const [lon, lat, prob] of aurora.points) {
    const x = ((lon + 180) / 360) * W
    const y = ((90 - lat) / 180) * H
    const intensity = Math.min(1, prob / 60)
    const r = 4 + intensity * 7
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    if (prob >= 45) {
      g.addColorStop(0, `rgba(192, 132, 252, ${0.4 + intensity * 0.45})`)
      g.addColorStop(1, 'rgba(192, 132, 252, 0)')
    } else {
      g.addColorStop(0, `rgba(52, 211, 153, ${0.28 + intensity * 0.52})`)
      g.addColorStop(1, 'rgba(52, 211, 153, 0)')
    }
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }

  ctx.fillStyle = 'rgba(203, 213, 225, 0.58)'
  ctx.font = '11px ui-monospace, Consolas, monospace'
  ctx.fillText('Kutub Utara (Aurora Borealis)', 10, 16)
  ctx.fillText('Khatulistiwa (0°)', 10, H / 2 - 6)
  ctx.fillText('Kutub Selatan (Aurora Australis)', 10, H - 8)
}

export function mountPhenomenaSection(
  targets: { feed: HTMLElement; media: HTMLElement; deepSky: HTMLElement },
  openPhoto: (p: NasaPhoto) => void,
): () => void {
  const epicSlot = node('section', 'nh-card', node('p', 'nh-muted', 'Memuat foto Bumi NASA EPIC DSCOVR…'))
  const auroraSlot = node('section', 'nh-card', node('p', 'nh-muted', 'Memuat peta peluang Aurora NOAA OVATION…'))
  const fireballSlot = node('section', 'nh-card', node('p', 'nh-muted', 'Memuat catatan bola api meteor NASA JPL…'))
  const marsSlot = node('section', 'nh-card', node('p', 'nh-muted', 'Memuat foto permukaan Mars NASA…'))
  const cometSlot = node('section', 'nh-card', node('p', 'nh-muted', 'Memuat daftar komet aktif NASA JPL…'))

  // Click-to-load ISS Live Earth camera (0 KB until user clicks!)
  const issPlayer = node('div', 'iss-stream-box')
  const issStartBtn = node('button', 'nh-btn primary', 'Putar siaran langsung ISS')
  issStartBtn.type = 'button'
  issStartBtn.addEventListener('click', () => {
    const iframe = document.createElement('iframe')
    iframe.src = 'https://www.youtube.com/embed/P9C25Un7xaM?autoplay=1'
    iframe.title = 'Siaran Langsung Bumi dari ISS (NASA)'
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture'
    iframe.allowFullscreen = true
    iframe.className = 'iss-iframe'
    issPlayer.replaceChildren(iframe)
  })
  issPlayer.append(
    node('div', 'iss-stream-cover',
      node('strong', '', 'Kamera Langsung Bumi dari Stasiun Luar Angkasa (ISS)'),
      node('p', '', 'Streaming resmi NASA hanya dimuat saat kamu menekan tombol putar agar halaman tetap ringan.'),
      issStartBtn,
    ),
  )

  const mediaTracks = [
    {
      title: 'Suara Angin & Laser di Mars',
      sub: 'Mikrofon Rover Perseverance • NASA JPL',
      url: 'https://images-assets.nasa.gov/video/JPL-20220401-M2020f-0001-Puff%20Whir%20Zap%20New%20Sounds%20from%20Mars/JPL-20220401-M2020f-0001-Puff%20Whir%20Zap%20New%20Sounds%20from%20Mars~medium.mp4',
    },
    {
      title: 'Sonifikasi Lubang Hitam Perseus',
      sub: 'Gelombang tekanan gas panas • NASA Chandra',
      url: 'https://chandra.si.edu/photo/2022/sonify5/sonify5_perseus.mp4',
    },
    {
      title: 'Sonifikasi Lubang Hitam M87*',
      sub: 'Data sinar-X, optik & radio • NASA Chandra',
      url: 'https://chandra.si.edu/photo/2022/sonify5/sonify5_m87.mp4',
    },
  ]
  const mediaSlot = node('section', 'nh-card',
    node('div', 'nh-sec-head',
      node('div', '',
        node('h2', '', 'Kamera Live ISS, Suara Asli Mars & Sonifikasi NASA'),
        node('p', '', 'Tekan putar untuk mendengar rekaman suara angin di Mars serta terjemahan gelombang lubang hitam menjadi suara.'),
      ),
      node('span', 'nh-source', 'NASA / JPL / Chandra'),
    ),
    issPlayer,
    node('div', 'media-grid', ...mediaTracks.map((m) => {
      const v = document.createElement('video')
      v.controls = true
      v.preload = 'none'
      v.src = m.url
      return node('div', 'media-tile', v, node('strong', '', m.title), node('small', 'nh-muted', m.sub))
    })),
  )

  targets.feed.replaceChildren(
    node('div', 'nh-grid-top', epicSlot, auroraSlot),
    fireballSlot,
  )
  targets.media.replaceChildren(
    mediaSlot,
    marsSlot,
  )
  targets.deepSky.replaceChildren(
    cometSlot,
  )

  function load() {
    fetch('./api/nasa?mode=phenomena')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: PhenomenaData) => {
        // EPIC DSCOVR
        if (d.epic?.length) {
          const heroImg = document.createElement('img')
          heroImg.className = 'epic-hero'
          const capEl = node('small', 'nh-muted', '')
          const setEpic = (idx: number) => {
            const it = d.epic[idx]
            heroImg.src = it.image
            heroImg.alt = it.caption
            const cStr = it.lat !== null && it.lon !== null ? `${it.lat.toFixed(1)}°, ${it.lon.toFixed(1)}°` : ''
            capEl.textContent = `${fmtDate(it.date)}${cStr ? ` • Menghadap ${cStr}` : ''}${it.distKm ? ` • Jarak satelit ±${fmt(it.distKm)} km` : ''}`
            thumbBtns.forEach((b, i) => b.classList.toggle('active', i === idx))
          }
          heroImg.addEventListener('click', () => openPhoto({
            id: 'epic', title: 'Foto Bumi Harian (NASA EPIC DSCOVR)', date: d.epic[0].date, center: 'NASA EPIC / NOAA DSCOVR', thumb: heroImg.src, description: d.epic[0].caption,
          }))
          const thumbBtns = d.epic.map((it, i) => {
            const b = document.createElement('button')
            b.type = 'button'
            b.className = `epic-thumb${i === 0 ? ' active' : ''}`
            const im = document.createElement('img')
            im.src = it.image
            im.alt = `EPIC ${it.date}`
            im.loading = 'lazy'
            b.append(im)
            b.addEventListener('click', () => setEpic(i))
            return b
          })
          setEpic(0)
          epicSlot.replaceChildren(
            node('div', 'nh-sec-head',
              node('h2', '', 'Foto Bumi Harian (1,5 Juta km)'),
              node('span', 'nh-source', 'NASA EPIC / DSCOVR'),
            ),
            node('div', 'epic-wrap', heroImg, capEl, node('div', 'epic-thumbs', ...thumbBtns)),
          )
        } else {
          epicSlot.replaceChildren(node('h2', '', 'Foto Bumi Harian (NASA EPIC)'), node('p', 'nh-muted', 'Foto DSCOVR EPIC sedang tidak tersedia.'))
        }

        // NOAA OVATION Aurora
        if (d.aurora) {
          const cv = document.createElement('canvas')
          cv.width = 640
          cv.height = 320
          cv.className = 'aurora-canvas'
          drawAuroraCanvas(cv, d.aurora)
          const probCls = d.aurora.maxProb >= 50 ? 'warn' : d.aurora.maxProb >= 25 ? 'mid' : 'ok'
          auroraSlot.replaceChildren(
            node('div', 'nh-sec-head',
              node('h2', '', 'Peta Peluang Aurora Live'),
              node('span', `nh-pill ${probCls}`, `Puncak ${d.aurora.maxProb}%`),
            ),
            cv,
            node('p', 'nh-note', `Hijau = peluang sedang • Ungu = peluang tinggi di sekitar lingkaran kutub. Pembaruan NOAA SWPC: ${d.aurora.obsTime ? fmtDate(d.aurora.obsTime) : '—'}.`),
          )
        } else {
          auroraSlot.replaceChildren(node('h2', '', 'Peta Peluang Aurora Live'), node('p', 'nh-muted', 'Data NOAA OVATION sedang tidak tersedia.'))
        }

        // NASA JPL Fireball
        fireballSlot.replaceChildren(
          node('div', 'nh-sec-head',
            node('div', '',
              node('h2', '', 'Bola Api Meteor Nyata (NASA JPL Fireball)'),
              node('p', '', 'Catatan meteor besar (bolide) sungguhan yang baru terdeteksi meledak di atmosfer Bumi oleh sensor satelit AS.'),
            ),
            node('span', 'nh-source', 'JPL CNEOS'),
          ),
          d.fireballs?.length
            ? node('div', 'nh-table-wrap',
                node('table', 'nh-table',
                  node('thead', '', node('tr', '',
                    node('th', '', 'Tanggal (UTC)'),
                    node('th', '', 'Lokasi'),
                    node('th', '', 'Ketinggian'),
                    node('th', '', 'Kecepatan'),
                    node('th', '', 'Energi Ledakan'),
                  )),
                  node('tbody', '', ...d.fireballs.map((f) => node('tr', '',
                    node('td', 'nh-strong', fmtDate(f.date)),
                    node('td', '', f.lat !== null && f.lon !== null ? `${Math.abs(f.lat).toFixed(1)}°${f.lat >= 0 ? 'LU' : 'LS'}, ${Math.abs(f.lon).toFixed(1)}°${f.lon >= 0 ? 'BT' : 'BB'}` : '—'),
                    node('td', '', f.altKm !== null ? `${fmt(f.altKm, 1)} km` : '—'),
                    node('td', '', f.velKms !== null ? `${fmt(f.velKms, 1)} km/d` : '—'),
                    node('td', '', f.impactKt !== null ? `${fmt(f.impactKt, 2)} kt TNT` : '—'),
                  ))),
                ),
              )
            : node('p', 'nh-muted', 'Belum ada data bola api terbaru.'),
        )

        // Mars Rover photos
        if (d.mars?.length) {
          const grid = node('div', 'nasa-thumbs', ...d.mars.map((p) => {
            const b = document.createElement('button')
            b.type = 'button'
            b.className = 'nasa-thumb'
            const im = document.createElement('img')
            im.src = p.thumb
            im.alt = p.title
            im.loading = 'lazy'
            b.append(im, node('span', '', p.title))
            b.addEventListener('click', () => openPhoto(p))
            return b
          }))
          marsSlot.replaceChildren(
            node('div', 'nh-sec-head',
              node('h2', '', 'Permukaan Mars (Rover Perseverance)'),
              node('span', 'nh-source', 'NASA JPL Mastcam'),
            ),
            grid,
          )
        } else {
          marsSlot.replaceChildren(node('h2', '', 'Permukaan Mars'), node('p', 'nh-muted', 'Foto rover Mars sedang tidak tersedia.'))
        }

        // Active short-period comets
        cometSlot.replaceChildren(
          node('div', 'nh-sec-head',
            node('h2', '', 'Komet Periode Pendek (NASA JPL)'),
            node('span', 'nh-source', 'JPL SBDB'),
          ),
          d.comets?.length
            ? node('div', 'nh-table-wrap',
                node('table', 'nh-table',
                  node('thead', '', node('tr', '',
                    node('th', '', 'Komet'),
                    node('th', '', 'Perihelion'),
                    node('th', '', 'Periode'),
                  )),
                  node('tbody', '', ...d.comets.map((c) => node('tr', '',
                    node('td', 'nh-strong', c.name || c.pdes),
                    node('td', '', c.qAu !== null ? `${fmt(c.qAu, 2)} SA` : '—'),
                    node('td', '', c.periodYr !== null ? `${fmt(c.periodYr, 1)} thn` : '—'),
                  ))),
                ),
              )
            : node('p', 'nh-muted', 'Data komet JPL sedang tidak tersedia.'),
        )
      })
      .catch(() => {
        epicSlot.replaceChildren(node('p', 'nh-muted', 'Data fenomena tambahan sedang tidak dapat dijangkau.'))
      })
  }

  load()
  return load
}

// ================= 2. City Sky, Milky Way, ISS Passes, Meteor Showers & Calendar =================
const CITIES: { name: string; lat: number; lon: number }[] = [
  { name: 'Jakarta', lat: -6.21, lon: 106.85 },
  { name: 'Bandung', lat: -6.91, lon: 107.61 },
  { name: 'Surabaya', lat: -7.25, lon: 112.75 },
  { name: 'Yogyakarta', lat: -7.8, lon: 110.37 },
  { name: 'Denpasar (Bali)', lat: -8.65, lon: 115.22 },
  { name: 'Medan', lat: 3.59, lon: 98.67 },
  { name: 'Makassar', lat: -5.14, lon: 119.43 },
  { name: 'Jayapura', lat: -2.53, lon: 140.72 },
]

const METEOR_SHOWERS = [
  { name: 'Quadrantids', month: 1, day: 4, zhr: 110, radiant: 'Boötes', parent: 'Asteroid 2003 EH1' },
  { name: 'Lyrids', month: 4, day: 22, zhr: 18, radiant: 'Lyra', parent: 'Komet C/1861 G1 Thatcher' },
  { name: 'Eta Aquariids', month: 5, day: 6, zhr: 50, radiant: 'Aquarius', parent: 'Komet 1P/Halley' },
  { name: 'Delta Aquariids', month: 7, day: 30, zhr: 25, radiant: 'Aquarius', parent: 'Komet 96P/Machholz' },
  { name: 'Perseids', month: 8, day: 12, zhr: 100, radiant: 'Perseus', parent: 'Komet 109P/Swift-Tuttle' },
  { name: 'Orionids', month: 10, day: 21, zhr: 20, radiant: 'Orion', parent: 'Komet 1P/Halley' },
  { name: 'Leonids', month: 11, day: 17, zhr: 15, radiant: 'Leo', parent: 'Komet 55P/Tempel-Tuttle' },
  { name: 'Geminids', month: 12, day: 14, zhr: 150, radiant: 'Gemini', parent: 'Asteroid 3200 Phaethon' },
  { name: 'Ursids', month: 12, day: 22, zhr: 10, radiant: 'Ursa Minor', parent: 'Komet 8P/Tuttle' },
]

interface IssPass { start: Date; maxElev: number; dir: string; durMin: number }

async function computeIssPasses(Astro: FullAstroLib, latDeg: number, lonDeg: number): Promise<IssPass[]> {
  let res = await fetch('./api/tle').catch(() => null)
  if (!res?.ok) res = await fetch('./space-atlas/data/tle.json').catch(() => null)
  if (!res?.ok) return []
  const data = (await res.json()) as { tle?: string }
  const lines = (data.tle || '').split(/\r?\n/)
  let l1 = '', l2 = ''
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].startsWith('1 25544')) { l1 = lines[i]; l2 = lines[i + 1]; break }
  }
  if (!l1 || !l2) return []

  const RAD = Math.PI / 180
  const TWO_PI = Math.PI * 2
  const GM = 398600.4418
  const inc = Number(l2.slice(8, 16)) * RAD
  const raan = Number(l2.slice(17, 25)) * RAD
  const e = Number(`0.${l2.slice(26, 33).trim()}`)
  const argp = Number(l2.slice(34, 42)) * RAD
  const m0 = Number(l2.slice(43, 51)) * RAD
  const revDay = Number(l2.slice(52, 63))
  const nSec = (revDay * TWO_PI) / 86400
  const a = Math.cbrt(GM / (nSec * nSec))
  const yy = Number(l1.slice(18, 20))
  const doy = Number(l1.slice(20, 32))
  const epochMs = Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (doy - 1) * 864e5

  const lat = latDeg * RAD
  const lon = lonDeg * RAD
  const obsR = 6371
  const ox = obsR * Math.cos(lat) * Math.cos(lon)
  const oy = obsR * Math.cos(lat) * Math.sin(lon)
  const oz = obsR * Math.sin(lat)

  const nowMs = Date.now()
  const stepMs = 120e3 // 2-minute scan over 48 hours
  const passes: IssPass[] = []
  let active: { start: Date; maxElev: number; az: number; lastMs: number } | null = null

  // ponytail: two-body Kepler pass predictor (no drag/J2); accurate within a few minutes near TLE epoch.
  for (let dtMs = 0; dtMs <= 48 * 3600e3; dtMs += stepMs) {
    const tMs = nowMs + dtMs
    const dDays = (tMs - epochMs) / 864e5
    let M = (m0 + revDay * TWO_PI * dDays) % TWO_PI
    if (M < 0) M += TWO_PI
    let E = M + e * Math.sin(M)
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    const xp = a * (Math.cos(E) - e)
    const yp = a * Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(E)
    const cw = Math.cos(argp), sw = Math.sin(argp)
    const ci = Math.cos(inc), si = Math.sin(inc)
    const co = Math.cos(raan), so = Math.sin(raan)
    const x1 = xp * cw - yp * sw
    const y1 = xp * sw + yp * cw
    const eciX = x1 * co - y1 * ci * so
    const eciY = x1 * so + y1 * ci * co
    const eciZ = y1 * si

    const d = new Date(tMs)
    const gmst = Astro.SiderealTime(d) * 15 * RAD
    const cg = Math.cos(gmst), sg = Math.sin(gmst)
    const rx = eciX * cg + eciY * sg - ox
    const ry = -eciX * sg + eciY * cg - oy
    const rz = eciZ - oz

    const east = -Math.sin(lon) * rx + Math.cos(lon) * ry
    const north = -Math.sin(lat) * Math.cos(lon) * rx - Math.sin(lat) * Math.sin(lon) * ry + Math.cos(lat) * rz
    const up = Math.cos(lat) * Math.cos(lon) * rx + Math.cos(lat) * Math.sin(lon) * ry + Math.sin(lat) * rz
    const rng = Math.hypot(east, north, up)
    const elev = Math.asin(Math.max(-1, Math.min(1, up / rng))) / RAD
    const az = ((Math.atan2(east, north) / RAD) + 360) % 360

    if (elev >= 10) {
      if (!active) active = { start: d, maxElev: elev, az, lastMs: tMs }
      else {
        if (elev > active.maxElev) { active.maxElev = elev; active.az = az }
        active.lastMs = tMs
      }
    } else if (active) {
      if (active.maxElev >= 15) {
        passes.push({
          start: active.start,
          maxElev: Math.round(active.maxElev),
          dir: compass(active.az),
          durMin: Math.max(2, Math.round((active.lastMs - active.start.getTime()) / 60e3)),
        })
        if (passes.length >= 5) break
      }
      active = null
    }
  }
  return passes
}

export function renderCitySkyAndCalendar(
  pane: HTMLElement,
  Astro: FullAstroLib,
  helpers: { moonPhaseName: (d: number) => string; moonSvg: (d: number) => SVGSVGElement },
) {
  let lat = CITIES[0].lat
  let lon = CITIES[0].lon
  let cityName = CITIES[0].name

  const select = document.createElement('select')
  select.className = 'sky-city-select'
  select.ariaLabel = 'Pilih kota pengamatan'
  for (const c of CITIES) {
    const o = document.createElement('option')
    o.value = `${c.lat},${c.lon},${c.name}`
    o.textContent = c.name
    select.append(o)
  }
  const gpsBtn = node('button', 'nh-btn', 'Gunakan GPS')
  gpsBtn.type = 'button'
  const cityMeta = node('span', 'nh-muted', '')
  const cityBar = node('div', 'sky-city-bar',
    node('div', 'sky-city-left', node('strong', '', 'Lokasi Pengamatan:'), select, gpsBtn),
    cityMeta,
  )

  const bodyWrap = node('div', 'nh-pane')
  pane.replaceChildren(cityBar, bodyWrap)

  select.addEventListener('change', () => {
    const [la, lo, nm] = select.value.split(',')
    lat = Number(la); lon = Number(lo); cityName = nm
    paint()
  })
  gpsBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      cityMeta.textContent = 'Browser tidak mendukung GPS.'
      return
    }
    cityMeta.textContent = 'Mencari koordinat GPS…'
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        lat = +pos.coords.latitude.toFixed(2)
        lon = +pos.coords.longitude.toFixed(2)
        cityName = 'Lokasi GPS Anda'
        paint()
      },
      () => { cityMeta.textContent = 'Izin lokasi ditolak; tetap memakai kota terpilih.' },
      { timeout: 8000 },
    )
  })

  function paint() {
    const now = new Date()
    const obs = new Astro.Observer(lat, lon, 0)
    cityMeta.textContent = `${cityName} (${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'LU' : 'LS'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'BT' : 'BB'})`

    // Moon card
    const phaseDeg = Astro.MoonPhase(now)
    const moonIllum = Astro.Illumination('Moon', now)
    const pct = Math.round(moonIllum.phase_fraction * 100)
    const moonKm = Math.round(moonIllum.geo_dist * 149597870.7)
    const qNames = ['Bulan Baru', 'Kuartal Pertama', 'Bulan Purnama', 'Kuartal Akhir']
    const quarters: { label: string; date: Date }[] = []
    let q = Astro.SearchMoonQuarter(now)
    for (let i = 0; i < 4; i++) {
      quarters.push({ label: qNames[q.quarter] || 'Fase Bulan', date: q.time.date })
      q = Astro.NextMoonQuarter(q)
    }
    const moonCard = node('section', 'nh-card',
      node('div', 'nh-sec-head', node('h2', '', 'Fase Bulan Hari Ini'), node('span', 'nh-source', 'astronomy-engine')),
      node('div', 'moon-hero',
        helpers.moonSvg(phaseDeg),
        node('div', 'moon-meta',
          node('h3', '', helpers.moonPhaseName(phaseDeg)),
          node('p', '', `Penerangan: ${pct}% • Sudut fase ${phaseDeg.toFixed(0)}°`),
          node('p', '', `Jarak dari Bumi: ${fmt(moonKm)} km`),
          node('small', 'nh-muted', moonKm < 384400 ? 'Lebih dekat dari rata-rata (384.400 km)' : 'Lebih jauh dari rata-rata (384.400 km)'),
        ),
      ),
      node('div', 'moon-quarters', ...quarters.map((it) => node('div', 'mq-item', node('strong', '', it.label), node('small', '', fmtDT(it.date))))),
    )

    // Planets over chosen city right now
    const planetDefs: [string, string, boolean][] = [
      ['Mercury', 'Merkurius', true], ['Venus', 'Venus', true], ['Mars', 'Mars', true],
      ['Jupiter', 'Jupiter', true], ['Saturn', 'Saturnus', true], ['Uranus', 'Uranus', false], ['Neptune', 'Neptunus', false],
    ]
    const planetRows = planetDefs.map(([en, id, naked]) => {
      const eq = Astro.Equator(en, now, obs, true, true)
      const hor = Astro.Horizon(now, obs, eq.ra, eq.dec, 'normal')
      const el = Astro.Elongation(en, now)
      const il = Astro.Illumination(en, now)
      const rise = Astro.SearchRiseSet(en, obs, +1, now, 2)
      const set = Astro.SearchRiseSet(en, obs, -1, now, 2)
      const up = hor.altitude > 0
      return node('tr', '',
        node('td', 'nh-strong', id),
        node('td', '', node('span', `nh-pill ${up ? 'ok' : 'mid'}`, up ? `Di atas ufuk (${hor.altitude.toFixed(0)}°)` : 'Di bawah ufuk')),
        node('td', '', `${compass(hor.azimuth)}`, node('small', 'nh-cell-sub', `Azimut ${hor.azimuth.toFixed(0)}°`)),
        node('td', '', `↑ ${fmtTime(rise?.date)} • ↓ ${fmtTime(set?.date)}`),
        node('td', '', `mag ${il.mag.toFixed(1)}`, node('small', 'nh-cell-sub', `Elongasi ${el.elongation.toFixed(0)}° • ${naked ? 'Mata telanjang' : 'Teleskop'}`)),
      )
    })
    const planetCard = node('section', 'nh-card',
      node('div', 'nh-sec-head',
        node('div', '',
          node('h2', '', `Planet di Atas Langit ${cityName}`),
          node('p', '', 'Posisi langsung saat ini (ketinggian di atas cakrawala, arah kompas, dan jam terbit/terbenam lokal).'),
        ),
      ),
      node('div', 'nh-table-wrap',
        node('table', 'nh-table',
          node('thead', '', node('tr', '',
            node('th', '', 'Planet'), node('th', '', 'Status'), node('th', '', 'Arah'), node('th', '', 'Terbit / Terbenam'), node('th', '', 'Kecerahan'),
          )),
          node('tbody', '', ...planetRows),
        ),
      ),
    )

    // Milky Way Core (Sagittarius A*)
    Astro.DefineStar('Star1', 17.7611, -29.0078, 26670)
    const mwEq = Astro.Equator('Star1', now, obs, true, true)
    const mwHor = Astro.Horizon(now, obs, mwEq.ra, mwEq.dec, 'normal')
    const mwRise = Astro.SearchRiseSet('Star1', obs, +1, now, 2)
    const mwSet = Astro.SearchRiseSet('Star1', obs, -1, now, 2)
    const moonInterfere = pct > 70 ? 'Terganggu cahaya Bulan (purnama/cembung)' : pct > 35 ? 'Cukup baik saat Bulan rendah' : 'Sangat ideal! Langit gelap (minim Bulan)'
    const mwCard = node('section', 'nh-card',
      node('div', 'nh-sec-head', node('h2', '', 'Panduan Inti Bima Sakti (Milky Way Core)'), node('span', 'nh-source', 'Sgr A*')),
      node('div', 'bh-stats',
        node('div', '', node('span', '', 'Posisi Sekarang'), node('strong', '', mwHor.altitude > 0 ? `${mwHor.altitude.toFixed(0)}° (${compass(mwHor.azimuth)})` : 'Di bawah cakrawala')),
        node('div', '', node('span', '', 'Terbit / Terbenam'), node('strong', '', `↑ ${fmtTime(mwRise?.date)} • ↓ ${fmtTime(mwSet?.date)}`)),
      ),
      node('p', 'nh-note', `Musim terbaik memotret pita inti Bima Sakti di Indonesia adalah April–September (jauh dari polusi cahaya kota). Status Bulan malam ini: ${moonInterfere} (${pct}% terang).`),
    )

    // ISS Overhead Passes
    const issBody = node('div', 'eclipse-list', node('p', 'nh-muted', `Menghitung jadwal lintasan ISS di atas ${cityName}…`))
    const issCard = node('section', 'nh-card',
      node('div', 'nh-sec-head', node('h2', '', `Lintasan ISS di Atas ${cityName}`), node('span', 'nh-source', '48 Jam ke Depan')),
      issBody,
    )
    void computeIssPasses(Astro, lat, lon).then((passes) => {
      if (!issBody.isConnected) return
      if (!passes.length) {
        issBody.replaceChildren(node('p', 'nh-muted', 'Belum ada lintasan tinggi (>15°) dalam 48 jam ke depan.'))
        return
      }
      issBody.replaceChildren(...passes.map((p) => node('div', 'ec-item',
        node('div', '',
          node('strong', '', fmtDT(p.start)),
          node('small', '', `Puncak ${p.maxElev}° arah ${p.dir} • Durasi ±${p.durMin} menit`),
        ),
        node('span', `nh-pill ${p.maxElev >= 45 ? 'ok' : 'mid'}`, `${p.maxElev}°`),
      )))
    })

    // Periodic sky events: Seasons + Supermoon/Micromoon + Oppositions
    const yr = now.getUTCFullYear()
    const seasons = Astro.Seasons(yr)
    const seasonItems = [
      ['Ekuinoks Maret', seasons.mar_equinox.date],
      ['Solstis Juni', seasons.jun_solstice.date],
      ['Ekuinoks September', seasons.sep_equinox.date],
      ['Solstis Desember', seasons.dec_solstice.date],
    ] as [string, Date][]

    let ap = Astro.SearchLunarApsis(now)
    let supermoon: { date: Date; km: number } | null = null
    let micromoon: { date: Date; km: number } | null = null
    for (let i = 0; i < 28 && (!supermoon || !micromoon); i++) {
      const ph = Astro.MoonPhase(ap.time.date)
      const nearFull = Math.abs(ph - 180) < 28
      if (nearFull && ap.kind === 0 && !supermoon) supermoon = { date: ap.time.date, km: Math.round(ap.dist_km) }
      if (nearFull && ap.kind === 1 && !micromoon) micromoon = { date: ap.time.date, km: Math.round(ap.dist_km) }
      ap = Astro.NextLunarApsis(ap)
    }

    const oppositions = (['Mars', 'Jupiter', 'Saturn'] as const).map((b) => ({
      name: b === 'Saturn' ? 'Saturnus' : b,
      date: Astro.SearchRelativeLongitude(b, 0, now).date,
    }))

    const eventsCard = node('section', 'nh-card',
      node('div', 'nh-sec-head', node('h2', '', 'Supermoon, Oposisi & Musim Astronomis')),
      node('div', 'eclipse-list',
        ...(supermoon ? [node('div', 'ec-item', node('div', '', node('strong', '', 'Supermoon Berikutnya (Purnama Terdekat)'), node('small', '', `${fmtDT(supermoon.date)} • Jarak ${fmt(supermoon.km)} km`)), node('span', 'nh-pill ok', 'Supermoon'))] : []),
        ...(micromoon ? [node('div', 'ec-item', node('div', '', node('strong', '', 'Micromoon Berikutnya (Purnama Terjauh)'), node('small', '', `${fmtDT(micromoon.date)} • Jarak ${fmt(micromoon.km)} km`)), node('span', 'nh-pill mid', 'Micromoon'))] : []),
        ...oppositions.map((o) => node('div', 'ec-item', node('div', '', node('strong', '', `Oposisi ${o.name}`), node('small', '', `${fmtDT(o.date)} • ${o.name} paling dekat & terang`)), node('span', 'nh-pill warn', 'Oposisi'))),
        ...seasonItems.map(([lbl, dt]) => node('div', 'ec-item', node('div', '', node('strong', '', `${lbl} ${yr}`), node('small', '', fmtDT(dt))), node('span', 'nh-pill mid', 'Musim'))),
      ),
    )

    // Annual Meteor Showers sorted by next upcoming peak
    const showersSorted = METEOR_SHOWERS.map((s) => {
      let peak = new Date(Date.UTC(now.getUTCFullYear(), s.month - 1, s.day))
      if (peak.getTime() < now.getTime() - 2 * 864e5) peak = new Date(Date.UTC(now.getUTCFullYear() + 1, s.month - 1, s.day))
      const daysAway = Math.round((peak.getTime() - now.getTime()) / 864e5)
      return { ...s, peak, daysAway }
    }).sort((a, b) => a.daysAway - b.daysAway)

    const meteorCard = node('section', 'nh-card',
      node('div', 'nh-sec-head',
        node('div', '',
          node('h2', '', 'Kalender Hujan Meteor Tahunan'),
          node('p', '', 'ZHR = perkiraan jumlah meteor per jam pada kondisi langit gelap tanpa awan.'),
        ),
        node('span', 'nh-source', 'IMO / NASA'),
      ),
      node('div', 'eclipse-list', ...showersSorted.map((s) => node('div', 'ec-item',
        node('div', '',
          node('strong', '', `${s.name} — ZHR ±${s.zhr}/jam`),
          node('small', '', `Puncak ${s.peak.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} • Rasi ${s.radiant} • Asal: ${s.parent}`),
        ),
        node('span', `nh-pill ${s.daysAway <= 3 ? 'warn' : s.daysAway <= 30 ? 'ok' : 'mid'}`, s.daysAway <= 0 ? 'Puncak hari ini' : `${s.daysAway} hari lagi`),
      ))),
    )

    // Eclipses
    const solarKind: Record<string, string> = { total: 'Gerhana Matahari Total', annular: 'Gerhana Matahari Cincin', partial: 'Gerhana Matahari Sebagian' }
    const lunarKind: Record<string, string> = { total: 'Gerhana Bulan Total', partial: 'Gerhana Bulan Sebagian', penumbral: 'Gerhana Bulan Penumbra' }
    const solarList: Node[] = []
    let se = Astro.SearchGlobalSolarEclipse(now)
    for (let i = 0; i < 3; i++) {
      solarList.push(node('div', 'ec-item',
        node('div', '', node('strong', '', solarKind[se.kind] || 'Gerhana Matahari'), node('small', '', `${fmtDT(se.peak.date)} • Puncak di ${se.latitude.toFixed(1)}°, ${se.longitude.toFixed(1)}°`)),
        node('span', 'nh-pill warn', se.kind === 'total' ? 'Total' : se.kind === 'annular' ? 'Cincin' : 'Sebagian'),
      ))
      se = Astro.NextGlobalSolarEclipse(new Date(se.peak.date.getTime() + 864e5))
    }
    const lunarList: Node[] = []
    let le = Astro.SearchLunarEclipse(now)
    for (let i = 0; i < 3; i++) {
      const dur = le.sd_total > 0 ? `Durasi total ±${Math.round(le.sd_total * 2)} mnt` : le.sd_partial > 0 ? `Fase sebagian ±${Math.round(le.sd_partial * 2)} mnt` : 'Bayangan penumbra samar'
      lunarList.push(node('div', 'ec-item',
        node('div', '', node('strong', '', lunarKind[le.kind] || 'Gerhana Bulan'), node('small', '', `${fmtDT(le.peak.date)} • ${dur}`)),
        node('span', 'nh-pill mid', le.kind === 'total' ? 'Total' : le.kind === 'partial' ? 'Sebagian' : 'Penumbra'),
      ))
      le = Astro.NextLunarEclipse(new Date(le.peak.date.getTime() + 864e5))
    }

    bodyWrap.replaceChildren(
      node('div', 'sky-grid', moonCard, planetCard),
      node('div', 'eclipse-grid', mwCard, issCard),
      node('div', 'eclipse-grid', eventsCard, meteorCard),
      node('div', 'eclipse-grid',
        node('section', 'nh-card', node('div', 'nh-sec-head', node('h2', '', 'Gerhana Matahari Berikutnya')), node('div', 'eclipse-list', ...solarList)),
        node('section', 'nh-card', node('div', 'nh-sec-head', node('h2', '', 'Gerhana Bulan Berikutnya')), node('div', 'eclipse-list', ...lunarList)),
      ),
    )
  }

  paint()
}

// ================= 3. CDS Aladin HiPS2FITS Real Sky Survey + Messier Catalog =================
interface MessierObj {
  id: string
  name: string
  cat: 'Nebula' | 'Galaksi' | 'Gugus Bintang'
  ra: number
  dec: number
  fov: number
  dist: string
  mag: string
  constellation: string
  desc: string
}

const MESSIER: MessierObj[] = [
  { id: 'M31', name: 'Galaksi Andromeda', cat: 'Galaksi', ra: 10.6847, dec: 41.2687, fov: 3.2, dist: '2,5 juta thn cahaya', mag: '3,4', constellation: 'Andromeda', desc: 'Galaksi spiral besar terdekat dari Bima Sakti yang berisi sekitar 1 triliun bintang.' },
  { id: 'M42', name: 'Nebula Orion', cat: 'Nebula', ra: 83.8221, dec: -5.3911, fov: 1.5, dist: '1.344 thn cahaya', mag: '4,0', constellation: 'Orion', desc: 'Pembibitan bintang paling terang di langit malam; mudah terlihat dengan mata telanjang di pedang Orion.' },
  { id: 'M45', name: 'Pleiades (Lintang Kartika)', cat: 'Gugus Bintang', ra: 56.75, dec: 24.1167, fov: 2.2, dist: '444 thn cahaya', mag: '1,6', constellation: 'Taurus', desc: 'Gugus terbuka bintang muda berwarna biru terang yang tampak seperti tujuh saudara kembar.' },
  { id: 'M1', name: 'Nebula Kepiting', cat: 'Nebula', ra: 83.6331, dec: 22.0145, fov: 0.35, dist: '6.500 thn cahaya', mag: '8,4', constellation: 'Taurus', desc: 'Sisa ledakan supernova dahsyat yang diamati astronom Tiongkok & Arab pada tahun 1054 M.' },
  { id: 'M8', name: 'Nebula Laguna', cat: 'Nebula', ra: 270.921, dec: -24.38, fov: 1.6, dist: '4.100 thn cahaya', mag: '6,0', constellation: 'Sagittarius', desc: 'Awan gas hidrogen raksasa di dekat pita inti Bima Sakti tempat bintang-bintang baru lahir.' },
  { id: 'M16', name: 'Nebula Elang (Pilar Penciptaan)', cat: 'Nebula', ra: 274.7008, dec: -13.79, fov: 0.7, dist: '5.700 thn cahaya', mag: '6,4', constellation: 'Serpens', desc: 'Lokasi Pilar Penciptaan yang sangat ikonik dari foto teleskop Hubble dan James Webb.' },
  { id: 'M51', name: 'Galaksi Pusaran (Whirlpool)', cat: 'Galaksi', ra: 202.4696, dec: 47.1953, fov: 0.45, dist: '23 juta thn cahaya', mag: '8,4', constellation: 'Canes Venatici', desc: 'Galaksi spiral megah yang sedang berinteraksi gravitasi dengan galaksi kecil di ujung lengannya.' },
  { id: 'M104', name: 'Galaksi Sombrero', cat: 'Galaksi', ra: 189.9976, dec: -11.6231, fov: 0.35, dist: '29 juta thn cahaya', mag: '8,0', constellation: 'Virgo', desc: 'Cincin debu gelap yang memotong tonjolan pusatnya membuat galaksi ini tampak seperti topi sombrero.' },
  { id: 'M81', name: 'Galaksi Bode', cat: 'Galaksi', ra: 148.8882, dec: 69.0653, fov: 0.75, dist: '12 juta thn cahaya', mag: '6,9', constellation: 'Ursa Major', desc: 'Galaksi spiral desain agung yang menyimpan lubang hitam supermasif 70 juta massa Matahari.' },
  { id: 'M13', name: 'Gugus Hercules', cat: 'Gugus Bintang', ra: 250.4218, dec: 36.4599, fov: 0.6, dist: '22.200 thn cahaya', mag: '5,8', constellation: 'Hercules', desc: 'Gugus bola padat berisi lebih dari 300.000 bintang tua yang mengorbit di halo Bima Sakti.' },
  { id: 'M57', name: 'Nebula Cincin', cat: 'Nebula', ra: 283.3962, dec: 33.0292, fov: 0.14, dist: '2.570 thn cahaya', mag: '8,8', constellation: 'Lyra', desc: 'Selubung gas bercahaya yang dilepaskan oleh bintang mirip Matahari di akhir hidupnya.' },
  { id: 'M27', name: 'Nebula Barbel (Dumbbell)', cat: 'Nebula', ra: 299.9016, dec: 22.7212, fov: 0.35, dist: '1.360 thn cahaya', mag: '7,5', constellation: 'Vulpecula', desc: 'Nebula planet pertama yang pernah ditemukan Charles Messier pada tahun 1764.' },
]

const SURVEYS = [
  { id: 'CDS/P/DSS2/color', label: 'Cahaya Tampak (DSS2)' },
  { id: 'CDS/P/2MASS/color', label: 'Inframerah (2MASS)' },
  { id: 'CDS/P/Mellinger/color', label: 'Pita Bima Sakti (Mellinger)' },
]

const hipsUrl = (hips: string, ra: number, dec: number, fov: number, w = 800, h = 460) =>
  `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=${encodeURIComponent(hips)}&width=${w}&height=${h}&fov=${fov}&projection=TAN&coordsys=icrs&ra=${ra}&dec=${dec}&format=jpg`

export function renderDeepSkySection(container: HTMLElement) {
  let activeObj: MessierObj = MESSIER[0]
  let activeSurvey = SURVEYS[0].id
  let fov = activeObj.fov
  let activeCat = 'Semua'

  const stageImg = document.createElement('img')
  stageImg.className = 'hips-img'
  const stageTitle = node('h3', '', `${activeObj.id} — ${activeObj.name}`)
  const stageMeta = node('p', 'nh-muted', '')
  const fovSlider = document.createElement('input')
  fovSlider.type = 'range'
  fovSlider.min = '0.15'
  fovSlider.max = '15'
  fovSlider.step = '0.1'
  fovSlider.value = String(fov)
  fovSlider.ariaLabel = 'Perbesaran sudut pandang teleskop (FOV)'
  const fovLabel = node('strong', '', `${fov.toFixed(1)}°`)

  const surveyBtns = SURVEYS.map((s, i) => {
    const b = node('button', `nh-chip${i === 0 ? ' active' : ''}`, s.label)
    b.type = 'button'
    b.addEventListener('click', () => {
      activeSurvey = s.id
      surveyBtns.forEach((btn, idx) => btn.classList.toggle('active', idx === i))
      refreshStage()
    })
    return b
  })

  function refreshStage() {
    stageImg.src = hipsUrl(activeSurvey, activeObj.ra, activeObj.dec, fov, 800, 460)
    stageImg.alt = `${activeObj.id} ${activeObj.name}`
    stageTitle.textContent = `${activeObj.id} — ${activeObj.name}`
    stageMeta.textContent = `${activeObj.cat} • Rasi ${activeObj.constellation} • Jarak ${activeObj.dist} • Magnitudo ${activeObj.mag} — ${activeObj.desc}`
    fovLabel.textContent = `${fov.toFixed(1)}°`
  }

  fovSlider.addEventListener('change', () => {
    fov = Number(fovSlider.value)
    refreshStage()
  })
  fovSlider.addEventListener('input', () => {
    fovLabel.textContent = `${Number(fovSlider.value).toFixed(1)}°`
  })

  const viewerCard = node('section', 'nh-card',
    node('div', 'nh-sec-head',
      node('div', '',
        node('h2', '', 'Peta Foto Teleskop Langit Asli (CDS Aladin / HiPS)'),
        node('p', '', 'Pilih objek Messier di bawah untuk melihat citra asli teleskop dalam cahaya tampak, inframerah, atau pita Bima Sakti.'),
      ),
      node('span', 'nh-source', 'CDS Strasbourg'),
    ),
    node('div', 'nh-chips', ...surveyBtns),
    node('div', 'hips-stage', stageImg),
    node('div', 'hips-info',
      node('div', '', stageTitle, stageMeta),
      node('div', 'hips-zoom', node('span', '', 'Sudut Pandang (FOV): '), fovLabel, fovSlider),
    ),
  )

  const cats = ['Semua', 'Nebula', 'Galaksi', 'Gugus Bintang']
  const catBtns: HTMLButtonElement[] = []
  const grid = node('div', 'messier-grid')

  function renderGrid() {
    const list = activeCat === 'Semua' ? MESSIER : MESSIER.filter((m) => m.cat === activeCat)
    grid.replaceChildren(...list.map((m) => {
      const im = document.createElement('img')
      im.src = hipsUrl('CDS/P/DSS2/color', m.ra, m.dec, m.fov, 260, 180)
      im.alt = m.name
      im.loading = 'lazy'
      const card = document.createElement('button')
      card.type = 'button'
      card.className = `messier-card${m.id === activeObj.id ? ' active' : ''}`
      card.append(
        im,
        node('div', 'messier-body',
          node('div', 'messier-top', node('strong', '', `${m.id} • ${m.name}`), node('span', 'nh-pill mid', m.cat)),
          node('small', 'nh-muted', `${m.dist} • Rasi ${m.constellation} • mag ${m.mag}`),
          node('p', '', m.desc),
        ),
      )
      card.addEventListener('click', () => {
        activeObj = m
        fov = m.fov
        fovSlider.value = String(Math.max(0.15, Math.min(15, fov)))
        refreshStage()
        renderGrid()
        viewerCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      })
      return card
    }))
  }

  const catRow = node('div', 'nh-chips', ...cats.map((c, i) => {
    const b = node('button', `nh-chip${i === 0 ? ' active' : ''}`, c)
    b.type = 'button'
    b.addEventListener('click', () => {
      activeCat = c
      catBtns.forEach((btn, idx) => btn.classList.toggle('active', idx === i))
      renderGrid()
    })
    catBtns.push(b)
    return b
  }))

  const catalogCard = node('section', 'nh-card',
    node('div', 'nh-sec-head', node('h2', '', 'Katalog 12 Objek Langit Dalam Terindah (Messier)')),
    catRow,
    grid,
  )

  refreshStage()
  renderGrid()
  container.replaceChildren(viewerCard, catalogCard)
}

// ================= 4. Encyclopedia Tab (Indonesian Glossary + Space History Timeline) =================
const GLOSSARY: { term: string; cat: 'Orbit & Gravitasi' | 'Benda Langit' | 'Fenomena' | 'Eksplorasi'; def: string }[] = [
  { term: 'Satuan Astronomi (SA / AU)', cat: 'Orbit & Gravitasi', def: 'Jarak rata-rata antara Bumi dan Matahari, yaitu sekitar 149,6 juta km. Dipakai mengukur jarak di dalam Tata Surya.' },
  { term: 'Tahun Cahaya', cat: 'Orbit & Gravitasi', def: 'Jarak yang ditempuh cahaya dalam satu tahun (±9,46 triliun km). Bukan satuan waktu, melainkan satuan jarak antarbintang.' },
  { term: 'Perihelion & Aphelion', cat: 'Orbit & Gravitasi', def: 'Perihelion adalah titik terdekat planet/komet ke Matahari; aphelion adalah titik terjauhnya dalam orbit elips.' },
  { term: 'Perige & Apoge', cat: 'Orbit & Gravitasi', def: 'Titik terdekat (perige) dan terjauh (apoge) satelit atau Bulan terhadap Bumi.' },
  { term: 'Inklinasi Orbit', cat: 'Orbit & Gravitasi', def: 'Sudut kemiringan bidang orbit suatu satelit atau planet terhadap bidang khatulistiwa Bumi atau ekliptika.' },
  { term: 'Eksentrisitas', cat: 'Orbit & Gravitasi', def: 'Ukuran kelonjongan suatu orbit. 0 berarti lingkaran sempurna, mendekati 1 berarti sangat lonjong.' },
  { term: 'Orbit Geostasioner (GEO)', cat: 'Orbit & Gravitasi', def: 'Orbit bundar di atas khatulistiwa setinggi ±35.786 km yang periodenya tepat sama dengan rotasi Bumi (24 jam).' },
  { term: 'Orbit Bumi Rendah (LEO)', cat: 'Orbit & Gravitasi', def: 'Wilayah orbit 160–2.000 km di atas permukaan Bumi; lokasi ISS, Tiangong, Hubble, dan Starlink.' },
  { term: 'Orbit Bumi Menengah (MEO)', cat: 'Orbit & Gravitasi', def: 'Orbit 2.000–35.786 km yang banyak digunakan konstelasi navigasi global seperti GPS, Galileo, dan GLONASS.' },
  { term: 'Event Horizon', cat: 'Orbit & Gravitasi', def: 'Batas di sekitar lubang hitam tempat gravitasi begitu kuat sehingga tidak ada materi maupun cahaya yang dapat lolos keluar.' },
  { term: 'Dilatasi Waktu', cat: 'Orbit & Gravitasi', def: 'Perlambatan aliran waktu di dekat gravitasi kuat atau saat bergerak mendekati kecepatan cahaya sesuai teori relativitas Einstein.' },
  { term: 'Gelombang Gravitasi', cat: 'Orbit & Gravitasi', def: 'Riak kelengkungan ruang-waktu yang merambat secepat cahaya akibat peristiwa ekstrem seperti tabrakan lubang hitam.' },
  { term: 'Spaghettification', cat: 'Orbit & Gravitasi', def: 'Efek peregangan ekstrem akibat perbedaan tarik gravitasi di ujung dekat dan jauh suatu benda yang jatuh ke lubang hitam.' },
  { term: 'Eksoplanet', cat: 'Benda Langit', def: 'Planet yang mengorbit bintang selain Matahari di luar Tata Surya.' },
  { term: 'Zona Layak Huni', cat: 'Benda Langit', def: 'Jarak dari bintang tempat suhu memungkinkan air tetap berbentuk cair di permukaan planet.' },
  { term: 'Nebula', cat: 'Benda Langit', def: 'Awan raksasa gas dan debu di ruang antarbintang; sebagian menjadi tempat lahirnya bintang baru.' },
  { term: 'Kuasar', cat: 'Benda Langit', def: 'Inti galaksi aktif sangat jauh yang ditenagai lubang hitam supermasif yang melahap gas hingga bersinar luar biasa terang.' },
  { term: 'Komet', cat: 'Benda Langit', def: 'Benda es dan debu Tata Surya yang membentuk ekor gas bercahaya saat mendekati Matahari.' },
  { term: 'Asteroid', cat: 'Benda Langit', def: 'Batuan antariksa sisa pembentukan Tata Surya, sebagian besar berada di sabuk asteroid antara Mars dan Jupiter.' },
  { term: 'Supernova', cat: 'Benda Langit', def: 'Ledakan dahsyat bintang bermassa besar pada akhir siklus hidupnya yang menyebarkan unsur berat ke seluruh galaksi.' },
  { term: 'Bintang Neutron & Pulsar', cat: 'Benda Langit', def: 'Inti bintang superpadat sisa supernova; pulsar adalah bintang neutron yang berputar cepat dan memancarkan pulsa radio.' },
  { term: 'Gugus Bola & Gugus Terbuka', cat: 'Benda Langit', def: 'Gugus bola berisi ratusan ribu bintang tua yang terikat erat; gugus terbuka berisi puluhan–ribuan bintang muda.' },
  { term: 'Konjungsi', cat: 'Fenomena', def: 'Peristiwa ketika dua benda langit (mis. planet dan Bulan) tampak sangat berdekatan dari sudut pandang Bumi.' },
  { term: 'Oposisi', cat: 'Fenomena', def: 'Saat planet luar berada tepat berseberangan dengan Matahari dilihat dari Bumi; waktu paling dekat & terang untuk diamati.' },
  { term: 'Elongasi', cat: 'Fenomena', def: 'Sudut pisah antara planet dan Matahari di langit Bumi. Elongasi besar membuat planet mudah dilihat di luar silau senja.' },
  { term: 'Supermoon & Micromoon', cat: 'Fenomena', def: 'Supermoon terjadi saat purnama dekat perige (tampak lebih besar/terang); micromoon saat purnama dekat apoge.' },
  { term: 'Ekuinoks & Solstis', cat: 'Fenomena', def: 'Ekuinoks (Mar/Sep): siang dan malam hampir sama panjang. Solstis (Jun/Des): posisi Matahari paling utara atau selatan.' },
  { term: 'Gerhana Matahari', cat: 'Fenomena', def: 'Bulan melintas tepat di antara Matahari dan Bumi sehingga bayangannya menutupi sebagian atau seluruh cakram Matahari.' },
  { term: 'Gerhana Bulan', cat: 'Fenomena', def: 'Bumi berada di antara Matahari dan Bulan sehingga cahaya Matahari terhalang dan Bulan masuk ke bayangan Bumi.' },
  { term: 'Aurora', cat: 'Fenomena', def: 'Cahaya warna-warni di langit kutub akibat partikel angin surya yang bertabrakan dengan gas di atmosfer atas Bumi.' },
  { term: 'Indeks Kp', cat: 'Fenomena', def: 'Skala 0–9 pengukur gangguan medan magnet Bumi (badai geomagnetik); Kp ≥ 5 menandakan badai magnetik.' },
  { term: 'Bola Api (Bolide)', cat: 'Fenomena', def: 'Meteor sangat terang yang memasuki atmosfer Bumi dan kadang meledak sebelum habis terbakar.' },
  { term: 'ZHR (Zenithal Hourly Rate)', cat: 'Fenomena', def: 'Perkiraan maksimum jumlah meteor per jam selama puncak hujan meteor pada langit gelap sempurna.' },
  { term: 'Delta-v (Δv)', cat: 'Eksplorasi', def: 'Total perubahan kecepatan yang dibutuhkan roket untuk melakukan manuver, misalnya lepas dari Bumi menuju orbit atau Bulan.' },
  { term: 'Bantuan Gravitasi (Slingshot)', cat: 'Eksplorasi', def: 'Teknik memanfaatkan tarikan gravitasi planet untuk mempercepat atau membelokkan wahana antariksa tanpa bahan bakar ekstra.' },
  { term: 'Titik Lagrange (L1–L5)', cat: 'Eksplorasi', def: 'Lima titik stabil tempat gravitasi dua benda besar (mis. Matahari–Bumi) seimbang; lokasi teleskop James Webb (L2) dan DSCOVR (L1).' },
]

const TIMELINE: { year: string; title: string; agency: string; desc: string }[] = [
  { year: '1957', title: 'Sputnik 1', agency: 'Uni Soviet', desc: 'Satelit buatan manusia pertama mengorbit Bumi dan memulai Era Antariksa.' },
  { year: '1961', title: 'Vostok 1 — Yuri Gagarin', agency: 'Uni Soviet', desc: 'Manusia pertama yang mencapai luar angkasa dan mengitari Bumi selama 108 menit.' },
  { year: '1969', title: 'Apollo 11 — Pendaratan Bulan', agency: 'NASA (AS)', desc: 'Neil Armstrong dan Buzz Aldrin menjadi manusia pertama yang berjalan di permukaan Bulan.' },
  { year: '1971', title: 'Salyut 1 & Konfirmasi Cygnus X-1', agency: 'Uni Soviet / Global', desc: 'Stasiun luar angkasa pertama meluncur; Cygnus X-1 mulai diakui sebagai lubang hitam nyata pertama.' },
  { year: '1977', title: 'Voyager 1 & 2 Diluncurkan', agency: 'NASA (AS)', desc: 'Dua wahana terjauh buatan manusia yang menjelajahi Jupiter, Saturnus, Uranus, Neptunus hingga ruang antarbintang.' },
  { year: '1981', title: 'Penerbangan Perdana Space Shuttle', agency: 'NASA (AS)', desc: 'Era pesawat ulang-alik yang dapat digunakan kembali (135 misi hingga 2011).' },
  { year: '1990', title: 'Teleskop Luar Angkasa Hubble', agency: 'NASA / ESA', desc: 'Mengubah wajah astronomi modern dengan potret galaksi dan nebula dari luar atmosfer Bumi.' },
  { year: '1998', title: 'Modul Pertama ISS (Zarya)', agency: 'Internasional', desc: 'Awal pembangunan Stasiun Luar Angkasa Internasional, dihuni terus-menerus sejak 2000.' },
  { year: '2004', title: 'Rover Spirit & Opportunity di Mars', agency: 'NASA (AS)', desc: 'Menemukan bukti geologis bahwa air cair pernah mengalir di Mars purba.' },
  { year: '2012', title: 'Curiosity & Voyager 1 Masuk Antarbintang', agency: 'NASA (AS)', desc: 'Rover Curiosity mendarat di Kawah Gale; Voyager 1 resmi melewati heliopause.' },
  { year: '2015', title: 'Deteksi GW150914 & Pendaratan Booster', agency: 'LIGO / SpaceX', desc: 'Gelombang gravitasi pertama terdeteksi; Falcon 9 mendaratkan booster orbital secara vertikal.' },
  { year: '2019', title: 'Foto Pertama Lubang Hitam (M87*) & Chang’e 4', agency: 'EHT / CNSA', desc: 'EHT merilis foto lubang hitam perdana; Tiongkok mendarat pertama kali di sisi jauh Bulan.' },
  { year: '2020', title: 'Crew Dragon Berawak Swasta', agency: 'SpaceX / NASA', desc: 'Astronaut kembali diluncurkan dari AS menggunakan wahana komersial pertama.' },
  { year: '2021', title: 'Teleskop James Webb & Rover Perseverance', agency: 'NASA / ESA / CSA', desc: 'JWST meluncur ke titik L2; Perseverance membawa mikrofon dan helikopter Ingenuity di Mars.' },
  { year: '2022', title: 'Foto Sagitarius A*, Artemis I & Misi DART', agency: 'EHT / NASA', desc: 'Lubang hitam pusat Bima Sakti difoto; wahana DART sukses menggeser orbit asteroid.' },
  { year: '2023', title: 'Chandrayaan-3 di Kutub Selatan Bulan', agency: 'ISRO (India)', desc: 'India menjadi negara keempat yang mendarat lunak di Bulan.' },
  { year: '2024', title: 'Chang’e 6 & Penangkapan Booster Starship', agency: 'CNSA / SpaceX', desc: 'Sampel pertama dari sisi jauh Bulan dibawa pulang; menara peluncuran menangkap booster Super Heavy.' },
  { year: '2025–2026', title: 'Pendarat Komersial Bulan & Artemis II', agency: 'NASA / Swasta', desc: 'Misi Blue Ghost sukses di Bulan; Artemis II mengirim astronaut kembali mengelilingi Bulan.' },
  { year: '2027+', title: 'Chang’e 7 & Artemis III', agency: 'CNSA / NASA', desc: 'Pencarian es air di kutub selatan Bulan dan target pendaratan manusia berikutnya.' },
  { year: '2030-an', title: 'Stasiun Lunar Gateway & Misi Mars Berawak', agency: 'Global', desc: 'Rencana pos orbit permanen di sekitar Bulan sebagai batu loncatan menuju planet Mars.' },
]

export function renderEncyclopediaTab(pane: HTMLElement) {
  let query = ''
  let activeCat = 'Semua'
  const cats = ['Semua', 'Orbit & Gravitasi', 'Benda Langit', 'Fenomena', 'Eksplorasi']

  const searchInput = document.createElement('input')
  searchInput.type = 'search'
  searchInput.placeholder = 'Cari istilah (mis. orbit, nebula, gerhana, supernova, event horizon)…'
  searchInput.ariaLabel = 'Cari glosarium astronomi'
  const searchForm = node('div', 'nh-search', searchInput)

  const catBtns: HTMLButtonElement[] = []
  const glossGrid = node('div', 'gloss-grid')

  function renderGloss() {
    const q = query.toLowerCase().trim()
    const list = GLOSSARY.filter((g) => (activeCat === 'Semua' || g.cat === activeCat) && (!q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q)))
    if (!list.length) {
      glossGrid.replaceChildren(node('p', 'nh-muted', 'Istilah tidak ditemukan. Coba kata kunci lain.'))
      return
    }
    glossGrid.replaceChildren(...list.map((g) => node('article', 'gloss-card',
      node('div', 'gloss-top', node('strong', '', g.term), node('span', 'nh-pill mid', g.cat)),
      node('p', '', g.def),
    )))
  }

  searchInput.addEventListener('input', () => {
    query = searchInput.value
    renderGloss()
  })

  const catRow = node('div', 'nh-chips', ...cats.map((c, i) => {
    const b = node('button', `nh-chip${i === 0 ? ' active' : ''}`, c)
    b.type = 'button'
    b.addEventListener('click', () => {
      activeCat = c
      catBtns.forEach((btn, idx) => btn.classList.toggle('active', idx === i))
      renderGloss()
    })
    catBtns.push(b)
    return b
  }))

  const glossCard = node('section', 'nh-card',
    node('div', 'nh-sec-head',
      node('div', '',
        node('h2', '', 'Glosarium Astronomi Bahasa Indonesia'),
        node('p', '', 'Kamus ringkas 36 istilah penting tata surya, orbit, fenomena langit, dan eksplorasi antariksa.'),
      ),
      node('span', 'nh-source', `${GLOSSARY.length} istilah`),
    ),
    searchForm,
    catRow,
    glossGrid,
  )

  const tlCard = node('section', 'nh-card',
    node('div', 'nh-sec-head',
      node('div', '',
        node('h2', '', 'Linimasa Sejarah Eksplorasi Antariksa (1957 – Masa Depan)'),
        node('p', '', 'Tonggak perjalanan manusia dari satelit pertama hingga rencana misi ke Mars.'),
      ),
      node('span', 'nh-source', `${TIMELINE.length} tonggak`),
    ),
    node('div', 'timeline', ...TIMELINE.map((t) => node('div', 'tl-item',
      node('span', 'tl-year', t.year),
      node('div', 'tl-body',
        node('div', 'tl-head', node('strong', '', t.title), node('small', 'nh-pill ok', t.agency)),
        node('p', '', t.desc),
      ),
    ))),
  )

  renderGloss()
  pane.replaceChildren(glossCard, tlCard)
}
