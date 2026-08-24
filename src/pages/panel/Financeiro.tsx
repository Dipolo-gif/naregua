import { useMemo, useState } from 'react'
import { Avatar, Card, EmptyState, Segmented, Skeleton, Stat, cx } from '../../components/ui'
import { getStats } from '../../lib/api'
import { brl, brlShort, pct } from '../../lib/format'
import { addDaysKey, shortDate, todayKey } from '../../lib/tz'
import { useAsync } from '../../lib/useAsync'
import { usePanel } from './PanelLayout'

type Range = '0' | '6' | '29' | '89' | 'frente'
const RANGE_LABEL: Record<Range, string> = {
  '0': 'Hoje', '6': '7 dias', '29': '30 dias', '89': '90 dias', frente: 'O que vem',
}

export default function Financeiro() {
  const { shop } = usePanel()
  const tz = shop.timezone
  const [range, setRange] = useState<Range>('29')

  const hoje = todayKey(tz)
  const ahead = range === 'frente'
  const from = ahead ? hoje : addDaysKey(hoje, -Number(range))
  const to = ahead ? addDaysKey(hoje, 30) : hoje

  const q = useAsync(() => getStats(shop.id, from, to), [shop.id, from, to])
  const s = q.data

  const occupancy = s && s.capacity_min ? (s.booked_min / s.capacity_min) * 100 : 0
  const lostShare = s && s.revenue_cents + s.lost_cents > 0
    ? (s.lost_cents / (s.revenue_cents + s.lost_cents)) * 100 : 0

  const maxDay = useMemo(
    () => Math.max(1, ...(s?.by_day ?? []).map((d) => d.revenue_cents + d.expected_cents)),
    [s],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px]">Caixa</h1>
          <p className="font-mono text-[11.5px] text-faint">{shortDate(from)} até {shortDate(to)}</p>
        </div>
        <Segmented
          value={range}
          onChange={setRange}
          options={(Object.keys(RANGE_LABEL) as Range[]).map((v) => ({ value: v, label: RANGE_LABEL[v] }))}
        />
      </div>

      {q.loading || !s ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Stat
              label={ahead ? 'Já fechado à frente' : 'Fechado no período'}
              value={brl(s.revenue_cents)} sub={`${s.done} atendimentos`} accent="text-mint"
            />
            <Stat
              label={ahead ? 'Previsto nos próximos 30 dias' : 'Marcado e não fechado'}
              value={brl(s.expected_cents)}
              sub={`${s.pending + s.confirmed} agendamento${s.pending + s.confirmed === 1 ? '' : 's'}`}
              accent="text-brass"
            />
            <Stat label="Ticket médio" value={brl(s.ticket_cents)} sub={`${s.new_clients} clientes novos`} />
            <Stat
              label={ahead ? 'Agenda já preenchida' : 'Ocupação da cadeira'}
              value={pct(occupancy)}
              sub={`${Math.round(s.booked_min / 60)}h de ${Math.round(s.capacity_min / 60)}h abertas`}
              accent={occupancy > 70 ? 'text-mint' : occupancy > 45 ? 'text-cream' : 'text-rust'}
            />
          </div>

          <Card className={cx('p-4', s.lost_cents > 0 && 'border-rust/25')}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">Dinheiro que escorreu</p>
                <p className="mt-1 font-display text-[26px] font-extrabold tabular text-rust">{brl(s.lost_cents)}</p>
                <p className="text-[12.5px] text-muted">
                  {s.no_show} falta{s.no_show === 1 ? '' : 's'} e {s.canceled} cancelamento{s.canceled === 1 ? '' : 's'}
                  {lostShare > 0 && <> · {pct(lostShare)} do que estava marcado</>}
                </p>
              </div>
              <div className="w-full max-w-xs">
                <div className="flex h-2.5 overflow-hidden rounded-pill bg-line">
                  <div className="bg-mint" style={{ width: `${100 - lostShare}%` }} />
                  <div className="bg-rust" style={{ width: `${lostShare}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-faint">
                  <span>entrou</span><span>perdeu</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <p className="mb-4 font-display text-[15px]">Movimento por dia</p>
            {!s.by_day.length ? (
              <EmptyState title="Sem movimento no período" />
            ) : (
              <div className="flex h-44 items-end gap-[3px] overflow-x-auto">
                {s.by_day.map((d) => {
                  const h1 = (d.revenue_cents / maxDay) * 100
                  const h2 = (d.expected_cents / maxDay) * 100
                  return (
                    <div key={d.day} className="group relative flex min-w-[10px] flex-1 flex-col justify-end gap-px"
                      title={`${d.day}: ${brl(d.revenue_cents)} fechado, ${brl(d.expected_cents)} previsto`}>
                      <div className="rounded-t-[3px] bg-brass/35 transition-colors group-hover:bg-brass/60" style={{ height: `${h2}%` }} />
                      <div className="rounded-b-[3px] bg-mint/80 transition-colors group-hover:bg-mint" style={{ height: `${h1}%` }} />
                      <span className="absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-cream group-hover:block">
                        {brlShort(d.revenue_cents + d.expected_cents)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="mt-3 flex gap-4 font-mono text-[10.5px] text-faint">
              <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-mint/80" />fechado</span>
              <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-brass/35" />previsto</span>
            </div>
          </Card>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card className="p-4">
              <p className="mb-3 font-display text-[15px]">Por barbeiro</p>
              <div className="space-y-3">
                {s.by_pro.map((p) => {
                  const occ = p.capacity_min ? (p.booked_min / p.capacity_min) * 100 : 0
                  return (
                    <div key={p.id} className="rounded-xl border border-line bg-ink-2/50 p-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.name} color={p.color} size={30} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold">{p.nickname ?? p.name}</p>
                          <p className="font-mono text-[11px] text-faint">
                            {p.done} cortes · {p.no_show} falta{p.no_show === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-display text-[16px] font-extrabold tabular">{brl(p.revenue_cents)}</p>
                          <p className="font-mono text-[10.5px] text-brass">
                            comissão {brl(p.commission_cents)} ({Math.round(p.commission_pct)}%)
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-pill bg-line">
                          <div className="h-full rounded-pill transition-all"
                            style={{ width: `${Math.min(occ, 100)}%`, background: p.color }} />
                        </div>
                        <span className="w-20 shrink-0 text-right font-mono text-[10.5px] text-faint">
                          {pct(occ)} cadeira
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>

            <Card className="p-4">
              <p className="mb-3 font-display text-[15px]">O que mais rende</p>
              <div className="space-y-2">
                {s.by_service.filter((x) => x.done > 0).map((sv) => {
                  const top = s.by_service[0]?.revenue_cents || 1
                  return (
                    <div key={sv.id}>
                      <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                        <span className="truncate">{sv.name}</span>
                        <span className="shrink-0 font-mono tabular text-muted">
                          {sv.done}x · <span className="text-cream">{brl(sv.revenue_cents)}</span>
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-pill bg-line">
                        <div className="h-full rounded-pill bg-brass/70" style={{ width: `${(sv.revenue_cents / top) * 100}%` }} />
                      </div>
                    </div>
                  )
                })}
                {!s.by_service.some((x) => x.done > 0) && <EmptyState title="Nada concluído ainda" />}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
