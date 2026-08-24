export type BookingStatus = 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'faltou'

export type PublicShop = {
  id: string
  name: string
  slug: string
  tagline: string | null
  about: string | null
  phone: string | null
  whatsapp: string | null
  instagram: string | null
  address: string | null
  city: string | null
  timezone: string
  accent: string
  cancel_window_min: number
  max_advance_days: number
  auto_confirm: boolean
}

export type PublicService = {
  id: string
  name: string
  description: string | null
  price_cents: number
  duration_min: number
}

export type PublicPro = {
  id: string
  name: string
  nickname: string | null
  headline: string | null
  photo_url: string | null
  color: string
  service_ids: string[]
}

export type PublicHours = { weekday: number; opens_min: number; closes_min: number }

export type PublicShopPayload = {
  shop: PublicShop
  services: PublicService[]
  professionals: PublicPro[]
  hours: PublicHours[]
}

export type Slot = { slot_at: string; pro_ids: string[] }
export type DayAvail = { day: string; free: number }

export type BookingCard = {
  code: string
  status: BookingStatus
  starts_at: string
  ends_at: string
  price_cents: number
  notes: string | null
  service: { id: string; name: string; duration_min: number }
  professional: { id: string; name: string; nickname: string | null; photo_url: string | null; color: string }
  client: { name: string; phone: string }
  shop: {
    name: string; slug: string; address: string | null; whatsapp: string | null
    timezone: string; cancel_window_min: number; accent: string
  }
}

/* ---- painel ---- */

export type Shop = PublicShop & {
  owner_id: string
  slot_step_min: number
  min_notice_min: number
  published: boolean
}

export type Professional = {
  id: string
  shop_id: string
  name: string
  nickname: string | null
  headline: string | null
  photo_url: string | null
  color: string
  commission_pct: number
  active: boolean
  sort_order: number
}

export type Service = {
  id: string
  shop_id: string
  name: string
  description: string | null
  price_cents: number
  duration_min: number
  buffer_min: number
  active: boolean
  sort_order: number
}

export type WorkShift = {
  id: string
  shop_id: string
  professional_id: string
  weekday: number
  starts_min: number
  ends_min: number
}

export type Client = {
  id: string
  shop_id: string
  name: string
  phone: string
  notes: string | null
  tags: string[]
  visits: number
  no_shows: number
  spent_cents: number
  last_visit_at: string | null
  created_at: string
}

export type Booking = {
  id: string
  shop_id: string
  professional_id: string
  service_id: string
  client_id: string
  code: string
  starts_at: string
  ends_at: string
  price_cents: number
  status: BookingStatus
  notes: string | null
  source: string
  created_at: string
  client: Pick<Client, 'id' | 'name' | 'phone' | 'no_shows' | 'visits' | 'notes'> | null
  service: Pick<Service, 'id' | 'name' | 'duration_min'> | null
  professional: Pick<Professional, 'id' | 'name' | 'nickname' | 'color'> | null
}

export type Gap = { pro_id: string; gap_start: string; gap_end: string; minutes: number }

export type Stats = {
  revenue_cents: number
  expected_cents: number
  lost_cents: number
  done: number
  pending: number
  confirmed: number
  canceled: number
  no_show: number
  ticket_cents: number
  capacity_min: number
  booked_min: number
  new_clients: number
  by_pro: Array<{
    id: string; name: string; nickname: string | null; color: string; commission_pct: number
    revenue_cents: number; commission_cents: number; done: number; no_show: number
    capacity_min: number; booked_min: number
  }>
  by_service: Array<{ id: string; name: string; revenue_cents: number; done: number }>
  by_day: Array<{ day: string; revenue_cents: number; expected_cents: number; total: number }>
}

export type WaitlistRow = {
  id: string
  window_from: string
  window_to: string
  note: string | null
  status: string
  client: Pick<Client, 'id' | 'name' | 'phone'> | null
  service: Pick<Service, 'id' | 'name' | 'duration_min'> | null
  professional: Pick<Professional, 'id' | 'name' | 'nickname' | 'color'> | null
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  faltou: 'Faltou',
}
