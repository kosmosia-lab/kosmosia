import { node } from './ui.ts'

interface RealBlackHole {
  id: string
  name: string
  short: string
  kind: string
  massLabel: string
  massSolar: number
  ehDiaLabel: string
  ehScaleLabel: string
  ehScalePct: number
  distLabel: string
  discovered: string
  host: string
  desc: string
  ehtPhoto?: string
  ehtCredit?: string
  wikiTitle: string
  nasaQuery: string
  shader: { temp: number; diskBright: number; jet: number; tilt: number }
}

const REAL_BLACK_HOLES: RealBlackHole[] = [
  {
    id: 'sgra',
    name: 'Sagittarius A*',
    short: 'Sgr A*',
    kind: 'Lubang Hitam Supermasif • Pusat Bima Sakti',
    massLabel: '4,3 juta M☉',
    massSolar: 4_300_000,
    ehDiaLabel: '±25,4 juta km (0,17 AU)',
    ehScaleLabel: 'Lebih kecil dari orbit Merkurius (±116 juta km).',
    ehScalePct: 22,
    distLabel: '26.670 tahun cahaya',
    discovered: 'EHT 2022 • VLT/Keck',
    host: 'Pusat Galaksi Bima Sakti',
    desc: 'Lubang hitam supermasif di jantung galaksi kita. Keberadaannya dibuktikan dari lintasan bintang S2 yang melaju hingga 7.600 km/detik di dekatnya, lalu difoto langsung oleh Event Horizon Telescope pada Mei 2022.',
    ehtPhoto: 'https://cdn.eso.org/images/screen/eso2208-eht-mwa.jpg',
    ehtCredit: 'Event Horizon Telescope / ESO (2022)',
    wikiTitle: 'Sagittarius A*',
    nasaQuery: 'Sagittarius A black hole Chandra',
    shader: { temp: 0.52, diskBright: 1.0, jet: 0.0, tilt: 0.24 },
  },
  {
    id: 'm87',
    name: 'M87*',
    short: 'M87*',
    kind: 'Lubang Hitam Supermasif • Galaksi Elips Raksasa',
    massLabel: '6,5 miliar M☉',
    massSolar: 6_500_000_000,
    ehDiaLabel: '±38,4 miliar km (257 AU)',
    ehScaleLabel: '±4× lebih lebar dari seluruh orbit Neptunus (60 AU)!',
    ehScalePct: 86,
    distLabel: '55 juta tahun cahaya',
    discovered: 'EHT 2019 (foto pertama)',
    host: 'Galaksi Messier 87',
    desc: 'Foto lubang hitam pertama dalam sejarah manusia yang dirilis pada April 2019. M87* memancarkan semburan jet plasma relativistik sepanjang 5.000 tahun cahaya hampir secepat cahaya.',
    ehtPhoto: 'https://cdn.eso.org/images/screen/eso1907a.jpg',
    ehtCredit: 'Event Horizon Telescope / ESO (2019)',
    wikiTitle: 'Messier 87',
    nasaQuery: 'Messier 87 black hole jet',
    shader: { temp: 0.44, diskBright: 1.15, jet: 0.78, tilt: 0.3 },
  },
  {
    id: 'gaiabh1',
    name: 'Gaia BH1',
    short: 'Gaia BH1',
    kind: 'Lubang Hitam Bermassa Bintang (Dorman)',
    massLabel: '9,6 M☉',
    massSolar: 9.6,
    ehDiaLabel: '±57 km',
    ehScaleLabel: 'Hanya seukuran satu kota besar (≈ diameter Jakarta/Surabaya)!',
    ehScalePct: 4,
    distLabel: '1.560 tahun cahaya',
    discovered: 'ESA Gaia (2022)',
    host: 'Rasi Ophiuchus',
    desc: 'Lubang hitam terdekat dari Bumi yang diketahui saat ini. Karena tidak sedang memakan bintang pasangannya, cakram gasnya sangat redup dan keberadaannya terdeteksi dari goyangan orbit bintang mirip Matahari di dekatnya.',
    wikiTitle: 'Gaia BH1',
    nasaQuery: 'black hole gravitational lensing stars',
    shader: { temp: 0.25, diskBright: 0.08, jet: 0.0, tilt: 0.2 },
  },
  {
    id: 'cygx1',
    name: 'Cygnus X-1',
    short: 'Cygnus X-1',
    kind: 'Lubang Hitam Bermassa Bintang • Sumber Sinar-X',
    massLabel: '21,2 M☉',
    massSolar: 21.2,
    ehDiaLabel: '±125 km',
    ehScaleLabel: 'Sekitar lebar Pulau Jawa dari utara ke selatan.',
    ehScalePct: 7,
    distLabel: '7.200 tahun cahaya',
    discovered: '1964 / Konfirmasi 1971',
    host: 'Rasi Cygnus',
    desc: 'Lubang hitam pertama yang secara luas diakui terbukti nyata oleh astronom (termasuk bahan taruhan terkenal Stephen Hawking & Kip Thorne). Ia menarik gas dari bintang superraksasa biru pasangannya sehingga cakramnya bersuhu jutaan Kelvin.',
    wikiTitle: 'Cygnus X-1',
    nasaQuery: 'Cygnus X-1 black hole Chandra',
    shader: { temp: 0.96, diskBright: 1.12, jet: 0.28, tilt: 0.28 },
  },
  {
    id: 'ton618',
    name: 'TON 618',
    short: 'TON 618',
    kind: 'Lubang Hitam Ultramasif • Kuasar Hiper-Terang',
    massLabel: '40–66 miliar M☉',
    massSolar: 66_000_000_000,
    ehDiaLabel: '±260–390 miliar km (>1.700 AU)',
    ehScaleLabel: 'Ribuan kali lebih lebar dari orbit Bumi — salah satu monster terbesar alam semesta!',
    ehScalePct: 100,
    distLabel: '10,4 miliar tahun cahaya',
    discovered: 'Observatorium Tonantzintla',
    host: 'Rasi Canes Venatici',
    desc: 'Kuasar sangat jauh yang bersinar lebih terang daripada 140 triliun Matahari sekaligus. Cahaya yang kita lihat sekarang berangkat ketika alam semesta masih berusia sekitar 3,4 miliar tahun.',
    wikiTitle: 'TON 618',
    nasaQuery: 'quasar supermassive black hole',
    shader: { temp: 0.78, diskBright: 1.35, jet: 0.58, tilt: 0.26 },
  },
]

interface GwEvent {
  name: string
  date: string
  m1: number
  m2: number
  mf: number
  energySolar: number
  distMly: number | null
  catalog: string
}

interface ExplorePayload {
  wiki: { lang: string; title: string; description: string; extract: string; thumbnail: string; url: string } | null
  photos: { id: string; title: string; date: string; center: string; thumb: string; description: string }[]
}

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

// ponytail: Schwarzschild geodesic ray-tracer (84 steps, non-spinning approximation vs full Kerr metric).
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uYaw;
uniform float uPitch;
uniform float uDist;
uniform float uTemp;
uniform float uDiskBright;
uniform float uJet;
uniform float uEht;

const float RS = 1.0;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p *= 2.05;
    a *= 0.5;
  }
  return v;
}

vec3 starfield(vec3 dir) {
  float phi = atan(dir.z, dir.x);
  float th = asin(clamp(dir.y, -1.0, 1.0));
  vec2 uv = vec2(phi * 24.0, th * 24.0);
  vec2 cell = floor(uv);
  vec2 f = fract(uv) - 0.5;
  float rnd = hash21(cell);
  float star = 0.0;
  if (rnd > 0.915) {
    vec2 sp = vec2(hash21(cell + 7.1), hash21(cell + 13.7)) - 0.5;
    float d = length(f - sp * 0.65);
    star = smoothstep(0.12, 0.0, d) * (0.4 + 0.6 * hash21(cell + 3.3));
  }
  float band = exp(-abs(dir.y + dir.x * 0.28) * 4.2);
  vec3 tint = mix(vec3(0.72, 0.85, 1.0), vec3(1.0, 0.84, 0.66), rnd);
  return tint * star * 1.1 + vec3(0.035, 0.055, 0.11) * band * (0.35 + 0.65 * noise(vec2(phi * 2.5, th * 5.0)));
}

vec3 diskPalette(float heat, float temp) {
  vec3 deep = mix(vec3(0.32, 0.05, 0.01), vec3(0.05, 0.14, 0.34), temp * 0.85);
  vec3 mid = mix(vec3(1.0, 0.42, 0.08), vec3(0.28, 0.68, 1.0), temp * 0.9);
  vec3 hot = mix(vec3(1.0, 0.91, 0.7), vec3(0.86, 0.95, 1.0), temp);
  return mix(mix(deep, mid, smoothstep(0.08, 0.55, heat)), hot, smoothstep(0.55, 1.15, heat));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  float cy = cos(uYaw), sy = sin(uYaw);
  float cp = cos(uPitch), sp = sin(uPitch);
  vec3 ro = vec3(uDist * cp * sy, uDist * sp, uDist * cp * cy);
  vec3 fwd = normalize(-ro);
  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, fwd);
  vec3 rd = normalize(fwd * 1.85 + right * p.x + up * p.y);

  vec3 pos = ro;
  vec3 dir = rd;
  vec3 h = cross(pos, dir);
  float h2 = dot(h, h);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float minR = 1e4;
  bool absorbed = false;

  for (int i = 0; i < 84; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    minR = min(minR, r);
    if (r < RS) {
      absorbed = true;
      break;
    }
    if (r > 36.0 && dot(pos, dir) > 0.0) break;

    float dt = clamp(0.065 * r, 0.05, 0.68);
    vec3 acc = -1.5 * h2 * pos / max(r2 * r2 * r, 1e-4);
    vec3 nextDir = normalize(dir + acc * dt);
    vec3 nextPos = pos + nextDir * dt;

    // Equatorial accretion disk crossing (exact linear interpolation avoids banding)
    if (pos.y * nextPos.y < 0.0) {
      float tc = pos.y / (pos.y - nextPos.y);
      vec3 hit = mix(pos, nextPos, tc);
      float rad = length(hit.xz);
      if (rad > 2.25 && rad < 7.8) {
        float ang = atan(hit.z, hit.x);
        float streak = fbm(vec2(rad * 1.9, ang * 2.5 + rad * 1.6 - uTime * 0.55));
        float rings = 0.55 + 0.45 * sin(rad * 4.8 - uTime * 0.6 + streak * 3.0);
        float dens = clamp(streak * rings * 1.15, 0.0, 1.0);
        float edge = smoothstep(2.25, 2.95, rad) * (1.0 - smoothstep(4.9, 7.8, rad));
        vec3 tang = normalize(vec3(-hit.z, 0.0, hit.x));
        float beta = sqrt(0.55 / max(rad, 1.05));
        float doppler = clamp(1.0 + 1.35 * dot(tang, -dir) * beta, 0.25, 2.2);
        float heat = clamp((0.18 + 0.95 * dens) * (1.15 - (rad - 2.25) / 6.2) * pow(doppler, 0.85), 0.0, 1.25);
        vec3 dCol = diskPalette(heat, uTemp);
        float beam = pow(doppler, 2.0) * 0.65;
        if (uEht > 0.5) {
          float ring = exp(-abs(rad - 3.35) * 0.95);
          dCol = mix(vec3(0.55, 0.1, 0.01), vec3(1.0, 0.72, 0.18), ring * clamp(doppler * 0.75, 0.2, 1.25));
          edge *= (0.35 + 0.95 * ring);
          beam = pow(doppler, 1.6) * 0.85;
        }
        float a = clamp(edge * (0.38 + 0.62 * dens) * min(1.0, uDiskBright), 0.0, 0.94);
        col += (1.0 - alpha) * dCol * (0.35 + 1.0 * dens) * beam * uDiskBright * edge;
        alpha += (1.0 - alpha) * a;
      }
    }

    // Optional relativistic polar jet (M87*, Cygnus X-1, TON 618)
    if (uJet > 0.01 && abs(pos.y) > 1.3 && abs(pos.y) < 12.0) {
      float jr = length(pos.xz);
      float cone = 0.14 + 0.11 * abs(pos.y);
      float jetGlow = exp(-(jr * jr) / (cone * cone)) * exp(-abs(pos.y) * 0.22) * dt * 0.16 * uJet;
      vec3 jCol = mix(vec3(0.28, 0.65, 1.0), vec3(1.0, 0.58, 0.2), uEht);
      col += (1.0 - alpha) * jCol * jetGlow;
    }

    pos = nextPos;
    dir = nextDir;
  }

  // Sharp photon ring strictly outside the event horizon shadow (no stepping rings inside!)
  if (!absorbed) {
    float photonRing = exp(-abs(minR - 1.5) * 14.0);
    vec3 ringCol = uEht > 0.5 ? vec3(1.0, 0.62, 0.16) : diskPalette(1.05, uTemp);
    col += (1.0 - alpha * 0.7) * ringCol * photonRing * (uEht > 0.5 ? 1.15 : 0.75) * max(0.32, uDiskBright);
    vec3 bg = uEht > 0.5 ? vec3(0.01, 0.004, 0.002) : starfield(dir);
    col += (1.0 - alpha) * bg;
  }

  if (uEht > 0.5) {
    col *= vec3(1.15, 0.82, 0.45);
  }

  col = 1.0 - exp(-col * 1.05);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  outColor = vec4(col, 1.0);
}`

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s)
    gl.deleteShader(s)
    throw new Error(`Shader error: ${log}`)
  }
  return s
}

interface BhRenderer {
  setTarget(bh: RealBlackHole, eht: boolean): void
  setDist(rs: number): void
  getDist(): number
  setActive(on: boolean): void
}

function createBhRenderer(canvas: HTMLCanvasElement, onDistChange: (rs: number) => void, onTick: (dtSec: number) => void): BhRenderer {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' })
  if (!gl) {
    canvas.replaceWith(node('div', 'bh-fallback', 'Browser ini tidak mendukung WebGL 2 untuk simulasi ray-tracing lubang hitam.'))
    let d = 12
    return {
      setTarget() {},
      setDist(rs) { d = rs },
      getDist() { return d },
      setActive() {},
    }
  }
  const prog = gl.createProgram()!
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link error')
  gl.useProgram(prog)

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'aPos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const u = (n: string) => gl.getUniformLocation(prog, n)
  const uRes = u('uRes')
  const uTime = u('uTime')
  const uYaw = u('uYaw')
  const uPitch = u('uPitch')
  const uDist = u('uDist')
  const uTemp = u('uTemp')
  const uDiskBright = u('uDiskBright')
  const uJet = u('uJet')
  const uEht = u('uEht')

  let yaw = 0.35
  let pitch = 0.22
  const toVis = (rs: number) => 11.5 + (Math.max(1.02, Math.min(26, rs)) - 1.02) * 0.72
  const toRs = (vd: number) => 1.02 + (vd - 11.5) / 0.72
  let dist = toVis(12.0)
  let target = REAL_BLACK_HOLES[0].shader
  let eht = false
  let curTemp = target.temp
  let curBright = target.diskBright
  let curJet = target.jet
  let active = false
  let raf = 0
  let lastMs = performance.now()
  let dragging = false
  let lastX = 0
  let lastY = 0
  let tSim = 0
  let renderScale = 0.6
  let emaDt = 0.016
  let hudAccum = 0

  const resize = () => {
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(2, Math.round(rect.width * renderScale))
    const h = Math.max(2, Math.round(rect.height * renderScale))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(uRes, canvas.width, canvas.height)
  }

  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true
    lastX = e.clientX
    lastY = e.clientY
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    yaw -= dx * 0.0065
    pitch = Math.max(-1.25, Math.min(1.25, pitch + dy * 0.0055))
  })
  const endDrag = () => { dragging = false }
  canvas.addEventListener('pointerup', endDrag)
  canvas.addEventListener('pointercancel', endDrag)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault()
    dist = Math.max(11.5, Math.min(30, dist * Math.exp(e.deltaY * 0.0012)))
    onDistChange(Math.max(1.02, Math.min(26, toRs(dist))))
  }, { passive: false })

  const draw = (ms: number) => {
    raf = 0
    if (!active) return
    const dt = Math.min(0.1, Math.max(0, (ms - lastMs) / 1000))
    lastMs = ms
    tSim += dt
    // ponytail: auto-drop render scale to 0.42 if rolling frame time > 36ms (~28 FPS).
    if (dt > 0 && dt < 0.1) {
      emaDt += (dt - emaDt) * 0.12
      if (renderScale > 0.42 && emaDt > 0.036) {
        renderScale = 0.42
        resize()
      }
    }
    if (!dragging) yaw += dt * 0.075
    const s = 1 - Math.exp(-dt * 4)
    curTemp += (target.temp - curTemp) * s
    curBright += (target.diskBright - curBright) * s
    curJet += (target.jet - curJet) * s
    gl.uniform1f(uTime, tSim)
    gl.uniform1f(uYaw, yaw)
    gl.uniform1f(uPitch, pitch)
    gl.uniform1f(uDist, dist)
    gl.uniform1f(uTemp, curTemp)
    gl.uniform1f(uDiskBright, curBright)
    gl.uniform1f(uJet, curJet)
    gl.uniform1f(uEht, eht ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    hudAccum += dt
    if (hudAccum >= 0.2) {
      onTick(hudAccum)
      hudAccum = 0
    }
    raf = requestAnimationFrame(draw)
  }

  return {
    setTarget(bh, isEht) {
      target = bh.shader
      eht = isEht
      pitch = bh.shader.tilt
    },
    setDist(rs) {
      dist = toVis(rs)
    },
    getDist() {
      return toRs(dist)
    },
    setActive(on) {
      active = on
      if (on && !raf) {
        resize()
        lastMs = performance.now()
        raf = requestAnimationFrame(draw)
      } else if (!on && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    },
  }
}

const fmtClock = (sec: number) => {
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return [h, m, ss].map((v) => String(v).padStart(2, '0')).join(':')
}

export function mountBlackHoleHub(container: HTMLElement, onGoSgra: () => void): { setActive(on: boolean): void } {
  let selected: RealBlackHole = REAL_BLACK_HOLES[0]
  let ehtMode = false
  let distRs = 12.0
  let earthSec = 0
  let localSec = 0
  let exploreAbort: AbortController | null = null
  let gwLoaded = false

  const canvas = document.createElement('canvas')
  canvas.id = 'bh-canvas'

  const ehtBtn = node('button', 'bh-pill eht', 'Mode Radio EHT')
  ehtBtn.type = 'button'
  const pills = REAL_BLACK_HOLES.map((bh) => {
    const b = node('button', 'bh-pill', bh.short)
    b.type = 'button'
    b.dataset.bh = bh.id
    b.addEventListener('click', () => selectBh(bh))
    return b
  })
  const topBar = node('div', 'bh-bar', ...pills, ehtBtn)

  const hudDist = node('strong', '', '12,0 rₛ')
  const hudRatio = node('strong', '', '1 : 1,04')
  const hud = node('div', 'bh-hud',
    node('span', 'bh-hint', 'Seret untuk putar 360° • Scroll untuk zoom'),
    node('div', 'bh-hud-stats',
      node('span', '', 'Jarak: ', hudDist),
      node('span', '', 'Dilatasi: ', hudRatio),
    ),
  )

  const stage = node('div', 'bh-stage', canvas, hud)

  // Right Inspector
  const headName = node('h1', '', selected.name)
  const headKind = node('p', 'bh-kind', selected.kind)
  const goSgraBtn = node('button', 'bh-cta', 'Terbang ke Sagitarius A* di Tata Surya')
  goSgraBtn.type = 'button'
  goSgraBtn.addEventListener('click', onGoSgra)

  const statMass = node('strong', '', selected.massLabel)
  const statEh = node('strong', '', selected.ehDiaLabel)
  const statDist = node('strong', '', selected.distLabel)
  const statDisc = node('strong', '', selected.discovered)
  const descEl = node('p', 'bh-desc', selected.desc)
  const scaleFill = node('i', 'bh-scale-fill')
  const scaleTxt = node('small', '', selected.ehScaleLabel)

  const ehtCard = node('div', 'bh-eht-card')

  // Relativity Einstein Lab
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = '1.02'
  slider.max = '26'
  slider.step = '0.02'
  slider.value = String(distRs)
  slider.ariaLabel = 'Jarak dari event horizon dalam satuan radius Schwarzschild'
  const sliderVal = node('strong', '', '12,00 rₛ')
  const clockLocal = node('strong', '', '00:00:00')
  const clockEarth = node('strong', '', '00:00:00')
  const relRatio = node('strong', '', '1 jam di sini = 1,04 jam di Bumi')
  const relEsc = node('strong', '', '28,9% kecepatan cahaya')
  const relZone = node('p', 'bh-zone', '')

  const relBox = node('section', 'bh-card',
    node('h2', '', 'Lab Relativitas Einstein (Live)'),
    node('div', 'bh-slider-row', node('span', '', 'Jarak dari pusat'), sliderVal),
    slider,
    node('div', 'bh-clocks',
      node('div', '', node('small', '', 'Jam di Dekat Lubang Hitam'), clockLocal),
      node('div', '', node('small', '', 'Jam di Bumi'), clockEarth),
    ),
    node('div', 'bh-rel-metrics',
      node('div', '', node('span', '', 'Perlambatan waktu: '), relRatio),
      node('div', '', node('span', '', 'Kecepatan lepas: '), relEsc),
    ),
    relZone,
  )

  const wikiBox = node('section', 'bh-card', node('p', 'ne-muted', 'Memuat ensiklopedia & arsip foto NASA…'))
  const gwList = node('div', 'bh-gw-list', node('p', 'ne-muted', 'Memuat deteksi gelombang gravitasi LIGO/Virgo…'))
  const gwBox = node('section', 'bh-card',
    node('h2', '', 'Tabrakan Lubang Hitam Nyata (LIGO / Virgo)'),
    node('p', 'bh-gw-sub', 'Data katalog terbuka GWOSC dari detektor gelombang gravitasi Bumi.'),
    gwList,
  )

  const side = node('aside', 'bh-side',
    topBar,
    node('div', 'bh-head', node('span', 'nh-eyebrow', 'OBSERVATORIUM & SIMULASI NYATA'), headName, headKind, goSgraBtn),
    node('section', 'bh-card',
      node('div', 'bh-stats',
        node('div', '', node('span', '', 'Massa'), statMass),
        node('div', '', node('span', '', 'Diameter Event Horizon'), statEh),
        node('div', '', node('span', '', 'Jarak dari Bumi'), statDist),
        node('div', '', node('span', '', 'Penemuan / Observatorium'), statDisc),
      ),
      descEl,
      node('div', 'bh-scale',
        node('div', 'bh-scale-lbl', node('span', '', 'Perbandingan Ukuran Event Horizon'), node('span', '', 'vs Tata Surya')),
        node('div', 'bh-scale-track', scaleFill),
        scaleTxt,
      ),
    ),
    ehtCard,
    relBox,
    wikiBox,
    gwBox,
  )

  container.replaceChildren(stage, side)

  function updateRelativity(dtSec = 0) {
    const gammaInv = Math.sqrt(Math.max(0.001, 1 - 1 / distRs))
    const factor = 1 / gammaInv
    const escPct = Math.min(99.9, Math.sqrt(1 / distRs) * 100)
    earthSec += dtSec
    localSec += dtSec * gammaInv
    hudDist.textContent = `${distRs.toFixed(1).replace('.', ',')} rₛ`
    hudRatio.textContent = `1 : ${factor.toFixed(factor >= 10 ? 1 : 2).replace('.', ',')}`
    sliderVal.textContent = `${distRs.toFixed(2).replace('.', ',')} rₛ`
    clockEarth.textContent = fmtClock(earthSec)
    clockLocal.textContent = fmtClock(localSec)
    relRatio.textContent = `1 jam di sini = ${factor.toFixed(factor >= 10 ? 1 : 2).replace('.', ',')} jam di Bumi`
    relEsc.textContent = `${escPct.toFixed(1).replace('.', ',')}% kecepatan cahaya`

    const isStellar = selected.massSolar < 1000
    if (distRs < 1.5) {
      relZone.textContent = isStellar
        ? 'Peringatan: di dalam bola foton (<1,5 rₛ), cahaya terperangkap dan gaya pasang surut mencabik benda (spaghettification) jauh sebelum ini.'
        : 'Peringatan: di dalam bola foton (<1,5 rₛ), bahkan cahaya tidak bisa mengorbit stabil. Di lubang hitam supermasif, gaya pasang surut di sini masih terasa kecil.'
    } else if (distRs < 3.0) {
      relZone.textContent = 'Orbit tidak stabil (ISCO < 3 rₛ): materi di cakram akresi segera jatuh berputar ke dalam event horizon.'
    } else if (isStellar && distRs < 10) {
      relZone.textContent = 'Peringatan: zona pasang surut ekstrem. Untuk lubang hitam kecil, tarikan di kaki jauh lebih kuat daripada di kepala (spaghettification).'
    } else {
      relZone.textContent = 'Zona orbit relatif aman: hukum relativitas Einstein sudah melambatkan waktu dibandingkan jam di Bumi.'
    }
  }

  const renderer = createBhRenderer(
    canvas,
    (rs) => {
      distRs = rs
      slider.value = String(rs)
      updateRelativity(0)
    },
    (dt) => updateRelativity(dt),
  )

  slider.addEventListener('input', () => {
    distRs = Number(slider.value)
    renderer.setDist(distRs)
    updateRelativity(0)
  })

  ehtBtn.addEventListener('click', () => {
    ehtMode = !ehtMode
    ehtBtn.classList.toggle('active', ehtMode)
    renderer.setTarget(selected, ehtMode)
  })

  function loadExplore(bh: RealBlackHole) {
    exploreAbort?.abort()
    const ctrl = new AbortController()
    exploreAbort = ctrl
    wikiBox.replaceChildren(node('h2', '', 'Ensiklopedia & Foto NASA'), node('p', 'ne-muted', `Memuat data ${bh.name}…`))
    fetch(`./api/nasa?mode=explore&q=${encodeURIComponent(bh.nasaQuery)}&idTitle=${encodeURIComponent(bh.wikiTitle)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: ExplorePayload) => {
        if (ctrl.signal.aborted) return
        const parts: Node[] = [node('h2', '', 'Ensiklopedia & Foto NASA')]
        if (data.wiki) {
          const a = document.createElement('a')
          a.href = /^https?:\/\//i.test(data.wiki.url) ? data.wiki.url : '#'
          a.target = '_blank'
          a.rel = 'noopener noreferrer'
          a.className = 'ne-link'
          a.textContent = data.wiki.lang === 'id' ? 'Baca di Wikipedia Indonesia ↗' : 'Baca artikel sumber (EN) ↗'
          parts.push(node('div', 'ne-wiki', node('p', '', data.wiki.extract), a))
        }
        if (data.photos?.length) {
          const grid = node('div', 'nasa-thumbs')
          for (const p of data.photos) {
            const img = document.createElement('img')
            img.src = p.thumb
            img.alt = p.title
            img.loading = 'lazy'
            const card = node('div', 'bh-photo-tile', img, node('span', '', p.title))
            grid.append(card)
          }
          parts.push(grid)
        }
        wikiBox.replaceChildren(...parts)
      })
      .catch(() => {
        if (ctrl.signal.aborted) return
        wikiBox.replaceChildren(node('h2', '', 'Ensiklopedia & Foto NASA'), node('p', 'ne-muted', 'Data Wikipedia & NASA sedang tidak dapat dijangkau.'))
      })
  }

  function loadGw() {
    if (gwLoaded) return
    gwLoaded = true
    fetch('./api/nasa?mode=gw')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { source?: string; events?: GwEvent[] }) => {
        const events = data.events ?? []
        if (!events.length) {
          gwList.replaceChildren(node('p', 'ne-muted', 'Belum ada data gelombang gravitasi tersedia.'))
          return
        }
        const items = events.map((ev) => node('div', 'bh-gw-item',
          node('div', 'bh-gw-top',
            node('strong', '', ev.name),
            node('small', '', `${ev.date} · ${ev.catalog}`),
          ),
          node('div', 'bh-gw-eq', `${ev.m1} M☉ + ${ev.m2} M☉ → ${ev.mf} M☉`),
          node('small', 'bh-gw-meta', `Energi teradiasi: ${ev.energySolar} M☉c²${ev.distMly ? ` · Jarak ±${ev.distMly.toLocaleString('id-ID')} juta thn cahaya` : ''}`),
        ))
        gwList.replaceChildren(...items)
      })
      .catch(() => {
        gwLoaded = false
        gwList.replaceChildren(node('p', 'ne-muted', 'Katalog GWOSC sedang tidak dapat dijangkau.'))
      })
  }

  function selectBh(bh: RealBlackHole) {
    selected = bh
    for (const p of pills) p.classList.toggle('active', p.dataset.bh === bh.id)
    headName.textContent = bh.name
    headKind.textContent = bh.kind
    statMass.textContent = bh.massLabel
    statEh.textContent = bh.ehDiaLabel
    statDist.textContent = bh.distLabel
    statDisc.textContent = bh.discovered
    descEl.textContent = bh.desc
    scaleFill.style.width = `${bh.ehScalePct}%`
    scaleTxt.textContent = bh.ehScaleLabel

    if (bh.ehtPhoto) {
      const img = document.createElement('img')
      img.src = bh.ehtPhoto
      img.alt = `Foto asli Event Horizon Telescope: ${bh.name}`
      img.loading = 'lazy'
      ehtCard.hidden = false
      ehtCard.replaceChildren(
        node('h2', '', 'Foto Asli Event Horizon Telescope'),
        img,
        node('small', 'bh-eht-cap', bh.ehtCredit ?? 'EHT Collaboration'),
      )
    } else {
      ehtCard.hidden = true
      ehtCard.replaceChildren()
    }

    renderer.setTarget(bh, ehtMode)
    updateRelativity(0)
    loadExplore(bh)
  }

  selectBh(selected)
  loadGw()

  return {
    setActive(on: boolean) {
      renderer.setActive(on)
    },
  }
}
