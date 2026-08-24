import { Suspense, lazy, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { Spinner } from './components/ui'
import Landing from './pages/Landing'
import Booking from './pages/Booking'

// O celular do cliente só baixa o que ele usa: o painel do barbeiro
// e as telas secundárias entram sob demanda.
const Precos = lazy(() => import('./pages/Precos'))
const MyBooking = lazy(() => import('./pages/MyBooking'))
const Auth = lazy(() => import('./pages/Auth'))
const PanelLayout = lazy(() => import('./pages/panel/PanelLayout'))
const Agenda = lazy(() => import('./pages/panel/Agenda'))
const Financeiro = lazy(() => import('./pages/panel/Financeiro'))
const Clientes = lazy(() => import('./pages/panel/Clientes'))
const Catalogo = lazy(() => import('./pages/panel/Catalogo'))
const Config = lazy(() => import('./pages/panel/Config'))

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])

  return (
    <Suspense fallback={<FullSpinner />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/precos" element={<Precos />} />
        <Route path="/b/:slug" element={<Booking />} />
        <Route path="/meu-agendamento" element={<MyBooking />} />
        <Route path="/entrar" element={session ? <Navigate to="/painel" replace /> : <Auth />} />
        <Route
          path="/painel"
          element={!ready ? <FullSpinner /> : session ? <PanelLayout /> : <Navigate to="/entrar" replace />}
        >
          <Route index element={<Agenda />} />
          <Route path="financeiro" element={<Financeiro />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="catalogo" element={<Catalogo />} />
          <Route path="config" element={<Config />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

function FullSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <Spinner className="size-6 text-brass" />
    </div>
  )
}
