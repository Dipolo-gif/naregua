/** Datas sempre no fuso da barbearia, não no fuso de quem está olhando. */

const cache = new Map<string, Intl.DateTimeFormat>()

function fmt(tz: string) {
  let f = cache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
    cache.set(tz, f)
  }
  return f
}

export type ZParts = { y: number; m: number; d: number; hh: number; mm: number }

export function zparts(date: Date, tz: string): ZParts {
  const p: Record<string, string> = {}
  for (const part of fmt(tz).formatToParts(date)) p[part.type] = part.value
  return { y: +p.year, m: +p.month, d: +p.day, hh: +p.hour % 24, mm: +p.minute }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 'yyyy-MM-dd' do dia em que esse instante cai, no fuso da loja. */
export function dayKey(date: Date, tz: string) {
  const p = zparts(date, tz)
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`
}

export function minutesOfDay(date: Date, tz: string) {
  const p = zparts(date, tz)
  return p.hh * 60 + p.mm
}

export function hhmm(date: Date, tz: string) {
  const p = zparts(date, tz)
  return `${pad(p.hh)}:${pad(p.mm)}`
}

function tzOffset(date: Date, tz: string) {
  const p = zparts(date, tz)
  const asUTC = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, 0, 0)
  return asUTC - Math.floor(date.getTime() / 60000) * 60000
}

/** Constrói o instante UTC a partir de um dia + minutos locais da loja. */
export function fromZoned(day: string, minutes: number, tz: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
  const off1 = tzOffset(new Date(guess), tz)
  const off2 = tzOffset(new Date(guess - off1), tz)
  return new Date(guess - off2)
}

export function todayKey(tz: string) {
  return dayKey(new Date(), tz)
}

export function addDaysKey(day: string, delta: number) {
  const [y, m, d] = day.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + delta))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

export function weekdayOf(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const WD_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MONTH = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MONTH_FULL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const weekdayName = (day: string) => WD[weekdayOf(day)]
export const weekdayShort = (day: string) => WD_SHORT[weekdayOf(day)]
export const monthName = (day: string) => MONTH_FULL[Number(day.slice(5, 7)) - 1]

/** "sábado, 30 de agosto" */
export function longDate(day: string) {
  const d = Number(day.slice(8, 10))
  return `${weekdayName(day)}, ${d} de ${monthName(day)}`
}

/** "sáb, 30 ago" */
export function shortDate(day: string) {
  const d = Number(day.slice(8, 10))
  return `${weekdayShort(day)}, ${d} ${MONTH[Number(day.slice(5, 7)) - 1]}`
}

export function relativeDay(day: string, tz: string) {
  const today = todayKey(tz)
  if (day === today) return 'hoje'
  if (day === addDaysKey(today, 1)) return 'amanhã'
  if (day === addDaysKey(today, -1)) return 'ontem'
  return ''
}
