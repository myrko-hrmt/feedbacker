'use client'

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { get, patch, post } from '@/lib/api-client'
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
import { Settings, CreditCard, Building2 } from 'lucide-react'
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

const PLAN_LIMITS: Record<string, { users: number | null; cycles: number | null }> = {
  free: { users: 5, cycles: 1 },
  starter: { users: 25, cycles: 3 },
  pro: { users: null, cycles: null },
  enterprise: { users: null, cycles: null },
}

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  starter: 'Starter ($29/mo)',
  pro: 'Growth ($79/mo)',
  enterprise: 'Enterprise',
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
          Organization Settings
        </CardTitle>
        <CardDescription>
          Manage your organization details
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="org-name">Organization Name</Label>
          {isAdmin ? (
            <div className="flex gap-2">
              <Input
                id="org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Organization name"
              />
              <Button
                onClick={handleSave}
                disabled={mutation.isPending || name.trim() === org.name}
              >
                {mutation.isPending ? 'Saving...' : 'Save'}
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
  const limits = PLAN_LIMITS[subscription.plan] ?? PLAN_LIMITS.free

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
          Billing & Plan
        </CardTitle>
        <CardDescription>
          Manage your subscription and view usage
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current Plan */}
        <div className="flex items-center gap-3">
          <div>
            <p className="text-sm font-medium">Current Plan</p>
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
            <p className="text-sm text-muted-foreground">Users</p>
            <p className="mt-1 text-2xl font-bold">
              {subscription.usage.userCount}
              <span className="text-sm font-normal text-muted-foreground">
                {' / '}
                {limits.users === null ? 'unlimited' : limits.users}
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
            <p className="text-sm text-muted-foreground">Active Cycles</p>
            <p className="mt-1 text-2xl font-bold">
              {subscription.usage.activeCycleCount}
              <span className="text-sm font-normal text-muted-foreground">
                {' / '}
                {limits.cycles === null ? 'unlimited' : limits.cycles}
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
            {upgradeMutation.isPending ? 'Redirecting...' : 'Upgrade Plan'}
          </Button>
        )}
        {isAdmin && subscription.plan === 'starter' && (
          <Button
            onClick={() => upgradeMutation.mutate('price_pro')}
            disabled={upgradeMutation.isPending}
          >
            {upgradeMutation.isPending ? 'Redirecting...' : 'Upgrade to Growth'}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

export default function SettingsPage() {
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
        Settings
      </h1>

      {isLoading ? (
        <SettingsSkeleton />
      ) : (
        <>
          {org && <OrgSettingsSection org={org} isAdmin={isAdmin} />}
          {subscription && (
            <BillingSection subscription={subscription} isAdmin={isAdmin} />
          )}
        </>
      )}
    </div>
  )
}
