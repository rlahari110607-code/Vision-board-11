import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Download,
  Globe,
  Layers,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../contexts/AuthContext';
import { BOARD_TEMPLATES, GENERATED_IMAGES } from '../data/templates';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n/translations';

export function LandingPage() {
  const { t, language, setLanguage } = useI18n();
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const faqs = [
    { q: t('landing.faq1Q'), a: t('landing.faq1A') },
    { q: t('landing.faq2Q'), a: t('landing.faq2A') },
    { q: t('landing.faq3Q'), a: t('landing.faq3A') },
    { q: t('landing.faq4Q'), a: t('landing.faq4A') },
  ];

  const testimonials = [
    {
      quote:
        'Switching from scattered phone notes to one calm board and weekly milestones helped me finish my postgraduate portfolio two weeks early.',
      name: 'Ananya Reddy',
      role: 'Product Design Fellow, Hyderabad',
    },
    {
      quote:
        'Being able to read the workspace in Tamil while keeping my career goals in English made planning effortless for my whole family.',
      name: 'Karthik Subramanian',
      role: 'Operations Lead, Chennai',
    },
    {
      quote:
        'I exported my travel and wellness board as a PDF, printed it for my study wall, and actually completed 8 out of 10 milestones this year.',
      name: 'Meera Kulkarni',
      role: 'Independent Architect, Pune',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#161413] text-[#292524] dark:text-[#F5F2EE]">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAF9F6]/90 dark:bg-[#161413]/90 backdrop-blur border-b border-stone-200/80 dark:border-stone-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-xl font-semibold tracking-tight text-[#292524] dark:text-[#F5F2EE] whitespace-nowrap shrink-0"
          >
            DREAVIQUE
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-stone-300">
            <a href="#features" className="hover:text-[#292524] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.features')}
            </a>
            <a href="#templates" className="hover:text-[#292524] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.templates')}
            </a>
            <a href="#languages" className="hover:text-[#292524] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.languages')}
            </a>
            <a href="#faq" className="hover:text-[#292524] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.faq')}
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={user ? '/dashboard' : '/auth'}
              className="px-4 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {user ? t('nav.dashboard') : t('nav.signIn')}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center space-y-6"
          >
            <p className="text-sm font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
              {t('hero.kicker')}
            </p>
            <h1 className="font-display font-semibold tracking-tight leading-[1.08] text-[#292524] dark:text-[#F5F2EE] text-[clamp(2.35rem,4.5vw,4rem)]">
              {t('hero.title')}
            </h1>
            <p className="text-base sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
              {t('hero.subtitle')}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={user ? '/studio' : '/auth'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>{t('hero.ctaPrimary')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#templates"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium text-[#292524] dark:text-[#F5F2EE] hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
              >
                {t('hero.ctaSecondary')}
              </a>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 pt-2">
              {t('hero.trustNote')}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-[#FFF9F0] min-h-[340px]"
          >
            <SafeImage
              src={GENERATED_IMAGES.hero}
              alt="Sunlit vision board desk with linen journal and dried lavender"
              className="w-full h-full object-cover lg:h-full"
              fallbackLabel="DREAVIQUE Vision Board"
            />
          </motion.div>
        </div>

        {/* Full-width 3-step row */}
        <div className="mt-16 pt-12 border-t border-stone-200 dark:border-stone-800 grid md:grid-cols-3 gap-10">
          <div className="space-y-2.5">
            <h3 className="font-display text-lg font-semibold">{t('landing.how1Title')}</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              {t('landing.how1Desc')}
            </p>
          </div>
          <div className="space-y-2.5">
            <h3 className="font-display text-lg font-semibold">{t('landing.how2Title')}</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              {t('landing.how2Desc')}
            </p>
          </div>
          <div className="space-y-2.5">
            <h3 className="font-display text-lg font-semibold">{t('landing.how3Title')}</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              {t('landing.how3Desc')}
            </p>
          </div>
        </div>
      </section>

      {/* Bento Core Features */}
      <section id="features" className="bg-[#FFF9F0] dark:bg-[#1C1A18] border-y border-stone-200/80 dark:border-stone-800 py-20">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              {t('landing.featuresTitle')}
            </h2>
          </div>

          <div className="grid md:grid-cols-12 gap-6">
            <div className="md:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3 max-w-lg">
                <Layers className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD]" strokeWidth={1.7} />
                <h3 className="font-display text-2xl font-semibold">{t('landing.featStudioTitle')}</h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {t('landing.featStudioDesc')}
                </p>
              </div>
              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-stone-200/80 dark:border-stone-800">
                <SafeImage
                  src={GENERATED_IMAGES.career}
                  alt="Creative studio desk for planning career goals"
                  className="w-full h-full object-cover"
                  fallbackLabel="Interactive Collage Studio"
                />
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col gap-6">
              <div className="flex-1 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-7 space-y-3">
                <Target className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD]" strokeWidth={1.7} />
                <h3 className="font-display text-xl font-semibold">{t('landing.featGoalsTitle')}</h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {t('landing.featGoalsDesc')}
                </p>
              </div>
              <div className="flex-1 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-7 space-y-3">
                <Bell className="w-5 h-5 text-[#9A3412] dark:text-[#FFCBA4]" strokeWidth={1.7} />
                <h3 className="font-display text-xl font-semibold">{t('landing.featRemindersTitle')}</h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {t('landing.featRemindersDesc')}
                </p>
              </div>
              <div className="flex-1 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-7 space-y-3">
                <Download className="w-5 h-5 text-[#292524] dark:text-[#F5F2EE]" strokeWidth={1.7} />
                <h3 className="font-display text-xl font-semibold">{t('landing.featExportTitle')}</h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {t('landing.featExportDesc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Template Library Preview */}
      <section id="templates" className="max-w-7xl mx-auto px-6 py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              {t('landing.templatesTitle')}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {t('landing.templatesSubtitle')}
            </p>
          </div>
          <Link
            to={user ? '/templates' : '/auth'}
            className="text-sm font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0"
          >
            {t('landing.viewAllTemplates')} →
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {BOARD_TEMPLATES.map((tpl) => (
            <Link
              key={tpl.id}
              to={user ? `/templates?apply=${tpl.id}` : '/auth'}
              className="group rounded-xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] flex flex-col transition-transform hover:-translate-y-0.5"
            >
              <div className="aspect-[4/3] w-full overflow-hidden relative" style={{ background: tpl.gradientStyle }}>
                {tpl.coverImage ? (
                  <SafeImage
                    src={tpl.coverImage}
                    alt={tpl.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    fallbackLabel={tpl.title}
                    fallbackGradient={tpl.gradientStyle}
                  />
                ) : (
                  <div className="w-full h-full p-4 flex flex-col justify-between">
                    <div className="flex gap-1.5">
                      {tpl.palette.map((c, i) => (
                        <span key={i} className="w-4 h-4 rounded-full border border-black/10" style={{ background: c }} />
                      ))}
                    </div>
                    <p
                      className="font-display text-base font-medium leading-snug"
                      style={{ color: tpl.id === 'luxury-lifestyle' || tpl.id === 'entrepreneur' ? '#FFF9F0' : '#292524' }}
                    >
                      {tpl.title.replace(' Vision Board', '')}
                    </p>
                  </div>
                )}
              </div>
              <div className="p-3.5 space-y-1">
                <p className="text-sm font-medium text-[#292524] dark:text-[#F5F2EE] truncate">
                  {tpl.title}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {tpl.category} · {tpl.elements.length} items
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Multilingual Accessibility Showcase */}
      <section id="languages" className="bg-[#FFF9F0] dark:bg-[#1C1A18] border-y border-stone-200/80 dark:border-stone-800 py-20">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <Globe className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD]" strokeWidth={1.7} />
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              {t('landing.langTitle')}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              {t('landing.langDesc')}
            </p>
          </div>
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.code;
              const sampleLine: Record<string, string> = {
                en: 'Your dreams deserve a calm, structured plan.',
                te: 'మీ కలలకు స్పష్టమైన ప్రణాళిక అవసరం.',
                hi: 'आपके सपनों को एक स्पष्ट योजना चाहिए।',
                ta: 'உங்கள் கனவுகளுக்கு ஒரு தெளிவான திட்டம் வேண்டும்.',
              };
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`text-left p-5 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#6D28D9] bg-[#EDE9FE]/60 dark:bg-[#312651]/70 dark:border-[#A78BFA]'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] hover:bg-stone-50 dark:hover:bg-stone-800/50'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#292524] dark:text-[#F5F2EE]">
                    {opt.nativeLabel} <span className="font-normal text-stone-500">· {opt.label}</span>
                  </p>
                  <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    {sampleLine[opt.code]}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="max-w-7xl mx-auto px-6 py-20 space-y-10">
        <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
          {t('landing.testimonialsTitle')}
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          {testimonials.map((item) => (
            <figure
              key={item.name}
              className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-7 flex flex-col justify-between gap-6"
            >
              <blockquote className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                “{item.quote}”
              </blockquote>
              <figcaption className="text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-[#292524] dark:text-[#F5F2EE]">{item.name}</span> · {item.role}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-6 pb-20 space-y-8">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          {t('landing.faqTitle')}
        </h2>
        <div className="divide-y divide-stone-200 dark:divide-stone-800 border-y border-stone-200 dark:border-stone-800">
          {faqs.map((faq, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={faq.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-medium text-base text-[#292524] dark:text-[#F5F2EE]">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-stone-500 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>
                {expanded && (
                  <p className="pb-5 text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-2xl">
                    {faq.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-stone-200 dark:border-stone-800 bg-[#FFF9F0] dark:bg-[#1C1A18]">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-600 dark:text-stone-400">
          <div className="space-y-1">
            <p className="font-display text-base font-semibold text-[#292524] dark:text-[#F5F2EE]">DREAVIQUE</p>
            <p>{t('landing.footerNote')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#features" className="hover:underline">{t('nav.features')}</a>
            <a href="#templates" className="hover:underline">{t('nav.templates')}</a>
            <a href="#languages" className="hover:underline">{t('nav.languages')}</a>
            <Link to="/auth" className="hover:underline">{t('nav.signIn')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
