import { useMemo, useState } from 'react'
import {
  AlertIcon, Avatar, Button, Card, EmptyState, Field, Input, Modal, Segmented,
  Skeleton, Textarea, UsersIcon, WhatsIcon, cx, useToast,
} from '../../components/ui'
import { listClients, updateClient } from '../../lib/api'
import { brl, firstName, prettyPhone, waLink } from '../../lib/format'
import { errMsg } from '../../lib/supabase'
import { longDate } from '../../lib/tz'
import type { Client } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { usePanel } from './PanelLayout'

type Tab = 'todos' | 'fieis' | 'sumidos' | 'risco'
const AWOL_DAYS = 45

export default function Clientes() {
  const { shop } = usePanel()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('todos')
  const [term, setTerm] = useState('')
  const [edit, setEdit] = useState<Client | null>(null)
  const [nonce, setNonce] = useState(0)

  const q = useAsync(() => listClients(shop.id), [shop.id, nonce])
  const all = useMemo(() => q.data ?? [], [q.data])

  const daysSince = (iso: string | null) =>
    iso == null ? Infinity : Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)

  const groups = useMemo(() => ({
    todos: all,
    fieis: all.filter((c) => c.visits >= 4).sort((a, b) => b.spent_cents - a.spent_cents),
    sumidos: all.filter((c) => c.visits > 0 && daysSince(c.last_visit_at) > AWOL_DAYS)
      .sort((a, b) => daysSince(a.last_visit_at) - daysSince(b.last_visit_at)),
    risco: all.filter((c) => c.no_shows > 0).sort((a, b) => b.no_shows - a.no_shows),
  }), [all])

  const rows = useMemo(() => {
    const t = term.trim().toLowerCase()
    const base = groups[tab]
    if (!t) return base
    return base.filter((c) => c.name.toLowerCase().includes(t) || c.phone.includes(t.replace(/\D/g, '')))
  }, [groups, tab, term])

  const awolValue = groups.sumidos.reduce((a, c) => a + (c.visits ? c.spent_cents / c.visits : 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px]">Clientes</h1>
          <p className="font-mono text-[11.5px] text-faint">{all.length} cadastrados</p>
        </div>
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar por nome ou telefone"
          className="w-full max-w-xs"
        />
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'todos', label: 'Todos', count: groups.todos.length },
          { value: 'fieis', label: 'Fiéis', count: groups.fieis.length },
          { value: 'sumidos', label: 'Sumiram', count: groups.sumidos.length },
          { value: 'risco', label: 'Já faltaram', count: groups.risco.length },
        ]}
      />

      {tab === 'sumidos' && groups.sumidos.length > 0 && (
        <Card className="border-brass/25 bg-brass/[0.05] p-4">
          <p className="text-[13.5px] text-cream">
            <span className="font-semibold">{groups.sumidos.length} clientes</span> não aparecem há mais de {AWOL_DAYS} dias.
            Pelo ticket médio deles, isso é <span className="font-semibold text-brass">{brl(Math.round(awolValue))}</span> de corte que
            deixou de acontecer. Um "sumiu, hein?" no WhatsApp costuma trazer parte de volta.
          </p>
        </Card>
      )}

      {q.loading ? (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : !rows.length ? (
        <EmptyState
          title={term ? 'Ninguém com esse nome' : 'Nenhum cliente nesse grupo'}
          hint={term ? 'Tente outro termo.' : 'Os clientes entram aqui sozinhos quando agendam pela página pública.'}
          icon={<UsersIcon className="size-8" />}
        />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((c) => {
            const d = daysSince(c.last_visit_at)
            const awol = c.visits > 0 && d > AWOL_DAYS
            return (
              <Card key={c.id} className={cx('p-3.5', c.no_shows > 1 && 'border-rust/25')}>
                <div className="flex items-start gap-3">
                  <Avatar name={c.name} color={c.tags.includes('vip') ? '#E0A33E' : '#5EC8C0'} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-[14px] font-semibold">
                      {c.name}
                      {c.tags.includes('vip') && <span className="rounded-pill bg-brass/15 px-1.5 py-px font-mono text-[9.5px] uppercase text-brass">vip</span>}
                      {c.no_shows > 0 && <AlertIcon className="size-3.5 shrink-0 text-rust" />}
                    </p>
                    <p className="font-mono text-[11.5px] text-faint">{prettyPhone(c.phone)}</p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line-soft pt-2.5 text-center">
                  <Cell k="cortes" v={String(c.visits)} />
                  <Cell k="gastou" v={brl(c.spent_cents)} />
                  <Cell k="faltas" v={String(c.no_shows)} danger={c.no_shows > 0} />
                </div>

                <p className={cx('mt-2 text-[11.5px]', awol ? 'text-brass' : 'text-faint')}>
                  {c.last_visit_at
                    ? awol ? `sumiu faz ${d} dias` : `última vez ${longDate(c.last_visit_at.slice(0, 10))}`
                    : 'ainda não veio'}
                </p>

                {c.notes && <p className="mt-1.5 line-clamp-2 text-[12px] text-muted">{c.notes}</p>}

                <div className="mt-3 flex gap-1.5">
                  <a
                    className="flex-1"
                    href={waLink(c.phone, awol
                      ? `Oi ${firstName(c.name)}! Faz um tempo que você não aparece aqui na ${shop.name}. Quer que eu já separe um horário essa semana?`
                      : `Oi ${firstName(c.name)}! Aqui é da ${shop.name}. Tudo certo? Quer marcar seu próximo horário?`)}
                    target="_blank" rel="noreferrer"
                  >
                    <Button size="sm" variant="outline" className="w-full" icon={<WhatsIcon className="size-3.5" />}>
                      {awol ? 'Chamar de volta' : 'WhatsApp'}
                    </Button>
                  </a>
                  <Button size="sm" variant="ghost" onClick={() => setEdit(c)}>Ficha</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <ClientSheet
        client={edit}
        onClose={() => setEdit(null)}
        onSave={async (patch) => {
          try {
            await updateClient(edit!.id, patch)
            toast('Ficha salva.', 'ok')
            setEdit(null)
            setNonce((n) => n + 1)
          } catch (e) { toast(errMsg(e), 'err') }
        }}
      />
    </div>
  )
}

function Cell({ k, v, danger }: { k: string; v: string; danger?: boolean }) {
  return (
    <div>
      <p className={cx('font-display text-[15px] font-extrabold tabular', danger ? 'text-rust' : 'text-cream')}>{v}</p>
      <p className="font-mono text-[9.5px] uppercase tracking-wider text-faint">{k}</p>
    </div>
  )
}

function ClientSheet({
  client, onClose, onSave,
}: { client: Client | null; onClose: () => void; onSave: (p: Partial<Client>) => void }) {
  const [notes, setNotes] = useState('')
  const [vip, setVip] = useState(false)

  useMemo(() => {
    if (client) { setNotes(client.notes ?? ''); setVip(client.tags.includes('vip')) }
  }, [client])

  if (!client) return null

  return (
    <Modal
      open
      onClose={onClose}
      title={client.name}
      footer={
        <Button className="w-full" onClick={() => onSave({
          notes: notes.trim() || null,
          tags: vip ? Array.from(new Set([...client.tags, 'vip'])) : client.tags.filter((t) => t !== 'vip'),
        })}>
          Salvar ficha
        </Button>
      }
    >
      <div className="grid gap-3.5">
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-ink-2/50 p-3 text-center">
          <Cell k="cortes" v={String(client.visits)} />
          <Cell k="gastou" v={brl(client.spent_cents)} />
          <Cell k="faltas" v={String(client.no_shows)} danger={client.no_shows > 0} />
        </div>
        <Field label="O corte dele" hint="Aparece pra você toda vez que ele agendar.">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="Degradê na zero, tesoura no topo, não gosta de máquina na nuca…" />
        </Field>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-ink-2/50 px-3.5 py-3">
          <input type="checkbox" checked={vip} onChange={(e) => setVip(e.target.checked)}
            className="size-4 accent-[var(--color-brass)]" />
          <span className="text-[13.5px]">Marcar como VIP</span>
        </label>
      </div>
    </Modal>
  )
}
