import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  EyeOff,
  HeartHandshake,
  Hospital,
  KeyRound,
  LifeBuoy,
  Lock,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { usePublicSettingsQuery } from '../../api/publicApi';
import { VIOLENCE_TYPES } from '../../api/types';
import { useSession } from '../../app/hooks';
import { ButtonLink } from '../../components/kit';
import { useNavGroups } from '../../components/Layout';
import { PrivacyBox } from '../../components/PrivacyBox';

export default function HomePage() {
  const { t } = useTranslation();
  const { token } = useSession();
  const { data: settings } = usePublicSettingsQuery();
  const { help, community } = useNavGroups();
  const cards = [
    { to: '/guidance', icon: BookOpen, title: t('nav.guidance'), text: t('home.cardGuidanceText'), chip: 'border border-border bg-muted text-foreground' },
    { to: '/directory', icon: Hospital, title: t('nav.directory'), text: t('home.cardDirectoryText'), chip: 'border border-border bg-muted text-foreground' },
    { to: '/therapy', icon: Stethoscope, title: t('nav.therapy'), text: t('home.cardTherapyText'), chip: 'border border-border bg-muted text-foreground' },
  ];
  const more = [...help.filter((h) => !cards.some((c) => c.to === h.to)), ...community];
  const steps = [
    { title: t('home.step1'), text: t('home.step1Text'), icon: BookOpen },
    { title: t('home.step2'), text: t('home.step2Text'), icon: Search },
    { title: t('home.step3'), text: t('home.step3Text'), icon: CheckCircle2 },
    { title: t('home.step4'), text: t('home.step4Text'), icon: KeyRound },
  ];
  const trust = [
    { icon: EyeOff, text: t('homeTrust.anonymous') },
    { icon: Lock, text: t('homeTrust.encrypted') },
    { icon: ShieldCheck, text: t('homeTrust.youDecide') },
    { icon: HeartHandshake, text: t('homeTrust.free') },
  ];

  return (
    <>
      {/* Hero: soft pink background that matches the illustration, women standing along the bottom */}
      <section className="relative overflow-hidden">
        <div className="relative bg-[#d8c0b4] text-zinc-950">
          <div className="container-page grid items-center lg:min-h-[600px] lg:grid-cols-[1fr_auto]">
            <div className="max-w-xl pt-14 sm:pt-16 lg:py-20">
              <p className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/40 px-3 py-1 text-xs font-medium text-zinc-800">
                <Sparkles className="size-3.5" aria-hidden /> {t('home.eyebrow')}
              </p>
              <h1 className="text-[2.4rem] leading-[1.08] font-semibold tracking-tight text-zinc-950 sm:text-[3.25rem]">
                {t('home.titleStart')} <span className="text-zinc-950/55">{t('home.titleHighlight')}</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-zinc-800 sm:text-[1.05rem]">{t('home.subtitle')}</p>
              <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
                <ButtonLink to="/report" variant="accent" size="lg" icon={<Send />}>
                  {t('home.ctaReport')}
                </ButtonLink>
                <a href="#help-now" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-black/15 bg-white/50 px-5 text-sm font-medium text-zinc-900 transition hover:bg-white/70">
                  <LifeBuoy className="size-4" aria-hidden /> {t('home.ctaHelpNow')}
                </a>
              </div>
              {!token && (
                <p className="mt-6 text-sm text-zinc-800">
                  {t('home.returningTitle')}{' '}
                  <Link to="/login?with=code" className="font-semibold text-zinc-950 underline underline-offset-4 hover:text-zinc-700">{t('nav.track')} →</Link>
                </p>
              )}
            </div>
            <img
              src="/images/hero-women-illustration.webp"
              alt={t('home.heroAlt')}
              width={500}
              height={625}
              className="-mx-4 mt-8 aspect-[9/5] w-[calc(100%+2rem)] max-w-none object-cover object-bottom sm:-mx-6 sm:w-[calc(100%+3rem)] lg:mx-0 lg:mt-0 lg:aspect-auto lg:h-[600px] lg:w-auto lg:self-end lg:object-contain"
              fetchPriority="high"
            />
          </div>
        </div>
        <div className="border-y border-border bg-background">
          <ul className="container-page grid grid-cols-2 gap-4 py-4 text-[13px] font-medium text-foreground md:grid-cols-4">
            {trust.map((x) => (
              <li key={x.text} className="flex items-center gap-2.5">
                <x.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                {x.text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Help now */}
      <section id="help-now" className="container-page scroll-mt-24 py-16">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:items-center">
          <div>
            <p className="mb-1.5 text-xs font-medium text-sos-600">{t('safety.emergency')}</p>
            <h2 className="text-2xl">{t('home.helpNowTitle')}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t('home.helpNowText')}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {settings?.emergencyContacts.map((c) => (
              <a key={c.number + c.label} href={`tel:${c.number}`} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:border-sos-100">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sos-50 text-sos-600"><Phone className="size-4" aria-hidden /></span>
                <span>
                  <span className="block text-xs text-muted-foreground">{c.label}</span>
                  <span className="block text-xl font-semibold tracking-tight">{c.number}</span>
                </span>
              </a>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {cards.map((c) => (
            <Link key={c.to} to={c.to} className="group card flex flex-col transition hover:border-brand-300 hover:shadow-sm">
              <span className="mb-4 flex size-9 items-center justify-center rounded-lg border border-border bg-muted text-foreground"><c.icon className="size-4" aria-hidden /></span>
              <h3 className="text-base">{c.title}</h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{c.text}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-brand-600">
                {t('home.open')} <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-10">
          <p className="mb-3 text-[13px] font-medium text-muted-foreground">{t('home.whatHappened')}</p>
          <div className="flex flex-wrap gap-2">
            {VIOLENCE_TYPES.map((v) => (
              <Link key={v} to={`/guidance/${v}`} className="rounded-md border border-border bg-card px-3 py-1.5 text-[13px] text-foreground shadow-xs transition hover:bg-muted">
                {t(`violence.${v}`)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-brand-50 py-16">
        <div className="container-page">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-1.5 text-xs font-medium text-brand-600">{t('home.howEyebrow')}</p>
            <h2 className="text-2xl sm:text-3xl">{t('home.howTitle')}</h2>
          </div>
          <ol className="relative grid gap-8 md:grid-cols-4">
            <div className="absolute top-6 right-[12%] left-[12%] hidden h-px bg-gradient-to-r from-brand-200 via-lavender-200 to-brand-200 md:block" aria-hidden />
            {steps.map((s, i) => (
              <li key={s.title} className="relative text-center">
                <span className="relative mx-auto mb-3 flex size-9 items-center justify-center rounded-lg border border-border bg-card text-sm font-semibold text-foreground shadow-xs">{i + 1}</span>
                <h3 className="text-[15px]">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
            <PrivacyBox />
            <div className="card">
              <span className="mb-4 flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-foreground"><KeyRound className="size-5" aria-hidden /></span>
              <h3 className="text-base">{t('home.anonymousTitle')}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t('home.anonymousText')}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <ButtonLink to="/report" size="sm">{t('nav.report')}</ButtonLink>
                {!token && <ButtonLink to="/login?with=code" variant="secondary" size="sm">{t('nav.track')}</ButtonLink>}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* More support + closing band */}
      <section className="container-page py-16">
        <h2 className="mb-4 text-xl">{t('home.moreTitle')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {more.map((m) => (
            <Link key={m.to} to={m.to} className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-xs transition hover:bg-muted">
              <m.icon className="ml-1 size-4 text-muted-foreground" aria-hidden />
              <span className="flex-1 text-sm font-medium">{m.label}</span>
              <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5" aria-hidden />
            </Link>
          ))}
        </div>

        <div className="relative mt-14 overflow-hidden rounded-xl bg-brand-950 p-8 text-white sm:p-10 dark:border dark:border-border dark:bg-card">
          <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-2xl text-white dark:text-foreground">{t('home.ctaBandTitle')}</h2>
              <p className="mt-1.5 max-w-xl text-sm text-white/70 dark:text-muted-foreground">{t('home.ctaBandText')}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/report" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
                <Send className="size-4" aria-hidden /> {t('home.ctaReport')}
              </Link>
              <Link to="/therapy" className="inline-flex h-10 items-center rounded-lg border border-white/20 px-5 text-sm font-medium text-white transition hover:bg-white/10 dark:border-border dark:text-foreground">
                {t('home.ctaTalk')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
