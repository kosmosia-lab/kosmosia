import { BODIES } from './bodies.ts'
import { ORBITS } from './orbits.ts'

/** Lines, dots and marks are guides, so they are cool starlight white. The bodies themselves keep their true colors. */
export const PLAIN = '#e2e8f0'
/** What people built is told apart from nature. */
export const MADE = '#9bcde0'
/** Light on its way, and whatever is active. The same value is in base.css. */
export const SIGNAL = '#7ec8e3'

const BUILT = new Set<string>([...ORBITS, ...BODIES.filter(({ look }) => look === 'probe')].map(({ id }) => id))
export const accentOf = (id: string) => (BUILT.has(id) ? MADE : PLAIN)
