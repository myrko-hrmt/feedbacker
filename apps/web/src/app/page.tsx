import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

const features = [
  {
    title: 'Feedback Cycles',
    description:
      'Run 360°, manager, peer, and pulse feedback cycles with automated request distribution and tracking.',
  },
  {
    title: 'Question Templates',
    description:
      'Choose from built-in templates or create your own with rating, text, and choice question types.',
  },
  {
    title: 'Analytics & Insights',
    description:
      'Visualize scores by dimension with radar charts, trend lines, and org-wide completion metrics.',
  },
  {
    title: 'Compare Over Time',
    description:
      'Select 2–5 completed cycles to compare growth across dimensions with overlay charts and deltas.',
  },
  {
    title: 'Anonymous & Secure',
    description:
      'Anonymous responses stay anonymous — even admins cannot identify reviewers. Minimum 3 responses enforced.',
  },
  {
    title: 'Team Management',
    description:
      'Assign roles, set managers, and configure per-user feedback frequency with automated reminders.',
  },
]

const steps = [
  {
    step: '1',
    title: 'Create a Cycle',
    description: 'Pick a template, set dates, and choose the feedback type that fits your team.',
  },
  {
    step: '2',
    title: 'Collect Feedback',
    description:
      'Reviewers receive a unique link — no login required. Responses are submitted anonymously when configured.',
  },
  {
    step: '3',
    title: 'Analyze Results',
    description:
      'View aggregated scores, compare across cycles, and track growth over time with interactive charts.',
  },
]

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-zinc-950">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 md:px-12">
        <span className="text-xl font-bold tracking-tight">FeedbackLoop</span>
        <div className="flex items-center gap-3">
          <Button variant="ghost" render={<Link href="/sign-in" />}>
            Sign In
          </Button>
          <Button render={<Link href="/sign-up" />}>Get Started</Button>
        </div>
      </header>

      {/* Hero */}
      <section className="flex flex-col items-center px-6 py-24 text-center md:py-32">
        <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-5xl lg:text-6xl">
          Continuous feedback for high-performing teams
        </h1>
        <p className="mt-6 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
          Collect structured 360° and peer feedback, track growth over time, and help every team
          member improve — all in one platform.
        </p>
        <div className="mt-10 flex gap-4">
          <Button size="lg" render={<Link href="/sign-up" />}>
            Start Free
          </Button>
          <Button size="lg" variant="outline" render={<Link href="/sign-in" />}>
            Sign In
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="bg-zinc-50 px-6 py-20 dark:bg-zinc-900">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight">
            Everything you need for structured feedback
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
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight">How it works</h2>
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
        <h2 className="text-2xl font-bold md:text-3xl">Ready to level up your team&apos;s feedback?</h2>
        <p className="mt-3 text-zinc-300">Free for up to 5 users. No credit card required.</p>
        <div className="mt-8">
          <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-zinc-900" render={<Link href="/sign-up" />}>
            Get Started for Free
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 text-center text-sm text-zinc-500">
        &copy; {new Date().getFullYear()} FeedbackLoop. All rights reserved.
      </footer>
    </div>
  )
}
