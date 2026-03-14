'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { useI18n } from '@/lib/i18n'

export default function Home() {
  const { t } = useI18n()

  const features = [
    { title: t('home.feat1Title'), description: t('home.feat1Desc') },
    { title: t('home.feat2Title'), description: t('home.feat2Desc') },
    { title: t('home.feat3Title'), description: t('home.feat3Desc') },
    { title: t('home.feat4Title'), description: t('home.feat4Desc') },
    { title: t('home.feat5Title'), description: t('home.feat5Desc') },
    { title: t('home.feat6Title'), description: t('home.feat6Desc') },
  ]

  const steps = [
    { step: '1', title: t('home.step1Title'), description: t('home.step1Desc') },
    { step: '2', title: t('home.step2Title'), description: t('home.step2Desc') },
    { step: '3', title: t('home.step3Title'), description: t('home.step3Desc') },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-zinc-950">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 md:px-12">
        <span className="text-xl font-bold tracking-tight">{t('home.brand')}</span>
        <div className="flex items-center gap-3">
          <Button variant="ghost" render={<Link href="/sign-in" />}>
            {t('auth.signIn')}
          </Button>
          <Button render={<Link href="/sign-up" />}>{t('home.getStarted')}</Button>
        </div>
      </header>

      {/* Hero */}
      <section className="flex flex-col items-center px-6 py-24 text-center md:py-32">
        <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-5xl lg:text-6xl">
          {t('home.heroTitle')}
        </h1>
        <p className="mt-6 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
          {t('home.heroDesc')}
        </p>
        <div className="mt-10 flex gap-4">
          <Button size="lg" render={<Link href="/sign-up" />}>
            {t('home.startFree')}
          </Button>
          <Button size="lg" variant="outline" render={<Link href="/sign-in" />}>
            {t('auth.signIn')}
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="bg-zinc-50 px-6 py-20 dark:bg-zinc-900">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight">
            {t('home.featuresTitle')}
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title}>
                <CardHeader>
                  <CardTitle>{f.title}</CardTitle>
                  <CardDescription>{f.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="px-6 py-20">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight">{t('home.howItWorks')}</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.step} className="flex flex-col items-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-lg font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
                  {s.step}
                </div>
                <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-zinc-600 dark:text-zinc-400">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-zinc-900 px-6 py-16 text-center text-white dark:bg-zinc-800">
        <h2 className="text-2xl font-bold md:text-3xl">{t('home.ctaTitle')}</h2>
        <p className="mt-3 text-zinc-300">{t('home.ctaDesc')}</p>
        <div className="mt-8">
          <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-zinc-900" render={<Link href="/sign-up" />}>
            {t('home.ctaButton')}
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 text-center text-sm text-zinc-500">
        {t('home.footer')}
      </footer>
    </div>
  )
}
