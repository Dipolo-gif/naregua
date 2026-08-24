import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertIcon, ArrowIcon, BanIcon, Button, Card, CheckIcon, ClockIcon, Field, HourglassIcon,
  Input, Logo, Skeleton, StatusBadge, WhatsIcon, cx, useToast,
} from '../components/ui'
import {
  cancelBookingPublic, getAvailableDays, getBookingByCode, getSlots, reschedulePublic,
} from '../lib/api'
import { brl, duration, maskPhone, waLink } from '../lib/format'
import { errMsg } from '../lib/supabase'
import { addDaysKey, dayKey, hhmm, longDate, relativeDay, todayKey, weekdayShort } from '../lib/tz'
import type { BookingCard } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const ME_KEY = 'naregua.cliente'

export default function MyBooking() {
  const [params] = useSearchParams()
  const toast = useToast()

  const [code, setCode] = useState(params.get('codigo') ?? '')
  const [phone, setPhone] = useState('')
  const [booking, setBooking] = useState<BookingCard | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ME_KEY)
      if (raw) setPhone(maskPhone(JSON.parse(raw).phone ?? ''))
    } catch { /* segue sem lembrar */ }
  }, [])

  async function find(e?: React.FormEvent) {
    e?.preventDefault()
    setError(null)
    setBusy(true)
    try {
      setBooking(await getBookingByCode(code, phone))
    } catch (e2) {
      setError(errMsg(e2))
      setBooking(null)
    } finally { setBusy(false) }
  }

  async function cancel() {
    if (!booking) return
    setBusy(true)
    try {
      setBooking(await cancelBookingPublic(booking.code, phone))
      toast('Horário cancelado. Obrigado por avisar.', 'ok')
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  const tz = booking?.shop.timezone ?? 'America/Sao_Paulo'
  const canChange = booking
    ? (booking.status === 'pendente' || booking.status === 'confirmado') &&
      Date.now() < new Date(booking.starts_at).getTime() - booking.shop.cancel_window_min * 60000
    : false

  return (
    <div className="min-h-dvh bg-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/"><Logo /></Link>
          {booking && (
            <Link to={`/b/${booking.shop.slug}`} className="text-[13px] text-muted underline underline-offset-4 hover:text-cream">
              Marcar outro
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
        {!booking ? (
          <>
            <h1 className="font-display text-[30px]">Seu horário</h1>
            <p className="mt-1.5 text-[15px] text-muted">
              Digite o código que você recebeu e o WhatsApp usado no agendamento. Dá para remarcar ou cancelar sozinho.
            </p>

            <form onSubmit={find} className="mt-6 grid gap-3.5">
              <Field label="Código do agendamento">
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                  placeholder="NR4F2A9"
                  className="font-mono tracking-[0.16em]"
                  autoCapitalize="characters"
                />
              </Field>
              <Field label="WhatsApp">
                <Input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))}
                  inputMode="tel" placeholder="(11) 99999-9999" />
              </Field>
              {error && (
                <p className="rounded-xl border border-rust/30 bg-rust/10 px-3.5 py-2.5 text-[13px] text-rust">{error}</p>
              )}
              <Button type="submit" size="lg" loading={busy} disabled={code.length < 5 || phone.replace(/\D/g, '').length < 10}>
                Ver meu horário
              </Button>
            </form>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <StatusBadge status={booking.status} />
                <h1 className="mt-2 font-display text-[28px]">{booking.service.name}</h1>
                <p className="text-[15px] text-muted">{booking.shop.name}</p>
              </div>
              <button onClick={() => { setBooking(null); setMoving(false) }}
                className="text-[13px] text-faint underline underline-offset-4 hover:text-cream">
                trocar código
              </button>
            </div>

            <Card className="mt-5 overflow-hidden">
              <div className="flex items-center gap-4 border-b border-line bg-ink-2/60 p-4">
                <div className="flex flex-col items-center rounded-xl border border-brass/30 bg-brass/10 px-3.5 py-2">
                  <span className="font-mono text-[10px] uppercase text-brass/70">
                    {relativeDay(dayKey(new Date(booking.starts_at), tz), tz) || weekdayShort(dayKey(new Date(booking.starts_at), tz))}
                  </span>
                  <span className="font-display text-[24px] font-black leading-none text-brass tabular">
                    {hhmm(new Date(booking.starts_at), tz)}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] text-cream">{longDate(dayKey(new Date(booking.starts_at), tz))}</p>
                  <p className="text-[13px] text-muted">
                    com {booking.professional.nickname ?? booking.professional.name} · {duration(booking.service.duration_min)}
                  </p>
                </div>
                <p className="ml-auto font-display text-[18px] font-extrabold tabular text-brass">{brl(booking.price_cents)}</p>
              </div>

              {booking.shop.address && (
                <p className="px-4 py-3 text-[13.5px] text-muted">{booking.shop.address}</p>
              )}
            </Card>

            {booking.status === 'cancelado' && (
              <p className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-[13.5px] text-muted">
                <BanIcon className="size-4 shrink-0" /> Esse horário foi cancelado.
                {' '}<Link to={`/b/${booking.shop.slug}`} className="text-brass underline underline-offset-4">Marcar outro</Link>
              </p>
            )}

            {canChange && !moving && (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <Button variant="outline" size="lg" icon={<HourglassIcon className="size-4" />} onClick={() => setMoving(true)}>
                  Remarcar
                </Button>
                <Button variant="danger" size="lg" loading={busy} icon={<BanIcon className="size-4" />} onClick={cancel}>
                  Cancelar horário
                </Button>
              </div>
            )}

            {canChange && moving && (
              <Reschedule
                booking={booking}
                phone={phone}
                tz={tz}
                onCancel={() => setMoving(false)}
                onDone={(b) => { setBooking(b); setMoving(false); toast('Horário remarcado.', 'ok') }}
              />
            )}

            {!canChange && booking.status !== 'cancelado' && booking.status !== 'concluido' && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-[13.5px] text-muted">
                <AlertIcon className="mt-0.5 size-4 shrink-0 text-brass" />
                Está muito em cima da hora para mexer sozinho. Fale direto com a barbearia.
              </p>
            )}

            {booking.shop.whatsapp && (
              <a href={waLink(booking.shop.whatsapp, `Oi! Sou ${booking.client.name}, código ${booking.code}.`)}
                target="_blank" rel="noreferrer" className="mt-3 block">
                <Button variant="ghost" className="w-full" icon={<WhatsIcon className="size-4" />}>
                  Falar com a barbearia
                </Button>
              </a>
            )}

            <p className="mt-6 text-center font-mono text-[11.5px] tracking-[0.14em] text-faint">
              CÓDIGO {booking.code}
            </p>
          </>
        )}
      </main>
    </div>
  )
}

function Reschedule({
  booking, phone, tz, onCancel, onDone,
}: {
  booking: BookingCard
  phone: string
  tz: string
  onCancel: () => void
  onDone: (b: BookingCard) => void
}) {
  const toast = useToast()
  const slug = booking.shop.slug
  const [day, setDay] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const daysQ = useAsync(
    () => getAvailableDays(slug, booking.service.id, booking.professional.id, todayKey(tz), addDaysKey(todayKey(tz), 20)),
    [slug, booking.service.id, booking.professional.id, tz],
  )
  const slotsQ = useAsync(
    () => getSlots(slug, booking.service.id, booking.professional.id, day!),
    [slug, booking.service.id, day],
    Boolean(day),
  )

  const days = useMemo(() => daysQ.data ?? [], [daysQ.data])
  useEffect(() => { if (!day && days[0]) setDay(days[0].day) }, [days, day])

  async function pick(at: string) {
    setBusy(true)
    try {
      onDone(await reschedulePublic(booking.code, phone, at))
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  return (
    <Card className="mt-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-[16px]">Escolha o novo horário</p>
        <button onClick={onCancel} className="text-[13px] text-faint underline underline-offset-4 hover:text-cream">
          deixar como está
        </button>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        Mantendo {booking.professional.nickname ?? booking.professional.name} e {booking.service.name}.
      </p>

      {daysQ.loading ? (
        <Skeleton className="mt-4 h-[74px] w-full" />
      ) : !days.length ? (
        <p className="mt-4 flex items-center gap-2 text-[13.5px] text-muted">
          <ClockIcon className="size-4" /> Sem vaga nas próximas 3 semanas com esse barbeiro.
        </p>
      ) : (
        <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-2">
          {days.map((d) => (
            <button
              key={d.day}
              onClick={() => setDay(d.day)}
              className={cx('flex w-[62px] shrink-0 flex-col items-center gap-0.5 rounded-xl border py-2.5 transition-colors',
                d.day === day ? 'border-brass bg-brass text-ink' : 'border-line bg-surface hover:border-brass/50')}
            >
              <span className={cx('font-mono text-[10px] uppercase', d.day === day ? 'text-ink/70' : 'text-faint')}>
                {relativeDay(d.day, tz) || weekdayShort(d.day)}
              </span>
              <span className="font-display text-[18px] font-extrabold tabular leading-none">{Number(d.day.slice(8))}</span>
              <span className={cx('font-mono text-[9.5px]', d.day === day ? 'text-ink/70' : 'text-mint')}>{d.free}</span>
            </button>
          ))}
        </div>
      )}

      {day && (
        slotsQ.loading ? (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-10" />)}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {(slotsQ.data ?? []).map((s) => (
              <button
                key={s.slot_at}
                disabled={busy}
                onClick={() => pick(s.slot_at)}
                className="h-10 rounded-xl border border-line bg-surface font-mono text-[13.5px] tabular transition-colors hover:border-brass hover:bg-brass hover:text-ink disabled:opacity-50"
              >
                {hhmm(new Date(s.slot_at), tz)}
              </button>
            ))}
          </div>
        )
      )}

      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-faint">
        <CheckIcon className="size-3.5" /> Ao escolher, seu horário antigo é liberado na hora.
      </p>
      <ArrowIcon className="hidden" />
    </Card>
  )
}
