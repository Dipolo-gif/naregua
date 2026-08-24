import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import type { BookingStatus } from '../lib/types'
import { STATUS_LABEL } from '../lib/types'
import { initials } from '../lib/format'

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ')

/* ------------------------------- marca ------------------------------- */

export function RulerMark({ className = '', bars = 4 }: { className?: string; bars?: number }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="currentColor">
      {Array.from({ length: bars }, (_, i) => {
        const tall = i % 2 === 0
        const x = 4 + i * (24 / bars)
        return <rect key={i} x={x} y={tall ? 7 : 12} width="2.4" height={tall ? 18 : 13} rx="1" />
      })}
    </svg>
  )
}

export function Logo({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5 select-none', className)}>
      <span className="grid size-8 place-items-center rounded-[9px] bg-brass text-ink shadow-[0_2px_10px_-2px_rgba(224,163,62,0.55)]">
        <RulerMark className="size-6" />
      </span>
      {!compact && (
        <span className="font-display text-[18px] font-black tracking-[-0.035em] leading-none">
          Na <span className="text-brass">Régua</span>
        </span>
      )}
    </span>
  )
}

/** Divisor com marcação de régua: usado entre seções. */
export function RulerRule({ className = '' }: { className?: string }) {
  return (
    <div className={cx('relative h-4 w-full overflow-hidden', className)} aria-hidden="true">
      <div className="ruler-x absolute inset-x-0 top-0 h-2 opacity-60" />
      <div className="absolute inset-x-0 top-2 h-px bg-line" />
    </div>
  )
}

/* ------------------------------ botões ------------------------------ */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'outline' | 'danger' | 'quiet'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
}

const BTN_BASE =
  'relative inline-flex items-center justify-center gap-2 rounded-pill font-medium whitespace-nowrap transition-all duration-200 disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98]'

const BTN_VARIANT: Record<string, string> = {
  primary: 'bg-brass text-ink hover:bg-[#efb350] shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_6px_20px_-8px_rgba(224,163,62,0.8)]',
  outline: 'border border-line bg-surface/60 text-cream hover:border-brass/60 hover:bg-surface-2',
  ghost: 'text-muted hover:text-cream hover:bg-surface-2',
  quiet: 'bg-surface-2 text-cream hover:bg-line',
  danger: 'border border-rust/40 bg-rust/10 text-rust hover:bg-rust/20',
}

const BTN_SIZE: Record<string, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-[14px]',
  lg: 'h-12 px-6 text-[15px]',
}

export function Button({
  variant = 'primary', size = 'md', loading, icon, children, className, ...rest
}: BtnProps) {
  return (
    <button
      className={cx(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], className)}
      disabled={rest.disabled || loading}
      {...rest}
    >
      {loading ? <Spinner className="size-4" /> : icon}
      {children}
    </button>
  )
}

export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/* ------------------------------ blocos ------------------------------ */

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-card border border-line bg-surface', className)} {...rest}>
      {children}
    </div>
  )
}

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-brass', className)}>
      <span className="h-px w-6 bg-brass/50" />
      {children}
    </span>
  )
}

const STATUS_STYLE: Record<BookingStatus, string> = {
  pendente: 'bg-brass/12 text-brass border-brass/25',
  confirmado: 'bg-mint/12 text-mint border-mint/25',
  concluido: 'bg-teal/10 text-teal border-teal/25',
  cancelado: 'bg-faint/12 text-muted border-line',
  faltou: 'bg-rust/12 text-rust border-rust/30',
}

export function StatusBadge({ status, className = '' }: { status: BookingStatus; className?: string }) {
  return (
    <span className={cx(
      'inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-[11px] font-semibold',
      STATUS_STYLE[status], className,
    )}>
      <span className="size-1.5 rounded-full bg-current" />
      {STATUS_LABEL[status]}
    </span>
  )
}

export function Avatar({
  name, color = '#E0A33E', size = 40, photo, className = '',
}: { name: string; color?: string; size?: number; photo?: string | null; className?: string }) {
  return (
    <span
      className={cx('grid shrink-0 place-items-center rounded-full font-display font-extrabold overflow-hidden', className)}
      style={{
        width: size, height: size, fontSize: size * 0.36,
        background: photo ? undefined : `color-mix(in oklab, ${color} 20%, #171512)`,
        color, border: `1px solid color-mix(in oklab, ${color} 35%, transparent)`,
      }}
      aria-hidden="true"
    >
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={cx('shimmer rounded-lg', className)} />
}

export function EmptyState({
  title, hint, icon, action,
}: { title: string; hint?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-line px-6 py-12 text-center">
      {icon && <div className="text-faint">{icon}</div>}
      <p className="font-display text-lg text-cream">{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {action}
    </div>
  )
}

export function Stat({
  label, value, sub, accent = 'text-cream', className = '',
}: { label: string; value: ReactNode; sub?: ReactNode; accent?: string; className?: string }) {
  return (
    <div className={cx('rounded-card border border-line bg-surface px-4 py-3.5', className)}>
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">{label}</p>
      <p className={cx('mt-1.5 font-display text-2xl font-extrabold tabular', accent)}>{value}</p>
      {sub && <p className="mt-0.5 text-[12px] text-muted">{sub}</p>}
    </div>
  )
}

/* ------------------------------ campos ------------------------------ */

export function Field({
  label, hint, error, children, className = '',
}: { label?: string; hint?: string; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>}
      {children}
      {error ? (
        <span className="mt-1.5 block text-[12px] text-rust">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-[12px] text-faint">{hint}</span>
      ) : null}
    </label>
  )
}

const FIELD_CLS =
  'w-full rounded-xl border border-line bg-ink-2 px-3.5 py-2.5 text-[15px] text-cream placeholder:text-faint transition-colors focus:border-brass/70 focus:outline-none'

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(FIELD_CLS, className)} {...rest} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(FIELD_CLS, 'min-h-[84px] resize-y', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(FIELD_CLS, 'appearance-none bg-[length:14px] bg-[right_0.9rem_center] bg-no-repeat pr-9', className)}
      style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='%239c9489'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E")` }}
      {...rest}
    >
      {children}
    </select>
  )
}

export function Segmented<T extends string>({
  value, onChange, options, className = '', size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: ReactNode; count?: number }>
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <div className={cx('inline-flex flex-wrap gap-1 rounded-pill border border-line bg-surface p-1', className)} role="tablist">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cx(
              'rounded-pill font-medium transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3.5 py-1.5 text-[13px]',
              on ? 'bg-brass text-ink' : 'text-muted hover:text-cream',
            )}
          >
            {o.label}
            {o.count != null && (
              <span className={cx('ml-1.5 tabular', on ? 'text-ink/60' : 'text-faint')}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------ modal ------------------------------ */

export function Modal({
  open, onClose, title, children, footer, wide = false,
}: {
  open: boolean; onClose: () => void; title: ReactNode
  children: ReactNode; footer?: ReactNode; wide?: boolean
}) {
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-100 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
        style={{ animation: 'nr-rise .2s ease both' }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          'rise relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface sm:rounded-2xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <h2 id={titleId} className="font-display text-lg">{title}</h2>
          <button onClick={onClose} aria-label="Fechar" className="-mr-1 rounded-lg p-1 text-faint transition-colors hover:bg-surface-2 hover:text-cream">
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line bg-ink-2/50 px-5 py-3.5">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/* ------------------------------ toasts ------------------------------ */

type Toast = { id: number; msg: string; kind: 'ok' | 'err' | 'info' }
const ToastCtx = createContext<(msg: string, kind?: Toast['kind']) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const seq = useRef(0)

  const push = useCallback((msg: string, kind: Toast['kind'] = 'info') => {
    const id = ++seq.current
    setItems((s) => [...s, { id, msg, kind }])
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 4200)
  }, [])

  const value = useMemo(() => push, [push])

  return (
    <ToastCtx.Provider value={value}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-200 flex flex-col items-center gap-2 px-4">
          {items.map((t) => (
            <div
              key={t.id}
              role="status"
              className={cx(
                'rise pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl border px-4 py-2.5 text-[14px] shadow-2xl backdrop-blur',
                t.kind === 'ok' && 'border-mint/30 bg-mint/12 text-mint',
                t.kind === 'err' && 'border-rust/35 bg-rust/12 text-rust',
                t.kind === 'info' && 'border-line bg-surface-2/95 text-cream',
              )}
            >
              {t.kind === 'ok' && <CheckIcon className="mt-0.5 size-4 shrink-0" />}
              {t.kind === 'err' && <AlertIcon className="mt-0.5 size-4 shrink-0" />}
              <span>{t.msg}</span>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  )
}

/* ------------------------------ ícones ------------------------------ */

const ico = (d: ReactNode) =>
  function Icon({ className = 'size-5' }: { className?: string }) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {d}
      </svg>
    )
  }

export const CheckIcon = ico(<path d="M4 12.5l5 5L20 6.5" />)
export const AlertIcon = ico(<><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16.2v.3" /></>)
export const ClockIcon = ico(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5.2l3.2 2" /></>)
export const CalendarIcon = ico(<><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>)
export const UsersIcon = ico(<><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 20c0-2.3-.8-4-2-5" /></>)
export const MoneyIcon = ico(<><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><circle cx="12" cy="12" r="2.6" /><path d="M6 12h.01M18 12h.01" /></>)
export const ScissorsIcon = ico(<><circle cx="6" cy="6" r="2.6" /><circle cx="6" cy="18" r="2.6" /><path d="M8.2 7.6L20 18M8.2 16.4L20 6" /></>)
export const WhatsIcon = ico(<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.6-4.4A8.4 8.4 0 1 1 20.5 11.6z" />)
export const ArrowIcon = ico(<path d="M5 12h14M13 6l6 6-6 6" />)
export const ChevronIcon = ico(<path d="M9 6l6 6-6 6" />)
export const PlusIcon = ico(<path d="M12 5v14M5 12h14" />)
export const LinkIcon = ico(<><path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 1 0-5.7-5.7l-1.3 1.3" /><path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.3 2.3a4 4 0 1 0 5.7 5.7l1.3-1.3" /></>)
export const SparkIcon = ico(<path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7z" />)
export const ChartIcon = ico(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>)
export const GearIcon = ico(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.3a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-2.8-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.4 15H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.1-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.7 4.4V4a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.3a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1z" /></>)
export const LogoutIcon = ico(<><path d="M15 17l5-5-5-5" /><path d="M20 12H9M12 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6" /></>)
export const PinIcon = ico(<><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z" /><circle cx="12" cy="10" r="2.6" /></>)
export const InstaIcon = ico(<><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="3.6" /><path d="M17 7h.01" /></>)
export const BanIcon = ico(<><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></>)
export const HourglassIcon = ico(<><path d="M7 3h10M7 21h10" /><path d="M7 3c0 4 5 5.4 5 9s-5 5-5 9M17 3c0 4-5 5.4-5 9s5 5 5 9" /></>)
