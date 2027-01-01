import { toView } from './camera.ts'
import type { Vec3 } from './ephemeris.ts'
import { bodyAxes, equatorOf, type Axes } from './rotation.ts'
import { Dots, PathLine, type Frame, type SolarScene } from './scene.ts'
import { dot, length, radiusOf, sub } from './system.ts'
import { fromUnix } from './time.ts'

const MAX_SATS = 2400
const ORBIT_SEGMENTS = 96
const GM = 398600.4418 // km^3 / s^2
const TWO_PI = Math.PI * 2
const RAD = Math.PI / 180
const EARTH_R = 6371
const MOON_R = radiusOf('moon')
const MAX_VIEW_KM = 220_000
const MAX_DAYS_FROM_NOW = 14
const MAX_RATE = 3600 // s/s — fade out when time-warping fast

export type SatClass = 'S' | 'L' | 'M' | 'G' | 'O'

export interface OrbitClassMeta {
  label: string
  short: string
  hex: string
  rgb: [number, number, number]
  desc: string
}

export const ORBIT_CLASS_INFO: Record<SatClass, OrbitClassMeta> = {
  S: {
    label: 'Konstelasi Starlink (LEO)',
    short: 'Starlink',
    hex: '#a5d8ff',
    rgb: [0.65, 0.85, 1.0],
    desc: 'Ribuan satelit internet pita lebar milik SpaceX yang mengorbit rendah (±540–570 km) sehingga latensi sinyalnya jauh lebih cepat dibanding satelit geostasioner.',
  },
  L: {
    label: 'Orbit Bumi Rendah (LEO)',
    short: 'LEO',
    hex: '#38d9ff',
    rgb: [0.22, 0.85, 1.0],
    desc: 'Orbit ketinggian ±160–2.000 km. Tempat stasiun luar angkasa (ISS, Tiangong), teleskop Hubble, serta satelit pengamatan Bumi dan cuaca beresolusi tinggi.',
  },
  M: {
    label: 'Orbit Bumi Menengah (MEO / Navigasi)',
    short: 'GPS/MEO',
    hex: '#fbbf24',
    rgb: [0.98, 0.75, 0.14],
    desc: 'Orbit ketinggian ±2.000–35.786 km, didominasi satelit navigasi global seperti GPS, Galileo, GLONASS, dan BeiDou yang mengelilingi Bumi sekitar 12 jam sekali.',
  },
  G: {
    label: 'Orbit Geostasioner (GEO)',
    short: 'GEO',
    hex: '#4ade80',
    rgb: [0.29, 0.87, 0.5],
    desc: 'Orbit tepat di atas khatulistiwa setinggi ±35.786 km. Satelit bergerak seirama dengan rotasi Bumi (24 jam) sehingga tampak diam di satu titik langit — ideal untuk satelit TV, komunikasi, dan cuaca.',
  },
  O: {
    label: 'Orbit Elips / Khusus',
    short: 'Lainnya',
    hex: '#c4b5fd',
    rgb: [0.77, 0.71, 0.99],
    desc: 'Orbit lonjong (mis. Molniya/Tundra) atau orbit transfer khusus yang dipakai menjangkau wilayah lintang tinggi serta misi sains dan pertahanan.',
  },
}

interface NotableSat {
  name: string
  kind: string
  desc: string
  wikiTitle: string
  nasaQuery: string
  pin?: boolean
  pinLabel?: string
  pinCls?: string
  hex?: string
  rgb?: [number, number, number]
}

const NOTABLE_SATS: Record<string, NotableSat> = {
  '25544': {
    name: 'ISS — Stasiun Luar Angkasa Internasional',
    kind: 'Stasiun Luar Angkasa Berawak (LEO)',
    desc: 'Laboratorium antariksa terbesar yang pernah dibangun manusia, dihuni astronaut secara terus-menerus sejak November 2000. ISS mengitari Bumi setiap ±93 menit pada kecepatan ±27.600 km/jam sehingga kru menyaksikan 16 kali matahari terbit setiap hari.',
    wikiTitle: 'Stasiun Luar Angkasa Internasional',
    nasaQuery: 'International Space Station ISS',
    pin: true,
    pinLabel: 'ISS Live',
    pinCls: 'sat-iss',
    hex: '#ff6b57',
    rgb: [1.0, 0.42, 0.34],
  },
  '48274': {
    name: 'Tiangong — Stasiun Luar Angkasa Tiongkok',
    kind: 'Stasiun Luar Angkasa Berawak (LEO)',
    desc: 'Stasiun modular milik CNSA Tiongkok (modul inti Tianhe diluncurkan 2021) yang mengorbit pada ketinggian ±390 km untuk riset mikrogravitasi, biologi, dan teknologi antariksa berawak jangka panjang.',
    wikiTitle: 'Stasiun Luar Angkasa Tiangong',
    nasaQuery: 'Tiangong space station China',
    pin: true,
    pinLabel: 'Tiangong',
    pinCls: 'sat-station',
    hex: '#fbbf24',
    rgb: [0.98, 0.75, 0.14],
  },
  '20580': {
    name: 'Teleskop Luar Angkasa Hubble',
    kind: 'Observatorium Antariksa (LEO)',
    desc: 'Diluncurkan NASA & ESA pada 1990 di atas atmosfer Bumi sehingga menghasilkan gambar galaksi, nebula, dan bintang yang sangat tajam. Hubble telah mengamati lebih dari 1,6 juta objek langit.',
    wikiTitle: 'Teleskop Luar Angkasa Hubble',
    nasaQuery: 'Hubble Space Telescope orbit',
    pin: true,
    pinLabel: 'Hubble',
    pinCls: 'sat-hubble',
    hex: '#e879f9',
    rgb: [0.91, 0.47, 0.98],
  },
  '25994': {
    name: 'Terra (EOS AM-1)',
    kind: 'Satelit Observasi Bumi (LEO)',
    desc: 'Satelit utama NASA yang memantau iklim, awan, aerosol, kebakaran hutan, dan perubahan permukaan Bumi sejak 1999.',
    wikiTitle: 'Terra (satelit)',
    nasaQuery: 'NASA Terra satellite Earth',
  },
  '27424': {
    name: 'Aqua (EOS PM-1)',
    kind: 'Satelit Siklus Air & Iklim (LEO)',
    desc: 'Satelit NASA yang mengukur uap air, curah hujan, suhu laut, es kutub, dan awan di seluruh planet.',
    wikiTitle: 'Aqua (satelit)',
    nasaQuery: 'NASA Aqua satellite Earth',
  },
  '33591': {
    name: 'NOAA-19',
    kind: 'Satelit Cuaca Orbit Kutub (LEO)',
    desc: 'Satelit cuaca orbit kutub NOAA yang mengamati pola badai, suhu atmosfer, dan radiasi Bumi untuk prakiraan cuaca global.',
    wikiTitle: 'NOAA-19',
    nasaQuery: 'NOAA-19 weather satellite',
  },
  '43013': {
    name: 'NOAA-20 (JPSS-1)',
    kind: 'Satelit Cuaca Generasi Baru (LEO)',
    desc: 'Satelit penginderaan jauh NOAA/NASA yang membantu memprediksi cuaca ekstrem hingga 7 hari ke depan.',
    wikiTitle: 'NOAA-20',
    nasaQuery: 'NOAA-20 JPSS satellite',
  },
  '39084': {
    name: 'Landsat 8',
    kind: 'Satelit Pemetaan Bumi (LEO)',
    desc: 'Misi NASA & USGS yang memotret seluruh daratan Bumi setiap 16 hari untuk memantau pertanian, hutan, dan kota.',
    wikiTitle: 'Landsat 8',
    nasaQuery: 'Landsat 8 satellite USGS NASA',
  },
  '49260': {
    name: 'Landsat 9',
    kind: 'Satelit Pemetaan Bumi (LEO)',
    desc: 'Melanjutkan program pemantauan permukaan Bumi Landsat selama lebih dari 50 tahun dengan sensor optik dan termal presisi tinggi.',
    wikiTitle: 'Landsat 9',
    nasaQuery: 'Landsat 9 satellite NASA',
  },
  '40697': {
    name: 'Sentinel-2A',
    kind: 'Satelit Copernicus (LEO)',
    desc: 'Satelit pemetaan multispektral ESA untuk memantau vegetasi, wilayah pesisir, dan bencana alam.',
    wikiTitle: 'Sentinel-2',
    nasaQuery: 'Sentinel-2 satellite ESA',
  },
  '41866': {
    name: 'GOES-16 (GOES-East)',
    kind: 'Satelit Cuaca Geostasioner (GEO)',
    desc: 'Memantau badai tropis, petir, dan aktivitas Matahari secara terus-menerus di belahan Amerika dari orbit 35.786 km.',
    wikiTitle: 'GOES-16',
    nasaQuery: 'GOES-16 weather satellite NOAA',
  },
  '51850': {
    name: 'GOES-18 (GOES-West)',
    kind: 'Satelit Cuaca Geostasioner (GEO)',
    desc: 'Satelit cuaca geostasioner NOAA yang mengawasi Samudra Pasifik dan pantai barat Amerika.',
    wikiTitle: 'GOES-18',
    nasaQuery: 'GOES-18 satellite NOAA',
  },
  '43873': {
    name: 'GPS III SV01 (Vespucci)',
    kind: 'Satelit Navigasi Global (MEO)',
    desc: 'Satelit GPS generasi ketiga dengan sinyal lebih akurat dan tahan gangguan untuk navigasi pesawat, kapal, dan ponsel.',
    wikiTitle: 'Global Positioning System',
    nasaQuery: 'GPS III satellite constellation',
  },
}

const PIN_ORDER = ['25544', '48274', '20580'] as const

export interface MoonSite {
  n: string
  y?: number
  lat: number
  lon: number
  who: string
  kind: 'crew' | 'robot' | 'next'
  d: string
}

export const MOON_SITES: MoonSite[] = [
  { n: 'Luna 9', y: 1966, lat: 7.08, lon: -64.37, who: 'Uni Soviet', kind: 'robot', d: 'Pendaratan lunak pertama di Bulan dan foto pertama dari permukaannya.' },
  { n: 'Surveyor 1', y: 1966, lat: -2.47, lon: -43.34, who: 'AS', kind: 'robot', d: 'Pendaratan lunak AS pertama; membuktikan permukaan Bulan dapat menopang pendarat.' },
  { n: 'Apollo 11', y: 1969, lat: 0.674, lon: 23.473, who: 'AS', kind: 'crew', d: 'Armstrong dan Aldrin: manusia pertama di Bulan (Laut Ketenangan), 20 Juli 1969.' },
  { n: 'Apollo 12', y: 1969, lat: -3.012, lon: -23.422, who: 'AS', kind: 'crew', d: 'Pendaratan presisi di dekat wahana Surveyor 3.' },
  { n: 'Luna 16', y: 1970, lat: -0.513, lon: 56.364, who: 'Uni Soviet', kind: 'robot', d: 'Pengambilan sampel Bulan robotik pertama.' },
  { n: 'Luna 17 / Lunokhod 1', y: 1970, lat: 38.24, lon: -35.0, who: 'Uni Soviet', kind: 'robot', d: 'Penjelajah beroda kendali jarak jauh pertama di dunia lain.' },
  { n: 'Apollo 14', y: 1971, lat: -3.645, lon: -17.471, who: 'AS', kind: 'crew', d: 'Alan Shepard memukul bola golf di permukaan Bulan.' },
  { n: 'Apollo 15', y: 1971, lat: 26.132, lon: 3.634, who: 'AS', kind: 'crew', d: 'Penggunaan perdana kendaraan Lunar Roving Vehicle.' },
  { n: 'Apollo 16', y: 1972, lat: -8.973, lon: 15.5, who: 'AS', kind: 'crew', d: 'Satu-satunya pendaratan Apollo di dataran tinggi Bulan.' },
  { n: 'Apollo 17', y: 1972, lat: 20.191, lon: 30.772, who: 'AS', kind: 'crew', d: 'Manusia terakhir yang berjalan di Bulan sejauh ini, termasuk geolog Harrison Schmitt.' },
  { n: 'Luna 24', y: 1976, lat: 12.71, lon: 62.21, who: 'Uni Soviet', kind: 'robot', d: 'Misi Bulan Soviet terakhir; membawa pulang 170 g tanah Bulan.' },
  { n: 'Chang’e 3 / Yutu', y: 2013, lat: 44.12, lon: -19.51, who: 'Tiongkok', kind: 'robot', d: 'Pendaratan lunak pertama di Bulan sejak 1976.' },
  { n: 'Chang’e 4 / Yutu-2', y: 2019, lat: -45.44, lon: 177.6, who: 'Tiongkok', kind: 'robot', d: 'Pendaratan pertama di sisi jauh Bulan.' },
  { n: 'Chang’e 5', y: 2020, lat: 43.06, lon: -51.92, who: 'Tiongkok', kind: 'robot', d: 'Membawa pulang 1,7 kg batuan Bulan muda ke Bumi.' },
  { n: 'Chandrayaan-3', y: 2023, lat: -69.37, lon: 32.32, who: 'India', kind: 'robot', d: 'Pendaratan lunak pertama India, terdekat dengan kutub selatan Bulan saat itu.' },
  { n: 'SLIM', y: 2024, lat: -13.32, lon: 25.25, who: 'Jepang', kind: 'robot', d: '“Penembak jitu Bulan”: mendarat dalam radius ±10 m dari target meski terbalik.' },
  { n: 'IM-1 Odysseus', y: 2024, lat: -80.13, lon: 1.44, who: 'AS (Intuitive Machines)', kind: 'robot', d: 'Pendarat komersial pertama yang mencapai permukaan Bulan.' },
  { n: 'Chang’e 6', y: 2024, lat: -41.64, lon: -153.99, who: 'Tiongkok', kind: 'robot', d: 'Sampel pertama yang pernah dibawa pulang dari sisi jauh Bulan.' },
  { n: 'Blue Ghost Mission 1', y: 2025, lat: 18.56, lon: 61.81, who: 'AS (Firefly)', kind: 'robot', d: 'Pendaratan komersial pertama yang mendarat tegak sempurna di Mare Crisium.' },
  { n: 'IM-2 Athena', y: 2025, lat: -84.8, lon: 29.2, who: 'AS (Intuitive Machines)', kind: 'robot', d: 'Mencapai kawasan kutub selatan namun mendarat miring.' },
  { n: 'Chang’e 7 (target)', lat: -88.8, lon: 123.4, who: 'Tiongkok', kind: 'next', d: 'Pengorbit, pendarat, rover, dan pelompat untuk mencari es air di Kawah Shackleton (target 2027).' },
  { n: 'Blue Moon MK1 “Endurance” (target)', lat: -89.4, lon: -130, who: 'AS (Blue Origin / NASA)', kind: 'next', d: 'Pendarat kargo nirawak menuju kutub selatan Bulan.' },
]

export interface LaunchItem {
  rocket: string
  mission: string
  net: string
  status: string
  provider: string
  pad: string
  lat: number
  lon: number
  site: string
  cc: string
  orbit: string
  desc: string
}

export interface LaunchPadGroup {
  id: string
  site: string
  short: string
  cc: string
  pad: string
  lat: number
  lon: number
  launches: LaunchItem[]
}

export interface IssCrewMember {
  name: string
  agency: string
  role: string
  nationality: string
  photo: { url: string } | null
}

export interface IssCrewPayload {
  expedition: string
  people: IssCrewMember[]
}

export interface SatSnapshot {
  norad: string
  cls: SatClass
  title: string
  short: string
  kind: string
  desc: string
  hex: string
  altKm: number
  speedKms: number
  speedKmh: number
  periodMin: number
  incDeg: number
  perigeeKm: number
  apogeeKm: number
  ecc: number
  wikiTitle: string
  nasaQuery: string
  isIss: boolean
}

interface SatEl {
  norad: string
  cls: SatClass
  a: number
  e: number
  inc: number
  raan: number
  argp: number
  m0: number
  nDay: number
  epochT: number
}

function parseTleEpoch(l1: string): number {
  const yy = Number(l1.slice(18, 20))
  const doy = Number(l1.slice(20, 32))
  const year = yy < 57 ? 2000 + yy : 1900 + yy
  const ms = Date.UTC(year, 0, 1) + (doy - 1) * 864e5
  return fromUnix(ms / 1000)
}

function parseTlePair(l1: string, l2: string, cls: SatClass): SatEl | null {
  const norad = l1.slice(2, 7).trim()
  const inc = Number(l2.slice(8, 16)) * RAD
  const raan = Number(l2.slice(17, 25)) * RAD
  const e = Number(`0.${l2.slice(26, 33).trim()}`)
  const argp = Number(l2.slice(34, 42)) * RAD
  const m0 = Number(l2.slice(43, 51)) * RAD
  const revPerDay = Number(l2.slice(52, 63))
  if (!Number.isFinite(revPerDay) || revPerDay <= 0 || !Number.isFinite(inc) || !Number.isFinite(e)) return null
  const nSec = (revPerDay * TWO_PI) / 86400
  const a = Math.cbrt(GM / (nSec * nSec))
  if (!Number.isFinite(a) || a < EARTH_R + 120 || a > 200_000) return null
  return { norad, cls, a, e, inc, raan, argp, m0, nDay: revPerDay * TWO_PI, epochT: parseTleEpoch(l1) }
}

/** 2-step Keplerian propagation into Earth equatorial ECI (km). */
// ponytail: two-body Kepler approximation (ignores J2/drag); accurate enough for visual dots & orbits near 'now'.
function propagateEci(s: SatEl, t: number): Vec3 {
  let M = (s.m0 + s.nDay * (t - s.epochT)) % TWO_PI
  if (M < 0) M += TWO_PI
  let E = M + s.e * Math.sin(M)
  E -= (E - s.e * Math.sin(E) - M) / (1 - s.e * Math.cos(E))
  const cosE = Math.cos(E)
  const sinE = Math.sin(E)
  const xp = s.a * (cosE - s.e)
  const yp = s.a * Math.sqrt(Math.max(0, 1 - s.e * s.e)) * sinE

  const cw = Math.cos(s.argp)
  const sw = Math.sin(s.argp)
  const ci = Math.cos(s.inc)
  const si = Math.sin(s.inc)
  const co = Math.cos(s.raan)
  const so = Math.sin(s.raan)

  const x1 = xp * cw - yp * sw
  const y1 = xp * sw + yp * cw
  const y2 = y1 * ci
  const z2 = y1 * si
  return [x1 * co - y2 * so, x1 * so + y2 * co, z2]
}

function eciToEcliptic(eci: Vec3, eq: Axes): Vec3 {
  const [eqX, eqY, eqPole] = eq
  return [
    eci[0] * eqX[0] + eci[1] * eqY[0] + eci[2] * eqPole[0],
    eci[0] * eqX[1] + eci[1] * eqY[1] + eci[2] * eqPole[1],
    eci[0] * eqX[2] + eci[1] * eqY[2] + eci[2] * eqPole[2],
  ]
}

/** Body-fixed lat/lon (degrees) -> ecliptic offset vector (km). */
function surfaceOffset(axes: Axes, radiusKm: number, latDeg: number, lonDeg: number): Vec3 {
  const lat = latDeg * RAD
  const lon = lonDeg * RAD
  const bx = Math.cos(lat) * Math.cos(lon) * radiusKm
  const by = Math.cos(lat) * Math.sin(lon) * radiusKm
  const bz = Math.sin(lat) * radiusKm
  return [
    bx * axes[0][0] + by * axes[1][0] + bz * axes[2][0],
    bx * axes[0][1] + by * axes[1][1] + bz * axes[2][1],
    bx * axes[0][2] + by * axes[1][2] + bz * axes[2][2],
  ]
}

function isOccludedBySphere(pos: Vec3, center: Vec3, r: number, eye: Vec3): boolean {
  const toPos = sub(eye, pos)
  const dist = length(toPos)
  if (dist <= 1e-6) return false
  const toCenter = sub(center, pos)
  const along = dot(toCenter, toPos) / dist
  if (along <= 0 || along >= dist) return false
  const f = along / dist
  return length(sub(toCenter, [toPos[0] * f, toPos[1] * f, toPos[2] * f])) < r
}

function shortSiteName(site: string): string {
  const head = site.split(',')[0].trim()
  return head.length > 22 ? head.replace(/\s+(Space|Cosmodrome|Launch|Center|Centre|Station).*$/i, '').slice(0, 22).trim() || head.slice(0, 22) : head
}

function overlaps(boxes: [number, number, number, number][], x: number, y: number, w = 88, h = 22): boolean {
  const l = x - 8
  const r = x + w
  const t = y - h / 2
  const b = y + h / 2
  for (const [bl, br, bt, bb] of boxes) {
    if (l < br && r > bl && t < bb && b > bt) return true
  }
  boxes.push([l, r, t, b])
  return false
}

let issCrewPromise: Promise<IssCrewPayload | null> | null = null
export function fetchIssCrew(): Promise<IssCrewPayload | null> {
  if (!issCrewPromise) {
    issCrewPromise = fetch('./api/iss')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { crew?: IssCrewPayload | null }) => (d.crew?.people?.length ? d.crew : null))
      .catch(() => {
        issCrewPromise = null
        return null
      })
  }
  return issCrewPromise
}

export interface EarthSatsCallbacks {
  onSelectSat: (norad: string) => void
  onSelectMoonSite: (name: string) => void
  onSelectPad: (id: string) => void
}

/**
 * Interactive space objects rendered directly inside Tata Surya:
 * - 2,400 color-coded Earth satellites (1 GPU draw call) with screen-space hit-test & live 3D orbit ring
 * - Pinned clickable landmarks (ISS Live, Tiangong, Hubble)
 * - Active rocket launch pad pins on 3D Earth
 * - Historical & upcoming landing site pins on 3D Moon
 */
export class EarthSats {
  enabled = true
  showPads = true
  showMoonSites = true
  selectedNorad: string | null = null
  hoveredNorad: string | null = null
  selectedMoonSite: string | null = null
  selectedPad: string | null = null

  private readonly dots = new Dots(MAX_SATS)
  private readonly orbitLine = new PathLine('#38d9ff')
  private readonly orbitPts = new Float64Array((ORBIT_SEGMENTS + 1) * 3)
  private readonly orbitDays = new Float64Array(ORBIT_SEGMENTS + 1)
  private readonly screenXY = new Float32Array(MAX_SATS * 2)
  private readonly screenVis = new Uint8Array(MAX_SATS)

  private readonly landmarkPins = new Map<string, { btn: HTMLButtonElement; alt: HTMLElement }>()
  private readonly focusPin: HTMLDivElement
  private readonly focusText: HTMLElement
  private readonly moonPins: { site: MoonSite; btn: HTMLButtonElement; label: HTMLElement }[] = []
  private readonly padPinLayer: HTMLDivElement
  private readonly padPins = new Map<string, { pad: LaunchPadGroup; btn: HTMLButtonElement }>()

  private sats: SatEl[] = []
  private satByNorad = new Map<string, SatEl>()
  private satIdxByNorad = new Map<string, number>()
  private pads: LaunchPadGroup[] = []
  private padById = new Map<string, LaunchPadGroup>()

  private loadState: 'idle' | 'loading' | 'ready' | 'error' = 'idle'
  private padLoadState: 'idle' | 'loading' | 'ready' | 'error' = 'idle'
  private alpha = 0

  constructor(scene: SolarScene, labelsEl: HTMLElement, cb: EarthSatsCallbacks) {
    scene.add(this.dots)
    scene.add(this.orbitLine)
    this.orbitLine.mesh.visible = false

    // Pinned clickable landmarks (ISS Live, Tiangong, Hubble)
    for (const norad of PIN_ORDER) {
      const meta = NOTABLE_SATS[norad]
      const btn = document.createElement('button')
      btn.id = norad === '25544' ? 'iss-live-pin' : `sat-pin-${norad}`
      btn.type = 'button'
      btn.className = `space-pin ${meta.pinCls ?? ''}`
      btn.hidden = true
      const dotEl = document.createElement('i')
      dotEl.className = 'pin-dot'
      const nameEl = document.createElement('span')
      nameEl.textContent = meta.pinLabel ?? meta.name
      const altEl = document.createElement('small')
      altEl.textContent = ''
      btn.append(dotEl, nameEl, altEl)
      btn.addEventListener('click', (e) => {
        e.stopPropagation()
        cb.onSelectSat(norad)
      })
      labelsEl.append(btn)
      this.landmarkPins.set(norad, { btn, alt: altEl })
    }

    // Focus/hover reticle for any of the 2,400 satellite dots
    const fp = document.createElement('div')
    fp.id = 'sat-focus-pin'
    fp.hidden = true
    const ring = document.createElement('i')
    ring.className = 'sf-ring'
    const ftext = document.createElement('span')
    fp.append(ring, ftext)
    labelsEl.append(fp)
    this.focusPin = fp
    this.focusText = ftext

    // Launch pad layer on Earth
    const padLayer = document.createElement('div')
    padLayer.className = 'pad-pin-layer'
    labelsEl.append(padLayer)
    this.padPinLayer = padLayer
    this.onSelectPad = cb.onSelectPad

    // Moon landing site pins
    for (const site of MOON_SITES) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `space-pin moon-site ${site.kind}`
      btn.hidden = true
      btn.title = `${site.n}${site.y ? ` (${site.y})` : ''} — ${site.who}`
      const dotEl = document.createElement('i')
      dotEl.className = 'pin-dot'
      const lbl = document.createElement('span')
      lbl.textContent = site.n
      btn.append(dotEl, lbl)
      btn.addEventListener('click', (e) => {
        e.stopPropagation()
        cb.onSelectMoonSite(site.n)
      })
      labelsEl.append(btn)
      this.moonPins.push({ site, btn, label: lbl })
    }
  }

  private readonly onSelectPad: (id: string) => void

  get loadedCount() {
    return this.sats.length
  }

  moonSiteByName(name: string): MoonSite | undefined {
    return MOON_SITES.find((s) => s.n === name)
  }

  launchPadById(id: string): LaunchPadGroup | undefined {
    return this.padById.get(id)
  }

  satSnapshot(norad: string, t: number): SatSnapshot | null {
    const el = this.satByNorad.get(norad)
    if (!el) return null
    const pos = propagateEci(el, t)
    const r = length(pos)
    const altKm = Math.max(0, r - EARTH_R)
    const speedKms = Math.sqrt(Math.max(0, GM * (2 / r - 1 / el.a)))
    const periodMin = (TWO_PI / el.nDay) * 1440
    const perigeeKm = Math.max(0, el.a * (1 - el.e) - EARTH_R)
    const apogeeKm = Math.max(0, el.a * (1 + el.e) - EARTH_R)
    const notable = NOTABLE_SATS[norad]
    const clsInfo = ORBIT_CLASS_INFO[el.cls]
    return {
      norad,
      cls: el.cls,
      title: notable ? notable.name : `Satelit ${clsInfo.short} #${norad}`,
      short: notable?.pinLabel ?? `${clsInfo.short} #${norad}`,
      kind: notable ? notable.kind : clsInfo.label,
      desc: notable ? notable.desc : clsInfo.desc,
      hex: notable?.hex ?? clsInfo.hex,
      altKm,
      speedKms,
      speedKmh: speedKms * 3600,
      periodMin,
      incDeg: el.inc / RAD,
      perigeeKm,
      apogeeKm,
      ecc: el.e,
      wikiTitle: notable?.wikiTitle ?? (el.cls === 'S' ? 'Starlink' : el.cls === 'M' ? 'Global Positioning System' : el.cls === 'G' ? 'Orbit geostasioner' : 'Satelit buatan'),
      nasaQuery: notable?.nasaQuery ?? (el.cls === 'S' ? 'SpaceX Starlink satellite orbit' : el.cls === 'M' ? 'GPS navigation satellite orbit' : el.cls === 'G' ? 'geostationary weather satellite GOES' : 'Earth observation satellite orbit'),
      isIss: norad === '25544',
    }
  }

  hide() {
    this.alpha = 0
    this.dots.light = 0
    this.orbitLine.mesh.visible = false
    this.focusPin.hidden = true
    for (const p of this.landmarkPins.values()) p.btn.hidden = true
    for (const p of this.padPins.values()) p.btn.hidden = true
    for (const m of this.moonPins) m.btn.hidden = true
  }

  private async load() {
    if (this.loadState !== 'idle') return
    this.loadState = 'loading'
    try {
      let res = await fetch('./api/tle')
      if (!res.ok) res = await fetch('./space-atlas/data/tle.json')
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as { tle?: string; cls?: string }
      if (!data.tle || !data.cls) throw new Error('bad tle payload')
      const lines = data.tle.split(/\r?\n/)
      const total = Math.min(data.cls.length, Math.floor(lines.length / 2))
      const must: SatEl[] = []
      const byClass: Record<SatClass, SatEl[]> = { G: [], M: [], L: [], S: [], O: [] }
      for (let i = 0; i < total; i++) {
        const l1 = lines[i * 2]
        const l2 = lines[i * 2 + 1]
        if (!l1?.startsWith('1 ') || !l2?.startsWith('2 ')) continue
        const rawCls = data.cls[i]
        const cls: SatClass = rawCls === 'S' || rawCls === 'L' || rawCls === 'M' || rawCls === 'G' || rawCls === 'O' ? rawCls : 'O'
        const el = parseTlePair(l1, l2, cls)
        if (!el) continue
        if (el.norad in NOTABLE_SATS) {
          must.push(el)
        } else {
          byClass[cls].push(el)
        }
      }
      // Stratified pick across orbital shells so LEO, MEO/GPS, and the GEO ring are all represented.
      const picked: SatEl[] = [...must]
      const quotas: [SatClass, number][] = [['G', 350], ['M', 220], ['L', 650], ['S', 1000], ['O', 200]]
      for (const [cls, q] of quotas) {
        const arr = byClass[cls]
        if (!arr.length || picked.length >= MAX_SATS) continue
        const step = Math.max(1, arr.length / q)
        for (let x = 0; x < arr.length && picked.length < MAX_SATS; x += step) {
          picked.push(arr[Math.floor(x)])
        }
      }
      this.sats = picked
      this.satByNorad.clear()
      this.satIdxByNorad.clear()
      const colors = this.dots.colors
      for (let i = 0; i < picked.length; i++) {
        const s = picked[i]
        this.satByNorad.set(s.norad, s)
        this.satIdxByNorad.set(s.norad, i)
        const rgb = NOTABLE_SATS[s.norad]?.rgb ?? ORBIT_CLASS_INFO[s.cls].rgb
        colors[i * 3] = rgb[0]
        colors[i * 3 + 1] = rgb[1]
        colors[i * 3 + 2] = rgb[2]
      }
      this.dots.paint()
      this.loadState = 'ready'
    } catch {
      this.loadState = 'error'
    }
  }

  private async loadPads() {
    if (this.padLoadState !== 'idle') return
    this.padLoadState = 'loading'
    try {
      const res = await fetch('./api/launches')
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as { up?: LaunchItem[] }
      const up = (data.up ?? []).filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lon))
      const groups = new Map<string, LaunchPadGroup>()
      for (const l of up) {
        const key = `${Math.round(l.lat * 10)},${Math.round(l.lon * 10)}`
        let g = groups.get(key)
        if (!g) {
          g = { id: key, site: l.site || l.pad || 'Landasan Peluncuran', short: shortSiteName(l.site || l.pad || 'Pad'), cc: l.cc || '', pad: l.pad || '', lat: l.lat, lon: l.lon, launches: [] }
          groups.set(key, g)
        }
        g.launches.push(l)
      }
      const list = [...groups.values()]
        .map((g) => ({ ...g, launches: g.launches.sort((a, b) => Date.parse(a.net) - Date.parse(b.net)) }))
        .sort((a, b) => (Date.parse(a.launches[0]?.net ?? '') || Infinity) - (Date.parse(b.launches[0]?.net ?? '') || Infinity))
        .slice(0, 12)
      this.pads = list
      this.padById.clear()
      this.padPinLayer.replaceChildren()
      this.padPins.clear()
      for (const pad of list) {
        this.padById.set(pad.id, pad)
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'space-pin launch-pad'
        btn.hidden = true
        btn.title = `${pad.site} (${pad.launches.length} jadwal)`
        const dotEl = document.createElement('i')
        dotEl.className = 'pin-dot'
        const nameEl = document.createElement('span')
        nameEl.textContent = pad.short
        const cntEl = document.createElement('small')
        cntEl.textContent = String(pad.launches.length)
        btn.append(dotEl, nameEl, cntEl)
        btn.addEventListener('click', (e) => {
          e.stopPropagation()
          this.onSelectPad(pad.id)
        })
        this.padPinLayer.append(btn)
        this.padPins.set(pad.id, { pad, btn })
      }
      this.padLoadState = 'ready'
    } catch {
      this.padLoadState = 'error'
    }
  }

  /** Screen-space nearest visible satellite dot within `radiusPx`. */
  // ponytail: linear scan over <=2400 dots (<0.05ms); add spatial grid only if count > 20k
  hitTest(x: number, y: number, radiusPx: number): string | null {
    if (this.alpha < 0.08 || !this.sats.length) return null
    let best: string | null = null
    let bestScore = radiusPx
    const n = this.sats.length
    for (let i = 0; i < n; i++) {
      if (!this.screenVis[i]) continue
      const d = Math.hypot(this.screenXY[i * 2] - x, this.screenXY[i * 2 + 1] - y)
      if (d > radiusPx) continue
      const norad = this.sats[i].norad
      const score = norad in NOTABLE_SATS ? d - 2.5 : d
      if (score < bestScore) {
        bestScore = score
        best = norad
      }
    }
    return best
  }

  draw(
    t: number,
    nowDays: number,
    rateSec: number,
    earthView: Vec3,
    eye: Vec3,
    earthPos: Vec3,
    moonView: Vec3,
    moonPos: Vec3,
    center: { x: number; y: number },
    pxPerKm: number,
    f: Frame,
    show: boolean,
    fade: number,
  ) {
    const earthW = 1 + earthView[2] * f.k
    const earthPx = earthW > 1e-6 ? (radiusOf('earth') * pxPerKm) / earthW : 0
    const nearEarth = f.height < MAX_VIEW_KM && earthW > 1e-6 && earthPx > 14
    const nearNow = Math.abs(t - nowDays) <= MAX_DAYS_FROM_NOW && Math.abs(rateSec) <= MAX_RATE
    const wanted = this.enabled && show && nearEarth && nearNow

    if (wanted && this.loadState === 'idle') void this.load()

    const targetAlpha = wanted && this.loadState === 'ready' ? 0.9 : 0
    this.alpha += (targetAlpha - this.alpha) * fade
    const { basis } = f
    const placedBoxes: [number, number, number, number][] = []

    if (this.alpha < 0.01) {
      this.dots.light = 0
      this.orbitLine.mesh.visible = false
      this.focusPin.hidden = true
      for (const p of this.landmarkPins.values()) p.btn.hidden = true
    } else {
      const eq = equatorOf(t)
      const places = this.dots.places
      const n = this.sats.length
      const pinOffsets = new Map<string, Vec3>()

      for (let i = 0; i < n; i++) {
        const sat = this.sats[i]
        const offset = eciToEcliptic(propagateEci(sat, t), eq)
        const v = toView(offset, [0, 0, 0], basis)
        const vx = earthView[0] + v[0]
        const vy = earthView[1] + v[1]
        const vz = earthView[2] + v[2]
        places[i * 3] = vx
        places[i * 3 + 1] = vy
        places[i * 3 + 2] = vz

        const iw = 1 + vz * f.k
        let vis = 0
        if (iw > 1e-6) {
          const sx = center.x + (vx * pxPerKm) / iw
          const sy = center.y - (vy * pxPerKm) / iw
          if (sx >= -12 && sx <= innerWidth + 12 && sy >= -12 && sy <= innerHeight + 12) {
            const world: Vec3 = [earthPos[0] + offset[0], earthPos[1] + offset[1], earthPos[2] + offset[2]]
            if (!isOccludedBySphere(world, earthPos, EARTH_R, eye)) {
              vis = 1
              this.screenXY[i * 2] = sx
              this.screenXY[i * 2 + 1] = sy
            }
          }
        }
        this.screenVis[i] = vis
        if (this.landmarkPins.has(sat.norad)) pinOffsets.set(sat.norad, offset)
      }
      this.dots.count = n
      this.dots.light = this.alpha

      // Position clickable landmark pins (ISS Live, Tiangong, Hubble)
      const opacity = String(Math.min(1, this.alpha / 0.85))
      for (const norad of PIN_ORDER) {
        const pin = this.landmarkPins.get(norad)!
        const idx = this.satIdxByNorad.get(norad)
        const offset = pinOffsets.get(norad)
        if (idx === undefined || !offset || !this.screenVis[idx]) {
          pin.btn.hidden = true
          continue
        }
        const sx = this.screenXY[idx * 2]
        const sy = this.screenXY[idx * 2 + 1]
        const isSel = this.selectedNorad === norad
        // ISS always shows; secondary stations hide if directly colliding with an already placed pin (unless selected).
        if (!isSel && norad !== '25544' && overlaps(placedBoxes, sx, sy, 108, 26)) {
          pin.btn.hidden = true
          continue
        }
        if (norad === '25544' || isSel) overlaps(placedBoxes, sx, sy, 126, 26)
        pin.alt.textContent = `${Math.round(length(offset) - EARTH_R).toLocaleString('id-ID')} km`
        pin.btn.hidden = false
        pin.btn.classList.toggle('active', isSel)
        pin.btn.style.opacity = opacity
        pin.btn.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`
      }

      // Hover / selected reticle for any of the 2,400 dots (excluding pinned landmarks)
      const focusId = this.selectedNorad ?? this.hoveredNorad
      const focusIdx = focusId && !this.landmarkPins.has(focusId) ? this.satIdxByNorad.get(focusId) : undefined
      if (focusId && focusIdx !== undefined && this.screenVis[focusIdx]) {
        const sat = this.sats[focusIdx]
        const sx = this.screenXY[focusIdx * 2]
        const sy = this.screenXY[focusIdx * 2 + 1]
        const altKm = Math.round(length(propagateEci(sat, t)) - EARTH_R)
        const notable = NOTABLE_SATS[focusId]
        const lbl = notable ? notable.name : `${ORBIT_CLASS_INFO[sat.cls].short} #${focusId}`
        this.focusText.textContent = `${lbl} · ${altKm.toLocaleString('id-ID')} km`
        this.focusPin.hidden = false
        this.focusPin.classList.toggle('selected', focusId === this.selectedNorad)
        this.focusPin.style.setProperty('--sat-c', notable?.hex ?? ORBIT_CLASS_INFO[sat.cls].hex)
        this.focusPin.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`
      } else {
        this.focusPin.hidden = true
      }

      // Live 3D orbital ring for the selected satellite
      const selSat = this.selectedNorad ? this.satByNorad.get(this.selectedNorad) : undefined
      if (selSat) {
        const periodDays = TWO_PI / selSat.nDay
        for (let i = 0; i <= ORBIT_SEGMENTS; i++) {
          const dt = i === ORBIT_SEGMENTS ? 0 : (i / ORBIT_SEGMENTS) * periodDays
          const off = eciToEcliptic(propagateEci(selSat, t + dt), eq)
          this.orbitPts[i * 3] = off[0]
          this.orbitPts[i * 3 + 1] = off[1]
          this.orbitPts[i * 3 + 2] = off[2]
          this.orbitDays[i] = 0
        }
        this.orbitLine.mesh.visible = true
        this.orbitLine.set({ points: this.orbitPts, days: this.orbitDays, count: ORBIT_SEGMENTS + 1, center: earthPos, back: 1 }, Math.min(1, this.alpha / 0.85), 1, true, f)
      } else {
        this.orbitLine.mesh.visible = false
      }
    }

    // Active rocket launch pads on 3D Earth surface
    const showPadNow = this.showPads && show && nearEarth && earthPx > 95 && f.height < 65_000
    if (showPadNow && this.padLoadState === 'idle') void this.loadPads()
    if (!showPadNow || this.padLoadState !== 'ready') {
      for (const p of this.padPins.values()) p.btn.hidden = true
    } else {
      const eAxes = bodyAxes('earth', t)
      for (const pad of this.pads) {
        const entry = this.padPins.get(pad.id)
        if (!entry) continue
        const off = surfaceOffset(eAxes, EARTH_R, pad.lat, pad.lon)
        const world: Vec3 = [earthPos[0] + off[0], earthPos[1] + off[1], earthPos[2] + off[2]]
        const isSel = this.selectedPad === pad.id
        if (dot(off, sub(eye, world)) <= 0) {
          entry.btn.hidden = true
          continue
        }
        const v = toView(off, [0, 0, 0], basis)
        const vx = earthView[0] + v[0]
        const vy = earthView[1] + v[1]
        const vz = earthView[2] + v[2]
        const iw = 1 + vz * f.k
        if (iw <= 1e-6) {
          entry.btn.hidden = true
          continue
        }
        const sx = center.x + (vx * pxPerKm) / iw
        const sy = center.y - (vy * pxPerKm) / iw
        if (sx < -20 || sx > innerWidth + 20 || sy < -20 || sy > innerHeight + 20 || (!isSel && overlaps(placedBoxes, sx, sy, 124, 24))) {
          entry.btn.hidden = true
          continue
        }
        entry.btn.hidden = false
        entry.btn.classList.toggle('active', isSel)
        entry.btn.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`
      }
    }

    // Moon landing site pins on 3D Moon surface
    const moonW = 1 + moonView[2] * f.k
    const moonPx = moonW > 1e-6 ? (MOON_R * pxPerKm) / moonW : 0
    const showMoonNow = this.showMoonSites && show && moonW > 1e-6 && moonPx > 70 && f.height < 35_000
    if (!showMoonNow) {
      for (const m of this.moonPins) m.btn.hidden = true
    } else {
      const mAxes = bodyAxes('moon', t)
      const labelBoxes: [number, number, number, number][] = []
      for (const m of this.moonPins) {
        const off = surfaceOffset(mAxes, MOON_R, m.site.lat, m.site.lon)
        const world: Vec3 = [moonPos[0] + off[0], moonPos[1] + off[1], moonPos[2] + off[2]]
        if (dot(off, sub(eye, world)) <= 0) {
          m.btn.hidden = true
          continue
        }
        const v = toView(off, [0, 0, 0], basis)
        const vx = moonView[0] + v[0]
        const vy = moonView[1] + v[1]
        const vz = moonView[2] + v[2]
        const iw = 1 + vz * f.k
        if (iw <= 1e-6) {
          m.btn.hidden = true
          continue
        }
        const sx = center.x + (vx * pxPerKm) / iw
        const sy = center.y - (vy * pxPerKm) / iw
        if (sx < -20 || sx > innerWidth + 20 || sy < -20 || sy > innerHeight + 20) {
          m.btn.hidden = true
          continue
        }
        const isSel = this.selectedMoonSite === m.site.n
        const wantLbl = isSel || m.site.kind === 'crew' || moonPx > 140
        const showLbl = wantLbl && (isSel || !overlaps(labelBoxes, sx, sy, Math.max(76, m.site.n.length * 6.8 + 18), 20))
        m.btn.hidden = false
        m.btn.classList.toggle('active', isSel)
        m.btn.classList.toggle('dot-only', !showLbl)
        m.btn.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`
      }
    }
  }
}
