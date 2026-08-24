export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const brlShort = (cents: number) => {
  const v = cents / 100
  if (Math.abs(v) >= 1000) return `R$ ${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1).replace('.', ',')}k`
  return `R$ ${v.toFixed(0)}`
}

export const duration = (min: number) => {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

export const digits = (s: string) => s.replace(/\D/g, '')

export function maskPhone(raw: string) {
  const d = digits(raw).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export const prettyPhone = (stored: string) => maskPhone(stored.replace(/^55(?=\d{10,11}$)/, ''))

export function waLink(phone: string, text: string) {
  let d = digits(phone)
  if (d.length <= 11) d = '55' + d
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

export const firstName = (name: string) => name.trim().split(/\s+/)[0]

export const pct = (n: number) => `${Math.round(n)}%`
