'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { authClient } from '@/lib/auth-client'
import { post } from '@/lib/api-client'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

interface InviteInfo {
  organizationName: string
  role: string
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params)
  const { t } = useI18n()
  const router = useRouter()
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        // Fetch invite info (public endpoint)
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/organizations/invite/${token}/info`,
        )

        if (res.status === 404) {
          setError(t('invite.invalidDesc'))
          return
        }
        if (res.status === 410) {
          setError(t('invite.expiredDesc'))
          return
        }
        if (!res.ok) {
          setError(t('invite.loadFailed'))
          return
        }

        const info: InviteInfo = await res.json()
        setInviteInfo(info)

        // Check if user is logged in
        const session = await authClient.getSession()
        setIsLoggedIn(!!session.data?.user)
      } catch {
        setError(t('invite.loadFailed'))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [token, t])

  async function handleJoin() {
    setJoining(true)
    try {
      const result = await post<{ organizationId: string }>('/api/organizations/join', { token })

      // Set the joined org as active
      await authClient.organization.setActive({
        organizationId: result.organizationId,
      })

      toast.success(t('invite.joined').replace('{org}', inviteInfo?.organizationName ?? ''))
      router.push('/dashboard')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to join'
      if (message.includes('Already a member')) {
        toast.error(t('invite.alreadyMember'))
        router.push('/dashboard')
      } else {
        toast.error(message)
      }
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">{t('common.loading')}</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-xl">{t('invite.invalid')}</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button className="w-full" render={<Link href="/sign-in" />}>
              {t('invite.goToSignIn')}
            </Button>
          </CardFooter>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{t('invite.title')}</CardTitle>
          <CardDescription>
            {t('invite.desc')
              .replace('{org}', inviteInfo?.organizationName ?? '')
              .replace('{role}', inviteInfo?.role ?? '')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isLoggedIn && (
            <p className="text-sm text-muted-foreground">
              {t('invite.needSignIn')}
            </p>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          {isLoggedIn ? (
            <Button className="w-full" onClick={handleJoin} disabled={joining}>
              {joining ? t('invite.joining') : t('invite.join')}
            </Button>
          ) : (
            <>
              <Button
                className="w-full"
                render={<Link href={`/sign-up?invite=${token}`} />}
              >
                {t('invite.createAndJoin')}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                render={<Link href={`/sign-in?invite=${token}`} />}
              >
                {t('invite.signInAndJoin')}
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}
