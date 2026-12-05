import { EyeOff, KeyRound, Lock, Phone, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from './kit';

/**
 * "How your information is protected". Every line here must stay true:
 * see the encryption, consent and audit rules in the backend before changing it.
 */
export function PrivacyBox({ className, compact }: { className?: string; compact?: boolean }) {
  const { t } = useTranslation();
  const points = [
    { icon: Lock, text: t('privacy.encrypted') },
    { icon: ShieldCheck, text: t('privacy.onlyChosen') },
    { icon: Phone, text: t('privacy.contactConsent') },
    { icon: KeyRound, text: t('privacy.codePin') },
    { icon: EyeOff, text: t('privacy.honest') },
  ];
  return (
    <section className={cx('rounded-xl border border-border bg-muted/50 p-5', className)} aria-labelledby="privacy-box-title">
      <h2 id="privacy-box-title" className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <ShieldCheck className="size-4 text-brand-600" aria-hidden /> {t('privacy.title')}
      </h2>
      <ul className={cx('grid gap-2.5 text-[13px] text-muted-foreground', !compact && 'sm:grid-cols-2')}>
        {points.map((p) => (
          <li key={p.text} className="flex gap-2.5">
            <p.icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span>{p.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Numeric PIN field: masked, digits only, no autofill of saved passwords. */
export function PinField({
  label,
  hint,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="mb-4">
      <label className="label">
        {label}
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          className="input mt-1.5 font-mono text-xl tracking-[0.4em]"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
          maxLength={6}
          autoFocus={autoFocus}
        />
      </label>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/** Same rule as the server: no repeated or straight-run PINs. */
export function isWeakPin(pin: string) {
  if (/^(\d)\1+$/.test(pin)) return true;
  const d = pin.split('').map(Number);
  const steps = d.slice(1).map((x, i) => x - d[i]);
  return steps.every((s) => s === 1) || steps.every((s) => s === -1);
}

export const pinIsValid = (pin: string) => /^\d{4,6}$/.test(pin);
