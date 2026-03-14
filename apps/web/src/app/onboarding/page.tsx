'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { authClient } from '@/lib/auth-client'
import { post } from '@/lib/api-client'
import { useActiveOrg } from '@/hooks/use-active-org'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export default function OnboardingPage() {
  const router = useRouter()
  const [orgName, setOrgName] = useState('')
  const [loading, setLoading] = useState(false)
  const { isReady, activeOrgId, needsOnboarding } = useActiveOrg()
  const { t } = useI18n()

  // If hook resolved an active org, redirect to dashboard
  if (isReady && activeOrgId && !needsOnboarding) {
    router.replace('/dashboard')
    return null
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!orgName.trim()) return

    setLoading(true)
    try {
      const result = await authClient.organization.create({
        name: orgName.trim(),
        slug: orgName.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
      })

      if (result.error) {
        toast.error(result.error.message ?? t('onboarding.failedCreate'))
        return
      }

      const orgId = result.data?.id
      if (!orgId) {
        toast.error(t('onboarding.failedCreate'))
        return
      }

      await authClient.organization.setActive({ organizationId: orgId })
      await post('/api/organizations/setup', { organizationId: orgId })

      toast.success(t('onboarding.success'))
      router.push('/dashboard')
    } catch {
      toast.error(t('onboarding.error'))
    } finally {
      setLoading(false)
    }
  }

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">{t('common.loading')}</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{t('onboarding.title')}</CardTitle>
          <CardDescription>{t('onboarding.description')}</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="orgName">{t('onboarding.orgName')}</Label>
              <Input
                id="orgName"
                type="text"
                placeholder={t('onboarding.placeholder')}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                required
                autoFocus
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={loading || !orgName.trim()}>
              {loading ? t('onboarding.creating') : t('onboarding.create')}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
