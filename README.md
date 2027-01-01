# Kosmosia

Interactive space education portal under **[kosmosia-lab](https://github.com/kosmosia-lab)**, maintained by **[@saferill](https://github.com/saferill)**.

Kosmosia brings three native web modules together in a single browser experience with no installation required:

- **Solar System** — True-scale 3D Solar System simulation (1950–2100) covering planets, moons, asteroids, stars, constellations, the Milky Way, and live Earth-orbit satellite and ISS tracking.
- **Black Hole** — Real-time GPU ray-traced Schwarzschild Black Hole observatory and relativity simulation.
- **NASA Live** — Live space data hub featuring space weather telemetry, NASA news and media, local sky calendar, deep-sky survey, and astronomy encyclopedia.

## Related Project

- **[Astronava](https://github.com/kosmosia-lab/astronava)** — Lightweight companion app for live rocket launches, ISS & satellite tracking, launch simulation, 3D rocket hangar, Moon map, and orbital guide.

## Getting Started

Requires **Node.js 24** or newer.

```sh
npm install
npm run dev
```

Open `http://localhost:5173`.

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc --noEmit`) and build production assets into `dist/` |
| `npm run preview` | Serve the production build along with `/api/*` endpoints |
| `npm test` | Run unit tests with Vitest |

## License & Open-Source Credits

The application source code is licensed under the [MIT License](LICENSE). Third-party assets (scientific datasets, surface textures, typefaces, and music) remain under the terms of their respective owners:

- True-scale Solar System engine based on **[size-of-the-solar-system.fyi](https://github.com/luitpold-me/size-of-the-solar-system.fyi)** (MIT).
- Companion data modules and visual assets adapted from **[space-atlas](https://github.com/Jhabzzz/space-atlas)**.
- Scientific data and media: NASA Open APIs, JPL Horizons / SBDB / CAD, EONET, APOD, NOAA SWPC, Spaceflight News API, CelesTrak, The Space Devs (Launch Library 2), Wikimedia Commons, Wikipedia (CC BY-SA 4.0), and Natural Earth.
- See [`CREDITS.md`](CREDITS.md) and [`public/credits.txt`](public/credits.txt) for detailed attribution.
