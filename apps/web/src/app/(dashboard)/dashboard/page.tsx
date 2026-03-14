'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { get, patch } from '@/lib/api-client'
import { useI18n } from '@/lib/i18n'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { CalendarClock, ClipboardList, ArrowRight, Radar, TrendingUp, Clock } from 'lucide-react'
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar as RechartsRadar,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

interface PendingRequest {
  id: string
  cycleId: string
  revieweeId: string
  token: string
  feedbackType: string
  isAnonymous: boolean
  status: string
  dueAt: string
  revieweeName: string
  revieweeEmail: string
  cycleName: string
}

interface UserProfile {
  id: string
  name: string
  email: string
  role: string
  feedbackFrequency: string | null
  feedbackFrequencyDays: number | null
  nextFeedbackDueAt: string | null
}

interface CycleAnalytics {
  cycleId: string
  cycleName: string
  startsAt: string
  endsAt: string
  responseCount: number
  dimensions: Record<string, { average: number; count: number }>
}

interface PersonalAnalyticsResponse {
  cycles: CycleAnalytics[]
}

const DIMENSION_LABELS: Record<string, string> = {
  communication: 'Communication',
  leadership: 'Leadership',
  technical: 'Technical',
  teamwork: 'Teamwork',
  innovation: 'Innovation',
  accountability: 'Accountability',
  growth: 'Growth',
}

const DIMENSION_COLORS = [
  'hsl(220, 70%, 55%)',
  'hsl(160, 60%, 45%)',
  'hsl(340, 65%, 50%)',
  'hsl(45, 80%, 50%)',
  'hsl(280, 55%, 55%)',
  'hsl(15, 75%, 55%)',
  'hsl(200, 65%, 50%)',
]

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function daysUntil(dateStr: string): number {
  const now = new Date()
  const target = new Date(dateStr)
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

function RequestCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-28" />
      </CardHeader>
      <CardContent className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-20" />
      </CardContent>
    </Card>
  )
}

function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-56" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[300px] w-full" />
      </CardContent>
    </Card>
  )
}

function RadarScoreChart({ cycles }: { cycles: CycleAnalytics[] }) {
  const { t } = useI18n()
  const latestCycle = cycles[cycles.length - 1]
  if (!latestCycle) return null

  const allDimensions = Object.keys(DIMENSION_LABELS)
  const data = allDimensions.map((dim) => ({
    dimension: DIMENSION_LABELS[dim] ?? dim,
    score: latestCycle.dimensions[dim]?.average ?? 0,
    fullMark: 5,
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Radar className="size-4" />
          {t('dashboard.feedbackScores')}
        </CardTitle>
        <CardDescription>
          {t('dashboard.latestCycle')}: {latestCycle.cycleName}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <RadarChart data={data}>
            <PolarGrid />
            <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 12 }} />
            <PolarRadiusAxis angle={90} domain={[0, 5]} tick={{ fontSize: 10 }} />
            <RechartsRadar
              name={t('dashboard.score')}
              dataKey="score"
              stroke="hsl(220, 70%, 55%)"
              fill="hsl(220, 70%, 55%)"
              fillOpacity={0.3}
            />
          </RadarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

function TrendLineChart({ cycles }: { cycles: CycleAnalytics[] }) {
  const { t } = useI18n()
  if (cycles.length < 2) return null

  const allDimensions = Object.keys(DIMENSION_LABELS)

  const data = cycles.map((cycle) => {
    const point: Record<string, string | number> = {
      name: cycle.cycleName,
    }
    for (const dim of allDimensions) {
      point[dim] = cycle.dimensions[dim]?.average ?? 0
    }
    return point
  })

  // Only show dimensions that have data in at least one cycle
  const activeDimensions = allDimensions.filter((dim) =>
    cycles.some((c) => c.dimensions[dim]?.average !== undefined),
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="size-4" />
          {t('dashboard.scoreTrends')}
        </CardTitle>
        <CardDescription>
          {t('dashboard.avgAcrossCycles').replace('{count}', String(cycles.length))}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis domain={[0, 5]} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            {activeDimensions.map((dim, i) => (
              <Line
                key={dim}
                type="monotone"
                dataKey={dim}
                name={DIMENSION_LABELS[dim] ?? dim}
                stroke={DIMENSION_COLORS[i % DIMENSION_COLORS.length]}
                strokeWidth={2}
                dot={{ r: 4 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

type FrequencyType = 'weekly' | 'biweekly' | 'monthly' | 'quarterly'

function FrequencyPicker({ profile }: { profile: UserProfile }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [frequency, setFrequency] = useState<FrequencyType>(
    (profile.feedbackFrequency as FrequencyType) || 'monthly',
  )

  const FREQUENCY_OPTIONS = [
    { value: 'weekly' as const, label: t('dashboard.weekly') },
    { value: 'biweekly' as const, label: t('dashboard.biweekly') },
    { value: 'monthly' as const, label: t('dashboard.monthly') },
    { value: 'quarterly' as const, label: t('dashboard.quarterly') },
  ]

  useEffect(() => {
    if (profile.feedbackFrequency) {
      setFrequency(profile.feedbackFrequency as FrequencyType)
    }
  }, [profile.feedbackFrequency])

  const mutation = useMutation({
    mutationFn: (data: { frequency: FrequencyType; frequencyDays?: number }) =>
      patch('/api/users/me/frequency', data),
    onSuccess: () => {
      toast.success('Feedback frequency updated')
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] })
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to update frequency')
    },
  })

  function handleChange(val: FrequencyType | null) {
    if (!val) return
    setFrequency(val)
    mutation.mutate({ frequency: val })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="size-4" />
          {t('dashboard.feedbackFrequency')}
        </CardTitle>
        <CardDescription>
          {t('dashboard.frequencyDesc')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3">
          <Select value={frequency} onValueChange={handleChange}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FREQUENCY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {mutation.isPending && (
            <span className="text-sm text-muted-foreground">{t('common.saving')}</span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const { t } = useI18n()

  const {
    data: requests,
    isLoading: requestsLoading,
  } = useQuery({
    queryKey: ['requests'],
    queryFn: () => get<PendingRequest[]>('/api/requests'),
  })

  const {
    data: profile,
    isLoading: profileLoading,
  } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => get<UserProfile>('/api/users/me'),
  })

  const {
    data: analytics,
    isLoading: analyticsLoading,
    error: analyticsError,
  } = useQuery({
    queryKey: ['analytics', 'me'],
    queryFn: () => get<PersonalAnalyticsResponse>('/api/analytics/me'),
  })

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('dashboard.title')}</h1>

      {/* Next feedback due */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="size-4" />
            {t('dashboard.nextFeedbackDue')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {profileLoading ? (
            <Skeleton className="h-5 w-48" />
          ) : profile?.nextFeedbackDueAt ? (
            <div className="flex items-center gap-3">
              <span className="text-lg font-medium">
                {formatDate(profile.nextFeedbackDueAt)}
              </span>
              {(() => {
                const days = daysUntil(profile.nextFeedbackDueAt)
                if (days < 0) {
                  return <Badge variant="destructive">{t('dashboard.overdue')}</Badge>
                }
                if (days <= 3) {
                  return <Badge variant="secondary">{days}{t('dashboard.daysLeft')}</Badge>
                }
                return (
                  <span className="text-sm text-muted-foreground">
                    {days} {t('dashboard.daysFromNow')}
                  </span>
                )
              })()}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('dashboard.noFrequency')}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Feedback frequency picker */}
      {profileLoading ? (
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-56" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-9 w-40" />
          </CardContent>
        </Card>
      ) : profile ? (
        <FrequencyPicker profile={profile} />
      ) : null}

      {/* Pending feedback requests */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <ClipboardList className="size-5" />
          {t('dashboard.pendingRequests')}
        </h2>

        {requestsLoading ? (
          <div className="space-y-3">
            <RequestCardSkeleton />
            <RequestCardSkeleton />
            <RequestCardSkeleton />
          </div>
        ) : !requests || requests.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground">
                {t('dashboard.noPending')}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const days = daysUntil(req.dueAt)
              return (
                <Card key={req.id}>
                  <CardHeader>
                    <CardTitle>{req.revieweeName}</CardTitle>
                    <CardDescription>{req.cycleName}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Due {formatDate(req.dueAt)}
                      </span>
                      {days < 0 && (
                        <Badge variant="destructive">{t('dashboard.overdue')}</Badge>
                      )}
                      {days >= 0 && days <= 3 && (
                        <Badge variant="secondary">{days}{t('dashboard.daysLeft')}</Badge>
                      )}
                    </div>
                    <Button
                      size="sm"
                      render={<Link href={`/respond/${req.token}`} />}
                    >
                      {t('dashboard.respond')}
                      <ArrowRight className="ml-1 size-4" />
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Personal analytics charts */}
      {analyticsLoading ? (
        <div className="grid gap-6 md:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : analyticsError ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              {analyticsError.message.includes('MIN_RESPONSES_NOT_MET')
                ? t('dashboard.minResponses')
                : t('dashboard.loadError')}
            </p>
          </CardContent>
        </Card>
      ) : analytics && analytics.cycles.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          <RadarScoreChart cycles={analytics.cycles} />
          {analytics.cycles.length >= 2 && (
            <TrendLineChart cycles={analytics.cycles} />
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              {t('dashboard.noData')}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
