import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertIcon, ArrowIcon, Avatar, BanIcon, Button, Card, CheckIcon, ClockIcon, EmptyState,
  Field, HourglassIcon, Input, Modal, PlusIcon, Select, Skeleton, StatusBadge, Textarea,
  WhatsIcon, cx, useToast,
} from '../../components/ui'
import {
  getGaps, listBookings, listWaitlist, setBookingStatus, setWaitlistStatus, staffBook, staffMove,
} from '../../lib/api'
import { brl, brlShort, duration, firstName, maskPhone, prettyPhone, waLink } from '../../lib/format'
import { errMsg, supabase } from '../../lib/supabase'
import {
  addDaysKey, fromZoned, hhmm, longDate, minutesOfDay, relativeDay, todayKey, weekdayOf,
} from '../../lib/tz'
import type { Booking, BookingStatus, Gap, Professional, WaitlistRow } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { usePanel } from './PanelLayout'

const PX_PER_MIN = 1.55
const SNAP = 15
const LIVE: BookingStatus[] = ['pendente', 'confirmado', 'concluido']

export default function Agenda() {
  const { shop, pros, services, shifts } = usePanel()
  const tz = shop.timezone
  const toast = useToast()

  const [day, setDay] = useState(() => todayKey(tz))
  const [nonce, setNonce] = useState(0)
  const [open, setOpen] = useState<Booking | null>(null)
  const [walkin, setWalkin] = useState<{ proId: string; minutes: number } | null>(null)

  const bump = useCallback(() => setNonce((n) => n + 1), [])

  const bookingsQ = useAsync(
    () => listBookings(shop.id, fromZoned(day, 0, tz).toISOString(), fromZoned(addDaysKey(day, 1), 0, tz).toISOString()),
    [shop.id, day, tz, nonce],
  )
  const gapsQ = useAsync(() => getGaps(shop.id, day, 25), [shop.id, day, nonce])
  const waitQ = useAsync(() => listWaitlist(shop.id), [shop.id, nonce])

  // Agenda viva: agendamento novo do cliente aparece sem precisar recarregar.
  useEffect(() => {
    const ch = supabase
      .channel(`agenda-${shop.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `shop_id=eq.${shop.id}` },
        () => bump())
      .subscribe()
    return () => { void supabase.removeChannel(ch) }
  }, [shop.id, bump])

  const bookings = useMemo(() => bookingsQ.data ?? [], [bookingsQ.data])
  const weekday = weekdayOf(day)
  const dayShifts = useMemo(() => shifts.filter((s) => s.weekday === weekday), [shifts, weekday])

  const columns = useMemo(() => {
    const withShift = new Set(dayShifts.map((s) => s.professional_id))
    const withBooking = new Set(bookings.filter((b) => LIVE.includes(b.status)).map((b) => b.professional_id))
    return pros.filter((p) => withShift.has(p.id) || withBooking.has(p.id))
  }, [pros, dayShifts, bookings])

  const bounds = useMemo(() => {
    let from = 24 * 60
    let to = 0
    for (const s of dayShifts) { from = Math.min(from, s.starts_min); to = Math.max(to, s.ends_min) }
    for (const b of bookings) {
      from = Math.min(from, minutesOfDay(new Date(b.starts_at), tz))
      to = Math.max(to, minutesOfDay(new Date(b.ends_at), tz) || 24 * 60)
    }
    if (from >= to) { from = 9 * 60; to = 20 * 60 }
    return { from: Math.floor(from / 60) * 60, to: Math.ceil(to / 60) * 60 }
  }, [dayShifts, bookings, tz])

  const height = (bounds.to - bounds.from) * PX_PER_MIN
  const avgPerMin = useMemo(() => {
    const act = services.filter((s) => s.active)
    if (!act.length) return 0
    return act.reduce((a, s) => a + s.price_cents / s.duration_min, 0) / act.length
  }, [services])

  const live = bookings.filter((b) => LIVE.includes(b.status))
  const bookedMin = live.reduce((a, b) => a + (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 60000, 0)
  const capacityMin = dayShifts.reduce((a, s) => a + (s.ends_min - s.starts_min), 0)
  const expected = live.filter((b) => b.status !== 'concluido').reduce((a, b) => a + b.price_cents, 0)
  const doneCents = bookings.filter((b) => b.status === 'concluido').reduce((a, b) => a + b.price_cents, 0)
  const occupancy = capacityMin ? (bookedMin / capacityMin) * 100 : 0
  const gaps = gapsQ.data ?? []
  const idleMin = gaps.reduce((a, g) => a + g.minutes, 0)

  async function act(b: Booking, status: BookingStatus) {
    try {
      const updated = await setBookingStatus(b.id, status)
      setOpen(updated)
      bump()
      toast(
        status === 'confirmado' ? 'Confirmado.' :
        status === 'concluido' ? `Atendimento fechado: ${brl(b.price_cents)}.` :
        status === 'faltou' ? 'Marcado como falta. Vai contar no histórico do cliente.' :
        'Agendamento cancelado. O horário voltou a ficar livre.',
        status === 'cancelado' || status === 'faltou' ? 'info' : 'ok',
      )
    } catch (e) { toast(errMsg(e), 'err') }
  }

  async function move(b: Booking, startsAt: Date, proId: string) {
    try {
      await staffMove(b.id, startsAt.toISOString(), proId)
      bump()
      toast(`Movido para ${hhmm(startsAt, tz)}.`, 'ok')
    } catch (e) { toast(errMsg(e), 'err'); bump() }
  }

  const isToday = day === todayKey(tz)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-pill border border-line bg-surface p-1">
          <IconBtn label="Dia anterior" onClick={() => setDay(addDaysKey(day, -1))}>
            <ArrowIcon className="size-4 rotate-180" />
          </IconBtn>
          <button
            onClick={() => setDay(todayKey(tz))}
            className={cx('rounded-pill px-3 py-1 text-[13px] font-medium transition-colors',
              isToday ? 'bg-brass text-ink' : 'text-muted hover:text-cream')}
          >
            hoje
          </button>
          <IconBtn label="Próximo dia" onClick={() => setDay(addDaysKey(day, 1))}>
            <ArrowIcon className="size-4" />
          </IconBtn>
        </div>

        <div>
          <h1 className="font-display text-[22px] leading-tight capitalize">
            {relativeDay(day, tz) || longDate(day).split(',')[0]}
          </h1>
          <p className="font-mono text-[11.5px] text-faint">{longDate(day)}</p>
        </div>

        <input
          type="date"
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
          className="ml-auto rounded-pill border border-line bg-surface px-3 py-1.5 font-mono text-[12.5px] text-muted [color-scheme:dark]"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Mini label="Na cadeira" value={String(live.length)} sub={`${Math.round(occupancy)}% do expediente`} />
        <Mini label="Fechado" value={brlShort(doneCents)} sub={`${bookings.filter((b) => b.status === 'concluido').length} concluídos`} accent="text-mint" />
        <Mini label="A receber" value={brlShort(expected)} sub="ainda hoje" accent="text-brass" />
        <Mini
          label="Cadeira parada"
          value={idleMin >= 60 ? `${Math.floor(idleMin / 60)}h${String(idleMin % 60).padStart(2, '0')}` : `${idleMin}min`}
          sub={idleMin ? `~${brlShort(Math.round(idleMin * avgPerMin))} na mesa` : 'agenda cheia'}
          accent={idleMin > 90 ? 'text-rust' : 'text-cream'}
        />
      </div>

      {waitQ.data && waitQ.data.length > 0 && (
        <Waitlist rows={waitQ.data} onFit={(w) => {
          const g = gaps.find((x) => !w.professional?.id || x.pro_id === w.professional.id)
          setWalkin({
            proId: g?.pro_id ?? w.professional?.id ?? columns[0]?.id ?? pros[0].id,
            minutes: g ? minutesOfDay(new Date(g.gap_start), tz) : 10 * 60,
          })
        }} onDone={async (id) => {
          await setWaitlistStatus(id, 'encaixado'); bump()
        }} />
      )}

      {bookingsQ.loading ? (
        <Skeleton className="h-[520px] w-full" />
      ) : !columns.length ? (
        <EmptyState
          title="Ninguém escalado nesse dia"
          hint="Nenhum barbeiro tem expediente cadastrado para esse dia da semana. Ajuste em Equipe."
          icon={<ClockIcon className="size-8" />}
        />
      ) : (
        <Timeline
          tz={tz}
          day={day}
          bounds={bounds}
          height={height}
          columns={columns}
          shifts={dayShifts}
          bookings={bookings}
          gaps={gaps}
          avgPerMin={avgPerMin}
          isToday={isToday}
          onOpen={setOpen}
          onMove={move}
          onGap={(proId, minutes) => setWalkin({ proId, minutes })}
        />
      )}

      <BookingSheet
        booking={open}
        tz={tz}
        pros={pros}
        shopName={shop.name}
        onClose={() => setOpen(null)}
        onAct={act}
        onMove={move}
      />

      <WalkinModal
        state={walkin}
        day={day}
        tz={tz}
        pros={columns.length ? columns : pros}
        services={services}
        shopId={shop.id}
        onClose={() => setWalkin(null)}
        onSaved={() => { setWalkin(null); bump() }}
      />

      <button
        onClick={() => setWalkin({ proId: columns[0]?.id ?? pros[0]?.id, minutes: 10 * 60 })}
        className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-pill bg-brass px-4 py-3 text-[14px] font-semibold text-ink shadow-[0_10px_30px_-10px_rgba(224,163,62,0.9)] transition-transform hover:scale-105 lg:bottom-8 lg:right-8"
      >
        <PlusIcon className="size-4" /> Encaixar
      </button>
    </div>
  )
}

/* ------------------------------ timeline ------------------------------ */

function Timeline({
  tz, day, bounds, height, columns, shifts, bookings, gaps, avgPerMin, isToday, onOpen, onMove, onGap,
}: {
  tz: string
  day: string
  bounds: { from: number; to: number }
  height: number
  columns: Professional[]
  shifts: Array<{ professional_id: string; starts_min: number; ends_min: number }>
  bookings: Booking[]
  gaps: Gap[]
  avgPerMin: number
  isToday: boolean
  onOpen: (b: Booking) => void
  onMove: (b: Booking, at: Date, proId: string) => void
  onGap: (proId: string, minutes: number) => void
}) {
  const gridRef = useRef<HTMLDivElement>(null)
  const colRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [drag, setDrag] = useState<{ id: string; minutes: number; proId: string; moved: boolean } | null>(null)

  const hours = useMemo(() => {
    const out: number[] = []
    for (let m = bounds.from; m <= bounds.to; m += 60) out.push(m)
    return out
  }, [bounds])

  const nowMin = isToday ? minutesOfDay(new Date(), tz) : null
  const nowVisible = nowMin != null && nowMin >= bounds.from && nowMin <= bounds.to

  const startDrag = useCallback((e: React.PointerEvent, b: Booking) => {
    if (b.status === 'cancelado' || b.status === 'faltou') return
    const startY = e.clientY
    const origin = minutesOfDay(new Date(b.starts_at), tz)
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)

    let state = { id: b.id, minutes: origin, proId: b.professional_id, moved: false }
    setDrag(state)

    const onMoveEv = (ev: PointerEvent) => {
      const dy = ev.clientY - startY
      const raw = origin + dy / PX_PER_MIN
      const snapped = Math.max(bounds.from, Math.min(bounds.to - 15, Math.round(raw / SNAP) * SNAP))
      let proId = state.proId
      for (const [id, el] of Object.entries(colRefs.current)) {
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (ev.clientX >= r.left && ev.clientX <= r.right) { proId = id; break }
      }
      const moved = state.moved || Math.abs(dy) > 4 || proId !== b.professional_id
      state = { ...state, minutes: snapped, proId, moved }
      setDrag(state)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMoveEv)
      window.removeEventListener('pointerup', onUp)
      setDrag(null)
      if (!state.moved) { onOpen(b); return }
      if (state.minutes === origin && state.proId === b.professional_id) return
      onMove(b, fromZoned(day, state.minutes, tz), state.proId)
    }

    window.addEventListener('pointermove', onMoveEv)
    window.addEventListener('pointerup', onUp)
  }, [bounds, day, tz, onMove, onOpen])

  return (
    <Card className="overflow-hidden p-0">
      <div className="sticky top-[53px] z-20 flex border-b border-line bg-surface/95 backdrop-blur">
        <div className="w-12 shrink-0 border-r border-line sm:w-14" />
        {columns.map((p) => (
          <div key={p.id} className="flex min-w-0 flex-1 items-center gap-2 border-r border-line px-2 py-2.5 last:border-r-0">
            <Avatar name={p.name} color={p.color} size={26} photo={p.photo_url} />
            <span className="truncate text-[13px] font-semibold">{p.nickname ?? firstName(p.name)}</span>
          </div>
        ))}
      </div>

      <div className="max-h-[calc(100dvh-260px)] overflow-y-auto">
        <div className="flex" ref={gridRef} style={{ height }}>
          <div className="relative w-12 shrink-0 border-r border-line sm:w-14">
            {hours.map((m) => (
              <div key={m} className="absolute right-1.5 -translate-y-1/2 font-mono text-[10.5px] tabular text-faint"
                style={{ top: (m - bounds.from) * PX_PER_MIN }}>
                {String(Math.floor(m / 60)).padStart(2, '0')}:00
              </div>
            ))}
          </div>

          {columns.map((p) => {
            const my = shifts.filter((s) => s.professional_id === p.id)
            const mine = bookings.filter((b) => b.professional_id === p.id)
            const myGaps = gaps.filter((g) => g.pro_id === p.id)
            return (
              <div
                key={p.id}
                ref={(el) => { colRefs.current[p.id] = el }}
                className="relative min-w-0 flex-1 border-r border-line last:border-r-0"
              >
                {hours.map((m) => (
                  <div key={m} className="pointer-events-none absolute inset-x-0 border-t border-line-soft"
                    style={{ top: (m - bounds.from) * PX_PER_MIN }} />
                ))}

                <div className="absolute inset-0 bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.014)_0_1px,transparent_1px_46px)]" />

                {my.map((s, i) => (
                  <div key={i} className="absolute inset-x-0 bg-ink-2/40"
                    style={{ top: (s.starts_min - bounds.from) * PX_PER_MIN, height: (s.ends_min - s.starts_min) * PX_PER_MIN }} />
                ))}

                {myGaps.map((g, i) => {
                  const top = (minutesOfDay(new Date(g.gap_start), tz) - bounds.from) * PX_PER_MIN
                  return (
                    <button
                      key={i}
                      onClick={() => onGap(p.id, minutesOfDay(new Date(g.gap_start), tz))}
                      className="group absolute inset-x-1 rounded-lg border border-dashed border-brass/25 bg-brass/[0.04] transition-colors hover:border-brass/60 hover:bg-brass/10"
                      style={{ top, height: g.minutes * PX_PER_MIN - 2 }}
                      title={`${g.minutes} min livres`}
                    >
                      <span className="flex h-full flex-col items-center justify-center gap-0.5 px-1 text-center">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-brass/60 group-hover:text-brass">
                          {g.minutes} min
                        </span>
                        {g.minutes >= 40 && (
                          <span className="font-mono text-[10px] text-faint group-hover:text-brass/80">
                            ~{brlShort(Math.round(g.minutes * avgPerMin))}
                          </span>
                        )}
                      </span>
                    </button>
                  )
                })}

                {mine.map((b) => {
                  const isDrag = drag?.id === b.id
                  const startMin = isDrag && drag.proId === p.id
                    ? drag.minutes
                    : minutesOfDay(new Date(b.starts_at), tz)
                  if (isDrag && drag.proId !== p.id) return null
                  const mins = (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 60000
                  return (
                    <BookingBlock
                      key={b.id}
                      b={b}
                      tz={tz}
                      top={(startMin - bounds.from) * PX_PER_MIN}
                      height={mins * PX_PER_MIN - 3}
                      dragging={Boolean(isDrag && drag.moved)}
                      onPointerDown={(e) => startDrag(e, b)}
                    />
                  )
                })}

                {drag && drag.proId === p.id && drag.moved && (
                  <div className="pointer-events-none absolute inset-x-1 rounded-lg border border-brass bg-brass/15"
                    style={{
                      top: (drag.minutes - bounds.from) * PX_PER_MIN,
                      height: (() => {
                        const b = bookings.find((x) => x.id === drag.id)!
                        return ((new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 60000) * PX_PER_MIN - 3
                      })(),
                    }}>
                    <span className="absolute -top-2.5 left-2 rounded-pill bg-brass px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                      {String(Math.floor(drag.minutes / 60)).padStart(2, '0')}:{String(drag.minutes % 60).padStart(2, '0')}
                    </span>
                  </div>
                )}
              </div>
            )
          })}

          {nowVisible && (
            <div className="pointer-events-none absolute inset-x-0 z-10" style={{ marginTop: (nowMin! - bounds.from) * PX_PER_MIN }}>
              <div className="relative flex items-center">
                <span className="ml-1 rounded-pill bg-rust px-1.5 py-px font-mono text-[9.5px] font-semibold text-ink">
                  {hhmm(new Date(), tz)}
                </span>
                <span className="h-px flex-1 bg-rust/70" />
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

const BLOCK_STYLE: Record<BookingStatus, string> = {
  pendente: 'border-brass/45 bg-brass/12 text-brass',
  confirmado: 'border-mint/40 bg-mint/12 text-mint',
  concluido: 'border-line bg-surface-2 text-muted',
  cancelado: 'border-line-soft bg-ink-2 text-faint line-through',
  faltou: 'border-rust/35 bg-rust/10 text-rust',
}

function BookingBlock({
  b, tz, top, height, dragging, onPointerDown,
}: {
  b: Booking; tz: string; top: number; height: number; dragging: boolean
  onPointerDown: (e: React.PointerEvent) => void
}) {
  const tiny = height < 34
  return (
    <div
      role="button"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLElement).click() }}
      className={cx(
        'absolute inset-x-1 cursor-grab touch-none overflow-hidden rounded-lg border px-2 py-1 text-left transition-shadow select-none',
        BLOCK_STYLE[b.status],
        dragging ? 'z-30 opacity-30' : 'hover:shadow-[0_6px_18px_-8px_rgba(0,0,0,0.9)]',
      )}
      style={{ top, height: Math.max(height, 20) }}
      title={`${b.client?.name} · ${b.service?.name}`}
    >
      <div className="flex items-baseline gap-1.5">
        <span className="font-mono text-[10.5px] tabular opacity-80">{hhmm(new Date(b.starts_at), tz)}</span>
        <span className="truncate text-[12.5px] font-semibold text-cream">{firstName(b.client?.name ?? '')}</span>
        {b.client && b.client.no_shows > 0 && <AlertIcon className="size-3 shrink-0 text-rust" />}
      </div>
      {!tiny && (
        <p className="truncate text-[11px] opacity-70">{b.service?.name}</p>
      )}
      {height > 58 && (
        <p className="mt-0.5 font-mono text-[10.5px] tabular opacity-60">{brl(b.price_cents)}</p>
      )}
    </div>
  )
}

/* --------------------------- detalhe / ações --------------------------- */

function BookingSheet({
  booking, tz, pros, shopName, onClose, onAct, onMove,
}: {
  booking: Booking | null
  tz: string
  pros: Professional[]
  shopName: string
  onClose: () => void
  onAct: (b: Booking, s: BookingStatus) => void
  onMove: (b: Booking, at: Date, proId: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [time, setTime] = useState('')
  const [proId, setProId] = useState('')

  useEffect(() => {
    if (booking) {
      setEditing(false)
      setTime(hhmm(new Date(booking.starts_at), tz))
      setProId(booking.professional_id)
    }
  }, [booking, tz])

  if (!booking) return null
  const b = booking
  const start = new Date(b.starts_at)
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(start)
  const phone = b.client?.phone ?? ''

  const templates = [
    { label: 'Pedir confirmação', msg: `Oi ${firstName(b.client?.name ?? '')}! Aqui é da ${shopName}. Seu horário de ${b.service?.name} está marcado para ${longDate(day)} às ${hhmm(start, tz)}. Confirma pra mim?` },
    { label: 'Lembrar do horário', msg: `Oi ${firstName(b.client?.name ?? '')}! Passando pra lembrar do seu horário hoje às ${hhmm(start, tz)} na ${shopName}. Te espero!` },
    { label: 'Avisar atraso', msg: `Oi ${firstName(b.client?.name ?? '')}! Estamos com uns minutos de atraso aqui na ${shopName}. Seu horário de ${hhmm(start, tz)} deve sair um pouco depois. Tudo certo pra você?` },
    { label: 'Propor outro dia', msg: `Oi ${firstName(b.client?.name ?? '')}! Precisamos remarcar seu horário de ${longDate(day)} às ${hhmm(start, tz)}. Qual outro dia fica bom pra você?` },
  ]

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={
        <span className="flex items-center gap-2.5">
          {b.client?.name}
          <StatusBadge status={b.status} />
        </span>
      }
      footer={
        <div className="flex flex-wrap gap-2">
          {b.status === 'pendente' && (
            <Button size="sm" icon={<CheckIcon className="size-4" />} onClick={() => onAct(b, 'confirmado')}>Confirmar</Button>
          )}
          {(b.status === 'confirmado' || b.status === 'pendente') && (
            <Button size="sm" variant="quiet" onClick={() => onAct(b, 'concluido')}>Concluir · {brl(b.price_cents)}</Button>
          )}
          {(b.status === 'confirmado' || b.status === 'pendente') && (
            <>
              <Button size="sm" variant="outline" icon={<HourglassIcon className="size-4" />} onClick={() => setEditing((v) => !v)}>
                Remarcar
              </Button>
              <Button size="sm" variant="danger" icon={<BanIcon className="size-4" />} onClick={() => onAct(b, 'faltou')}>Faltou</Button>
              <Button size="sm" variant="ghost" onClick={() => onAct(b, 'cancelado')}>Cancelar</Button>
            </>
          )}
          {(b.status === 'concluido' || b.status === 'faltou' || b.status === 'cancelado') && (
            <Button size="sm" variant="ghost" onClick={() => onAct(b, 'confirmado')}>Reabrir</Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-2.5 rounded-xl border border-line bg-ink-2/50 p-3.5 text-[13.5px] sm:grid-cols-2">
          <Line k="Serviço" v={`${b.service?.name} · ${duration(b.service?.duration_min ?? 0)}`} />
          <Line k="Valor" v={brl(b.price_cents)} />
          <Line k="Quando" v={`${longDate(day)}, ${hhmm(start, tz)}`} />
          <Line k="Barbeiro" v={b.professional?.nickname ?? b.professional?.name ?? ''} />
          <Line k="Código" v={b.code} mono />
          <Line k="Origem" v={b.source === 'online' ? 'agendou pelo link' : 'balcão'} />
        </div>

        {b.notes && (
          <p className="rounded-xl border border-brass/25 bg-brass/[0.06] px-3.5 py-2.5 text-[13.5px] text-cream">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-brass">Pedido do cliente</span><br />
            {b.notes}
          </p>
        )}

        {b.client && (b.client.no_shows > 0 || b.client.notes) && (
          <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[13px]">
            {b.client.no_shows > 0 && (
              <p className="flex items-center gap-2 text-rust">
                <AlertIcon className="size-4" />
                Já faltou {b.client.no_shows}x. Vale confirmar na véspera.
              </p>
            )}
            {b.client.notes && <p className="mt-1.5 text-muted">{b.client.notes}</p>}
            <p className="mt-1.5 text-faint">{b.client.visits} atendimento{b.client.visits === 1 ? '' : 's'} concluído{b.client.visits === 1 ? '' : 's'}</p>
          </div>
        )}

        {editing && (
          <div className="grid gap-3 rounded-xl border border-brass/30 bg-brass/[0.05] p-3.5 sm:grid-cols-[1fr_1fr_auto]">
            <Field label="Novo horário">
              <Input type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} className="[color-scheme:dark]" />
            </Field>
            <Field label="Barbeiro">
              <Select value={proId} onChange={(e) => setProId(e.target.value)}>
                {pros.map((p) => <option key={p.id} value={p.id}>{p.nickname ?? p.name}</option>)}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button
                className="w-full"
                onClick={() => {
                  const [h, m] = time.split(':').map(Number)
                  onMove(b, fromZoned(day, h * 60 + m, tz), proId)
                  setEditing(false)
                }}
              >
                Mover
              </Button>
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">
            WhatsApp · {prettyPhone(phone)}
          </p>
          <div className="flex flex-wrap gap-2">
            {templates.map((t) => (
              <a key={t.label} href={waLink(phone, t.msg)} target="_blank" rel="noreferrer">
                <Button size="sm" variant="outline" icon={<WhatsIcon className="size-3.5" />}>{t.label}</Button>
              </a>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}

function Line({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <p className="flex items-baseline justify-between gap-3 sm:justify-start sm:gap-2">
      <span className="text-faint">{k}</span>
      <span className={cx('text-cream', mono && 'font-mono text-[12.5px] tracking-wider')}>{v}</span>
    </p>
  )
}

/* ------------------------------ encaixe ------------------------------ */

function WalkinModal({
  state, day, tz, pros, services, shopId, onClose, onSaved,
}: {
  state: { proId: string; minutes: number } | null
  day: string
  tz: string
  pros: Professional[]
  services: Array<{ id: string; name: string; price_cents: number; duration_min: number; active: boolean }>
  shopId: string
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [proId, setProId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!state) return
    setProId(state.proId)
    setServiceId(services.find((s) => s.active)?.id ?? '')
    setTime(`${String(Math.floor(state.minutes / 60)).padStart(2, '0')}:${String(state.minutes % 60).padStart(2, '0')}`)
    setName(''); setPhone(''); setNotes('')
  }, [state, services])

  if (!state) return null

  async function save() {
    setBusy(true)
    try {
      const [h, m] = time.split(':').map(Number)
      await staffBook({
        shopId, proId, serviceId,
        startsAt: fromZoned(day, h * 60 + m, tz).toISOString(),
        name: name.trim() || 'Cliente de balcão',
        phone, notes,
      })
      toast('Encaixado na agenda.', 'ok')
      onSaved()
    } catch (e) {
      toast(errMsg(e), 'err')
    } finally { setBusy(false) }
  }

  const svc = services.find((s) => s.id === serviceId)

  return (
    <Modal
      open
      onClose={onClose}
      title="Encaixar cliente"
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" loading={busy} onClick={save} disabled={!proId || !serviceId || !time}>
            Colocar na agenda{svc ? ` · ${brl(svc.price_cents)}` : ''}
          </Button>
        </div>
      }
    >
      <div className="grid gap-3.5">
        <p className="text-[13px] text-muted">
          Vale para quem chegou na porta ou ligou. O sistema recusa se o horário bater com outro atendimento.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Barbeiro">
            <Select value={proId} onChange={(e) => setProId(e.target.value)}>
              {pros.map((p) => <option key={p.id} value={p.id}>{p.nickname ?? p.name}</option>)}
            </Select>
          </Field>
          <Field label="Horário">
            <Input type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} className="[color-scheme:dark]" />
          </Field>
        </div>
        <Field label="Serviço">
          <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {services.filter((s) => s.active).map((s) => (
              <option key={s.id} value={s.id}>{s.name} · {brl(s.price_cents)} · {duration(s.duration_min)}</option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome do cliente">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Cliente de balcão" />
          </Field>
          <Field label="WhatsApp" hint="Opcional, mas ajuda a lembrar depois.">
            <Input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" placeholder="(11) 99999-9999" />
          </Field>
        </div>
        <Field label="Observação">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

/* ------------------------------ fila ------------------------------ */

function Waitlist({
  rows, onFit, onDone,
}: { rows: WaitlistRow[]; onFit: (w: WaitlistRow) => void; onDone: (id: string) => void }) {
  return (
    <Card className="p-3.5">
      <div className="mb-2.5 flex items-center gap-2">
        <HourglassIcon className="size-4 text-brass" />
        <p className="font-display text-[15px]">Fila de espera</p>
        <span className="rounded-pill bg-brass/15 px-2 py-0.5 font-mono text-[11px] text-brass">{rows.length}</span>
        <p className="ml-auto hidden text-[12px] text-faint sm:block">Abriu buraco? Chama alguém daqui.</p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {rows.map((w) => (
          <div key={w.id} className="w-[248px] shrink-0 rounded-xl border border-line bg-ink-2/60 p-3">
            <p className="truncate text-[13.5px] font-semibold">{w.client?.name}</p>
            <p className="truncate text-[12px] text-muted">
              {w.service?.name}{w.professional ? ` · ${w.professional.nickname ?? w.professional.name}` : ' · qualquer barbeiro'}
            </p>
            {w.note && <p className="mt-1 truncate text-[12px] text-faint">“{w.note}”</p>}
            <div className="mt-2.5 flex gap-1.5">
              <Button size="sm" className="flex-1" onClick={() => onFit(w)}>Encaixar</Button>
              {w.client?.phone && (
                <a href={waLink(w.client.phone, `Oi ${firstName(w.client.name)}! Abriu um horário aqui. Consegue vir?`)} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline" icon={<WhatsIcon className="size-3.5" />}>Avisar</Button>
                </a>
              )}
              <button onClick={() => onDone(w.id)} className="rounded-pill px-2 text-[12px] text-faint hover:text-cream" title="Tirar da fila">✕</button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

/* ------------------------------ auxiliares ------------------------------ */

function Mini({ label, value, sub, accent = 'text-cream' }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">{label}</p>
      <p className={cx('font-display text-[20px] font-extrabold tabular leading-tight', accent)}>{value}</p>
      {sub && <p className="truncate text-[11.5px] text-faint">{sub}</p>}
    </div>
  )
}

function IconBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label}
      className="rounded-pill p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-cream">
      {children}
    </button>
  )
}
