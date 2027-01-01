/**
 * Unified native shell controller for Kosmosia's 3 pure native views:
 * - `solar`: True-scale Solar System (with in-place satellites, ISS, launch pads & Moon sites)
 * - `blackhole`: Interactive Schwarzschild Black Hole Observatory & Relativity Lab
 * - `nasa`: NASA Live Hub (live feeds, media, city sky, real telescope sky survey, encyclopedia)
 */

const VALID_TABS = new Set(['solar', 'blackhole', 'nasa'])
type Listener = () => void

class Shell {
  nasaActive = false
  bhActive = false
  activeTab = 'solar'
  private nasaEl: HTMLElement | null = null
  private bhEl: HTMLElement | null = null
  private bhCtrl: { setActive(on: boolean): void } | null = null
  private goSgraCb: Listener | null = null
  private resumeListeners: Listener[] = []
  private pauseListeners: Listener[] = []
  private wired = false

  constructor() {
    addEventListener('message', (e) => {
      const data = e.data as { type?: string; view?: string } | null
      if (data?.type !== 'switch-view') return
      if (data.view === 'solar' || data.view === 'blackhole' || data.view === 'nasa') {
        this.selectTab(data.view)
      }
    })
  }

  isPaused() {
    return this.nasaActive || this.bhActive
  }

  onGoSgra(cb: Listener) {
    this.goSgraCb = cb
  }

  onResume(cb: Listener) {
    this.resumeListeners.push(cb)
  }

  onPause(cb: Listener) {
    this.pauseListeners.push(cb)
  }

  wireButtons() {
    if (this.wired) return
    this.wired = true
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#app-tabs .nav-tab[data-tab]')) {
      btn.addEventListener('click', () => this.selectTab(btn.dataset.tab!))
    }
  }

  selectTab(tab: string) {
    if (!VALID_TABS.has(tab)) tab = 'solar'
    this.syncNav(tab)
    if (tab === 'solar') this.openSolar()
    else if (tab === 'blackhole') this.openBlackHole()
    else if (tab === 'nasa') this.openNasa()
  }

  openBlackHole() {
    if (this.nasaActive) {
      this.nasaActive = false
      this.nasaEl?.classList.remove('open')
    }
    if (!this.bhEl) {
      const el = document.createElement('section')
      el.id = 'bh-hub'
      el.ariaLabel = 'Observatorium dan Simulasi Lubang Hitam Nyata'
      document.body.append(el)
      this.bhEl = el
      import('./blackhole.ts').then((m) => {
        this.bhCtrl = m.mountBlackHoleHub(el, () => this.goSgraCb?.())
        this.bhCtrl.setActive(this.bhActive)
      })
    }
    if (!this.bhActive) {
      this.bhActive = true
      for (const cb of this.pauseListeners) cb()
    }
    requestAnimationFrame(() => {
      this.bhEl?.classList.add('open')
      this.bhCtrl?.setActive(true)
    })
  }

  openNasa() {
    if (this.bhActive) {
      this.bhActive = false
      this.bhEl?.classList.remove('open')
      this.bhCtrl?.setActive(false)
    }
    if (!this.nasaEl) {
      const el = document.createElement('section')
      el.id = 'nasa-hub'
      el.ariaLabel = 'Pusat Data NASA & Cuaca Antariksa'
      document.body.append(el)
      this.nasaEl = el
      import('./nasa.ts').then((m) => m.mountNasaHub(el))
    }
    if (!this.nasaActive) {
      this.nasaActive = true
      for (const cb of this.pauseListeners) cb()
    }
    requestAnimationFrame(() => this.nasaEl?.classList.add('open'))
  }

  openSolar() {
    const wasPaused = this.nasaActive || this.bhActive
    if (this.bhActive) {
      this.bhActive = false
      this.bhEl?.classList.remove('open')
      this.bhCtrl?.setActive(false)
    }
    if (this.nasaActive) {
      this.nasaActive = false
      this.nasaEl?.classList.remove('open')
    }
    if (wasPaused) {
      for (const cb of this.resumeListeners) cb()
    }
  }

  private syncNav(tab: string) {
    this.activeTab = tab
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#app-tabs .nav-tab[data-tab]')) {
      const on = btn.dataset.tab === tab
      btn.classList.toggle('active', on)
      if (on) btn.setAttribute('aria-current', 'page')
      else btn.removeAttribute('aria-current')
    }
  }
}

export const shell = new Shell()
