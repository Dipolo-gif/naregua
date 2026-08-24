import { Link } from 'react-router-dom'
import { Button, Card, CheckIcon, Eyebrow, Logo } from '../components/ui'
import { PricingCards } from './Landing'
import { DEMO_SLUG, HAS_DEMO } from '../lib/supabase'

const COMPARE = [
  ['Agendamento online 24h', true, true],
  ['Motor de disponibilidade real', true, false],
  ['Expediente e almoço por barbeiro', true, false],
  ['Trava contra horário duplicado no banco', true, false],
  ['Agenda visual do dia com buracos marcados', true, false],
  ['Cliente remarca e cancela sozinho', true, false],
  ['Comissão por barbeiro', true, false],
  ['Comissão sobre o valor do corte', false, true],
] as const

export default function Precos() {
  return (
    <div className="min-h-dvh bg-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/"><Logo /></Link>
          <div className="flex items-center gap-3">
            <Link to="/entrar" className="text-[13.5px] text-muted hover:text-cream">Entrar</Link>
            <Link to="/entrar?modo=criar"><Button size="sm">Criar barbearia</Button></Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <Eyebrow className="justify-center">Preço</Eyebrow>
          <h1 className="mt-4 font-display text-[36px] sm:text-[48px]">Preço fixo por cadeira.</h1>
          <p className="mx-auto mt-3 max-w-lg text-[16px] text-muted">
            Nada de percentual sobre o corte. Você cresce, a mensalidade continua a mesma.
          </p>
        </div>

        <div className="mt-10"><PricingCards /></div>

        <Card className="mt-12 overflow-hidden">
          <div className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b border-line bg-ink-2/60 px-5 py-3">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">O que entra</span>
            <span className="w-20 text-center font-mono text-[10.5px] uppercase tracking-[0.18em] text-brass">Na Régua</span>
            <span className="w-24 text-center font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">Agenda comum</span>
          </div>
          {COMPARE.map(([label, mine, theirs]) => (
            <div key={label} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b border-line-soft px-5 py-3 last:border-b-0">
              <span className="text-[14px]">{label}</span>
              <span className="grid w-20 place-items-center">
                {mine ? <CheckIcon className="size-4 text-brass" /> : <span className="text-faint">—</span>}
              </span>
              <span className="grid w-24 place-items-center">
                {theirs ? <CheckIcon className="size-4 text-muted" /> : <span className="text-faint">—</span>}
              </span>
            </div>
          ))}
        </Card>

        <div className="mt-12 rounded-card border border-line bg-surface p-8 text-center">
          <h2 className="font-display text-[26px]">
            {HAS_DEMO ? 'Quer ver antes de decidir?' : 'Sua agenda pode subir hoje'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
            {HAS_DEMO
              ? 'A barbearia de demonstração está no ar com agenda cheia e histórico de verdade.'
              : 'Cria a conta, cadastra os serviços e cola o link na bio. Leva menos que um corte.'}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {HAS_DEMO && (
              <Link to={`/b/${DEMO_SLUG}`}><Button size="lg" variant="outline">Marcar um horário</Button></Link>
            )}
            <Link to={HAS_DEMO ? '/entrar' : '/entrar?modo=criar'}>
              <Button size="lg">{HAS_DEMO ? 'Abrir o painel demo' : 'Criar minha barbearia'}</Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
