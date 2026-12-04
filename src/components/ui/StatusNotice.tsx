import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, OctagonAlert, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/format';

type Tone = 'info' | 'warning' | 'attention' | 'error' | 'success' | 'navy' | 'invalid';

/**
 * Тон — смысл сообщения, а не цвет: плашка тонирована светлым фоном с внутренней рамкой,
 * значок стоит в своей «таблетке» тона, а текст — тёмный, чтобы длинное пояснение читалось
 * как текст страницы, а не как цветная заливка.
 */
const SOFT: Record<Tone, { box: string; badge: string; text: string }> = {
  info: { box: 'bg-blue-50/70 ring-blue-100', badge: 'bg-blue-100 text-blue-600', text: 'text-ink' },
  warning: { box: 'bg-amber-50/80 ring-amber-200/70', badge: 'bg-amber-100 text-amber-600', text: 'text-ink' },
  // Оранжевая гамма бренда (Figma `КСП / Плашка` 2212:8008): несохранённый результат,
  // расхождение темы и времени — «обратите внимание», а не «что-то сломалось».
  attention: { box: 'bg-brand-50 ring-brand-200', badge: 'bg-brand-100 text-brand-600', text: 'text-ink' },
  error: { box: 'bg-red-50/80 ring-red-100', badge: 'bg-red-100 text-red-600', text: 'text-red-900' },
  success: { box: 'bg-emerald-50/80 ring-emerald-100', badge: 'bg-emerald-100 text-emerald-600', text: 'text-ink' },
  // Условие, на котором выдаётся то, что заполняют ниже (Figma `phyztex` А2 2243:23946).
  navy: { box: 'bg-navy-50 ring-navy-100', badge: 'bg-white text-navy-700', text: 'text-navy-900' },
  // Отказ сохранить форму целиком (А14, А15): стоит над полями и читается раньше них.
  invalid: { box: 'bg-red-50 ring-red-200', badge: 'bg-red-100 text-red-600', text: 'font-medium text-red-700' },
};

/**
 * Заливка — для запрета, который должен читаться раньше самой карточки: «урок отменён»,
 * «учебный период закрыт» (Figma 2067:10093).
 */
const SOLID: Record<Tone, string> = {
  info: 'bg-blue-600',
  warning: 'bg-amber-500',
  attention: 'bg-brand-500',
  error: 'bg-red-600',
  success: 'bg-emerald-600',
  navy: 'bg-navy-700',
  invalid: 'bg-red-600',
};

const DEFAULT_ICONS: Record<Tone, LucideIcon> = {
  info: Info,
  warning: AlertTriangle,
  attention: AlertTriangle,
  error: OctagonAlert,
  success: CheckCircle2,
  navy: Info,
  invalid: OctagonAlert,
};

/**
 * Плашка-сообщение над содержимым — единственная в DS. `icon` заменяет значок тона, когда
 * сообщение говорит о своём (замок «период закрыт», глаз «только просмотр»). `title` —
 * короткий заголовок над пояснением, `action` — кнопка справа (на узком экране — под текстом).
 */
export function StatusNotice({
  tone = 'info',
  variant = 'soft',
  icon,
  title,
  action,
  className,
  children,
}: {
  tone?: Tone;
  variant?: 'soft' | 'solid';
  icon?: LucideIcon;
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  const Icon = icon ?? DEFAULT_ICONS[tone];
  const urgent = tone === 'error' || tone === 'invalid';
  const solid = variant === 'solid';
  const soft = SOFT[tone];
  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className={cx(
        'flex w-full items-start gap-3 rounded-xl px-3.5 py-3 text-13 leading-relaxed',
        solid ? cx(SOLID[tone], 'font-semibold text-white shadow-sm') : cx('ring-1 ring-inset', soft.box, soft.text),
        className,
      )}
    >
      <span
        className={cx(
          'grid size-6 shrink-0 place-items-center rounded-lg',
          solid ? 'bg-white/20 text-white' : soft.badge,
        )}
        aria-hidden="true"
      >
        <Icon className="size-3.5" strokeWidth={2.25} />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-0.5">
        <div className="min-w-0 flex-1 basis-60">
          {title && <p className={cx('font-semibold', solid ? 'text-white' : 'text-ink')}>{title}</p>}
          {children != null && children !== false && (
            <div className={cx(Boolean(title) && 'mt-0.5', Boolean(title) && !solid && 'text-muted')}>{children}</div>
          )}
        </div>
        {action && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}
