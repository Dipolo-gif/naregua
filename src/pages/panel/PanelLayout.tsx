import { useCallback, useState } from 'react'
import { Link, NavLink, Outlet, useOutletContext } from 'react-router-dom'
import {
  Button, CalendarIcon, ChartIcon, EmptyState, Field, GearIcon, Input, LinkIcon, Logo,
  LogoutIcon, ScissorsIcon, Spinner, UsersIcon, cx, useToast,
} from '../../components/ui'
import { createShop, listPros, listServices, listShifts, getMyShop } from '../../lib/api'
import { errMsg, supabase } from '../../lib/supabase'
import { digits } from '../../lib/format'
import { publicPath, publicUrl } from '../../lib/paths'
import type { Professional, Service, Shop, WorkShift } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

export type PanelCtx = {
  shop: Shop
  pros: Professional[]
  services: Service[]
  shifts: WorkShift[]
  reload: () => void
}

export const usePanel = () => useOutletContext<PanelCtx>()

const NAV = [
  { to: '/painel', end: true, label: 'Agenda', Icon: CalendarIcon },
  { to: '/painel/financeiro', label: 'Caixa', Icon: ChartIcon },
  { to: '/painel/clientes', label: 'Clientes', Icon: UsersIcon },
  { to: '/painel/catalogo', label: 'Equipe', Icon: ScissorsIcon },
  { to: '/painel/config', label: 'Ajustes', Icon: GearIcon },
]

export default function PanelLayout() {
  const toast = useToast()
  const [nonce, setNonce] = useState(0)

  const q = useAsync(async () => {
    const shop = await getMyShop()
    if (!shop) return null
    const [pros, services, shifts] = await Promise.all([
      listPros(shop.id), listServices(shop.id), listShifts(shop.id),
    ])
    return { shop, pros, services, shifts }
  }, [nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  async function copyLink(slug: string) {
    const url = publicUrl(slug)
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copiado. Cola na bio do Instagram.', 'ok')
    } catch {
      toast(url, 'info')
    }
  }

  // Só a primeira carga toma a tela. Recarregar depois de salvar mantém o painel
  // montado, senão a aba aberta se perde e a tela pisca a cada gravação.
  if (q.loading && !q.data) {
    return <div className="grid min-h-dvh place-items-center"><Spinner className="size-6 text-brass" /></div>
  }

  if (q.error && !q.data) {
    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <EmptyState title="Não deu para carregar o painel" hint={q.error}
          action={<Button onClick={reload}>Tentar de novo</Button>} />
      </div>
    )
  }

  if (!q.data) return <Onboarding onDone={reload} />

  const ctx: PanelCtx = { ...q.data, reload }

  return (
    <div className="min-h-dvh bg-ink">
      <header className="sticky top-0 z-50 border-b border-line bg-ink/88 backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-[1400px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link to="/painel"><Logo compact className="sm:hidden" /><Logo className="hidden sm:inline-flex" /></Link>

          <nav className="ml-6 hidden items-center gap-1 lg:flex">
            {NAV.map(({ to, end, label, Icon }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => cx(
                  'inline-flex items-center gap-2 rounded-pill px-3.5 py-1.5 text-[13.5px] font-medium transition-colors',
                  isActive ? 'bg-surface-2 text-cream' : 'text-muted hover:text-cream',
                )}>
                <Icon className="size-4" />{label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => copyLink(ctx.shop.slug)}
              className="hidden items-center gap-2 rounded-pill border border-line bg-surface px-3 py-1.5 font-mono text-[12px] text-muted transition-colors hover:border-brass/50 hover:text-cream sm:inline-flex"
              title="Copiar link público"
            >
              <LinkIcon className="size-3.5" />/b/{ctx.shop.slug}
            </button>
            <a href={publicPath(ctx.shop.slug)} target="_blank" rel="noreferrer"
              className="hidden rounded-pill px-2.5 py-1.5 text-[12.5px] text-muted transition-colors hover:text-cream md:block">
              Ver página
            </a>
            <button onClick={() => supabase.auth.signOut()} aria-label="Sair"
              className="rounded-pill p-2 text-faint transition-colors hover:bg-surface-2 hover:text-cream">
              <LogoutIcon className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] px-3 pb-24 pt-4 sm:px-6 lg:pb-10">
        <Outlet context={ctx} />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-ink/95 backdrop-blur-lg lg:hidden">
        <div className="grid grid-cols-5">
          {NAV.map(({ to, end, label, Icon }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => cx(
                'flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-medium transition-colors',
                isActive ? 'text-brass' : 'text-faint',
              )}>
              <Icon className="size-5" />{label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

/* --------------------------- primeiro acesso --------------------------- */

const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 40)

function Onboarding({ onDone }: { onDone: () => void }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [touched, setTouched] = useState(false)
  const [proName, setProName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const finalSlug = touched ? slug : slugify(name)
  const ok = name.trim().length >= 3 && finalSlug.length >= 3 && proName.trim().length >= 2

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await createShop({ name, slug: finalSlug, proName, whatsapp: digits(whatsapp), address })
      toast('Barbearia criada. Já dá para mandar o link.', 'ok')
      onDone()
    } catch (e2) {
      const m = errMsg(e2)
      setError(/duplicate key|unique/i.test(m) ? 'Esse endereço de link já está em uso. Escolha outro.' : m)
    } finally { setBusy(false) }
  }

  return (
    <div className="min-h-dvh bg-ink px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-lg">
        <Logo />
        <h1 className="mt-8 font-display text-[30px]">Vamos montar sua barbearia</h1>
        <p className="mt-2 text-[15px] text-muted">
          Três campos agora. Serviços, equipe e horários você ajusta depois, com a agenda já no ar.
        </p>

        <form onSubmit={submit} className="mt-7 grid gap-4">
          <Field label="Nome da barbearia">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Barbearia do Zé" autoFocus />
          </Field>

          <Field label="Endereço do seu link" hint="É o link que vai na bio do Instagram.">
            <div className="flex items-center gap-1.5 rounded-xl border border-line bg-ink-2 px-3.5">
              <span className="shrink-0 font-mono text-[13px] text-faint">/b/</span>
              <input
                value={finalSlug}
                onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)) }}
                placeholder="barbeariadoze"
                className="w-full bg-transparent py-2.5 font-mono text-[14px] text-brass outline-none placeholder:text-faint"
              />
            </div>
          </Field>

          <Field label="Primeiro barbeiro" hint="Pode ser você mesmo. Dá para adicionar mais depois.">
            <Input value={proName} onChange={(e) => setProName(e.target.value)} placeholder="Zé Carlos" />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp" hint="Opcional">
              <Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="(11) 99999-9999" />
            </Field>
            <Field label="Endereço" hint="Opcional">
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua tal, 100" />
            </Field>
          </div>

          {error && (
            <p className="rounded-xl border border-rust/30 bg-rust/10 px-3.5 py-2.5 text-[13px] text-rust">{error}</p>
          )}

          <Button type="submit" size="lg" loading={busy} disabled={!ok}>Criar barbearia</Button>
        </form>

        <div className="mt-6 rounded-card border border-line bg-surface p-4">
          <p className="text-[13px] text-muted">
            Você já sai com corte, barba e combo cadastrados, e expediente de segunda a sábado das 9h às 19h.
            Tudo isso é editável em Equipe e Ajustes.
          </p>
        </div>

        <button onClick={() => supabase.auth.signOut()}
          className="mt-6 text-[13px] text-faint underline underline-offset-4 hover:text-cream">
          sair desta conta
        </button>
      </div>
    </div>
  )
}
