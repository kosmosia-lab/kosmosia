/** Bahasa halaman. Teks Inggris di kode berperan sebagai kunci terjemahan. */

/** Ditentukan di index.html sebelum halaman digambar. Di luar browser (test/build) tetap Inggris. */
const docLang = globalThis.document?.documentElement.lang
export const language: 'id' | 'en' | 'vi' = docLang?.startsWith('vi') ? 'vi' : docLang?.startsWith('id') ? 'id' : 'en'
/** Format angka dan tanggal sesuai bahasa. */
export const locale = { id: 'id-ID', en: 'en-US', vi: 'vi-VN' }[language]
const translation = language === 'id' ? await import('./id.ts') : language === 'vi' ? await import('./vi.ts') : null
const words: Record<string, string> | null = translation?.default ?? null
/** Nama alternatif objek dalam bahasa halaman untuk pencarian. */
export const alsoCalled = (key: string) => (translation?.others as Record<string, string> | undefined)?.[key] ?? ''

/**
 * Menerjemahkan string atau template literal: tr('Planet') atau tr`${far} from Earth` (kunci '{0} from Earth').
 * Kunci tanpa terjemahan tetap ditampilkan apa adanya.
 */
export function tr(text: string | TemplateStringsArray, ...values: (string | number)[]): string {
  if (!words) return typeof text === 'string' ? text : String.raw({ raw: text }, ...values)
  const all = typeof text === 'string' ? text : text.reduce((before, part, i) => `${before}{${i - 1}}${part}`)
  const key = all.trim()
  const found = all.replace(key, () => words[key] ?? key)
  return typeof text === 'string' ? found : found.replace(/\{(\d)\}/g, (_, i) => String(values[i]))
}

/** Tanggal dalam format bahasa halaman (UTC). */
export const dateIn = (date: Date, options: Intl.DateTimeFormatOptions) => {
  const s = date.toLocaleDateString(locale, { timeZone: 'UTC', ...options })
  return language === 'vi' ? s.replace(/(tháng \d+) (\d{4})$/, '$1 năm $2') : s
}
