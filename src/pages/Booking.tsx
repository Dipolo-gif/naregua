import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowIcon, Avatar, Button, Card, CheckIcon, ClockIcon, EmptyState, Field, Input,
  InstaIcon, Logo, PinIcon, Skeleton, SparkIcon, Spinner, Textarea, WhatsIcon, cx, useToast,
} from '../components/ui'
import { createBooking, getAvailableDays, getPublicShop, getSlots } from '../lib/api'
import { brl, duration, firstName, maskPhone, waLink } from '../lib/format'
import { errMsg } from '../lib/supabase'
import {
  addDaysKey, dayKey, hhmm, longDate, relativeDay, shortDate, todayKey, weekdayShort,
} from '../lib/tz'
import type { BookingCard, PublicPro, PublicService, PublicShop } from '../lib/types'
import { useAsync } from '../lib/useAsync'

type Step = 'servico' | 'profissional' | 'quando' | 'dados' | 'pronto'
const STEPS: Step[] = ['servico', 'profissional', 'quando', 'dados']
const STEP_LABEL: Record<Step, string> = {
  servico: 'Serviço',
  profissional: 'Quem corta',
  quando: 'Dia e hora',
  dados: 'Seus dados',
  pronto: 'Confirmado',
}

const ME_KEY = 'naregua.cliente'
type SavedMe = { name: string; phone: string }

export default function Booking() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const toast = useToast()

  const shopQ = useAsync(() => getPublicShop(slug), [slug])
  const payload = shopQ.data

  const [step, setStep] = useState<Step>('servico')
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [proId, setProId] = useState<string | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [slotAt, setSlotAt] = useState<string | null>(null)
  const [me, setMe] = useState<SavedMe>({ name: '', phone: '' })
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<BookingCard | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ME_KEY)
      if (raw) setMe(JSON.parse(raw) as SavedMe)
    } catch { /* storage bloqueado, segue sem lembrar */ }
  }, [])

  const tz = payload?.shop.timezone ?? 'America/Sao_Paulo'
  const service = payload?.services.find((s) => s.id === serviceId) ?? null
  const pros = useMemo(
    () => (payload?.professionals ?? []).filter((p) => !serviceId || p.service_ids.includes(serviceId)),
    [payload, serviceId],
  )
  const pro = pros.find((p) => p.id === proId) ?? null

  // Pré-seleção por querystring (?servico=... vindo do site ou de um link salvo)
  useEffect(() => {
    const s = params.get('servico')
    if (s && payload?.services.some((x) => x.id === s)) {
      setServiceId(s)
      setStep('profissional')
    }
  }, [params, payload])

  const daysQ = useAsync(
    () => getAvailableDays(slug, serviceId!, proId, todayKey(tz), addDaysKey(todayKey(tz), 20)),
    [slug, serviceId, proId, tz],
    Boolean(serviceId) && step !== 'servico',
  )

  const slotsQ = useAsync(
    () => getSlots(slug, serviceId!, proId, day!),
    [slug, serviceId, proId, day],
    Boolean(serviceId && day),
  )

  const openDays = daysQ.data ?? []
  const firstFree = openDays[0]

  function pickService(s: PublicService) {
    setServiceId(s.id)
    setProId(null)
    setDay(null)
    setSlotAt(null)
    setStep('profissional')
  }

  function pickPro(id: string | null) {
    setProId(id)
    setDay(null)
    setSlotAt(null)
    setStep('quando')
  }

  async function confirm() {
    if (!service || !slotAt) return
    setFormError(null)
    setSending(true)
    try {
      const b = await createBooking({
        slug, serviceId: service.id, proId, startsAt: slotAt,
        name: me.name, phone: me.phone, notes: note,
      })
      try { localStorage.setItem(ME_KEY, JSON.stringify(me)) } catch { /* ok */ }
      setDone(b)
      setStep('pronto')
    } catch (e) {
      const msg = errMsg(e)
      setFormError(msg)
      toast(msg, 'err')
      if (/ocupado/i.test(msg)) {
        setSlotAt(null)
        setStep('quando')
        void slotsQ.reload()
      }
    } finally {
      setSending(false)
    }
  }

  if (shopQ.loading) return <BookingSkeleton />
  if (shopQ.error || !payload) {
    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <EmptyState
          title="Barbearia não encontrada"
          hint={`Confira o link. Não existe nenhuma página em /b/${slug}.`}
          action={<Link to="/"><Button variant="outline">Voltar ao início</Button></Link>}
        />
      </div>
    )
  }

  const { shop } = payload
  const stepIndex = STEPS.indexOf(step)

  return (
    <div className="min-h-dvh bg-ink pb-28">
      <ShopHeader shop={payload.shop} />

      {step !== 'pronto' && (
        <StepRuler
          index={stepIndex}
          onBack={(i) => {
            const target = STEPS[i]
            if (i < stepIndex) setStep(target)
          }}
        />
      )}

      <main className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        {step === 'servico' && (
          <ServiceStep services={payload.services} onPick={pickService} />
        )}

        {step === 'profissional' && service && (
          <ProStep
            service={service}
            pros={pros}
            onPick={pickPro}
            onBack={() => setStep('servico')}
          />
        )}

        {step === 'quando' && service && (
          <WhenStep
            tz={tz}
            days={openDays}
            loadingDays={daysQ.loading}
            day={day}
            setDay={setDay}
            slots={slotsQ.data ?? []}
            loadingSlots={slotsQ.loading}
            slotAt={slotAt}
            setSlotAt={(v) => { setSlotAt(v); setStep('dados') }}
            firstFree={firstFree?.day}
            proCount={pros.length}
            anyPro={!proId}
            service={service}
          />
        )}

        {step === 'dados' && service && slotAt && (
          <DataStep
            tz={tz}
            me={me}
            setMe={setMe}
            note={note}
            setNote={setNote}
            service={service}
            pro={pro}
            slotAt={slotAt}
            sending={sending}
            error={formError}
            onBack={() => setStep('quando')}
            onConfirm={confirm}
            autoConfirm={shop.auto_confirm}
          />
        )}

        {step === 'pronto' && done && <DoneStep booking={done} tz={tz} />}
      </main>

      {step !== 'pronto' && <ShopFooter payload={payload} />}
    </div>
  )
}

/* ------------------------------- header ------------------------------- */

function ShopHeader({ shop }: { shop: PublicShop }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-lg">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl font-display text-[15px] font-black"
          style={{
            background: `color-mix(in oklab, ${shop.accent} 18%, #171512)`,
            color: shop.accent,
            border: `1px solid color-mix(in oklab, ${shop.accent} 32%, transparent)`,
          }}
        >
          {shop.name.split(' ').slice(-1)[0].slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[16px] font-extrabold leading-tight">{shop.name}</p>
          <p className="truncate text-[12px] text-muted">{shop.tagline ?? shop.address}</p>
        </div>
        <Link
          to="/meu-agendamento"
          className="hidden rounded-pill border border-line px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-brass/50 hover:text-cream sm:block"
        >
          Já tenho horário
        </Link>
      </div>
    </header>
  )
}

/* ---------------------------- régua de passos ---------------------------- */

function StepRuler({ index, onBack }: { index: number; onBack: (i: number) => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-6 sm:px-6">
      <div className="flex items-end gap-1.5">
        {STEPS.map((s, i) => {
          const state = i < index ? 'done' : i === index ? 'now' : 'todo'
          return (
            <button
              key={s}
              onClick={() => onBack(i)}
              disabled={i >= index}
              className="group flex-1 text-left disabled:cursor-default"
            >
              <span className={cx(
                'mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] transition-colors',
                state === 'now' ? 'text-brass' : state === 'done' ? 'text-muted group-hover:text-cream' : 'text-faint',
              )}>
                {String(i + 1).padStart(2, '0')} {STEP_LABEL[s]}
              </span>
              <span className={cx(
                'block h-[3px] rounded-full transition-all duration-500',
                state === 'todo' ? 'bg-line' : 'bg-brass',
                state === 'now' && 'shadow-[0_0_14px_-2px_rgba(224,163,62,0.9)]',
              )} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------ passo 1 ------------------------------ */

function ServiceStep({ services, onPick }: { services: PublicService[]; onPick: (s: PublicService) => void }) {
  return (
    <section className="pt-7">
      <h1 className="font-display text-[28px] sm:text-[34px]">O que você vai fazer hoje?</h1>
      <p className="mt-1.5 text-[15px] text-muted">Cada serviço tem o tempo real de cadeira. É por isso que o horário que aparece depois é o horário que existe.</p>

      <div className="mt-6 grid gap-2.5">
        {services.map((s, i) => (
          <button
            key={s.id}
            onClick={() => onPick(s)}
            style={{ animationDelay: `${i * 45}ms` }}
            className="rise group flex items-start gap-4 rounded-card border border-line bg-surface p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-brass/50 hover:bg-surface-2"
          >
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-bold">{s.name}</p>
              {s.description && <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{s.description}</p>}
              <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11.5px] text-faint">
                <ClockIcon className="size-3.5" /> {duration(s.duration_min)} na cadeira
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-display text-[19px] font-extrabold tabular text-brass">{brl(s.price_cents)}</p>
              <span className="mt-2 inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors group-hover:border-brass group-hover:bg-brass group-hover:text-ink">
                <ArrowIcon className="size-4" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}

/* ------------------------------ passo 2 ------------------------------ */

function ProStep({
  service, pros, onPick, onBack,
}: { service: PublicService; pros: PublicPro[]; onPick: (id: string | null) => void; onBack: () => void }) {
  return (
    <section className="pt-7">
      <BackLink onClick={onBack} label={`${service.name} · ${brl(service.price_cents)}`} />
      <h1 className="mt-3 font-display text-[28px] sm:text-[34px]">Com quem?</h1>
      <p className="mt-1.5 text-[15px] text-muted">Se você não tem preferência, a gente te encaixa no primeiro que liberar.</p>

      <div className="mt-6 grid gap-2.5">
        <button
          onClick={() => onPick(null)}
          className="rise group flex items-center gap-4 rounded-card border border-brass/30 bg-brass/[0.06] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-brass/60 hover:bg-brass/10"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-brass/40 bg-brass/15 text-brass">
            <SparkIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[17px] font-bold">Tanto faz, quero o mais cedo</p>
            <p className="text-[13px] text-muted">Mostra todos os horários da equipe. Costuma achar vaga bem antes.</p>
          </div>
          <ArrowIcon className="size-5 shrink-0 text-brass" />
        </button>

        {pros.map((p, i) => (
          <button
            key={p.id}
            onClick={() => onPick(p.id)}
            style={{ animationDelay: `${(i + 1) * 45}ms` }}
            className="rise group flex items-center gap-4 rounded-card border border-line bg-surface p-4 text-left transition-all hover:-translate-y-0.5 hover:border-brass/50 hover:bg-surface-2"
          >
            <Avatar name={p.name} color={p.color} photo={p.photo_url} size={44} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-bold">
                {p.nickname ? <>{p.nickname} <span className="text-[13px] font-medium text-faint">· {p.name}</span></> : p.name}
              </p>
              {p.headline && <p className="mt-0.5 text-[13px] text-muted">{p.headline}</p>}
            </div>
            <ArrowIcon className="size-5 shrink-0 text-faint transition-colors group-hover:text-brass" />
          </button>
        ))}
      </div>
    </section>
  )
}

/* ------------------------------ passo 3 ------------------------------ */

function WhenStep({
  tz, days, loadingDays, day, setDay, slots, loadingSlots, slotAt, setSlotAt,
  firstFree, proCount, anyPro, service,
}: {
  tz: string
  days: Array<{ day: string; free: number }>
  loadingDays: boolean
  day: string | null
  setDay: (d: string) => void
  slots: Array<{ slot_at: string; pro_ids: string[] }>
  loadingSlots: boolean
  slotAt: string | null
  setSlotAt: (v: string) => void
  firstFree?: string
  proCount: number
  anyPro: boolean
  service: PublicService
}) {
  useEffect(() => {
    if (!day && firstFree) setDay(firstFree)
  }, [firstFree, day, setDay])

  const strip = useMemo(() => {
    const today = todayKey(tz)
    const map = new Map(days.map((d) => [d.day, d.free]))
    return Array.from({ length: 21 }, (_, i) => {
      const k = addDaysKey(today, i)
      return { day: k, free: map.get(k) ?? 0 }
    })
  }, [days, tz])

  const buckets = useMemo(() => {
    const g: Record<string, typeof slots> = { Manhã: [], Tarde: [], Noite: [] }
    for (const s of slots) {
      const h = Number(hhmm(new Date(s.slot_at), tz).slice(0, 2))
      g[h < 12 ? 'Manhã' : h < 18 ? 'Tarde' : 'Noite'].push(s)
    }
    return Object.entries(g).filter(([, v]) => v.length)
  }, [slots, tz])

  const totalFree = days.reduce((a, d) => a + d.free, 0)

  return (
    <section className="pt-7">
      <h1 className="font-display text-[28px] sm:text-[34px]">Quando fica bom?</h1>
      <p className="mt-1.5 text-[15px] text-muted">
        {loadingDays ? 'Consultando a agenda…' : (
          <>
            <span className="text-cream tabular">{totalFree}</span> horários livres nas próximas 3 semanas para{' '}
            <span className="text-cream">{service.name}</span>{anyPro && proCount > 1 ? `, somando ${proCount} barbeiros` : ''}.
          </>
        )}
      </p>

      {firstFree && day !== firstFree && (
        <button
          onClick={() => setDay(firstFree)}
          className="mt-4 inline-flex items-center gap-2 rounded-pill border border-brass/35 bg-brass/10 px-3.5 py-1.5 text-[13px] text-brass transition-colors hover:bg-brass/20"
        >
          <SparkIcon className="size-4" />
          Primeira vaga: {relativeDay(firstFree, tz) || shortDate(firstFree)}
        </button>
      )}

      <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="flex gap-2">
          {loadingDays
            ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[74px] w-[62px] shrink-0" />)
            : strip.map((d) => {
              const on = d.day === day
              const closed = d.free === 0
              const rel = relativeDay(d.day, tz)
              return (
                <button
                  key={d.day}
                  disabled={closed}
                  onClick={() => setDay(d.day)}
                  className={cx(
                    'flex w-[62px] shrink-0 flex-col items-center gap-0.5 rounded-xl border py-2.5 transition-all',
                    on ? 'border-brass bg-brass text-ink' : closed
                      ? 'border-line-soft bg-ink-2 text-faint opacity-50'
                      : 'border-line bg-surface text-cream hover:border-brass/50 hover:bg-surface-2',
                  )}
                >
                  <span className={cx('font-mono text-[10px] uppercase tracking-wider', on ? 'text-ink/70' : 'text-faint')}>
                    {rel || weekdayShort(d.day)}
                  </span>
                  <span className="font-display text-[19px] font-extrabold tabular leading-none">{Number(d.day.slice(8))}</span>
                  <span className={cx('font-mono text-[10px] tabular', on ? 'text-ink/70' : closed ? 'text-faint' : 'text-mint')}>
                    {closed ? 'cheio' : `${d.free} livre${d.free > 1 ? 's' : ''}`}
                  </span>
                </button>
              )
            })}
        </div>
      </div>

      <div className="mt-6">
        {loadingSlots ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-11" />)}
          </div>
        ) : !slots.length ? (
          <EmptyState
            title="Esse dia lotou"
            hint="Escolha outro dia na régua acima. Quem cancela costuma liberar vaga na véspera."
          />
        ) : (
          <div className="space-y-5">
            {buckets.map(([label, list]) => (
              <div key={label}>
                <p className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-faint">
                  {label} <span className="text-line">·</span> {list.length}
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {list.map((s, i) => (
                    <button
                      key={s.slot_at}
                      style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}
                      onClick={() => setSlotAt(s.slot_at)}
                      className={cx(
                        'rise h-11 rounded-xl border font-mono text-[14px] tabular transition-all',
                        slotAt === s.slot_at
                          ? 'border-brass bg-brass text-ink'
                          : 'border-line bg-surface text-cream hover:-translate-y-0.5 hover:border-brass/60 hover:bg-surface-2',
                      )}
                    >
                      {hhmm(new Date(s.slot_at), tz)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {day && (
        <p className="mt-5 text-[12.5px] text-faint">
          Mostrando {longDate(day)}. Os horários já descontam {duration(service.duration_min)} de cadeira e o que a equipe tem marcado.
        </p>
      )}
    </section>
  )
}

/* ------------------------------ passo 4 ------------------------------ */

function DataStep({
  tz, me, setMe, note, setNote, service, pro, slotAt, sending, error, onBack, onConfirm, autoConfirm,
}: {
  tz: string
  me: SavedMe
  setMe: (m: SavedMe) => void
  note: string
  setNote: (v: string) => void
  service: PublicService
  pro: PublicPro | null
  slotAt: string
  sending: boolean
  error: string | null
  onBack: () => void
  onConfirm: () => void
  autoConfirm: boolean
}) {
  const d = new Date(slotAt)
  const dayKeyStr = dayKey(d, tz)
  const dayStr = longDate(dayKeyStr)
  const phoneOk = me.phone.replace(/\D/g, '').length >= 10
  const nameOk = me.name.trim().length >= 2
  const known = Boolean(me.name && me.phone)

  return (
    <section className="pt-7">
      <BackLink onClick={onBack} label="Trocar horário" />
      <h1 className="mt-3 font-display text-[28px] sm:text-[34px]">
        {known ? `Confirma, ${firstName(me.name)}?` : 'Quase lá'}
      </h1>
      <p className="mt-1.5 text-[15px] text-muted">
        {known
          ? 'Deixamos seus dados salvos neste aparelho. Confira e confirme.'
          : 'Só o nome e o WhatsApp. Nada de criar senha nem baixar aplicativo.'}
      </p>

      <Card className="mt-5 overflow-hidden">
        <div className="flex items-center gap-4 border-b border-line bg-ink-2/60 p-4">
          <div className="flex flex-col items-center rounded-xl border border-brass/30 bg-brass/10 px-3 py-2">
            <span className="font-mono text-[10px] uppercase text-brass/70">{relativeDay(dayKeyStr, tz) || weekdayShort(dayKeyStr)}</span>
            <span className="font-display text-[22px] font-black leading-none text-brass tabular">{hhmm(d, tz)}</span>
          </div>
          <div className="min-w-0">
            <p className="font-display text-[17px] font-bold">{service.name}</p>
            <p className="text-[13px] text-muted">
              {dayStr} · {duration(service.duration_min)} · {pro ? (pro.nickname ?? pro.name) : 'primeiro barbeiro livre'}
            </p>
          </div>
          <p className="ml-auto font-display text-[19px] font-extrabold tabular text-brass">{brl(service.price_cents)}</p>
        </div>

        <div className="grid gap-4 p-4">
          <Field label="Seu nome">
            <Input
              value={me.name}
              onChange={(e) => setMe({ ...me, name: e.target.value })}
              placeholder="Como o barbeiro te chama"
              autoComplete="name"
              enterKeyHint="next"
            />
          </Field>
          <Field label="WhatsApp" hint="Usado só para confirmar e avisar de mudança.">
            <Input
              value={me.phone}
              onChange={(e) => setMe({ ...me, phone: maskPhone(e.target.value) })}
              placeholder="(11) 99999-9999"
              inputMode="tel"
              autoComplete="tel"
            />
          </Field>
          <Field label="Alguma preferência?" hint="Opcional. Ex: degradê na zero, não passar máquina no topo.">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Escreve aqui" />
          </Field>
        </div>
      </Card>

      {error && (
        <p className="mt-3 rounded-xl border border-rust/30 bg-rust/10 px-4 py-2.5 text-[13.5px] text-rust">{error}</p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/92 px-4 py-3 backdrop-blur-lg sm:static sm:mt-5 sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
          <Button
            size="lg"
            className="flex-1"
            loading={sending}
            disabled={!nameOk || !phoneOk}
            onClick={onConfirm}
          >
            {sending ? 'Reservando…' : 'Confirmar horário'}
          </Button>
        </div>
        <p className="mx-auto mt-2 max-w-3xl text-center text-[11.5px] text-faint sm:text-left">
          {autoConfirm
            ? 'Seu horário já sai confirmado.'
            : 'A barbearia confirma pelo WhatsApp. Você pode cancelar sozinho até 2h antes.'}
        </p>
      </div>
    </section>
  )
}

/* ------------------------------ passo 5 ------------------------------ */

function DoneStep({ booking, tz }: { booking: BookingCard; tz: string }) {
  const d = new Date(booking.starts_at)
  const dayStr = longDate(dayKey(d, tz))

  const icsHref = useMemo(() => buildIcs(booking, tz), [booking, tz])

  const waMsg = `Olá! Sou ${booking.client.name}, acabei de marcar ${booking.service.name} para ${dayStr} às ${hhmm(d, tz)}. Código ${booking.code}.`

  return (
    <section className="pt-10 pb-10">
      <div className="rise flex flex-col items-center text-center">
        <span className="pulse-ring grid size-16 place-items-center rounded-full border border-mint/40 bg-mint/12 text-mint">
          <CheckIcon className="size-8" />
        </span>
        <h1 className="mt-5 font-display text-[30px] sm:text-[36px]">Horário reservado</h1>
        <p className="mt-2 max-w-md text-[15px] text-muted">
          {booking.status === 'confirmado'
            ? 'Já está confirmado na agenda da barbearia.'
            : 'A barbearia recebe agora e confirma pelo WhatsApp. Sua vaga já está bloqueada.'}
        </p>
      </div>

      <Card className="mt-7 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line bg-ink-2/60 px-4 py-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-faint">Código</span>
          <span className="font-mono text-[17px] font-semibold tracking-[0.14em] text-brass">{booking.code}</span>
        </div>
        <dl className="divide-y divide-line-soft">
          <Row k="Serviço" v={`${booking.service.name} · ${duration(booking.service.duration_min)}`} />
          <Row k="Quando" v={`${dayStr}, ${hhmm(d, tz)}`} />
          <Row k="Com" v={booking.professional.nickname ?? booking.professional.name} />
          <Row k="Valor" v={brl(booking.price_cents)} />
          {booking.shop.address && <Row k="Onde" v={booking.shop.address} />}
        </dl>
      </Card>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <a href={icsHref} download={`${booking.code}.ics`}>
          <Button variant="outline" className="w-full" size="lg">Salvar no calendário</Button>
        </a>
        {booking.shop.whatsapp && (
          <a href={waLink(booking.shop.whatsapp, waMsg)} target="_blank" rel="noreferrer">
            <Button variant="outline" className="w-full" size="lg" icon={<WhatsIcon className="size-4" />}>
              Falar com a barbearia
            </Button>
          </a>
        )}
      </div>

      <div className="mt-6 rounded-card border border-line bg-surface p-4">
        <p className="text-[13.5px] text-muted">
          Guarde o código <span className="font-mono text-cream">{booking.code}</span>. Com ele e o seu WhatsApp você
          {' '}<Link to={`/meu-agendamento?codigo=${booking.code}`} className="text-brass underline underline-offset-4">remarca ou cancela sozinho</Link>,
          sem precisar ligar.
        </p>
      </div>

      <p className="mt-8 text-center text-[12px] text-faint">
        Agenda operada por <Link to="/" className="text-muted underline underline-offset-4">Na Régua</Link>
      </p>
    </section>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <dt className="text-[13px] text-faint">{k}</dt>
      <dd className="text-right text-[14px] text-cream">{v}</dd>
    </div>
  )
}

function buildIcs(b: BookingCard, tz: string) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Na Regua//PT-BR',
    'BEGIN:VEVENT',
    `UID:${b.code}@naregua`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(b.starts_at)}`,
    `DTEND:${stamp(b.ends_at)}`,
    `SUMMARY:${b.service.name} - ${b.shop.name}`,
    `DESCRIPTION:Com ${b.professional.nickname ?? b.professional.name}. Codigo ${b.code}.`,
    b.shop.address ? `LOCATION:${b.shop.address.replace(/,/g, '\\,')}` : '',
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Seu horario e daqui a 2 horas',
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean)
  void tz
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`
}

/* ------------------------------ auxiliares ------------------------------ */

function BackLink({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1.5 text-[13px] text-faint transition-colors hover:text-cream">
      <ArrowIcon className="size-3.5 rotate-180" />
      {label}
    </button>
  )
}

function ShopFooter({ payload }: { payload: Awaited<ReturnType<typeof getPublicShop>> }) {
  const { shop, hours } = payload
  const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

  return (
    <footer className="mx-auto mt-14 w-full max-w-3xl px-4 sm:px-6">
      <div className="grid gap-6 border-t border-line pt-8 sm:grid-cols-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-faint">Funcionamento</p>
          <ul className="mt-3 space-y-1.5 text-[13.5px]">
            {WD.map((name, i) => {
              const h = hours.find((x) => x.weekday === i)
              return (
                <li key={i} className="flex justify-between gap-4">
                  <span className="text-muted">{name}</span>
                  <span className={cx('tabular', h ? 'text-cream' : 'text-faint')}>
                    {h ? `${fmt(h.opens_min)} às ${fmt(h.closes_min)}` : 'fechado'}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-faint">A casa</p>
          {shop.about && <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{shop.about}</p>}
          <div className="mt-4 space-y-2 text-[13.5px]">
            {shop.address && (
              <p className="flex items-start gap-2 text-muted"><PinIcon className="mt-0.5 size-4 shrink-0 text-faint" />{shop.address}</p>
            )}
            {shop.whatsapp && (
              <a href={waLink(shop.whatsapp, 'Olá! Vim pela página de agendamento.')} target="_blank" rel="noreferrer"
                className="flex items-center gap-2 text-muted transition-colors hover:text-cream">
                <WhatsIcon className="size-4 shrink-0 text-faint" />WhatsApp da barbearia
              </a>
            )}
            {shop.instagram && (
              <a href={`https://instagram.com/${shop.instagram}`} target="_blank" rel="noreferrer"
                className="flex items-center gap-2 text-muted transition-colors hover:text-cream">
                <InstaIcon className="size-4 shrink-0 text-faint" />@{shop.instagram}
              </a>
            )}
          </div>
        </div>
      </div>
      <div className="mt-8 flex items-center justify-between border-t border-line py-6">
        <Link to="/" className="opacity-70 transition-opacity hover:opacity-100"><Logo /></Link>
        <Link to="/meu-agendamento" className="text-[13px] text-muted underline underline-offset-4 hover:text-cream">
          Já tenho horário
        </Link>
      </div>
    </footer>
  )
}

function BookingSkeleton() {
  return (
    <div className="min-h-dvh bg-ink">
      <div className="border-b border-line px-4 py-3">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
          <Skeleton className="size-10 rounded-xl" />
          <div className="flex-1 space-y-1.5"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-28" /></div>
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-3xl gap-3 px-4 pt-10 sm:px-6">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-5 w-full max-w-md" />
        <div className="mt-4 grid gap-2.5">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px]" />)}
        </div>
      </div>
      <div className="mt-10 flex justify-center"><Spinner className="size-5 text-faint" /></div>
    </div>
  )
}
