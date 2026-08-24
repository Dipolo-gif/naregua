import { supabase } from './supabase'
import type {
  Booking, BookingCard, BookingStatus, Client, DayAvail, Gap, Professional,
  PublicShopPayload, Service, Shop, Slot, Stats, WaitlistRow, WorkShift,
} from './types'

const BOOKING_SELECT =
  '*, client:clients(id,name,phone,no_shows,visits,notes), service:services(id,name,duration_min), professional:professionals(id,name,nickname,color)'

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

/* ---------------- página pública ---------------- */

export async function getPublicShop(slug: string) {
  const data = unwrap(await supabase.rpc('public_shop', { p_slug: slug }))
  if (!data) throw new Error('Barbearia não encontrada.')
  return data as unknown as PublicShopPayload
}

export async function getAvailableDays(
  slug: string, serviceId: string, proId: string | null, from: string, to: string,
) {
  return unwrap(
    await supabase.rpc('available_days', {
      p_slug: slug, p_service_id: serviceId, p_professional_id: proId, p_from: from, p_to: to,
    }),
  ) as unknown as DayAvail[]
}

export async function getSlots(slug: string, serviceId: string, proId: string | null, day: string) {
  return unwrap(
    await supabase.rpc('available_slots', {
      p_slug: slug, p_service_id: serviceId, p_professional_id: proId, p_day: day,
    }),
  ) as unknown as Slot[]
}

export async function createBooking(args: {
  slug: string; serviceId: string; proId: string | null; startsAt: string
  name: string; phone: string; notes?: string
}) {
  return unwrap(
    await supabase.rpc('create_booking', {
      p_slug: args.slug, p_service_id: args.serviceId, p_professional_id: args.proId,
      p_starts_at: args.startsAt, p_client_name: args.name, p_client_phone: args.phone,
      p_notes: args.notes ?? null,
    }),
  ) as unknown as BookingCard
}

export async function getBookingByCode(code: string, phone: string) {
  return unwrap(
    await supabase.rpc('booking_by_code', { p_code: code, p_phone: phone }),
  ) as unknown as BookingCard
}

export async function cancelBookingPublic(code: string, phone: string, reason?: string) {
  return unwrap(
    await supabase.rpc('cancel_booking_public', { p_code: code, p_phone: phone, p_reason: reason ?? null }),
  ) as unknown as BookingCard
}

export async function reschedulePublic(code: string, phone: string, startsAt: string) {
  return unwrap(
    await supabase.rpc('reschedule_booking_public', { p_code: code, p_phone: phone, p_starts_at: startsAt }),
  ) as unknown as BookingCard
}

/* ---------------- painel ---------------- */

export async function getMyShop(): Promise<Shop | null> {
  const { data, error } = await supabase.from('shops').select('*').limit(1).maybeSingle()
  if (error) throw new Error(error.message)
  return data as Shop | null
}

export async function updateShop(id: string, patch: Partial<Shop>) {
  return unwrap(await supabase.from('shops').update(patch).eq('id', id).select().single()) as Shop
}

export async function listBookings(shopId: string, fromISO: string, toISO: string) {
  return unwrap(
    await supabase.from('bookings').select(BOOKING_SELECT)
      .eq('shop_id', shopId).gte('starts_at', fromISO).lt('starts_at', toISO)
      .order('starts_at'),
  ) as unknown as Booking[]
}

export async function getBooking(id: string) {
  return unwrap(
    await supabase.from('bookings').select(BOOKING_SELECT).eq('id', id).single(),
  ) as unknown as Booking
}

export async function setBookingStatus(id: string, status: BookingStatus, reason?: string) {
  return unwrap(
    await supabase.from('bookings')
      .update({ status, canceled_reason: reason ?? null })
      .eq('id', id).select(BOOKING_SELECT).single(),
  ) as unknown as Booking
}

export async function staffBook(args: {
  shopId: string; proId: string; serviceId: string; startsAt: string
  name: string; phone: string; notes?: string
}) {
  return unwrap(
    await supabase.rpc('staff_book', {
      p_shop_id: args.shopId, p_professional_id: args.proId, p_service_id: args.serviceId,
      p_starts_at: args.startsAt, p_client_name: args.name, p_client_phone: args.phone,
      p_notes: args.notes ?? null,
    }),
  ) as unknown as BookingCard
}

export async function staffMove(bookingId: string, startsAt: string, proId?: string) {
  return unwrap(
    await supabase.rpc('staff_move', {
      p_booking_id: bookingId, p_starts_at: startsAt, p_professional_id: proId ?? null,
    }),
  ) as unknown as BookingCard
}

export async function getGaps(shopId: string, day: string, minMinutes = 20) {
  return unwrap(
    await supabase.rpc('day_gaps', { p_shop_id: shopId, p_day: day, p_min_minutes: minMinutes }),
  ) as unknown as Gap[]
}

export async function getStats(shopId: string, from: string, to: string) {
  return unwrap(
    await supabase.rpc('shop_stats', { p_shop_id: shopId, p_from: from, p_to: to }),
  ) as unknown as Stats
}

export async function listPros(shopId: string) {
  return unwrap(
    await supabase.from('professionals').select('*').eq('shop_id', shopId).order('sort_order'),
  ) as Professional[]
}

export async function listServices(shopId: string) {
  return unwrap(
    await supabase.from('services').select('*').eq('shop_id', shopId).order('sort_order'),
  ) as Service[]
}

export async function listShifts(shopId: string) {
  return unwrap(
    await supabase.from('work_shifts').select('*').eq('shop_id', shopId).order('weekday'),
  ) as WorkShift[]
}

export async function listProServices(proIds: string[]) {
  if (!proIds.length) return []
  return unwrap(
    await supabase.from('professional_services').select('*').in('professional_id', proIds),
  ) as Array<{ professional_id: string; service_id: string }>
}

export async function listClients(shopId: string) {
  return unwrap(
    await supabase.from('clients').select('*').eq('shop_id', shopId)
      .order('last_visit_at', { ascending: false, nullsFirst: false }),
  ) as Client[]
}

export async function updateClient(id: string, patch: Partial<Client>) {
  return unwrap(await supabase.from('clients').update(patch).eq('id', id).select().single()) as Client
}

export async function listWaitlist(shopId: string) {
  return unwrap(
    await supabase.from('waitlist')
      .select('id,window_from,window_to,note,status, client:clients(id,name,phone), service:services(id,name,duration_min), professional:professionals(id,name,nickname,color)')
      .eq('shop_id', shopId).eq('status', 'aguardando').order('created_at'),
  ) as unknown as WaitlistRow[]
}

export async function setWaitlistStatus(id: string, status: string) {
  return unwrap(await supabase.from('waitlist').update({ status }).eq('id', id).select().single())
}

export async function saveService(shopId: string, s: Partial<Service> & { id?: string }) {
  if (s.id) {
    return unwrap(await supabase.from('services').update(s).eq('id', s.id).select().single()) as Service
  }
  return unwrap(await supabase.from('services').insert({ ...s, shop_id: shopId }).select().single()) as Service
}

export async function savePro(shopId: string, p: Partial<Professional> & { id?: string }) {
  if (p.id) {
    return unwrap(await supabase.from('professionals').update(p).eq('id', p.id).select().single()) as Professional
  }
  return unwrap(await supabase.from('professionals').insert({ ...p, shop_id: shopId }).select().single()) as Professional
}

export async function setProServices(proId: string, serviceIds: string[]) {
  const del = await supabase.from('professional_services').delete().eq('professional_id', proId)
  if (del.error) throw new Error(del.error.message)
  if (!serviceIds.length) return
  const ins = await supabase.from('professional_services')
    .insert(serviceIds.map((service_id) => ({ professional_id: proId, service_id })))
  if (ins.error) throw new Error(ins.error.message)
}

export async function replaceShifts(
  shopId: string, proId: string,
  shifts: Array<{ weekday: number; starts_min: number; ends_min: number }>,
) {
  const del = await supabase.from('work_shifts').delete().eq('professional_id', proId)
  if (del.error) throw new Error(del.error.message)
  if (!shifts.length) return
  const ins = await supabase.from('work_shifts')
    .insert(shifts.map((s) => ({ ...s, shop_id: shopId, professional_id: proId })))
  if (ins.error) throw new Error(ins.error.message)
}

export async function addTimeOff(
  shopId: string, proId: string | null, startsAt: string, endsAt: string, reason: string,
) {
  return unwrap(
    await supabase.from('time_off')
      .insert({ shop_id: shopId, professional_id: proId, starts_at: startsAt, ends_at: endsAt, reason })
      .select().single(),
  )
}

export type { WorkShift }

/** Primeiro acesso: cria a barbearia com um barbeiro e um catálogo mínimo já de pé. */
export async function createShop(input: {
  name: string; slug: string; whatsapp?: string; address?: string; city?: string; proName: string
}) {
  const { data: userRes } = await supabase.auth.getUser()
  const uid = userRes.user?.id
  if (!uid) throw new Error('Sessão expirada. Entre de novo.')

  const shop = unwrap(
    await supabase.from('shops').insert({
      owner_id: uid,
      name: input.name.trim(),
      slug: input.slug,
      tagline: 'Agende seu horário online',
      whatsapp: input.whatsapp || null,
      address: input.address || null,
      city: input.city || null,
    }).select().single(),
  ) as Shop

  const pro = unwrap(
    await supabase.from('professionals').insert({
      shop_id: shop.id, name: input.proName.trim(), commission_pct: 100, sort_order: 1,
    }).select().single(),
  ) as Professional

  const services = unwrap(
    await supabase.from('services').insert([
      { shop_id: shop.id, name: 'Corte', price_cents: 5000, duration_min: 45, buffer_min: 5, sort_order: 1 },
      { shop_id: shop.id, name: 'Barba', price_cents: 4000, duration_min: 30, buffer_min: 5, sort_order: 2 },
      { shop_id: shop.id, name: 'Corte + Barba', price_cents: 8000, duration_min: 75, buffer_min: 5, sort_order: 3 },
    ]).select(),
  ) as Service[]

  await setProServices(pro.id, services.map((s) => s.id))
  await replaceShifts(shop.id, pro.id,
    [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, starts_min: 9 * 60, ends_min: 19 * 60 })))

  return shop
}
