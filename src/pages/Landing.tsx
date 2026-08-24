import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowIcon, Avatar, BanIcon, Button, Card, ChartIcon, CheckIcon, ClockIcon, Eyebrow,
  HourglassIcon, Logo, RulerRule, SparkIcon, Spinner, UsersIcon, WhatsIcon, cx,
} from '../components/ui'
import { getAvailableDays, getPublicShop } from '../lib/api'
import { brl, brlShort, duration } from '../lib/format'
import { DEMO_SLUG, HAS_DEMO } from '../lib/supabase'
import { addDaysKey, todayKey, weekdayShort } from '../lib/tz'
import { useAsync } from '../lib/useAsync'

export default function Landing() {
  return (
    <div className="bg-ink">
      <Nav />
      <Hero />
      {HAS_DEMO && <LiveProof />}
      <Calculator />
      <Engine />
      <ClientFlow />
      <PanelPreview />
      <Retention />
      <Pricing />
      <Faq />
      <FinalCta />
      <Footer />
    </div>
  )
}

/* --------------------------------- nav --------------------------------- */

function Nav() {
  const [solid, setSolid] = useState(false)
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={cx(
      'fixed inset-x-0 top-0 z-50 transition-colors duration-300',
      solid ? 'border-b border-line bg-ink/85 backdrop-blur-lg' : 'border-b border-transparent',
    )}>
      <div className="mx-auto flex w-full max-w-6xl items-center gap-6 px-4 py-3.5 sm:px-6">
        <Link to="/"><Logo /></Link>
        <nav className="ml-auto hidden items-center gap-6 text-[13.5px] text-muted md:flex">
          <a href="#motor" className="transition-colors hover:text-cream">Como funciona</a>
          <a href="#painel" className="transition-colors hover:text-cream">Painel</a>
          <a href="#preco" className="transition-colors hover:text-cream">Preço</a>
          {HAS_DEMO && (
            <Link to={`/b/${DEMO_SLUG}`} className="transition-colors hover:text-cream">Ver agendando</Link>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Link to="/entrar" className="hidden text-[13.5px] text-muted transition-colors hover:text-cream sm:block">
            Entrar
          </Link>
          <Link to="/entrar?modo=criar"><Button size="sm">Criar minha barbearia</Button></Link>
        </div>
      </div>
    </header>
  )
}

/* -------------------------------- hero -------------------------------- */

function Hero() {
  return (
    <section className="relative overflow-hidden px-4 pb-16 pt-32 sm:px-6 sm:pt-40">
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-70"
        style={{ background: 'radial-gradient(70% 55% at 50% -10%, rgba(224,163,62,0.14), transparent 70%)' }}
      />
      <div className="mx-auto w-full max-w-6xl">
        <div className="rise flex flex-col items-center text-center">
          <Eyebrow>Agenda para barbearia</Eyebrow>
          <h1 className="mt-5 max-w-4xl font-display text-[42px] leading-[0.98] sm:text-[68px]">
            Todo buraco na agenda<br />
            <span className="text-brass">é dinheiro parado</span> na cadeira.
          </h1>
          <p className="mt-6 max-w-xl text-[16.5px] leading-relaxed text-muted sm:text-[18px]">
            O Na Régua não mostra uma lista de horários bonitinha. Ele calcula, na hora, o que
            cabe de verdade: tempo do serviço, expediente de cada barbeiro e o que já está marcado.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/entrar?modo=criar">
              <Button size="lg" icon={<SparkIcon className="size-4" />}>Criar minha barbearia</Button>
            </Link>
            {HAS_DEMO ? (
              <Link to={`/b/${DEMO_SLUG}`}>
                <Button size="lg" variant="outline">Agendar numa barbearia de verdade</Button>
              </Link>
            ) : (
              <a href="#motor"><Button size="lg" variant="outline">Ver como funciona</Button></a>
            )}
          </div>
          <p className="mt-4 font-mono text-[11.5px] text-faint">
            {HAS_DEMO
              ? 'demonstração aberta · sem cadastro · dados reais no banco'
              : 'sem taxa por agendamento · cancele quando quiser'}
          </p>
        </div>
      </div>
    </section>
  )
}

/* ----------------------------- prova ao vivo ----------------------------- */

function LiveProof() {
  const shopQ = useAsync(() => getPublicShop(DEMO_SLUG), [])
  const payload = shopQ.data
  const tz = payload?.shop.timezone ?? 'America/Sao_Paulo'
  const service = payload?.services.find((s) => s.duration_min >= 40) ?? payload?.services[0]

  const daysQ = useAsync(
    () => getAvailableDays(DEMO_SLUG, service!.id, null, todayKey(tz), addDaysKey(todayKey(tz), 13)),
    [service?.id, tz],
    Boolean(service),
  )

  const days = useMemo(() => {
    const map = new Map((daysQ.data ?? []).map((d) => [d.day, d.free]))
    return Array.from({ length: 14 }, (_, i) => {
      const k = addDaysKey(todayKey(tz), i)
      return { day: k, free: map.get(k) ?? 0 }
    })
  }, [daysQ.data, tz])

  const max = Math.max(1, ...days.map((d) => d.free))
  const total = days.reduce((a, d) => a + d.free, 0)
  const loading = shopQ.loading || daysQ.loading

  return (
    <section className="px-4 pb-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-ink-2/50 px-5 py-3.5">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-mint opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-mint" />
            </span>
            <p className="text-[13px] text-cream">
              Consultado agora na <span className="font-semibold">{payload?.shop.name ?? 'barbearia demo'}</span>
            </p>
            <p className="ml-auto font-mono text-[11px] text-faint">
              {service ? `${service.name} · ${duration(service.duration_min)}` : '—'}
            </p>
          </div>

          <div className="grid gap-6 p-5 lg:grid-cols-[1.4fr_1fr] lg:p-7">
            <div>
              <p className="font-display text-[15px] text-muted">Vagas livres nos próximos 14 dias</p>
              {loading ? (
                <div className="mt-5 flex h-32 items-end gap-1.5">
                  {Array.from({ length: 14 }, (_, i) => (
                    <div key={i} className="shimmer flex-1 rounded-t" style={{ height: `${30 + (i % 5) * 14}%` }} />
                  ))}
                </div>
              ) : (
                <>
                  <div className="mt-5 flex h-32 items-end gap-1.5">
                    {days.map((d, i) => (
                      <div key={d.day} className="group relative flex flex-1 flex-col justify-end">
                        <div
                          className={cx('rounded-t-[3px] transition-all duration-700',
                            d.free === 0 ? 'bg-rust/40' : 'bg-brass/60 group-hover:bg-brass')}
                          style={{
                            height: `${Math.max((d.free / max) * 100, 4)}%`,
                            transitionDelay: `${i * 35}ms`,
                          }}
                        />
                        <span className="absolute -top-5 left-1/2 hidden -translate-x-1/2 font-mono text-[10px] text-cream group-hover:block">
                          {d.free}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-[9.5px] uppercase text-faint">
                    {days.filter((_, i) => i % 2 === 0).map((d) => (
                      <span key={d.day}>{weekdayShort(d.day)}</span>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-col justify-center gap-4 border-t border-line pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <div>
                <p className="font-display text-[46px] font-black leading-none tabular text-brass">
                  {loading ? <Spinner className="size-8" /> : total}
                </p>
                <p className="mt-1 text-[13.5px] text-muted">
                  horários que realmente cabem na agenda desta barbearia agora
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(payload?.professionals ?? []).slice(0, 3).map((p) => (
                  <span key={p.id} className="flex items-center gap-1.5 rounded-pill border border-line bg-ink-2 px-2 py-1">
                    <Avatar name={p.name} color={p.color} size={18} />
                    <span className="text-[11.5px] text-muted">{p.nickname ?? p.name}</span>
                  </span>
                ))}
              </div>
              <Link to={`/b/${DEMO_SLUG}`}>
                <Button variant="outline" className="w-full" icon={<ArrowIcon className="size-4" />}>
                  Marcar um horário de verdade
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </section>
  )
}

/* ------------------------------ calculadora ------------------------------ */

function Calculator() {
  const [chairs, setChairs] = useState(3)
  const [price, setPrice] = useState(55)
  const [hours, setHours] = useState(10)
  const [days, setDays] = useState(6)
  const [occ, setOcc] = useState(58)
  const [noShow, setNoShow] = useState(8)

  const cut = 50 // minutos por atendimento, média
  const slotsMonth = (chairs * hours * 60 * days * 4.33) / cut
  const idleSlots = slotsMonth * (1 - occ / 100)
  const idleMoney = idleSlots * price
  const noShowMoney = slotsMonth * (occ / 100) * (noShow / 100) * price
  const tenPoints = slotsMonth * 0.1 * price

  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="max-w-2xl">
          <Eyebrow>A conta que ninguém faz</Eyebrow>
          <h2 className="mt-4 font-display text-[32px] sm:text-[42px]">
            Quanto sua cadeira vazia custou no mês passado?
          </h2>
          <p className="mt-3 text-[16px] text-muted">
            Mexa nos números da sua barbearia. Não é estimativa de marketing, é aritmética de cadeira parada.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <Card className="p-5">
            <div className="grid gap-5">
              <Slider label="Cadeiras" value={chairs} min={1} max={8} step={1} onChange={setChairs} fmt={(v) => `${v}`} />
              <Slider label="Preço médio do serviço" value={price} min={25} max={200} step={5} onChange={setPrice} fmt={(v) => `R$ ${v}`} />
              <Slider label="Horas abertas por dia" value={hours} min={4} max={14} step={1} onChange={setHours} fmt={(v) => `${v}h`} />
              <Slider label="Dias por semana" value={days} min={3} max={7} step={1} onChange={setDays} fmt={(v) => `${v}`} />
              <Slider label="Ocupação hoje" value={occ} min={20} max={95} step={1} onChange={setOcc} fmt={(v) => `${v}%`} />
              <Slider label="Clientes que furam" value={noShow} min={0} max={30} step={1} onChange={setNoShow} fmt={(v) => `${v}%`} />
            </div>
          </Card>

          <div className="grid content-start gap-3">
            <Card className="border-rust/25 bg-gradient-to-br from-rust/[0.07] to-transparent p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">Cadeira parada por mês</p>
              <p className="mt-1.5 font-display text-[44px] font-black leading-none tabular text-rust">
                {brl(Math.round(idleMoney * 100))}
              </p>
              <p className="mt-1.5 text-[13.5px] text-muted">
                São ~{Math.round(idleSlots)} atendimentos que caberiam e não aconteceram.
              </p>
            </Card>

            <Card className="p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">Quem marcou e não veio</p>
              <p className="mt-1.5 font-display text-[30px] font-extrabold leading-none tabular text-cream">
                {brl(Math.round(noShowMoney * 100))}
              </p>
              <p className="mt-1.5 text-[13.5px] text-muted">
                Horário bloqueado, cliente ausente, ninguém no lugar.
              </p>
            </Card>

            <Card className="border-brass/30 bg-brass/[0.06] p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-brass/70">Cada 10 pontos de ocupação</p>
              <p className="mt-1.5 font-display text-[30px] font-extrabold leading-none tabular text-brass">
                + {brl(Math.round(tenPoints * 100))} <span className="text-[15px] font-semibold text-muted">/mês</span>
              </p>
              <p className="mt-1.5 text-[13.5px] text-muted">
                É por isso que o Na Régua mostra os buracos da agenda em vez de esconder.
              </p>
            </Card>
          </div>
        </div>
      </div>
    </section>
  )
}

function Slider({
  label, value, min, max, step, onChange, fmt,
}: {
  label: string; value: number; min: number; max: number; step: number
  onChange: (v: number) => void; fmt: (v: number) => string
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-[13.5px] text-muted">{label}</span>
        <span className="font-display text-[17px] font-extrabold tabular text-cream">{fmt(value)}</span>
      </span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-pill bg-line accent-[var(--color-brass)]"
        style={{
          background: `linear-gradient(to right, var(--color-brass) ${((value - min) / (max - min)) * 100}%, var(--color-line) ${((value - min) / (max - min)) * 100}%)`,
        }}
      />
    </label>
  )
}

/* -------------------------------- motor -------------------------------- */

const ENGINE_ROWS = [
  {
    old: 'Lista de horários de hora em hora, igual para todo mundo',
    neu: 'Cada vaga nasce do tempo real do serviço mais a folga de limpeza',
  },
  {
    old: 'Combo de 1h15 encaixado num vão de 40 minutos',
    neu: 'Serviço longo só aparece onde ele cabe inteiro',
  },
  {
    old: 'Dois clientes no mesmo barbeiro no mesmo horário',
    neu: 'O banco recusa a sobreposição. Não é validação de tela, é regra de dados',
  },
  {
    old: 'Barbeiro de folga aparecendo disponível',
    neu: 'Expediente por barbeiro, com almoço, folga e bloqueio de agenda',
  },
  {
    old: 'Cliente liga para cancelar e o horário fica preso',
    neu: 'Cliente cancela sozinho pelo código e a vaga volta na hora',
  },
]

function Engine() {
  return (
    <section id="motor" className="border-y border-line bg-ink-2/40 px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="max-w-2xl">
          <Eyebrow>O motor</Eyebrow>
          <h2 className="mt-4 font-display text-[32px] sm:text-[42px]">
            A diferença entre parecer que agenda e agendar.
          </h2>
          <p className="mt-3 text-[16px] text-muted">
            Quase todo sistema de barbearia mostra horários. O trabalho difícil é decidir
            quais horários existem. É isso que roda aqui, dentro do banco de dados.
          </p>
        </div>

        <div className="mt-9 overflow-hidden rounded-card border border-line">
          <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="bg-ink/40 px-5 py-3">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">O jeito comum</p>
            </div>
            <div className="bg-brass/[0.05] px-5 py-3">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-brass">Na Régua</p>
            </div>
          </div>
          {ENGINE_ROWS.map((r) => (
            <div key={r.old} className="grid grid-cols-1 divide-y divide-line border-t border-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="flex items-start gap-3 px-5 py-4">
                <BanIcon className="mt-0.5 size-4 shrink-0 text-faint" />
                <p className="text-[14px] leading-relaxed text-muted">{r.old}</p>
              </div>
              <div className="flex items-start gap-3 bg-brass/[0.03] px-5 py-4">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-brass" />
                <p className="text-[14px] leading-relaxed text-cream">{r.neu}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------------------------- fluxo do cliente ---------------------------- */

function ClientFlow() {
  const steps = [
    { n: '01', t: 'Escolhe o serviço', d: 'Com preço e tempo de cadeira à mostra. Sem surpresa na hora de pagar.' },
    { n: '02', t: 'Escolhe o barbeiro', d: 'Ou marca "tanto faz" e o sistema pega quem liberar primeiro.' },
    { n: '03', t: 'Vê só o que existe', d: 'A régua de dias mostra quantas vagas cada dia ainda tem.' },
    { n: '04', t: 'Confirma com nome e WhatsApp', d: 'Sem senha, sem app, sem e-mail de verificação.' },
  ]

  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <Eyebrow>Do lado do cliente</Eyebrow>
            <h2 className="mt-4 font-display text-[32px] sm:text-[42px]">Quatro toques e o horário é dele.</h2>
          </div>
          {HAS_DEMO && (
            <Link to={`/b/${DEMO_SLUG}`}>
              <Button variant="outline" icon={<ArrowIcon className="size-4" />}>Testar agora</Button>
            </Link>
          )}
        </div>

        <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <Card key={s.n} className="group relative overflow-hidden p-5 transition-colors hover:border-brass/40">
              <span className="font-mono text-[11px] tracking-[0.2em] text-brass">{s.n}</span>
              <p className="mt-2.5 font-display text-[17px] font-bold">{s.t}</p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{s.d}</p>
              <span className="absolute -bottom-6 -right-4 font-display text-[86px] font-black text-line/40 transition-transform group-hover:-translate-y-1">
                {s.n}
              </span>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ----------------------------- painel preview ----------------------------- */

function PanelPreview() {
  const blocks = [
    { pro: 0, top: 0, h: 74, label: 'Gabriel', svc: 'Corte na régua', st: 'ok' },
    { pro: 0, top: 82, h: 52, label: 'Rodrigo', svc: 'Pezinho', st: 'wait' },
    { pro: 1, top: 20, h: 118, label: 'Felipe', svc: 'Corte + Barba', st: 'ok' },
    { pro: 2, top: 0, h: 60, label: 'Bruno', svc: 'Barba', st: 'done' },
    { pro: 2, top: 140, h: 88, label: 'Kaique', svc: 'Platinado', st: 'ok' },
  ]
  const gaps = [{ pro: 1, top: 146, h: 82 }, { pro: 0, top: 142, h: 86 }]
  const pros = [
    { name: 'Dom Vito', color: '#E0A33E' },
    { name: 'Kimura', color: '#5EC8C0' },
    { name: 'Duda', color: '#B58BE8' },
  ]

  return (
    <section id="painel" className="border-y border-line bg-ink-2/40 px-4 py-20 sm:px-6">
      <div className="mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <Eyebrow>Do lado do barbeiro</Eyebrow>
          <h2 className="mt-4 font-display text-[32px] sm:text-[42px]">
            O dia inteiro numa tela só, com os vazios marcados.
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-muted">
            Uma coluna por barbeiro, a linha do agora atravessando a tela e os buracos destacados
            com quanto cada um vale. Arraste o bloco para remarcar: se der conflito, o sistema não deixa.
          </p>
          <ul className="mt-6 grid gap-3">
            {[
              { Icon: ClockIcon, t: 'Arrastar para remarcar, com trava contra sobreposição' },
              { Icon: HourglassIcon, t: 'Fila de espera para preencher o buraco que abriu' },
              { Icon: WhatsIcon, t: 'Mensagem pronta de confirmação, lembrete e atraso' },
              { Icon: ChartIcon, t: 'Comissão por barbeiro fechada sem planilha' },
            ].map(({ Icon, t }) => (
              <li key={t} className="flex items-start gap-3 text-[14.5px] text-cream">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-brass/12 text-brass">
                  <Icon className="size-3.5" />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <Link to="/entrar" className="mt-7 inline-block">
            <Button variant="outline" icon={<ArrowIcon className="size-4" />}>
              {HAS_DEMO ? 'Abrir o painel de demonstração' : 'Entrar no painel'}
            </Button>
          </Link>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-line bg-ink-2/60 px-4 py-2.5">
            <span className="size-2.5 rounded-full bg-rust/60" />
            <span className="size-2.5 rounded-full bg-brass/60" />
            <span className="size-2.5 rounded-full bg-mint/60" />
            <span className="ml-2 font-mono text-[11px] text-faint">agenda · quinta-feira</span>
          </div>
          <div className="flex border-b border-line">
            <div className="w-10 shrink-0 border-r border-line" />
            {pros.map((p) => (
              <div key={p.name} className="flex flex-1 items-center gap-1.5 border-r border-line px-2 py-2 last:border-r-0">
                <span className="size-2 rounded-full" style={{ background: p.color }} />
                <span className="truncate text-[11.5px] font-semibold">{p.name}</span>
              </div>
            ))}
          </div>
          <div className="relative flex h-[264px]">
            <div className="relative w-10 shrink-0 border-r border-line">
              {['09', '10', '11', '12'].map((h, i) => (
                <span key={h} className="absolute right-1.5 font-mono text-[9.5px] text-faint" style={{ top: i * 68 }}>{h}:00</span>
              ))}
            </div>
            {pros.map((p, pi) => (
              <div key={p.name} className="relative flex-1 border-r border-line last:border-r-0">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="absolute inset-x-0 border-t border-line-soft" style={{ top: i * 68 }} />
                ))}
                {gaps.filter((g) => g.pro === pi).map((g, i) => (
                  <div key={i} className="absolute inset-x-1 grid place-items-center rounded-lg border border-dashed border-brass/25 bg-brass/[0.04]"
                    style={{ top: g.top, height: g.h }}>
                    <span className="font-mono text-[9.5px] text-brass/70">55 min · ~{brlShort(6000)}</span>
                  </div>
                ))}
                {blocks.filter((b) => b.pro === pi).map((b, i) => (
                  <div key={i}
                    className={cx('absolute inset-x-1 overflow-hidden rounded-lg border px-1.5 py-1',
                      b.st === 'ok' ? 'border-mint/40 bg-mint/12'
                        : b.st === 'wait' ? 'border-brass/45 bg-brass/12' : 'border-line bg-surface-2')}
                    style={{ top: b.top, height: b.h }}>
                    <p className="truncate text-[11px] font-semibold text-cream">{b.label}</p>
                    <p className="truncate font-mono text-[9.5px] text-muted">{b.svc}</p>
                  </div>
                ))}
              </div>
            ))}
            <div className="pointer-events-none absolute inset-x-0" style={{ top: 96 }}>
              <div className="flex items-center">
                <span className="ml-1 rounded-pill bg-rust px-1.5 py-px font-mono text-[9px] font-semibold text-ink">10:24</span>
                <span className="h-px flex-1 bg-rust/70" />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  )
}

/* ------------------------------- retenção ------------------------------- */

function Retention() {
  const cards = [
    {
      Icon: WhatsIcon,
      t: 'Confirmação sem digitar',
      d: 'Mensagem pronta com nome, serviço e horário. Você só toca em enviar.',
    },
    {
      Icon: BanIcon,
      t: 'Histórico de quem fura',
      d: 'Quem já faltou aparece marcado na agenda antes de você confirmar.',
    },
    {
      Icon: HourglassIcon,
      t: 'Fila de espera',
      d: 'Cancelou às 15h? A fila mostra quem estava esperando exatamente essa janela.',
    },
    {
      Icon: UsersIcon,
      t: 'Quem sumiu',
      d: 'Lista de clientes que não voltam há mais de 45 dias, com o quanto isso vale.',
    },
  ]

  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="max-w-2xl">
          <Eyebrow>Anti-furo</Eyebrow>
          <h2 className="mt-4 font-display text-[32px] sm:text-[42px]">
            Marcar é fácil. Difícil é o cliente aparecer.
          </h2>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(({ Icon, t, d }) => (
            <Card key={t} className="p-5 transition-colors hover:border-brass/40">
              <span className="grid size-10 place-items-center rounded-xl bg-brass/10 text-brass">
                <Icon className="size-5" />
              </span>
              <p className="mt-3.5 font-display text-[16.5px] font-bold">{t}</p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{d}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------- preço -------------------------------- */

export function PricingCards({ compact = false }: { compact?: boolean }) {
  const [annual, setAnnual] = useState(false)
  const plans = [
    {
      name: 'Cadeira só',
      chairs: '1 barbeiro',
      month: 39,
      pitch: 'Para quem toca sozinho e quer parar de responder WhatsApp no meio do corte.',
      feats: ['Página pública de agendamento', 'Agenda visual do dia', 'Cliente remarca e cancela sozinho', 'Financeiro e ticket médio'],
    },
    {
      name: 'Barbearia',
      chairs: 'até 5 barbeiros',
      month: 89,
      pitch: 'O time inteiro na mesma agenda, cada um com seu expediente e sua comissão.',
      feats: ['Tudo do Cadeira só', 'Expediente e folga por barbeiro', 'Comissão fechada por profissional', 'Fila de espera e encaixe', 'Histórico de faltas por cliente'],
      best: true,
    },
    {
      name: 'Rede',
      chairs: 'barbeiros ilimitados',
      month: 189,
      pitch: 'Mais de uma unidade, com comparativo entre elas.',
      feats: ['Tudo da Barbearia', 'Unidades ilimitadas', 'Relatório consolidado', 'Suporte no WhatsApp em horário comercial'],
    },
  ]

  return (
    <>
      <div className="flex justify-center">
        <div className="inline-flex items-center gap-1 rounded-pill border border-line bg-surface p-1">
          {[false, true].map((v) => (
            <button key={String(v)} onClick={() => setAnnual(v)}
              className={cx('rounded-pill px-4 py-1.5 text-[13px] font-medium transition-colors',
                annual === v ? 'bg-brass text-ink' : 'text-muted hover:text-cream')}>
              {v ? 'Anual · 2 meses grátis' : 'Mensal'}
            </button>
          ))}
        </div>
      </div>

      <div className={cx('mt-7 grid gap-3', compact ? 'lg:grid-cols-3' : 'lg:grid-cols-3')}>
        {plans.map((p) => {
          const value = annual ? Math.round(p.month * 10 / 12) : p.month
          return (
            <Card key={p.name} className={cx('relative flex flex-col p-6', p.best && 'border-brass/50 bg-brass/[0.04]')}>
              {p.best && (
                <span className="absolute -top-2.5 left-6 rounded-pill bg-brass px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink">
                  mais escolhido
                </span>
              )}
              <p className="font-display text-[19px] font-extrabold">{p.name}</p>
              <p className="font-mono text-[11.5px] uppercase tracking-wider text-faint">{p.chairs}</p>
              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="font-display text-[40px] font-black leading-none tabular">R$ {value}</span>
                <span className="text-[13.5px] text-muted">/mês</span>
              </p>
              {annual && <p className="mt-1 font-mono text-[11px] text-mint">cobrado {brl(p.month * 10 * 100)} por ano</p>}
              <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{p.pitch}</p>
              <ul className="mt-5 grid flex-1 gap-2.5">
                {p.feats.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-[13.5px]">
                    <CheckIcon className={cx('mt-0.5 size-4 shrink-0', p.best ? 'text-brass' : 'text-mint')} />
                    {f}
                  </li>
                ))}
              </ul>
              <Link to="/entrar?modo=criar" className="mt-6">
                <Button variant={p.best ? 'primary' : 'outline'} className="w-full" size="lg">
                  Começar
                </Button>
              </Link>
            </Card>
          )
        })}
      </div>
      <p className="mt-5 text-center text-[13px] text-muted">
        Sem comissão por agendamento. O que o cliente paga na cadeira é 100% seu.
      </p>
    </>
  )
}

function Pricing() {
  return (
    <section id="preco" className="border-y border-line bg-ink-2/40 px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-5xl">
        <div className="text-center">
          <Eyebrow className="justify-center">Preço</Eyebrow>
          <h2 className="mt-4 font-display text-[32px] sm:text-[42px]">Você paga por cadeira, não por cliente.</h2>
          <p className="mx-auto mt-3 max-w-lg text-[16px] text-muted">
            Cobrar percentual do corte é cobrar mais de quem trabalha mais. Aqui o preço é fixo.
          </p>
        </div>
        <div className="mt-9"><PricingCards /></div>
      </div>
    </section>
  )
}

/* --------------------------------- faq --------------------------------- */

const FAQ = [
  {
    q: 'Meus clientes precisam baixar algo ou criar senha?',
    a: 'Não. A página de agendamento abre no navegador do celular. O cliente escolhe o serviço, o barbeiro e o horário, e confirma com nome e WhatsApp. Só isso.',
  },
  {
    q: 'E se dois clientes tentarem o mesmo horário ao mesmo tempo?',
    a: 'Só um consegue. A trava contra sobreposição fica no banco de dados, não na tela: mesmo em dois celulares simultâneos, o segundo recebe um aviso para escolher outro horário.',
  },
  {
    q: 'Cada barbeiro pode ter horário diferente?',
    a: 'Sim, e é isso que faz a agenda bater com a realidade. Você define os dias, os horários e até o intervalo do almoço de cada um. Também dá para bloquear período de férias ou curso.',
  },
  {
    q: 'Como recebo o pagamento?',
    a: 'Direto do cliente, como você já faz: dinheiro, Pix, cartão na maquininha. O Na Régua organiza a agenda e fecha o quanto entrou e a comissão de cada barbeiro. Não tocamos no seu dinheiro.',
  },
  {
    q: 'Posso testar antes de pagar?',
    a: 'A demonstração está aberta nesta página, com uma barbearia completa e dados reais. Criar sua própria conta também é livre: você só decide o plano quando quiser publicar seu link.',
  },
  {
    q: 'E se eu quiser encaixar alguém que chegou na porta?',
    a: 'O botão Encaixar coloca o cliente direto na agenda, ignorando a antecedência mínima. O sistema só recusa se bater com outro atendimento do mesmo barbeiro.',
  },
]

function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <Eyebrow>Perguntas</Eyebrow>
        <h2 className="mt-4 font-display text-[32px] sm:text-[42px]">O que sempre perguntam.</h2>
        <div className="mt-8 divide-y divide-line border-y border-line">
          {FAQ.map((f, i) => (
            <div key={f.q}>
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-start justify-between gap-4 py-4 text-left"
                aria-expanded={open === i}
              >
                <span className="font-display text-[16.5px] font-bold">{f.q}</span>
                <span className={cx('mt-1 shrink-0 text-brass transition-transform duration-300', open === i && 'rotate-45')}>
                  <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M10 4v12M4 10h12" strokeLinecap="round" />
                  </svg>
                </span>
              </button>
              <div className={cx('grid transition-all duration-300', open === i ? 'grid-rows-[1fr] pb-5' : 'grid-rows-[0fr]')}>
                <p className="overflow-hidden text-[14.5px] leading-relaxed text-muted">{f.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------- cta / rodapé ------------------------------- */

function FinalCta() {
  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-4xl overflow-hidden rounded-card border border-brass/25 bg-gradient-to-b from-brass/[0.09] to-transparent px-6 py-14 text-center">
        <RulerRule className="mx-auto mb-8 max-w-xs opacity-60" />
        <h2 className="font-display text-[34px] leading-[1.05] sm:text-[46px]">
          Sua agenda pode<br />parar de ter buraco hoje.
        </h2>
        <p className="mx-auto mt-4 max-w-md text-[16px] text-muted">
          Cadastra a barbearia, joga os serviços e cola o link na bio. O primeiro agendamento
          costuma entrar antes de você terminar o próximo corte.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/entrar?modo=criar"><Button size="lg">Criar minha barbearia</Button></Link>
          {HAS_DEMO && (
            <Link to={`/b/${DEMO_SLUG}`}><Button size="lg" variant="outline">Ver a demonstração</Button></Link>
          )}
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-line px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo />
          <p className="mt-2.5 max-w-xs text-[13px] text-muted">
            Agenda para barbearia que respeita o tempo da cadeira.
          </p>
        </div>
        <nav className="grid gap-2 text-[13.5px] sm:grid-cols-2 sm:gap-x-10">
          {HAS_DEMO && (
            <Link to={`/b/${DEMO_SLUG}`} className="text-muted transition-colors hover:text-cream">Página de agendamento</Link>
          )}
          <Link to="/meu-agendamento" className="text-muted transition-colors hover:text-cream">Já tenho horário</Link>
          <Link to="/precos" className="text-muted transition-colors hover:text-cream">Preços</Link>
          <Link to="/entrar" className="text-muted transition-colors hover:text-cream">Área do barbeiro</Link>
        </nav>
      </div>
      <p className="mx-auto mt-8 w-full max-w-6xl font-mono text-[11px] text-faint">
        Agendamento online para barbearia. Preço fixo por cadeira, sem comissão sobre o corte.
      </p>
    </footer>
  )
}
