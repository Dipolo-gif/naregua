import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_KEY as string

if (!url || !key) {
  throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_KEY no .env')
}

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'naregua.auth' },
})

export const DEMO_SLUG = ((import.meta.env.VITE_DEMO_SLUG as string) || '').trim()

/** Vitrine ligada? Sem barbearia de demonstração o site não promete o que não tem. */
export const HAS_DEMO = DEMO_SLUG.length > 0

/** Mensagens do Postgres já chegam prontas para o usuário final. */
export function errMsg(e: unknown, fallback = 'Algo deu errado. Tenta de novo.') {
  const m = (e as { message?: string })?.message
  if (!m) return fallback
  if (/JWT|Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet.'
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/User already registered/i.test(m)) return 'Esse e-mail já tem conta. Faça login.'
  if (/Password should be/i.test(m)) return 'A senha precisa de pelo menos 6 caracteres.'
  return m
}
