import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Button, Card, CheckIcon, Field, Input, Logo, SparkIcon, cx, useToast,
} from '../components/ui'
import { HAS_DEMO, errMsg, supabase } from '../lib/supabase'

const DEMO = { email: 'demo@naregua.app', password: 'naregua2026' }

export default function Auth() {
  const [params] = useSearchParams()
  const toast = useToast()
  const [mode, setMode] = useState<'entrar' | 'criar'>(params.get('modo') === 'criar' ? 'criar' : 'entrar')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState<'form' | 'demo' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy('form')
    try {
      if (mode === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pass })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password: pass })
        if (error) throw error
        if (!data.session) { setSent(true); return }
        toast('Conta criada. Vamos montar sua barbearia.', 'ok')
      }
    } catch (e2) {
      setError(errMsg(e2))
    } finally { setBusy(null) }
  }

  async function demo() {
    setError(null)
    setBusy('demo')
    try {
      const { error } = await supabase.auth.signInWithPassword(DEMO)
      if (error) throw error
    } catch (e) { setError(errMsg(e)) } finally { setBusy(null) }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,520px)]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-ink-2 p-10 lg:flex lg:flex-col">
        <Link to="/"><Logo /></Link>
        <div className="my-auto max-w-md">
          <h1 className="font-display text-[40px] leading-[1.02]">
            A agenda que sabe<br />o que cabe na cadeira.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            Nada de lista de horários fixos. O Na Régua calcula cada vaga a partir do tempo real do serviço,
            do expediente de cada barbeiro e do que já está marcado.
          </p>
          <ul className="mt-7 space-y-3">
            {[
              'Horário que aparece é horário que existe',
              'Agenda visual do dia, com os buracos à vista',
              'Comissão por barbeiro fechada sozinha',
              'Cliente remarca e cancela sem te ligar',
            ].map((t) => (
              <li key={t} className="flex items-center gap-3 text-[14px] text-cream">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brass/15 text-brass">
                  <CheckIcon className="size-3" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="ruler-x h-3 w-full opacity-40" />
      </aside>

      <main className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Link to="/" className="mb-8 inline-block lg:hidden"><Logo /></Link>

          <h2 className="font-display text-[28px]">
            {mode === 'entrar' ? 'Entrar no painel' : 'Criar minha barbearia'}
          </h2>
          <p className="mt-1.5 text-[14px] text-muted">
            {mode === 'entrar'
              ? 'Área do dono da barbearia.'
              : 'Leva um minuto. Depois é só cadastrar serviços e mandar o link.'}
          </p>

          {sent ? (
            <Card className="mt-6 p-5 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-mint/12 text-mint">
                <CheckIcon className="size-6" />
              </span>
              <p className="mt-3 font-display text-[17px]">Confirme seu e-mail</p>
              <p className="mt-1.5 text-[13.5px] text-muted">
                Mandamos um link para <span className="text-cream">{email}</span>. Clique nele e volte aqui para entrar.
              </p>
              <Button variant="ghost" className="mt-3" onClick={() => { setSent(false); setMode('entrar') }}>
                Voltar ao login
              </Button>
            </Card>
          ) : (
            <form onSubmit={submit} className="mt-6 grid gap-3.5">
              <Field label="E-mail">
                <Input type="email" required autoComplete="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} placeholder="voce@suabarbearia.com" />
              </Field>
              <Field label="Senha" hint={mode === 'criar' ? 'Mínimo de 6 caracteres.' : undefined}>
                <Input type="password" required minLength={6}
                  autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
                  value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" />
              </Field>

              {error && (
                <p className="rounded-xl border border-rust/30 bg-rust/10 px-3.5 py-2.5 text-[13px] text-rust">{error}</p>
              )}

              <Button type="submit" size="lg" loading={busy === 'form'}>
                {mode === 'entrar' ? 'Entrar' : 'Criar conta'}
              </Button>
            </form>
          )}

          {HAS_DEMO && (
            <>
              <div className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">ou</span>
                <span className="h-px flex-1 bg-line" />
              </div>

              <button
                onClick={demo}
                disabled={busy !== null}
                className={cx(
                  'group flex w-full items-center gap-3 rounded-card border border-brass/30 bg-brass/[0.06] p-3.5 text-left transition-colors hover:border-brass/60 hover:bg-brass/10',
                  busy === 'demo' && 'opacity-60',
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brass/15 text-brass">
                  <SparkIcon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold">Entrar na barbearia de demonstração</span>
                  <span className="block text-[12.5px] text-muted">
                    Agenda cheia e histórico de verdade, para você mexer à vontade.
                  </span>
                </span>
              </button>
            </>
          )}

          <p className="mt-6 text-center text-[13.5px] text-muted">
            {mode === 'entrar' ? 'Ainda não tem conta?' : 'Já tem conta?'}{' '}
            <button
              onClick={() => { setMode(mode === 'entrar' ? 'criar' : 'entrar'); setError(null) }}
              className="text-brass underline underline-offset-4"
            >
              {mode === 'entrar' ? 'Criar barbearia' : 'Entrar'}
            </button>
          </p>
        </div>
      </main>
    </div>
  )
}
