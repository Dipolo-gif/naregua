import { useEffect, useState } from 'react'
import { Button, Card, Field, Input, LinkIcon, Select, Textarea, cx, useToast } from '../../components/ui'
import { updateShop } from '../../lib/api'
import { errMsg } from '../../lib/supabase'
import { publicPath, publicUrl } from '../../lib/paths'
import type { Shop } from '../../lib/types'
import { usePanel } from './PanelLayout'

export default function Config() {
  const { shop, reload } = usePanel()
  const toast = useToast()
  const [f, setF] = useState<Shop>(shop)
  const [busy, setBusy] = useState(false)

  useEffect(() => setF(shop), [shop])

  const dirty = JSON.stringify(f) !== JSON.stringify(shop)
  const url = publicUrl(f.slug)

  async function save() {
    setBusy(true)
    try {
      await updateShop(shop.id, {
        name: f.name, slug: f.slug, tagline: f.tagline, about: f.about,
        phone: f.phone, whatsapp: f.whatsapp, instagram: f.instagram,
        address: f.address, city: f.city, accent: f.accent,
        slot_step_min: f.slot_step_min, min_notice_min: f.min_notice_min,
        max_advance_days: f.max_advance_days, auto_confirm: f.auto_confirm,
        cancel_window_min: f.cancel_window_min, published: f.published,
      })
      toast('Ajustes salvos.', 'ok')
      reload()
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  return (
    <div className="space-y-4 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px]">Ajustes</h1>
          <p className="font-mono text-[11.5px] text-faint">As regras aqui mudam os horários que o cliente enxerga</p>
        </div>
        <Button loading={busy} disabled={!dirty} onClick={save}>
          {dirty ? 'Salvar alterações' : 'Tudo salvo'}
        </Button>
      </div>

      <Card className="p-4">
        <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-faint">Seu link</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-lg border border-line bg-ink-2 px-3 py-2 font-mono text-[13px] text-brass">{url}</code>
          <Button size="sm" variant="outline" icon={<LinkIcon className="size-3.5" />}
            onClick={async () => {
              try { await navigator.clipboard.writeText(url); toast('Link copiado.', 'ok') }
              catch { toast(url, 'info') }
            }}>
            Copiar
          </Button>
          <a href={publicPath(f.slug)} target="_blank" rel="noreferrer">
            <Button size="sm" variant="ghost">Abrir</Button>
          </a>
        </div>
        <p className="mt-2 text-[12.5px] text-muted">Cola na bio do Instagram e manda no WhatsApp. É por aí que os agendamentos entram.</p>
      </Card>

      <Card className="p-4">
        <p className="mb-3 font-display text-[15px]">A barbearia</p>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Endereço do link" hint="Só letras minúsculas, números e hífen.">
            <Input value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
          </Field>
          <Field label="Frase de apresentação" className="sm:col-span-2">
            <Input value={f.tagline ?? ''} onChange={(e) => setF({ ...f, tagline: e.target.value })} />
          </Field>
          <Field label="Sobre a casa" className="sm:col-span-2">
            <Textarea rows={3} value={f.about ?? ''} onChange={(e) => setF({ ...f, about: e.target.value })} />
          </Field>
          <Field label="Endereço"><Input value={f.address ?? ''} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Cidade"><Input value={f.city ?? ''} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
          <Field label="WhatsApp" hint="Com DDI e DDD, ex: 5511987654321">
            <Input value={f.whatsapp ?? ''} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
          </Field>
          <Field label="Instagram" hint="Sem o @">
            <Input value={f.instagram ?? ''} onChange={(e) => setF({ ...f, instagram: e.target.value })} />
          </Field>
        </div>
      </Card>

      <Card className="p-4">
        <p className="mb-1 font-display text-[15px]">Regras da agenda</p>
        <p className="mb-3.5 text-[12.5px] text-muted">É isso que separa uma agenda que funciona de uma lista de horários fixos.</p>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Intervalo entre horários" hint="De quanto em quanto tempo aparece opção.">
            <Select value={f.slot_step_min} onChange={(e) => setF({ ...f, slot_step_min: Number(e.target.value) })}>
              {[5, 10, 15, 20, 30].map((v) => <option key={v} value={v}>{v} minutos</option>)}
            </Select>
          </Field>
          <Field label="Antecedência mínima" hint="Evita agendamento para daqui a 5 minutos.">
            <Select value={f.min_notice_min} onChange={(e) => setF({ ...f, min_notice_min: Number(e.target.value) })}>
              {[0, 15, 30, 45, 60, 120, 240].map((v) => <option key={v} value={v}>{v === 0 ? 'sem limite' : `${v} minutos`}</option>)}
            </Select>
          </Field>
          <Field label="Até quantos dias à frente">
            <Select value={f.max_advance_days} onChange={(e) => setF({ ...f, max_advance_days: Number(e.target.value) })}>
              {[7, 14, 21, 30, 45, 60, 90].map((v) => <option key={v} value={v}>{v} dias</option>)}
            </Select>
          </Field>
          <Field label="Prazo para o cliente cancelar" hint="Depois disso só falando com você.">
            <Select value={f.cancel_window_min} onChange={(e) => setF({ ...f, cancel_window_min: Number(e.target.value) })}>
              {[30, 60, 120, 180, 360, 720].map((v) => <option key={v} value={v}>{v >= 60 ? `${v / 60}h antes` : `${v}min antes`}</option>)}
            </Select>
          </Field>
        </div>

        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
          <Toggle
            on={f.auto_confirm}
            onChange={(v) => setF({ ...f, auto_confirm: v })}
            title="Confirmar sozinho"
            hint="O agendamento já entra confirmado, sem você precisar aprovar."
          />
          <Toggle
            on={f.published}
            onChange={(v) => setF({ ...f, published: v })}
            title="Página no ar"
            hint="Desligue para pausar os agendamentos online (férias, reforma)."
          />
        </div>
      </Card>

      <Card className="p-4">
        <p className="mb-3 font-display text-[15px]">Cor da marca</p>
        <div className="flex flex-wrap items-center gap-3">
          <input type="color" value={f.accent} onChange={(e) => setF({ ...f, accent: e.target.value })}
            className="size-11 cursor-pointer rounded-xl border border-line bg-transparent" />
          <code className="font-mono text-[13px] text-muted">{f.accent}</code>
          <span className="rounded-pill px-3 py-1.5 text-[13px] font-semibold"
            style={{ background: f.accent, color: '#12100d' }}>
            Assim fica na sua página
          </span>
        </div>
      </Card>

      {dirty && (
        <div className="fixed inset-x-0 bottom-16 z-40 border-t border-line bg-ink/95 px-4 py-3 backdrop-blur lg:bottom-0">
          <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3">
            <p className="text-[13px] text-muted">Você mexeu nos ajustes.</p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setF(shop)}>Descartar</Button>
              <Button size="sm" loading={busy} onClick={save}>Salvar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Toggle({
  on, onChange, title, hint,
}: { on: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className={cx('flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
        on ? 'border-brass/40 bg-brass/[0.06]' : 'border-line bg-ink-2/50')}
    >
      <span className={cx('mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-pill p-0.5 transition-colors',
        on ? 'bg-brass' : 'bg-line')}>
        <span className={cx('size-4 rounded-full bg-cream transition-transform', on && 'translate-x-4')} />
      </span>
      <span className="min-w-0">
        <span className="block text-[13.5px] font-medium">{title}</span>
        <span className="block text-[12px] text-muted">{hint}</span>
      </span>
    </button>
  )
}
