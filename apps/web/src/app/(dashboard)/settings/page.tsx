'use client'

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { get, patch, post, del } from '@/lib/api-client'
import { useI18n } from '@/lib/i18n'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Settings, CreditCard, Building2, Link2, Copy, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

interface Organization {
  id: string
  name: string
  slug: string | null
  createdAt: string
}

interface SubscriptionResponse {
  plan: string
  status: string
  currentPeriodEnd: string | null
  usage: {
    userCount: number
    activeCycleCount: number
  }
}

interface UserProfile {
  id: string
  role: string
}

interface InviteLink {
  id: string
  token: string
  inviteLink: string
  role: string
  expiresAt: string
  maxUses: number | null
  useCount: number
}

const PLAN_LIMITS: Record<string, { users: number | null; cycles: number | null }> = {
  free: { users: 5, cycles: 1 },
  starter: { users: 25, cycles: 3 },
  pro: { users: null, cycles: null },
  enterprise: { users: null, cycles: null },
}

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-24" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    </div>
  )
}

function OrgSettingsSection({
  org,
  isAdmin,
}: {
  org: Organization
  isAdmin: boolean
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [name, setName] = useState(org.name)

  useEffect(() => {
    setName(org.name)
  }, [org.name])

  const mutation = useMutation({
    mutationFn: (newName: string) =>
      patch('/api/organizations/current', { name: newName }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization'] })
      toast.success('Organization name updated')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to update organization')
    },
  })

  const handleSave = () => {
    const trimmed = name.trim()
    if (!trimmed) {
      toast.error('Organization name is required')
      return
    }
    if (trimmed === org.name) return
    mutation.mutate(trimmed)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="size-4" />
          {t('settings.orgSettings')}
        </CardTitle>
        <CardDescription>
          {t('settings.orgDesc')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="org-name">{t('settings.orgName')}</Label>
          {isAdmin ? (
            <div className="flex gap-2">
              <Input
                id="org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('settings.orgName')}
              />
              <Button
                onClick={handleSave}
                disabled={mutation.isPending || name.trim() === org.name}
              >
                {mutation.isPending ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{org.name}</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function BillingSection({
  subscription,
  isAdmin,
}: {
  subscription: SubscriptionResponse
  isAdmin: boolean
}) {
  const { t } = useI18n()
  const limits = PLAN_LIMITS[subscription.plan] ?? PLAN_LIMITS.free

  const PLAN_LABELS: Record<string, string> = {
    free: t('settings.planFree'),
    starter: t('settings.planStarter'),
    pro: t('settings.planGrowth'),
    enterprise: t('settings.planEnterprise'),
  }

  const upgradeMutation = useMutation({
    mutationFn: (priceId: string) =>
      post<{ url: string }>('/api/billing/checkout', { priceId }),
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to create checkout session')
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="size-4" />
          {t('settings.billing')}
        </CardTitle>
        <CardDescription>
          {t('settings.billingDesc')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current Plan */}
        <div className="flex items-center gap-3">
          <div>
            <p className="text-sm font-medium">{t('settings.currentPlan')}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-lg font-semibold">
                {PLAN_LABELS[subscription.plan] ?? subscription.plan}
              </span>
              <Badge
                variant={subscription.status === 'active' ? 'default' : 'secondary'}
              >
                {subscription.status}
              </Badge>
            </div>
          </div>
        </div>

        {/* Usage */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">{t('settings.users')}</p>
            <p className="mt-1 text-2xl font-bold">
              {subscription.usage.userCount}
              <span className="text-sm font-normal text-muted-foreground">
                {' / '}
                {limits.users === null ? t('common.unlimited').toLowerCase() : limits.users}
              </span>
            </p>
            {limits.users !== null && (
              <div className="mt-2 h-2 w-full rounded-full bg-muted">
                <div
                  className="h-2 rounded-full bg-primary transition-all"
                  style={{
                    width: `${Math.min(100, (subscription.usage.userCount / limits.users) * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">{t('settings.activeCycles')}</p>
            <p className="mt-1 text-2xl font-bold">
              {subscription.usage.activeCycleCount}
              <span className="text-sm font-normal text-muted-foreground">
                {' / '}
                {limits.cycles === null ? t('common.unlimited').toLowerCase() : limits.cycles}
              </span>
            </p>
            {limits.cycles !== null && (
              <div className="mt-2 h-2 w-full rounded-full bg-muted">
                <div
                  className="h-2 rounded-full bg-primary transition-all"
                  style={{
                    width: `${Math.min(100, (subscription.usage.activeCycleCount / limits.cycles) * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Upgrade Button */}
        {isAdmin && subscription.plan === 'free' && (
          <Button
            onClick={() => upgradeMutation.mutate('price_starter')}
            disabled={upgradeMutation.isPending}
          >
            {upgradeMutation.isPending ? t('settings.redirecting') : t('settings.upgradePlan')}
          </Button>
        )}
        {isAdmin && subscription.plan === 'starter' && (
          <Button
            onClick={() => upgradeMutation.mutate('price_pro')}
            disabled={upgradeMutation.isPending}
          >
            {upgradeMutation.isPending ? t('settings.redirecting') : t('settings.upgradeGrowth')}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

function InviteLinksSection() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [role, setRole] = useState<'member' | 'manager'>('member')
  const [maxUses, setMaxUses] = useState('')
  const [expiresInDays, setExpiresInDays] = useState('7')

  const { data: invites, isLoading } = useQuery({
    queryKey: ['invite-links'],
    queryFn: () => get<InviteLink[]>('/api/organizations/invite-link'),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      post<InviteLink>('/api/organizations/invite-link', {
        role,
        maxUses: maxUses ? parseInt(maxUses, 10) : null,
        expiresInDays: parseInt(expiresInDays, 10),
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invite-links'] })
      navigator.clipboard.writeText(data.inviteLink)
      toast.success('Invite link created and copied to clipboard')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to create invite link')
    },
  })

  const revokeMutation = useMutation({
    mutationFn: (id: string) => del(`/api/organizations/invite-link/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invite-links'] })
      toast.success('Invite link revoked')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to revoke invite link')
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 className="size-4" />
          {t('settings.inviteLinks')}
        </CardTitle>
        <CardDescription>
          {t('settings.inviteDesc')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Create new invite */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label>{t('common.role')}</Label>
            <Select value={role} onValueChange={(v) => setRole(v as 'member' | 'manager')}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member">{t('users.roleMember')}</SelectItem>
                <SelectItem value="manager">{t('users.roleManager')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>{t('settings.maxUses')}</Label>
            <Input
              className="w-24"
              type="number"
              min="1"
              placeholder={t('settings.noLimit')}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('settings.expiresIn')}</Label>
            <Input
              className="w-24"
              type="number"
              min="1"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
            />
          </div>
          <Button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? t('common.creating') : t('settings.createLink')}
          </Button>
        </div>

        {/* Existing invites */}
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : invites && invites.length > 0 ? (
          <div className="space-y-3">
            {invites.map((invite) => (
              <div
                key={invite.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{invite.role}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {invite.useCount} used
                      {invite.maxUses !== null && ` / ${invite.maxUses} max`}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Expires {new Date(invite.expiresAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {invite.inviteLink}
                  </p>
                </div>
                <div className="ml-3 flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      navigator.clipboard.writeText(invite.inviteLink)
                      toast.success('Copied to clipboard')
                    }}
                  >
                    <Copy className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => revokeMutation.mutate(invite.id)}
                    disabled={revokeMutation.isPending}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('settings.noLinks')}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export default function SettingsPage() {
  const { t } = useI18n()

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => get<UserProfile>('/api/users/me'),
  })

  const isAdmin = profile?.role === 'admin'

  const { data: org, isLoading: orgLoading } = useQuery({
    queryKey: ['organization'],
    queryFn: () => get<Organization>('/api/organizations/current'),
  })

  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ['billing', 'subscription'],
    queryFn: () => get<SubscriptionResponse>('/api/billing/subscription'),
  })

  const isLoading = profileLoading || orgLoading || subLoading

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Settings className="size-6" />
        {t('settings.title')}
      </h1>

      {isLoading ? (
        <SettingsSkeleton />
      ) : (
        <>
          {org && <OrgSettingsSection org={org} isAdmin={isAdmin} />}
          {isAdmin && <InviteLinksSection />}
          {subscription && (
            <BillingSection subscription={subscription} isAdmin={isAdmin} />
          )}
        </>
      )}
    </div>
  )
}
