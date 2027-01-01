import { ALBUMS, MUSIC_LICENSE, musicConfig, type Album } from './albums.ts'
import { BODIES } from './bodies.ts'
import { GROUPS } from './groups.ts'
import { BASICS, GUIDES, type Guide } from './guides.ts'
import { version } from '../package.json'
import { barButton, button, icon, iconButton, link, node, type IconName } from './ui.ts'
import { us } from './units.ts'
import { language, locale, tr } from './words.ts'

const touch = () => matchMedia('(pointer: coarse)').matches

/** What people can switch, the language if they picked one, units and clock, whether there is a ruler, how loud the music is, and whether the first flight is still to come. Kept in this browser only. */
const DEFAULTS = { language: '' as '' | 'id' | 'en' | 'vi', units: 'metric' as 'metric' | 'us', clock: 'h23' as 'h23' | 'h12', scale: true, volume: musicConfig.defaultVolume as number, music: true, intro: true, night: true, orbits: true, reverseX: false, reverseY: false, keys: true, sound: true, names: true, dots: true, belts: true, borders: true, band: true, dust: true, corners: true, figures: false, details: false }
export type Settings = typeof DEFAULTS
const KEY = 'settings'
const BASE = import.meta.env.BASE_URL

function load(): Settings {
  const settings = { ...DEFAULTS }
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const known = Object.keys(DEFAULTS).filter((k) => typeof (saved as Partial<Settings> | null)?.[k as keyof Settings] === typeof DEFAULTS[k as keyof Settings])
    Object.assign(settings, Object.fromEntries(known.map((k) => [k, (saved as Settings)[k as keyof Settings]])))
    settings.volume = Math.max(0, Math.min(1, settings.volume))
    if (settings.clock !== 'h12') settings.clock = 'h23'
  } catch { /* Storage is blocked or damaged: the defaults do. */ }
  return settings
}

interface Switch { key: Exclude<keyof Settings, 'volume' | 'language' | 'units' | 'clock'>; name: string; text: string }
const SCALE: Switch = { key: 'scale', name: tr('Scale'), text: tr('The ruler at the bottom. Drag it to zoom.') }
const VIEW: Switch[] = [
  { key: 'night', name: tr('Brighten night sides'), text: tr('Off, they are black.') },
  { key: 'orbits', name: tr('Orbits and flight paths'), text: tr('Of planets, moons, stars, and probes.') },
  { key: 'names', name: tr('Names'), text: tr('Off, only what you point at has one.') },
  { key: 'dots', name: tr('Dots'), text: tr('Mark what is too small to see.') },
  { key: 'belts', name: tr('Small bodies'), text: tr`${(GROUPS.reduce((sum, g) => sum + g.shown, 0) + BODIES.filter((b) => b.dot && b.parent).length).toLocaleString(locale)} asteroids, icy bodies, and small moons. Hidden when you come close.` },
  { key: 'borders', name: tr('Invisible borders'), text: tr('Magnetic fields, the heliosphere, the Oort cloud, and the arms of the galaxy. Off, only the one you pick.') },
  { key: 'band', name: tr('Milky Way in the sky'), text: tr('The light of 1.7 billion faint stars, brighter than the eye sees it. In the free view, near the Sun.') },
  { key: 'dust', name: tr('Passing dust'), text: tr('When you fly or zoom, so that you can feel it. Only an effect: this dust is not real.') },
  { key: 'corners', name: tr('Darker corners'), text: tr('The picture fades a little toward its corners. Only an effect: space does not.') },
  { key: 'figures', name: tr('Constellations'), text: tr('As star charts show them. They only look like this from near the Sun.') },
  { key: 'details', name: tr('Detailed cards'), text: tr('With mass, speed, and more.') },
]
const SOUND: Switch[] = [{ key: 'sound', name: tr('Sounds'), text: tr('For controls, light that arrives, and the first flight. Space is silent.') }]
const MUSIC: Switch = { key: 'music', name: tr('Music'), text: tr('One album for the solar system, and another for everything beyond.') }
const CONTROLS: Switch[] = [
  { key: 'reverseX', name: tr('Reverse left and right'), text: tr('When you drag in the free view or on a ride.') },
  { key: 'reverseY', name: tr('Reverse up and down'), text: tr('When you drag in the free view or on a ride.') },
]

/** Only for a real keyboard. Those who control the computer by voice can switch the keys off. */
const KEY_SWITCH: Switch = { key: 'keys', name: tr('Keyboard shortcuts'), text: tr('Off, letters, digits, and signs do nothing.') }

const MOD = /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'
const KEYS: [string, string][] = [
  ['1 2 3', tr('Top, tilted, and free view')], ['4', tr('Sizes side by side')], [tr('Drag'), tr('Move the map, or turn the free view around what you hold')], [tr('Scroll'), tr('Zoom toward the pointer')], [tr('Click beside'), tr('Close the details, then let go')],
  [tr('Right drag'), tr('Slide in the free view, also Shift and drag')], [tr('Ctrl drag'), tr('Look around in place in the free view')],
  ['W A S D', tr('Fly in the free view, with Shift for more speed')], ['Q E', tr('Fly down and up, or turn the tilted view')], [tr('Arrows'), tr('Move or turn')], ['+ −', tr('Zoom, like the ruler at the bottom')],
  ['H', tr('Whole system')], ['G', tr('Whole galaxy')], [`/ ${MOD} K`, tr('Find an object')], ['L', tr('Ride the light')], ['F', tr('Flash of light from what is in focus')], ['M', tr('Music on and off')], ['C', tr('Share this view')], ['U', tr('Nothing but space')], [tr('Space'), tr('Pause')], [', .', tr('Slower, faster')], ['N', tr('Back to now')], ['R', tr('Center the view')], ['Esc', tr('Close, let go, or open this menu')],
]
const GESTURES: [string, string][] = [
  [tr('Tap a name'), tr('Go there')], [tr('Tap it again, or beside it'), tr('Let go of it')], [tr('One finger'), tr('Move the map, or turn the free view around the object')], [tr('Pinch'), tr('Zoom to the object, or to the closest one')], [tr('Double tap'), tr('Zoom in')],
  [tr('Two fingers'), tr('Slide or turn in the free view')], [tr('Ruler'), tr('Drag it to zoom')], [tr('Light'), tr('Go along with sunlight, to a planet or a probe')], [tr('Hide'), tr('Nothing but space, in the list of views')], [tr('Center'), tr('Back to the object, upright')],
]

export interface MenuActions {
  /** The person changed something, or the saved settings were just loaded. */
  settings(s: Settings, changed?: keyof Settings): void
  sources(): void
  flight(): void
  guide(of: Guide): void
  /** The link to what is on the screen. */
  view(): string
  share(): void
  /** Whether it lies above the bar, which then stays in use, instead of on top of everything. */
  above(): boolean
  opened(): void
  /** Just before it closes. */
  closes(): void
  /** Whether something else begins now. */
  closed(more: boolean): void
}

type Section = 'Tours' | 'Music' | 'Options' | 'Controls' | 'About'

/** The pause menu: a list of sections, and in its place the one that was chosen. */
export class Menu {
  private readonly dialog = document.createElement('dialog')
  private readonly settings = load()
  private readonly body = node('div', 'body')
  private readonly back = barButton('back', tr('Back'), tr('Back to the menu'), () => this.go(null))
  private readonly on: MenuActions
  private readonly sections: Record<Section, { icon: IconName; content: () => Node[] }> = {
    Tours: { icon: 'tour', content: () => this.tours() },
    Music: { icon: 'music', content: () => this.music() },
    Options: { icon: 'options', content: () => this.options() },
    Controls: { icon: 'free', content: () => this.controls() },
    About: { icon: 'about', content: () => this.about() },
  }
  /** What to do once the menu has closed and everybody knows. */
  private then: (() => void) | null = null

  constructor(on: MenuActions) {
    this.on = on
    this.dialog.id = 'menu'
    this.dialog.ariaLabel = tr('Menu')
    const close = iconButton('close', tr('Close'), () => this.close(), 'close')
    close.autofocus = true
    this.dialog.append(node('div', 'sheet', node('header', '', this.back, close), this.body))
    document.body.append(this.dialog)

    // The dialog itself is only hit outside its content.
    this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.close() })
    this.dialog.addEventListener('close', () => {
      on.closed(this.then !== null)
      this.then?.()
      this.then = null
    })
    on.settings(this.settings)
  }

  get open() {
    return this.dialog.open
  }

  /** Opens with the list, or at a section. */
  show(section: Section | null = null) {
    if (this.open) return
    this.go(section, false)
    if (this.on.above()) this.dialog.show()
    else this.dialog.showModal()
    this.on.opened()
  }

  /** To a section, or back to the list with the focus where it was. */
  private go(section: Section | null, focus = true) {
    const from = this.body.querySelector('h1')?.textContent
    this.back.hidden = section === null
    if (section) {
      const title = node('h1', '', tr(section))
      title.tabIndex = -1
      this.body.replaceChildren(title, ...this.sections[section].content())
      if (focus) title.focus({ preventScroll: true })
    } else {
      const list = (Object.keys(this.sections) as Section[]).map((name) => {
        const el = button('', () => this.go(name))
        el.innerHTML = icon(this.sections[name].icon)
        el.append(tr(name))
        return el
      })
      // On a wide screen, it has a place in the bar.
      const share = button('', () => this.close(() => this.on.share()), 'narrow')
      share.innerHTML = icon('share')
      share.append(tr('Share this view'))
      this.body.replaceChildren(node('nav', '', share, ...list))
      if (focus) list.find((el) => el.textContent === from)?.focus()
    }
    this.body.scrollTop = 0
  }

  close(then: (() => void) | null = null) {
    this.then = then
    this.on.closes()
    this.dialog.close()
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]) {
    this.settings[key] = value
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings))
    } catch { /* Works until the page closes. */ }
    // On a phone, the bar has a button for one of them, too.
    const shown = this.body.querySelector<HTMLButtonElement>(`button[name=${key}]`)
    if (shown) shown.ariaChecked = String(value)
    this.on.settings(this.settings, key)
  }

  private switch({ key, name, text }: Switch) {
    const el = button('', () => this.set(key, !this.settings[key]), 'switch')
    el.name = key
    el.role = 'switch'
    el.ariaChecked = String(this.settings[key])
    el.append(node('span', '', name, node('small', '', text)), node('i'))
    return el
  }

  private music() {
    const slider = node('input')
    Object.assign(slider, { type: 'range', min: '0', max: '1', step: '0.05', value: String(this.settings.volume) })
    slider.addEventListener('input', () => this.set('volume', Number(slider.value)))
    const album = ({ title, by, year, url, site, tracks }: Album, where: string) => [
      node('h2', '', where),
      node('p', 'maker', link(url, title)),
      node('p', '', tr`From the album “${title}” by ${by}, ${year}`),
      node('ol', 'tracks', ...tracks.map((t) => node('li', '', tr`“${t.title}” by ${by}`))),
      node('p', 'made', tr('Licensed under '), link(MUSIC_LICENSE.url, MUSIC_LICENSE.name), node('br'), link(site, new URL(site).hostname)),
    ]
    return [
      this.switch(MUSIC),
      node('label', 'volume', tr('Volume'), slider),
      ...album(ALBUMS.system, tr('In the solar system')),
      ...album(ALBUMS.beyond, tr('Beyond it')),
      node('p', 'made', tr('Changed for this site: the file format and the volume. One track fades into the next, and almost silent first seconds are skipped. The artists do not endorse this site.')),
    ]
  }

  private options() {
    const part = (title: string, list: Switch[]) => [node('h2', '', title), ...list.map((s) => this.switch(s))]
    /** One of several. The row looks like that of a switch, says what is picked, and unfolds all of them. */
    const choice = <T extends string>(name: string, text: string, now: T, all: Record<T, string>, pick: (id: T) => void) => {
      const picked = node('b', '', all[now])
      const list = node('div', '', ...(Object.entries(all) as [T, string][]).map(([id, words]) => {
        const input = node('input')
        Object.assign(input, { type: 'radio', name, checked: id === now })
        input.addEventListener('change', () => {
          picked.textContent = words
          pick(id)
        })
        return node('label', 'option', input, words)
      }))
      list.role = 'radiogroup'
      list.ariaLabel = name
      const el = node('details', 'choice', node('summary', '', node('span', '', name, node('small', '', text)), picked), list)
      // Of those with the same name, only one is open.
      el.name = 'choice'
      return el
    }
    /** These two are in nearly every text, so all of them are written anew. The view stays, it is in the history. */
    const rewrite = (key: 'language' | 'units') => (id: 'id' | 'en' | 'vi' | 'metric' | 'us') => {
      this.set(key, id)
      location.reload()
    }
    const languages = choice(tr('Language'), 'Bahasa Indonesia, English, Tiếng Việt', language, { id: 'Bahasa Indonesia', en: 'English', vi: 'Tiếng Việt' }, rewrite('language'))
    languages.querySelectorAll('label').forEach((el, i) => (el.lang = ['id', 'en', 'vi'][i]))
    return [
      node('h2', '', tr('App & display')),
      languages,
      choice(tr('Units'), tr('For distances, sizes, and speeds.'), us ? 'us' : 'metric', { metric: tr('Metric'), us: tr('US') }, rewrite('units')),
      choice(tr('Clock'), tr('In your local time.'), this.settings.clock, { h23: tr('24 hours'), h12: tr('12 hours') }, (id) => this.set('clock', id)),
      this.switch(SCALE),
      ...part(tr('View'), VIEW), ...part(tr('Sound'), SOUND), ...part(tr('Controls'), [...CONTROLS, ...(touch() ? [] : [KEY_SWITCH])]),
    ]
  }

  private controls() {
    const row = (key: Node | string, text: string) => node('div', '', node('dt', '', key), node('dd', '', text))
    if (!touch()) return [node('dl', '', ...KEYS.map(([key, text]) => row(key, text)))]
    return [node('dl', '', ...GESTURES.map(([key, text]) => row(key, text)))]
  }

  private tours() {
    const row = (name: string, text: string, start: () => void) => {
      const el = button('', () => this.close(start), 'tour')
      el.append(name, node('small', '', text))
      return el
    }
    return [
      row(tr('From the Sun to Pluto'), tr('The first flight again, in half a minute'), () => this.on.flight()),
      ...[BASICS, ...GUIDES].map((g) => row(g.name, tr`${g.about}. ${g.stops.length} stops`, () => this.on.guide(g))),
    ]
  }

  private about() {
    const sources = button(tr('All sources'), () => this.close(() => this.on.sources()), 'plain')
    sources.insertAdjacentHTML('afterbegin', icon('sources'))
    return [
      node('p', '', 'Kosmosia adalah portal edukasi antariksa interaktif yang menggabungkan simulasi Tata Surya skala nyata (1950–2100), pelacakan ISS & satelit aktif di orbit Bumi, simulasi ray-tracing Lubang Hitam, dan pusat data NASA Live.'),
      node('p', '', 'Dirancang agar mudah dipelajari siapa saja langsung di browser tanpa instalasi. Semua jarak, ukuran planet, dan data misi merujuk pada sumber ilmiah tepercaya.'),
      sources,
      node('h2', '', 'Kredit & Lisensi Sumber Terbuka'),
      node('p', '', 'Kosmosia dibangun dengan memadukan dan memodifikasi proyek sumber terbuka berikut (hak cipta masing-masing pemilik tetap berlaku):'),
      node('p', '', '• Mesin Tata Surya skala nyata berbasis proyek berlisensi MIT: ', link('https://github.com/luitpold-me/size-of-the-solar-system.fyi', 'size-of-the-solar-system.fyi')),
      node('p', '', '• Modul peluncuran, ISS, satelit, roket, Bulan, & simulasi lubang hitam: ', link('https://github.com/Jhabzzz/space-atlas', 'space-atlas')),
      node('p', '', '• Data & media ilmiah: NASA Open APIs (NASA Image & Video Library, NASA Exoplanet Archive, JPL SBDB/CAD, JPL Horizons, EONET, APOD), NOAA Space Weather Prediction Center (SWPC), Spaceflight News API, CelesTrak, The Space Devs (Launch Library 2), Wikimedia Commons, Wikipedia Bahasa Indonesia (CC BY-SA 4.0), dan Natural Earth.'),
      node('p', '', '• Tipografi: Oxanium, Saira, B612, dan Instrument Serif (SIL Open Font License).'),
      node('p', 'made links', `Kosmosia v${version}`, link(`${BASE}objects/`, 'Semua objek'), link(`${BASE}credits.txt`, 'Credits')),
    ]
  }
}
