import { node } from './ui.ts'
import { mountPhenomenaSection, renderCitySkyAndCalendar, renderDeepSkySection, renderEncyclopediaTab, type FullAstroLib } from './nasa-extra.ts'

interface WikiData {
  lang: string
  title: string
  description: string
  extract: string
  thumbnail: string
  url: string
}

export interface NasaPhoto {
  id: string
  title: string
  date: string
  center: string
  thumb: string
  description: string
}

interface FeedData {
  fetchedAt: string
  apod: {
    title: string
    date: string
    explanation: string
    image: string
    credit: string
    source: string
    isApod: boolean
  } | null
  asteroids: {
    des: string
    date: string
    distAu: number | null
    distKm: number | null
    distLd: number | null
    vRelKms: number | null
    hMag: number | null
    estDiaM: number | null
  }[]
  weather: {
    kp: { value: number; time: string; trend: { time: string; kp: number }[] } | null
    flare: { currentClass: string; maxClass: string; beginTime: string; maxTime: string; satellite: number | null } | null
  } | null
  events: {
    id: string
    title: string
    category: string
    categoryId: string
    date: string
    coords: number[] | null
    link: string
  }[]
  news: {
    id: number
    title: string
    summary: string
    source: string
    url: string
    image: string
    publishedAt: string
  }[]
}

const fmt = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined || !Number.isFinite(n) ? '—' : n.toLocaleString('id-ID', { maximumFractionDigits: digits })

const fmtDate = (iso: string) => {
  const d = new Date(iso.includes(' ') && !iso.includes('T') ? iso.replace(' ', 'T') + 'Z' : iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

const extLink = (href: string, text: string, cls = '') => {
  const a = document.createElement('a')
  a.href = /^https?:\/\//i.test(href) ? href : '#'
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.textContent = text
  if (cls) a.className = cls
  return a
}

let lightbox: HTMLDialogElement | null = null
export function openPhoto(p: NasaPhoto) {
  if (!lightbox) {
    lightbox = document.createElement('dialog')
    lightbox.id = 'nasa-lightbox'
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox?.close() })
    document.body.append(lightbox)
  }
  const closeBtn = node('button', 'nl-close', '×')
  closeBtn.ariaLabel = 'Tutup foto'
  closeBtn.addEventListener('click', () => lightbox?.close())
  const img = document.createElement('img')
  img.src = p.thumb
  img.alt = p.title
  lightbox.replaceChildren(
    node('div', 'nl-card',
      closeBtn,
      img,
      node('div', 'nl-meta',
        node('span', 'nl-tag', `${p.center}${p.date ? ` • ${fmtDate(p.date)}` : ''}`),
        node('h3', '', p.title),
        ...(p.description ? [node('p', '', p.description)] : []),
      ),
    ),
  )
  lightbox.showModal()
}

function kpStatus(kp: number): { label: string; cls: string; desc: string } {
  if (kp >= 8) return { label: 'Badai Ekstrem (G4–G5)', cls: 'bad', desc: 'Potensi gangguan besar satelit, GPS, dan jaringan listrik; aurora terlihat jauh dari kutub.' }
  if (kp >= 6) return { label: 'Badai Geomagnetik (G2–G3)', cls: 'warn', desc: 'Aktivitas geomagnetik tinggi; aurora dapat menjangkau lintang menengah dan sinyal radio terganggu.' }
  if (kp >= 5) return { label: 'Badai Ringan (G1)', cls: 'warn', desc: 'Fluktuasi kecil jaringan listrik dan aurora terang di wilayah kutub.' }
  if (kp >= 4) return { label: 'Aktif / Waspada', cls: 'mid', desc: 'Angin surya cukup kuat mengguncang medan magnet Bumi.' }
  return { label: 'Tenang (Normal)', cls: 'ok', desc: 'Medan magnet Bumi stabil dan aman bagi navigasi satelit serta komunikasi.' }
}

function flareExplain(cls: string): string {
  const c = (cls || '').toUpperCase()[0]
  if (c === 'X') return 'Kelas X (Terkuat): suar raksasa yang dapat memicu pemadaman radio dan badai radiasi.'
  if (c === 'M') return 'Kelas M (Sedang): dapat mengganggu sinyal radio kutub sementara.'
  if (c === 'C') return 'Kelas C (Kecil): aktivitas sedang tanpa dampak berarti di Bumi.'
  if (c === 'B') return 'Kelas B (Rendah): latar belakang normal aktivitas Matahari.'
  return 'Kelas A (Sangat Tenang): aktivitas Matahari minimum.'
}

const CAT_ID: Record<string, string> = {
  wildfires: 'Kebakaran Hutan',
  severeStorms: 'Badai Ekstrem',
  volcanoes: 'Gunung Berapi',
  seaLakeIce: 'Es Laut & Danau',
  earthquakes: 'Gempa Bumi',
  floods: 'Banjir',
  drought: 'Kekeringan',
  dustHaze: 'Debu & Kabut',
  landslides: 'Longsor',
  snow: 'Salju',
  tempExtremes: 'Suhu Ekstrem',
}

/**
 * Menambahkan bagian "Ensiklopedia & Galeri NASA" ke panel detail objek Tata Surya.
 * Mengembalikan fungsi pembatalan request agar klik cepat tidak menimpa data objek baru.
 */
export function enrichPanel(sheetBody: HTMLElement, queryEn: string, titleId: string): () => void {
  const ctrl = new AbortController()
  const fold = document.createElement('details')
  fold.className = 'nasa-enrich'
  fold.open = true
  const summary = node('summary', '', 'Ensiklopedia & Galeri NASA')
  const box = node('div', 'ne-body', node('p', 'ne-muted', 'Memuat penjelasan ensiklopedia & arsip foto NASA…'))
  fold.append(summary, box)

  const anchor = sheetBody.querySelector(':scope > details:has(> .refs), :scope > .report')
  if (anchor) anchor.before(fold)
  else sheetBody.append(fold)

  const url = `./api/nasa?mode=explore&q=${encodeURIComponent(queryEn)}&idTitle=${encodeURIComponent(titleId)}`
  fetch(url, { signal: ctrl.signal })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((data: { wiki: WikiData | null; photos: NasaPhoto[] }) => {
      if (ctrl.signal.aborted) return
      const parts: Node[] = []
      if (data.wiki) {
        const w = data.wiki
        const header = node('div', 'ne-wiki-head')
        if (w.thumbnail) {
          const im = document.createElement('img')
          im.src = w.thumbnail
          im.alt = w.title
          im.loading = 'lazy'
          header.append(im)
        }
        const meta = node('div', '',
          node('strong', '', w.title),
          ...(w.description ? [node('small', '', w.description)] : []),
        )
        header.append(meta)
        parts.push(
          node('div', 'ne-wiki',
            header,
            node('p', '', w.extract),
            extLink(w.url, w.lang === 'id' ? 'Baca lengkap di Wikipedia Indonesia ↗' : 'Baca artikel sumber (EN) ↗', 'ne-link'),
          ),
        )
      }
      if (data.photos?.length) {
        const grid = node('div', 'nasa-thumbs')
        for (const p of data.photos) {
          const card = document.createElement('button')
          card.type = 'button'
          card.className = 'nasa-thumb'
          card.title = p.title
          const img = document.createElement('img')
          img.src = p.thumb
          img.alt = p.title
          img.loading = 'lazy'
          card.append(img, node('span', '', p.title))
          card.addEventListener('click', () => openPhoto(p))
          grid.append(card)
        }
        parts.push(node('div', 'ne-photos', node('small', 'ne-sub', 'Arsip Foto Resmi NASA (klik untuk memperbesar)'), grid))
      }
      if (!parts.length) {
        parts.push(node('p', 'ne-muted', 'Belum ada artikel tambahan atau foto NASA untuk objek ini.'))
      }
      box.replaceChildren(...parts)
    })
    .catch(() => {
      if (ctrl.signal.aborted) return
      box.replaceChildren(node('p', 'ne-muted', 'Data Wikipedia & NASA sedang tidak dapat dijangkau. Coba beberapa saat lagi.'))
    })

  return () => ctrl.abort()
}

let hubMounted = false
export function mountNasaHub(container: HTMLElement) {
  if (hubMounted) return
  hubMounted = true

  const statusEl = node('span', 'nh-status', 'Memuat data langsung dari NASA, JPL, NOAA…')
  const refreshBtn = node('button', 'nh-btn', 'Muat ulang')
  const header = node('header', 'nh-head',
    node('div', '',
      node('span', 'nh-eyebrow', 'OBSERVATORIUM DATA TERBUKA · NASA / NOAA / JPL'),
      node('h1', '', 'Pusat Eksplorasi NASA & Cuaca Antariksa'),
      node('p', '', 'Pantau foto astronomi resmi NASA, aktivitas Matahari & aurora, asteroid yang melintas dekat Bumi, fenomena alam dari satelit, serta berita antariksa terkini.'),
    ),
    node('div', 'nh-head-act', statusEl, refreshBtn),
  )

  const apodSlot = node('section', 'nh-card nh-apod', node('p', 'nh-muted', 'Memuat foto pilihan NASA…'))
  const weatherSlot = node('section', 'nh-card nh-weather', node('p', 'nh-muted', 'Memuat cuaca antariksa NOAA…'))
  const asteroidSlot = node('section', 'nh-card nh-asteroids', node('p', 'nh-muted', 'Memuat lintasan asteroid JPL…'))

  const searchInput = document.createElement('input')
  searchInput.type = 'search'
  searchInput.placeholder = 'Cari foto NASA (mis. Saturn, Nebula, Apollo 11, Mars Rover)…'
  searchInput.ariaLabel = 'Cari arsip foto NASA'
  const searchBtn = node('button', 'nh-btn primary', 'Cari Foto')
  const galleryGrid = node('div', 'nh-gallery', node('p', 'nh-muted', 'Pilih topik atau ketik kata kunci untuk menjelajahi arsip foto resmi NASA.'))
  const chips = ['Nebula', 'Saturn', 'Mars Rover', 'Apollo 11', 'James Webb', 'Black Hole', 'Earth from Space', 'Solar Flare']
  const chipRow = node('div', 'nh-chips', ...chips.map((q) => {
    const b = node('button', 'nh-chip', q)
    b.type = 'button'
    b.addEventListener('click', () => {
      searchInput.value = q
      runPhotoSearch(q)
    })
    return b
  }))
  const searchForm = document.createElement('form')
  searchForm.className = 'nh-search'
  searchForm.append(searchInput, searchBtn)
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault()
    const q = searchInput.value.trim()
    if (q) runPhotoSearch(q)
  })
  const gallerySlot = node('section', 'nh-card nh-gallery-card',
    node('div', 'nh-sec-head',
      node('div', '',
        node('h2', '', 'Jelajahi Arsip Foto Resmi NASA'),
        node('p', '', 'Semua foto berasal langsung dari NASA Image & Video Library (tanpa kunci API, gratis untuk belajar).'),
      ),
    ),
    searchForm,
    chipRow,
    galleryGrid,
  )

  const eventsSlot = node('section', 'nh-card', node('p', 'nh-muted', 'Memuat pantauan satelit NASA EONET…'))
  const newsSlot = node('section', 'nh-card', node('p', 'nh-muted', 'Memuat berita antariksa terkini…'))

  const phenomenaFeedSlot = node('div', 'nh-pane')
  const phenomenaMediaSlot = node('div', 'nh-pane')
  const phenomenaCometSlot = node('div', 'nh-pane')
  const feedPane = node('div', 'nh-pane',
    node('div', 'nh-grid-top', apodSlot, weatherSlot),
    phenomenaFeedSlot,
    asteroidSlot,
  )
  const mediaPane = node('div', 'nh-pane',
    phenomenaMediaSlot,
    gallerySlot,
    node('div', 'nh-grid-bottom', eventsSlot, newsSlot),
  )
  mediaPane.hidden = true
  const reloadPhenomena = mountPhenomenaSection({ feed: phenomenaFeedSlot, media: phenomenaMediaSlot, deepSky: phenomenaCometSlot }, openPhoto)
  const skyPane = node('div', 'nh-pane', node('section', 'nh-card', node('p', 'nh-muted', 'Menghitung langit malam, planet, Bima Sakti, dan jadwal fenomena…')))
  skyPane.hidden = true
  const deepSkyWrap = node('div', 'nh-pane')
  const exoWrap = node('div', 'nh-pane')
  const exoPane = node('div', 'nh-pane', deepSkyWrap, exoWrap, phenomenaCometSlot)
  exoPane.hidden = true
  const encycPane = node('div', 'nh-pane')
  encycPane.hidden = true

  let skyLoaded = false
  let exoLoaded = false
  let encycLoaded = false
  const subTabs = [
    { id: 'feed', label: 'Langsung', pane: feedPane },
    { id: 'media', label: 'Galeri & Media', pane: mediaPane },
    { id: 'sky', label: 'Langit & Kalender', pane: skyPane },
    { id: 'exo', label: 'Langit Dalam', pane: exoPane },
    { id: 'encyc', label: 'Ensiklopedia', pane: encycPane },
  ]
  const tabBtns: HTMLButtonElement[] = []
  const tabBar = node('div', 'nh-subtabs', ...subTabs.map((t, idx) => {
    const b = node('button', `nh-subtab${idx === 0 ? ' active' : ''}`, t.label)
    b.type = 'button'
    b.dataset.sub = t.id
    b.addEventListener('click', () => {
      tabBtns.forEach((btn, i) => btn.classList.toggle('active', i === idx))
      subTabs.forEach((s, i) => { s.pane.hidden = i !== idx })
      if (t.id === 'sky' && !skyLoaded) {
        skyLoaded = true
        renderSkyTab(skyPane)
      } else if (t.id === 'exo' && !exoLoaded) {
        exoLoaded = true
        renderDeepSkySection(deepSkyWrap)
        renderExoTab(exoWrap)
      } else if (t.id === 'encyc' && !encycLoaded) {
        encycLoaded = true
        renderEncyclopediaTab(encycPane)
      }
    })
    tabBtns.push(b)
    return b
  }))

  container.replaceChildren(
    header,
    tabBar,
    feedPane,
    mediaPane,
    skyPane,
    exoPane,
    encycPane,
    node('footer', 'nh-foot',
      'Sumber terbuka: NASA Open APIs (APOD, EPIC DSCOVR, Image & Video Library, Exoplanet Archive, JPL SBDB/CAD/Fireball, EONET, Chandra), NOAA SWPC & OVATION Aurora, CDS Aladin / HiPS2FITS, LIGO/Virgo GWOSC, Spaceflight News v4, dan Wikipedia Bahasa Indonesia (CC BY-SA 4.0).',
    ),
  )

  let photoAbort: AbortController | null = null
  function runPhotoSearch(q: string) {
    photoAbort?.abort()
    photoAbort = new AbortController()
    galleryGrid.replaceChildren(node('p', 'nh-muted', `Mencari “${q}” di arsip NASA…`))
    fetch(`./api/nasa?mode=photos&q=${encodeURIComponent(q)}`, { signal: photoAbort.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { photos: NasaPhoto[] }) => {
        if (!data.photos?.length) {
          galleryGrid.replaceChildren(node('p', 'nh-muted', 'Tidak ada foto ditemukan untuk kata kunci tersebut.'))
          return
        }
        galleryGrid.replaceChildren(...data.photos.map((p) => {
          const btn = document.createElement('button')
          btn.type = 'button'
          btn.className = 'nh-photo'
          const img = document.createElement('img')
          img.src = p.thumb
          img.alt = p.title
          img.loading = 'lazy'
          btn.append(
            img,
            node('div', 'nh-photo-cap',
              node('strong', '', p.title),
              node('small', '', `${p.center}${p.date ? ` • ${fmtDate(p.date)}` : ''}`),
            ),
          )
          btn.addEventListener('click', () => openPhoto(p))
          return btn
        }))
      })
      .catch(() => {
        if (photoAbort?.signal.aborted) return
        galleryGrid.replaceChildren(node('p', 'nh-muted', 'Gagal memuat galeri foto NASA.'))
      })
  }

  function renderFeed(d: FeedData) {
    // 1. APOD / NASA Featured Photo
    if (d.apod) {
      const a = d.apod
      const img = document.createElement('img')
      img.src = a.image
      img.alt = a.title
      img.addEventListener('click', () => openPhoto({
        id: 'apod', title: a.title, date: a.date, center: a.credit, thumb: a.image, description: a.explanation,
      }))
      apodSlot.replaceChildren(
        node('div', 'nh-apod-img', img),
        node('div', 'nh-apod-info',
          node('span', 'nh-badge', a.isApod ? 'Foto Astronomi Hari Ini (NASA APOD)' : 'Foto Pilihan Arsip NASA'),
          node('h2', '', a.title),
          node('small', 'nh-muted', `${fmtDate(a.date)} • Kredit: ${a.credit}`),
          node('p', '', a.explanation),
        ),
      )
    } else {
      apodSlot.replaceChildren(node('p', 'nh-muted', 'Foto pilihan NASA sedang tidak tersedia.'))
    }

    // 2. Space Weather
    const kp = d.weather?.kp
    const flare = d.weather?.flare
    const kInfo = kp ? kpStatus(kp.value) : null
    weatherSlot.replaceChildren(
      node('div', 'nh-sec-head',
        node('h2', '', 'Cuaca Antariksa & Matahari'),
        node('span', 'nh-source', 'NOAA SWPC / GOES'),
      ),
      kp && kInfo
        ? node('div', 'nh-metric',
            node('div', 'nh-metric-top',
              node('span', '', 'Indeks Geomagnetik Kp'),
              node('span', `nh-pill ${kInfo.cls}`, kInfo.label),
            ),
            node('div', 'nh-big', `Kp ${kp.value.toFixed(2)}`, node('small', '', ' / 9,0')),
            node('div', 'nh-bars', ...kp.trend.map((t) => {
              const b = node('i')
              b.style.height = `${Math.max(12, Math.min(100, (t.kp / 9) * 100))}%`
              b.title = `${fmtDate(t.time)}: Kp ${t.kp}`
              b.dataset.level = t.kp >= 5 ? 'warn' : t.kp >= 4 ? 'mid' : 'ok'
              return b
            })),
            node('p', 'nh-note', kInfo.desc),
          )
        : node('p', 'nh-muted', 'Indeks Kp sedang tidak tersedia.'),
      flare
        ? node('div', 'nh-metric',
            node('div', 'nh-metric-top',
              node('span', '', 'Suar Matahari X-Ray'),
              node('span', 'nh-pill mid', `Satelit GOES-${flare.satellite ?? ''}`),
            ),
            node('div', 'nh-big', flare.currentClass, node('small', '', ` puncak ${flare.maxClass}`)),
            node('p', 'nh-note', flareExplain(flare.maxClass)),
          )
        : node('p', 'nh-muted', 'Data suar Matahari sedang tidak tersedia.'),
    )

    // 3. Near-Earth Asteroids (JPL CAD)
    asteroidSlot.replaceChildren(
      node('div', 'nh-sec-head',
        node('div', '',
          node('h2', '', 'Asteroid Melintas Dekat Bumi (NASA JPL)'),
          node('p', '', 'Daftar NEO (Near-Earth Object) yang akan melintas dalam radius 0,05 SA (±7,5 juta km) dari Bumi. 1 LD = 384.400 km (jarak Bumi ke Bulan).'),
        ),
        node('span', 'nh-source', 'JPL SBDB CAD'),
      ),
      d.asteroids.length
        ? node('div', 'nh-table-wrap',
            node('table', 'nh-table',
              node('thead', '',
                node('tr', '',
                  node('th', '', 'Nama / Kode'),
                  node('th', '', 'Tanggal (UTC)'),
                  node('th', '', 'Jarak Terdekat'),
                  node('th', '', 'Kecepatan Relatif'),
                  node('th', '', 'Perkiraan Diameter'),
                ),
              ),
              node('tbody', '', ...d.asteroids.map((a) =>
                node('tr', '',
                  node('td', 'nh-strong', a.des),
                  node('td', '', fmtDate(a.date)),
                  node('td', '',
                    `${fmt(a.distKm)} km`,
                    node('small', 'nh-cell-sub', `${fmt(a.distLd, 1)} LD • ${fmt(a.distAu, 4)} SA`),
                  ),
                  node('td', '',
                    `${fmt(a.vRelKms, 1)} km/d`,
                    node('small', 'nh-cell-sub', `${fmt(a.vRelKms ? a.vRelKms * 3600 : null)} km/jam`),
                  ),
                  node('td', '', a.estDiaM ? `±${fmt(a.estDiaM)} m` : '—'),
                ),
              )),
            ),
          )
        : node('p', 'nh-muted', 'Belum ada data lintasan asteroid.'),
    )

    // 4. NASA EONET Earth Events
    eventsSlot.replaceChildren(
      node('div', 'nh-sec-head',
        node('h2', '', 'Fenomena Alam Bumi dari Satelit'),
        node('span', 'nh-source', 'NASA EONET'),
      ),
      d.events.length
        ? node('div', 'nh-list', ...d.events.map((e) => {
            const row = node('div', 'nh-list-item',
              node('span', 'nh-pill ok', CAT_ID[e.categoryId] || e.category),
              node('div', '',
                e.link ? extLink(e.link, e.title, 'nh-item-title') : node('strong', '', e.title),
                node('small', 'nh-muted', `${e.date ? fmtDate(e.date) : ''}${e.coords?.length === 2 ? ` • ${e.coords[1].toFixed(1)}°, ${e.coords[0].toFixed(1)}°` : ''}`),
              ),
            )
            return row
          }))
        : node('p', 'nh-muted', 'Tidak ada data peristiwa EONET saat ini.'),
    )

    // 5. Spaceflight News v4
    newsSlot.replaceChildren(
      node('div', 'nh-sec-head',
        node('h2', '', 'Berita Antariksa Terkini'),
        node('span', 'nh-source', 'Spaceflight News v4'),
      ),
      d.news.length
        ? node('div', 'nh-news-list', ...d.news.map((n) => {
            const item = node('div', 'nh-news-item')
            if (n.image) {
              const img = document.createElement('img')
              img.src = n.image
              img.alt = ''
              img.loading = 'lazy'
              img.referrerPolicy = 'no-referrer'
              img.onerror = () => img.remove()
              item.append(img)
            }
            item.append(node('div', '',
              extLink(n.url, n.title, 'nh-item-title'),
              node('small', 'nh-muted', `${n.source}${n.publishedAt ? ` • ${fmtDate(n.publishedAt)}` : ''}`),
              node('p', '', n.summary),
            ))
            return item
          }))
        : node('p', 'nh-muted', 'Belum ada berita antariksa terbaru.'),
    )
  }

  function loadFeed() {
    refreshBtn.disabled = true
    statusEl.textContent = 'Memperbarui data langsung…'
    fetch('./api/nasa?mode=feed')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: FeedData) => {
        renderFeed(data)
        const t = new Date(data.fetchedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
        statusEl.textContent = `Diperbarui pukul ${t}`
      })
      .catch(() => {
        statusEl.textContent = 'Koneksi API sedang terganggu'
      })
      .finally(() => {
        refreshBtn.disabled = false
      })
  }

  refreshBtn.addEventListener('click', () => {
    loadFeed()
    reloadPhenomena()
    if (skyLoaded) renderSkyTab(skyPane)
  })
  loadFeed()
  runPhotoSearch('James Webb nebula')
}

// ---------- Langit Malam & Gerhana (astronomy-engine vendor) ----------
interface AstroLib {
  MoonPhase(date: Date): number
  Illumination(body: string, date: Date): { phase_fraction: number; geo_dist: number; mag: number }
  Elongation(body: string, date: Date): { elongation: number; visibility: string }
  SearchMoonQuarter(date: Date): { quarter: number; time: { date: Date } }
  NextMoonQuarter(q: { quarter: number; time: { date: Date } }): { quarter: number; time: { date: Date } }
  SearchGlobalSolarEclipse(date: Date): { kind: string; peak: { date: Date }; latitude: number; longitude: number }
  NextGlobalSolarEclipse(date: Date): { kind: string; peak: { date: Date }; latitude: number; longitude: number }
  SearchLunarEclipse(date: Date): { kind: string; peak: { date: Date }; sd_total: number; sd_partial: number }
  NextLunarEclipse(date: Date): { kind: string; peak: { date: Date }; sd_total: number; sd_partial: number }
}

let astroPromise: Promise<AstroLib> | null = null
function loadAstronomyEngine(): Promise<AstroLib> {
  const existing = (window as unknown as { Astronomy?: AstroLib }).Astronomy
  if (existing) return Promise.resolve(existing)
  return (astroPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = './space-atlas/vendor/astronomy-engine-2.1.19.min.js'
    s.onload = () => {
      const lib = (window as unknown as { Astronomy?: AstroLib }).Astronomy
      if (lib) resolve(lib)
      else reject(new Error('Astronomy engine unavailable'))
    }
    s.onerror = () => {
      astroPromise = null
      reject(new Error('Failed to load astronomy-engine'))
    }
    document.head.append(s)
  }))
}

function moonPhaseName(deg: number): string {
  const d = ((deg % 360) + 360) % 360
  if (d < 22.5 || d >= 337.5) return 'Bulan Baru'
  if (d < 67.5) return 'Sabit Muda'
  if (d < 112.5) return 'Kuartal Pertama'
  if (d < 157.5) return 'Cembung Awal'
  if (d < 202.5) return 'Bulan Purnama'
  if (d < 247.5) return 'Cembung Akhir'
  if (d < 292.5) return 'Kuartal Akhir'
  return 'Sabit Tua'
}

/** SVG fase Bulan akurat dari sudut fase 0–360° (0° = Baru, 90° = Kuartal Pertama, 180° = Purnama). */
function moonSvg(deg: number): SVGSVGElement {
  const rad = (((deg % 360) + 360) % 360) * Math.PI / 180
  const rx = Math.abs(Math.cos(rad)) * 42
  const waxing = deg <= 180
  const sweepOuter = waxing ? 1 : 0
  const sweepInner = deg < 90 || deg > 270 ? (waxing ? 0 : 1) : (waxing ? 1 : 0)
  const litPath = Math.abs(Math.sin(rad)) < 0.01
    ? (deg > 90 && deg < 270 ? 'M50 8 A42 42 0 1 1 50 92 A42 42 0 1 1 50 8 Z' : '')
    : `M50 8 A42 42 0 0 ${sweepOuter} 50 92 A${rx.toFixed(2)} 42 0 0 ${sweepInner} 50 8 Z`
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('class', 'moon-svg')
  svg.setAttribute('aria-hidden', 'true')
  const bg = document.createElementNS(ns, 'circle')
  bg.setAttribute('cx', '50')
  bg.setAttribute('cy', '50')
  bg.setAttribute('r', '42')
  bg.setAttribute('fill', '#12151d')
  bg.setAttribute('stroke', 'rgba(255,255,255,0.22)')
  bg.setAttribute('stroke-width', '1.5')
  svg.append(bg)
  if (litPath) {
    const p = document.createElementNS(ns, 'path')
    p.setAttribute('d', litPath)
    p.setAttribute('fill', '#eceae1')
    svg.append(p)
  }
  return svg
}

function renderSkyTab(pane: HTMLElement) {
  pane.replaceChildren(node('section', 'nh-card', node('p', 'nh-muted', 'Menghitung langit malam, planet, Bima Sakti, dan jadwal fenomena…')))
  loadAstronomyEngine()
    .then((Astro) => {
      renderCitySkyAndCalendar(pane, Astro as unknown as FullAstroLib, { moonPhaseName, moonSvg })
    })
    .catch(() => {
      pane.replaceChildren(node('section', 'nh-card', node('p', 'nh-muted', 'Gagal memuat pustaka astronomi untuk menghitung langit malam.')))
    })
}

// ---------- Eksoplanet NASA (NASA Exoplanet Archive TAP API) ----------
interface ExoPlanet {
  name: string
  host: string
  distLy: number | null
  radiusEarth: number | null
  massEarth: number | null
  periodDays: number | null
  tempK: number | null
  tempC: number | null
  insol: number | null
  habitable: boolean
  year: number | null
  method: string
}

const METHOD_ID: Record<string, string> = {
  Transit: 'Metode Transit',
  'Radial Velocity': 'Kecepatan Radial',
  Imaging: 'Pencitraan Langsung',
  Microlensing: 'Mikrolensa Gravitasi',
  Astrometry: 'Astrometri',
}

function exoCategory(r: number | null): string {
  if (r === null) return 'Belum diketahui'
  if (r <= 1.25) return 'Mirip Bumi'
  if (r <= 2.0) return 'Super-Bumi'
  if (r <= 4.0) return 'Sub-Neptunus'
  return 'Raksasa Gas'
}

function renderExoTab(pane: HTMLElement) {
  let activeFilter = 'famous'
  const input = document.createElement('input')
  input.type = 'search'
  input.placeholder = 'Cari eksoplanet atau bintang induk (mis. Kepler, TRAPPIST, Proxima)…'
  input.ariaLabel = 'Cari eksoplanet NASA'
  const searchBtn = node('button', 'nh-btn primary', 'Cari')
  const form = document.createElement('form')
  form.className = 'nh-search'
  form.append(input, searchBtn)

  const filters = [
    { id: 'famous', label: 'Ikonik' },
    { id: 'hz', label: 'Zona layak huni' },
    { id: 'near', label: 'Terdekat dari Bumi' },
  ]
  const fBtns: HTMLButtonElement[] = []
  const chipRow = node('div', 'nh-chips', ...filters.map((f, i) => {
    const b = node('button', `nh-chip${i === 0 ? ' active' : ''}`, f.label)
    b.type = 'button'
    b.dataset.filter = f.id
    b.addEventListener('click', () => {
      activeFilter = f.id
      input.value = ''
      fBtns.forEach((btn, idx) => btn.classList.toggle('active', idx === i))
      loadExo(f.id, '')
    })
    fBtns.push(b)
    return b
  }))

  const grid = node('div', 'exo-grid', node('p', 'nh-muted', 'Memuat katalog resmi NASA Exoplanet Archive…'))
  const countEl = node('span', 'nh-source', 'NASA Exoplanet Archive')

  const headerCard = node('section', 'nh-card',
    node('div', 'nh-sec-head',
      node('div', '',
        node('h2', '', 'Katalog Eksoplanet Nyata (Luar Tata Surya)'),
        node('p', '', 'Eksoplanet adalah planet yang mengorbit bintang selain Matahari. R⊕ = jari-jari Bumi. Zona Layak Huni menandai planet seukuran Bumi (≤2,2 R⊕) yang menerima cahaya bintang 0,2–2× sinar Matahari ke Bumi.'),
      ),
      countEl,
    ),
    form,
    chipRow,
    grid,
  )
  pane.replaceChildren(headerCard)

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    loadExo(activeFilter, input.value.trim())
  })

  let exoAbort: AbortController | null = null
  function loadExo(filter: string, q: string) {
    exoAbort?.abort()
    exoAbort = new AbortController()
    grid.replaceChildren(node('p', 'nh-muted', 'Mengambil data dari NASA Exoplanet Archive…'))
    const url = `./api/nasa?mode=exoplanets&filter=${encodeURIComponent(filter)}${q ? `&q=${encodeURIComponent(q)}` : ''}`
    fetch(url, { signal: exoAbort.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { count: number; planets: ExoPlanet[] }) => {
        countEl.textContent = `${data.count} planet ditampilkan`
        if (!data.planets?.length) {
          grid.replaceChildren(node('p', 'nh-muted', 'Tidak ada eksoplanet ditemukan untuk pencarian tersebut.'))
          return
        }
        grid.replaceChildren(...data.planets.map((p) => {
          const r = p.radiusEarth ?? 1
          const earthPx = r > 3 ? 14 : r > 1.8 ? 20 : 28
          const planetPx = Math.max(12, Math.min(54, Math.round(earthPx * r)))
          const earthOrb = node('i', 'exo-orb earth')
          earthOrb.style.width = `${earthPx}px`
          earthOrb.style.height = `${earthPx}px`
          const planetOrb = node('i', `exo-orb ${p.habitable ? 'hz' : (p.tempC !== null && p.tempC > 250 ? 'hot' : 'planet')}`)
          planetOrb.style.width = `${planetPx}px`
          planetOrb.style.height = `${planetPx}px`

          return node('article', 'exo-card',
            node('div', 'exo-top',
              node('div', '',
                node('h3', '', p.name),
                node('small', '', `Bintang induk: ${p.host}`),
              ),
              node('span', `nh-pill ${p.habitable ? 'ok' : 'mid'}`, p.habitable ? 'Zona Layak Huni' : exoCategory(p.radiusEarth)),
            ),
            node('div', 'exo-compare',
              node('div', 'exo-orb-wrap', earthOrb, node('small', '', 'Bumi (1,0 R⊕)')),
              node('div', 'exo-orb-wrap', planetOrb, node('small', '', `${fmt(p.radiusEarth, 2)} R⊕`)),
            ),
            node('div', 'exo-stats',
              node('div', '', node('span', '', 'Jarak'), node('strong', '', p.distLy !== null ? `${fmt(p.distLy, 1)} thn cahaya` : '—')),
              node('div', '', node('span', '', 'Suhu perkiraan'), node('strong', '', p.tempC !== null ? `${fmt(p.tempC)} °C (${p.tempK} K)` : '—')),
              node('div', '', node('span', '', 'Periode orbit'), node('strong', '', p.periodDays !== null ? `${fmt(p.periodDays, 1)} hari` : '—')),
              node('div', '', node('span', '', 'Massa'), node('strong', '', p.massEarth !== null ? `${fmt(p.massEarth, 1)} M⊕` : '—')),
            ),
            node('div', 'exo-foot', `${METHOD_ID[p.method] || p.method}${p.year ? ` • Ditemukan ${p.year}` : ''}`),
          )
        }))
      })
      .catch(() => {
        if (exoAbort?.signal.aborted) return
        grid.replaceChildren(node('p', 'nh-muted', 'NASA Exoplanet Archive sedang tidak dapat dijangkau. Coba beberapa saat lagi.'))
      })
  }

  loadExo('famous', '')
}
