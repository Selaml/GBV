import { RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useCaptchaQuery } from '../api/publicApi';

export interface CaptchaValue {
  captchaToken?: string;
  captchaAnswer?: string;
}

/** Small arithmetic check that keeps bots out without tracking anyone. */
export function Captcha({ value, onChange, resetKey }: { value: CaptchaValue; onChange: (v: CaptchaValue) => void; resetKey?: number }) {
  const { t } = useTranslation();
  const { data, refetch, isFetching } = useCaptchaQuery();

  useEffect(() => {
    if (data) onChange({ captchaToken: data.token, captchaAnswer: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.token]);

  useEffect(() => {
    if (resetKey) void refetch();
  }, [resetKey, refetch]);

  return (
    <div className="mb-4 rounded-xl border border-brand-100 bg-brand-50/60 p-3">
      <label className="label" htmlFor="captcha-answer">
        {data ? t('captcha.label', { question: data.question }) : '…'}
      </label>
      <div className="flex gap-2">
        <input
          id="captcha-answer"
          inputMode="numeric"
          autoComplete="off"
          className="input max-w-32"
          value={value.captchaAnswer ?? ''}
          onChange={(e) => onChange({ ...value, captchaAnswer: e.target.value.replace(/\D/g, '').slice(0, 3) })}
        />
        <button type="button" onClick={() => void refetch()} className="rounded-xl px-3 text-brand-600 hover:bg-brand-100" aria-label="New question">
          <RefreshCw className={isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
        </button>
      </div>
    </div>
  );
}
