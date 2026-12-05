import { AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import {
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Link } from 'react-router-dom';
import { Checkbox as UiCheckbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs as UiTabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

/**
 * The app's building blocks, on top of shadcn/ui. Pages use these, so the whole
 * site shares one look: rounded, soft shadows, violet primary, readable type.
 */

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'soft';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
  accent: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
  secondary: 'border border-border bg-card text-foreground shadow-xs hover:bg-muted',
  soft: 'bg-muted text-foreground hover:bg-brand-200',
  ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
  danger: 'bg-sos-500 text-white hover:bg-sos-600',
};
const SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 [&_svg]:size-3.5',
  md: 'h-9 px-4 text-sm gap-2 [&_svg]:size-4',
  lg: 'h-10 px-5 text-sm gap-2 [&_svg]:size-4',
};
const BASE =
  'inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof SIZES;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} disabled={disabled || loading} className={cx(BASE, VARIANTS[variant], SIZES[size], className)}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function ButtonLink({
  to,
  variant = 'primary',
  size = 'md',
  className,
  children,
  icon,
  state,
}: {
  to: string;
  variant?: Variant;
  size?: keyof typeof SIZES;
  className?: string;
  children: ReactNode;
  icon?: ReactNode;
  state?: unknown;
}) {
  return (
    <Link to={to} state={state} className={cx(BASE, VARIANTS[variant], SIZES[size], className)}>
      {icon}
      {children}
    </Link>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  optional,
  htmlFor,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  optional?: boolean;
  htmlFor?: string;
}) {
  return (
    <div className="mb-4">
      <label className="label" htmlFor={htmlFor}>
        {label}
        {optional && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(optional)</span>}
      </label>
      {children}
      {hint && !error && <p className="hint">{hint}</p>}
      {error && <p className="mt-1.5 text-xs font-medium text-sos-600">{error}</p>}
    </div>
  );
}

export function TextInput({ label, hint, optional, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode; optional?: boolean }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} optional={optional} htmlFor={id}>
      <input id={id} className={cx('input', className)} {...rest} />
    </Field>
  );
}

export function TextArea({ label, hint, optional, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: ReactNode; hint?: ReactNode; optional?: boolean }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} optional={optional} htmlFor={id}>
      <textarea id={id} className={cx('input min-h-24 resize-y', className)} {...rest} />
    </Field>
  );
}

export function SelectInput({
  label,
  hint,
  options,
  optional,
  className,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: ReactNode;
  hint?: ReactNode;
  optional?: boolean;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} optional={optional} htmlFor={id}>
      <select id={id} className={cx('input cursor-pointer', className)} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 rounded-lg p-2 text-sm transition hover:bg-muted">
      <UiCheckbox id={id} checked={checked} onCheckedChange={(v) => onChange(!!v)} className="mt-0.5 size-4" />
      <span>
        <span className="font-medium text-foreground">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

const ALERT_STYLES = {
  info: { box: 'border-border bg-muted/60 text-foreground', icon: Info, iconColor: 'text-muted-foreground' },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200', icon: CheckCircle2, iconColor: 'text-emerald-600 dark:text-emerald-400' },
  warning: { box: 'border-accent-200 bg-accent-50 text-accent-700', icon: AlertTriangle, iconColor: 'text-accent-600' },
  error: { box: 'border-sos-100 bg-sos-50 text-sos-700', icon: AlertTriangle, iconColor: 'text-sos-600' },
};

export function Alert({ tone = 'info', title, children, className }: { tone?: keyof typeof ALERT_STYLES; title?: ReactNode; children?: ReactNode; className?: string }) {
  const s = ALERT_STYLES[tone];
  const Icon = s.icon;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('flex gap-2.5 rounded-lg border px-3.5 py-3 text-sm', s.box, className)}>
      <Icon className={cx('mt-0.5 size-4 shrink-0', s.iconColor)} aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="leading-relaxed opacity-90">{children}</div>}
      </div>
    </div>
  );
}

const BADGE = {
  brand: 'border-border bg-muted text-foreground',
  accent: 'border-accent-200 bg-accent-50 text-accent-700',
  lavender: 'border-lavender-200 bg-lavender-50 text-lavender-700',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300',
  red: 'border-sos-100 bg-sos-50 text-sos-700',
  gray: 'border-border bg-muted text-muted-foreground',
  blue: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-300',
};

export function Badge({ tone = 'brand', children, className }: { tone?: keyof typeof BADGE; children: ReactNode; className?: string }) {
  return <span className={cx('chip', BADGE[tone], className)}>{children}</span>;
}

/** Loading placeholder: soft shapes where the content will appear. */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="space-y-3 py-6" role="status" aria-live="polite">
      <span className="sr-only">{label ?? 'Loading…'}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
          <Skeleton className="size-9 rounded-lg bg-muted" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5 bg-muted" />
            <Skeleton className="h-3 w-3/5 bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
      {icon && (
        <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground shadow-xs [&_svg]:size-[18px]">
          {icon}
        </div>
      )}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-1.5 text-xs font-medium text-muted-foreground">{eyebrow}</p>}
        <h1 className="text-2xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode; count?: number }[] }) {
  return (
    <UiTabs value={value} onValueChange={(v) => onChange(v as T)} className="mb-6">
      <TabsList className="h-auto w-full flex-wrap justify-start gap-0.5 rounded-lg bg-muted p-0.5 sm:w-fit">
        {tabs.map((t) => (
          <TabsTrigger key={t.value} value={t.value} className="h-7 flex-none rounded-md px-3 text-[13px] font-medium">
            {t.label}
            {t.count !== undefined && <span className="ml-1 rounded bg-background px-1 text-[11px] text-muted-foreground">{t.count}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
    </UiTabs>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={cx('max-h-[90vh] overflow-y-auto rounded-xl p-5 text-sm', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <DialogHeader>
          <DialogTitle className="pr-8 text-base font-semibold">{title}</DialogTitle>
        </DialogHeader>
        <div>{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export function StatCard({ label, value, icon, tone = 'brand' }: { label: ReactNode; value: ReactNode; icon?: ReactNode; tone?: 'brand' | 'accent' }) {
  return (
    <div className="card flex items-center gap-4">
      {icon && (
        <div className={cx('flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground [&_svg]:size-4', tone === 'accent' && 'text-brand-600')}>
          {icon}
        </div>
      )}
      <div>
        <p className="text-xl font-semibold tracking-tight text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function formatDate(d: string | Date | null | undefined, withTime = false) {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatMoney(n: number, currency = 'ETB') {
  return `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
