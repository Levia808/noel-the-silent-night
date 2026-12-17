export type Language = 'en' | 'zh'
export type Card = {
  v: 1
  to: string
  from: string
  message: string
  lang: Language
  style: 'gold' | 'silver'
}
export function blank(lang: Language = 'en'): Card {
  return { v: 1, to: '', from: '', message: '', lang, style: 'gold' }
}
export function greeting(c: Card) {
  return (
    c.message.trim() ||
    (c.lang === 'zh'
      ? '愿你穿过冬夜的风雪，回到有灯为你亮着的地方。'
      : 'May the light in these branches guide you home, wherever this winter finds you.')
  )
}
function valid(c: unknown): c is Card {
  if (!c || typeof c !== 'object') return false
  const a = c as Card
  return (
    Object.keys(c).length === 6 &&
    a.v === 1 &&
    (a.lang === 'en' || a.lang === 'zh') &&
    (a.style === 'gold' || a.style === 'silver') &&
    (['to', 'message', 'from'] as const).every(
      (k) =>
        typeof a[k] === 'string' &&
        a[k].length <= (k === 'message' ? 160 : 28) &&
        !/[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/u.test(a[k].replaceAll('\n', '')),
    )
  )
}
export function encode(card: Card) {
  if (!valid(card)) throw Error('card')
  return (
    '#wish=' +
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(card))))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
}
export function decode(hash: string): Card {
  if (hash.length > 1500 || !/^#wish=[a-zA-Z0-9_-]+$/.test(hash)) throw Error('card')
  const bytes = Uint8Array.from(atob(hash.slice(6).replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  )
  const card: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  if (!valid(card) || encode(card) !== hash) throw Error('card')
  return card
}
