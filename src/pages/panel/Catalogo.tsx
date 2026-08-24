import { useEffect, useMemo, useState } from 'react'
import {
  Avatar, Button, Card, Field, Input, Modal, PlusIcon, ScissorsIcon, Segmented,
  Skeleton, Textarea, cx, useToast,
} from '../../components/ui'
import {
  listProServices, replaceShifts, savePro, saveService, setProServices,
} from '../../lib/api'
import { brl, duration } from '../../lib/format'
import { errMsg } from '../../lib/supabase'
import type { Professional, Service, WorkShift } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { usePanel } from './PanelLayout'

const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const COLORS = ['#E0A33E', '#5EC8C0', '#B58BE8', '#4FBF8B', '#E0685B', '#8FB8E8']

const toHM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }

export default function Catalogo() {
  const { services, pros, reload } = usePanel()
  const [tab, setTab] = useState<'equipe' | 'servicos'>('equipe')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px]">Equipe e serviços</h1>
          <p className="font-mono text-[11.5px] text-faint">
            {pros.filter((p) => p.active).length} barbeiros · {services.filter((s) => s.active).length} serviços
          </p>
        </div>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[{ value: 'equipe', label: 'Equipe' }, { value: 'servicos', label: 'Serviços' }]}
        />
      </div>

      {tab === 'equipe' ? <Equipe onChanged={reload} /> : <Servicos onChanged={reload} />}
    </div>
  )
}

/* ------------------------------ serviços ------------------------------ */

function Servicos({ onChanged }: { onChanged: () => void }) {
  const { shop, services } = usePanel()
  const toast = useToast()
  const [edit, setEdit] = useState<Partial<Service> | null>(null)

  return (
    <>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => (
          <Card key={s.id} className={cx('p-3.5', !s.active && 'opacity-50')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-bold">{s.name}</p>
                <p className="font-mono text-[11.5px] text-faint">
                  {duration(s.duration_min)}{s.buffer_min ? ` + ${s.buffer_min}min de limpeza` : ''}
                </p>
              </div>
              <p className="shrink-0 font-display text-[16px] font-extrabold tabular text-brass">{brl(s.price_cents)}</p>
            </div>
            {s.description && <p className="mt-2 line-clamp-2 text-[12.5px] text-muted">{s.description}</p>}
            <Button size="sm" variant="ghost" className="mt-2.5 -ml-2" onClick={() => setEdit(s)}>Editar</Button>
          </Card>
        ))}
        <button
          onClick={() => setEdit({ name: '', price_cents: 5000, duration_min: 45, buffer_min: 5, active: true, sort_order: services.length + 1 })}
          className="grid min-h-[120px] place-items-center rounded-card border border-dashed border-line text-muted transition-colors hover:border-brass/50 hover:text-cream"
        >
          <span className="flex flex-col items-center gap-1.5">
            <PlusIcon className="size-5" />
            <span className="text-[13px]">Novo serviço</span>
          </span>
        </button>
      </div>

      <Modal
        open={Boolean(edit)}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Editar serviço' : 'Novo serviço'}
        footer={
          <Button
            className="w-full"
            onClick={async () => {
              try {
                await saveService(shop.id, edit!)
                toast('Serviço salvo.', 'ok'); setEdit(null); onChanged()
              } catch (e) { toast(errMsg(e), 'err') }
            }}
          >
            Salvar
          </Button>
        }
      >
        {edit && (
          <div className="grid gap-3.5">
            <Field label="Nome">
              <Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label="Descrição" hint="É o que o cliente lê na hora de escolher.">
              <Textarea rows={2} value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Preço (R$)">
                <Input type="number" min={0} step={5}
                  value={(edit.price_cents ?? 0) / 100}
                  onChange={(e) => setEdit({ ...edit, price_cents: Math.round(Number(e.target.value) * 100) })} />
              </Field>
              <Field label="Cadeira (min)">
                <Input type="number" min={5} max={480} step={5}
                  value={edit.duration_min ?? 30}
                  onChange={(e) => setEdit({ ...edit, duration_min: Number(e.target.value) })} />
              </Field>
              <Field label="Folga (min)" >
                <Input type="number" min={0} max={120} step={5}
                  value={edit.buffer_min ?? 0}
                  onChange={(e) => setEdit({ ...edit, buffer_min: Number(e.target.value) })} />
              </Field>
            </div>
            <p className="-mt-1 text-[12px] text-faint">
              A folga é o tempo de limpar a cadeira entre um cliente e outro. Ela entra no cálculo dos horários, mas não aparece no preço.
            </p>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-ink-2/50 px-3.5 py-3">
              <input type="checkbox" checked={edit.active ?? true}
                onChange={(e) => setEdit({ ...edit, active: e.target.checked })}
                className="size-4 accent-[var(--color-brass)]" />
              <span className="text-[13.5px]">Aparece na página pública</span>
            </label>
          </div>
        )}
      </Modal>
    </>
  )
}

/* ------------------------------- equipe ------------------------------- */

function Equipe({ onChanged }: { onChanged: () => void }) {
  const { shop, pros, services, shifts } = usePanel()
  const toast = useToast()
  const [edit, setEdit] = useState<Professional | null>(null)
  const [creating, setCreating] = useState(false)

  const psQ = useAsync(() => listProServices(pros.map((p) => p.id)), [pros.map((p) => p.id).join(',')])
  const ps = psQ.data ?? []

  return (
    <>
      <div className="grid gap-2.5 lg:grid-cols-2">
        {pros.map((p) => {
          const mine = shifts.filter((s) => s.professional_id === p.id)
          const doing = ps.filter((x) => x.professional_id === p.id).length
          const hours = mine.reduce((a, s) => a + (s.ends_min - s.starts_min), 0) / 60
          return (
            <Card key={p.id} className={cx('p-4', !p.active && 'opacity-50')}>
              <div className="flex items-start gap-3">
                <Avatar name={p.name} color={p.color} size={44} photo={p.photo_url} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[16px] font-bold">
                    {p.nickname ?? p.name}
                    {p.nickname && <span className="ml-1.5 text-[12px] font-medium text-faint">{p.name}</span>}
                  </p>
                  {p.headline && <p className="truncate text-[12.5px] text-muted">{p.headline}</p>}
                  <p className="mt-1 font-mono text-[11px] text-faint">
                    {doing} serviços · {hours.toFixed(0)}h por semana · comissão {Math.round(p.commission_pct)}%
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1">
                {WD.map((w, i) => {
                  const on = mine.some((s) => s.weekday === i)
                  return (
                    <span key={i} className={cx(
                      'rounded-md px-1.5 py-0.5 font-mono text-[10px] uppercase',
                      on ? 'bg-brass/15 text-brass' : 'bg-line-soft text-faint',
                    )}>
                      {w.slice(0, 3)}
                    </span>
                  )
                })}
              </div>

              <Button size="sm" variant="ghost" className="mt-2.5 -ml-2" onClick={() => setEdit(p)}>
                Editar horários e serviços
              </Button>
            </Card>
          )
        })}

        <button
          onClick={() => setCreating(true)}
          className="grid min-h-[150px] place-items-center rounded-card border border-dashed border-line text-muted transition-colors hover:border-brass/50 hover:text-cream"
        >
          <span className="flex flex-col items-center gap-1.5">
            <ScissorsIcon className="size-5" />
            <span className="text-[13px]">Adicionar barbeiro</span>
          </span>
        </button>
      </div>

      {psQ.loading && <Skeleton className="h-1 w-full" />}

      <ProModal
        pro={edit}
        creating={creating}
        shopId={shop.id}
        services={services}
        shifts={shifts}
        proServices={ps.filter((x) => x.professional_id === edit?.id).map((x) => x.service_id)}
        onClose={() => { setEdit(null); setCreating(false) }}
        onSaved={() => { setEdit(null); setCreating(false); onChanged(); void psQ.reload(); toast('Equipe atualizada.', 'ok') }}
      />
    </>
  )
}

function ProModal({
  pro, creating, shopId, services, shifts, proServices, onClose, onSaved,
}: {
  pro: Professional | null
  creating: boolean
  shopId: string
  services: Service[]
  shifts: WorkShift[]
  proServices: string[]
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [form, setForm] = useState<Partial<Professional>>({})
  const [picked, setPicked] = useState<string[]>([])
  const [week, setWeek] = useState<Record<number, Array<{ s: string; e: string }>>>({})
  const [busy, setBusy] = useState(false)

  const open = Boolean(pro) || creating

  useEffect(() => {
    if (!open) return
    if (pro) {
      setForm(pro)
      setPicked(proServices)
      const w: Record<number, Array<{ s: string; e: string }>> = {}
      for (const sh of shifts.filter((x) => x.professional_id === pro.id)) {
        ;(w[sh.weekday] ??= []).push({ s: toHM(sh.starts_min), e: toHM(sh.ends_min) })
      }
      for (const k of Object.keys(w)) w[+k].sort((a, b) => a.s.localeCompare(b.s))
      setWeek(w)
    } else {
      setForm({ name: '', color: COLORS[0], commission_pct: 50, active: true })
      setPicked(services.filter((s) => s.active).map((s) => s.id))
      setWeek({ 2: [{ s: '09:00', e: '19:00' }], 3: [{ s: '09:00', e: '19:00' }], 4: [{ s: '09:00', e: '19:00' }], 5: [{ s: '09:00', e: '19:00' }], 6: [{ s: '09:00', e: '18:00' }] })
    }
  }, [open, pro, proServices, shifts, services])

  const weekHours = useMemo(
    () => Object.values(week).flat().reduce((a, r) => a + (toMin(r.e) - toMin(r.s)), 0) / 60,
    [week],
  )

  if (!open) return null

  async function save() {
    setBusy(true)
    try {
      const saved = await savePro(shopId, form)
      await setProServices(saved.id, picked)
      const flat = Object.entries(week).flatMap(([wd, ranges]) =>
        ranges
          .filter((r) => toMin(r.e) > toMin(r.s))
          .map((r) => ({ weekday: Number(wd), starts_min: toMin(r.s), ends_min: toMin(r.e) })),
      )
      await replaceShifts(shopId, saved.id, flat)
      onSaved()
    } catch (e) {
      toast(errMsg(e), 'err')
    } finally { setBusy(false) }
  }

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={pro ? `Editar ${pro.nickname ?? pro.name}` : 'Novo barbeiro'}
      footer={<Button className="w-full" loading={busy} onClick={save}>Salvar</Button>}
    >
      <div className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome completo">
            <Input value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Como é chamado" hint="É o que o cliente vê primeiro.">
            <Input value={form.nickname ?? ''} onChange={(e) => setForm({ ...form, nickname: e.target.value })} />
          </Field>
        </div>
        <Field label="Especialidade">
          <Input value={form.headline ?? ''} onChange={(e) => setForm({ ...form, headline: e.target.value })}
            placeholder="Degradê, navalha e barba clássica" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Comissão (%)">
            <Input type="number" min={0} max={100} step={5}
              value={form.commission_pct ?? 50}
              onChange={(e) => setForm({ ...form, commission_pct: Number(e.target.value) })} />
          </Field>
          <Field label="Cor na agenda">
            <div className="flex gap-2 pt-1.5">
              {COLORS.map((c) => (
                <button key={c} onClick={() => setForm({ ...form, color: c })}
                  className={cx('size-8 rounded-full border-2 transition-transform hover:scale-110',
                    form.color === c ? 'border-cream' : 'border-transparent')}
                  style={{ background: c }} aria-label={`Cor ${c}`} />
              ))}
            </div>
          </Field>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-medium text-muted">O que ele faz</p>
          <div className="flex flex-wrap gap-1.5">
            {services.filter((s) => s.active).map((s) => {
              const on = picked.includes(s.id)
              return (
                <button key={s.id}
                  onClick={() => setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])}
                  className={cx('rounded-pill border px-3 py-1.5 text-[12.5px] transition-colors',
                    on ? 'border-brass bg-brass/15 text-brass' : 'border-line text-muted hover:text-cream')}>
                  {s.name}
                </button>
              )
            })}
          </div>
          <p className="mt-1.5 text-[12px] text-faint">O cliente só vê esse barbeiro nos serviços marcados aqui.</p>
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-[13px] font-medium text-muted">Expediente</p>
            <p className="font-mono text-[11.5px] text-faint">{weekHours.toFixed(0)}h por semana</p>
          </div>
          <div className="grid gap-1.5">
            {WD.map((label, i) => {
              const ranges = week[i] ?? []
              const on = ranges.length > 0
              return (
                <div key={i} className={cx('rounded-xl border px-3 py-2.5', on ? 'border-line bg-ink-2/50' : 'border-line-soft')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex w-24 shrink-0 cursor-pointer items-center gap-2 text-[13px]">
                      <input type="checkbox" checked={on} className="size-4 accent-[var(--color-brass)]"
                        onChange={(e) => setWeek({ ...week, [i]: e.target.checked ? [{ s: '09:00', e: '19:00' }] : [] })} />
                      {label}
                    </label>
                    {on && (
                      <div className="flex flex-wrap items-center gap-2">
                        {ranges.map((r, ri) => (
                          <span key={ri} className="flex items-center gap-1">
                            <Input type="time" step={900} value={r.s} className="w-[104px] px-2 py-1 text-[13px] [color-scheme:dark]"
                              onChange={(e) => {
                                const copy = [...ranges]; copy[ri] = { ...r, s: e.target.value }
                                setWeek({ ...week, [i]: copy })
                              }} />
                            <span className="text-faint">às</span>
                            <Input type="time" step={900} value={r.e} className="w-[104px] px-2 py-1 text-[13px] [color-scheme:dark]"
                              onChange={(e) => {
                                const copy = [...ranges]; copy[ri] = { ...r, e: e.target.value }
                                setWeek({ ...week, [i]: copy })
                              }} />
                            {ranges.length > 1 && (
                              <button className="px-1 text-faint hover:text-rust"
                                onClick={() => setWeek({ ...week, [i]: ranges.filter((_, x) => x !== ri) })}>✕</button>
                            )}
                          </span>
                        ))}
                        {ranges.length < 2 && (
                          <button
                            onClick={() => setWeek({ ...week, [i]: [...ranges, { s: '14:00', e: '19:00' }] })}
                            className="rounded-pill border border-line px-2.5 py-1 text-[11.5px] text-muted hover:text-cream">
                            + intervalo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="mt-2 text-[12px] text-faint">
            Dois blocos no mesmo dia viram almoço: o sistema simplesmente não oferece horário no meio.
          </p>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-ink-2/50 px-3.5 py-3">
          <input type="checkbox" checked={form.active ?? true}
            onChange={(e) => setForm({ ...form, active: e.target.checked })}
            className="size-4 accent-[var(--color-brass)]" />
          <span className="text-[13.5px]">Ativo e visível para os clientes</span>
        </label>
      </div>
    </Modal>
  )
}

