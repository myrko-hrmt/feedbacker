'use client'

import { useQuery } from '@tanstack/react-query'
import { get } from '@/lib/api-client'
import { useI18n } from '@/lib/i18n'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  BarChart3,
  TrendingUp,
  CheckCircle2,
  Activity,
  Users,
  PieChart as PieChartIcon,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from 'recharts'

interface OrgAnalyticsResponse {
  dimensions: Record<string, { average: number; count: number }>
  cycles: Array<{
    cycleId: string
    cycleName: string
    totalRequests: number
    completedRequests: number
    completionRate: number
  }>
  totalResponses: number
}

interface Cycle {
  id: string
  name: string
  type: string
  status: string
  startsAt: string
  endsAt: string
}

interface UserProfile {
  id: string
  name: string
  email: string
  role: string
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

const PIE_COLORS = ['hsl(160, 60%, 45%)', 'hsl(0, 0%, 80%)']

function StatCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-4 w-24" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-8 w-16" />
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

function StatCard({
  title,
  value,
  icon: Icon,
  description,
}: {
  title: string
  value: string | number
  icon: React.ComponentType<{ className?: string }>
  description?: string
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardDescription>{title}</CardDescription>
        <Icon className="size-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  )
}

function DimensionBarChart({
  dimensions,
}: {
  dimensions: Record<string, { average: number; count: number }>
}) {
  const { t } = useI18n()
  const data = Object.entries(dimensions).map(([key, val], i) => ({
    dimension: DIMENSION_LABELS[key] ?? key,
    average: val.average,
    fill: DIMENSION_COLORS[i % DIMENSION_COLORS.length],
  }))

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="size-4" />
            {t('analytics.scoresByDimension')}
          </CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">{t('analytics.noDimension')}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="size-4" />
          {t('analytics.orgScores')}
        </CardTitle>
        <CardDescription>{t('analytics.orgScoresDesc')}</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 12 }} />
            <YAxis
              type="category"
              dataKey="dimension"
              tick={{ fontSize: 12 }}
              width={110}
            />
            <Tooltip
              formatter={(value) => [Number(value).toFixed(2), 'Average']}
            />
            <Bar dataKey="average" radius={[0, 4, 4, 0]}>
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

function CompletionPieChart({
  cycles,
}: {
  cycles: OrgAnalyticsResponse['cycles']
}) {
  const { t } = useI18n()

  if (cycles.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PieChartIcon className="size-4" />
            {t('analytics.completionRate')}
          </CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">{t('analytics.noDimension')}</p>
        </CardContent>
      </Card>
    )
  }

  const totalCompleted = cycles.reduce((s, c) => s + c.completedRequests, 0)
  const totalRequests = cycles.reduce((s, c) => s + c.totalRequests, 0)
  const overallRate =
    totalRequests > 0 ? Math.round((totalCompleted / totalRequests) * 100) : 0

  const pieData = [
    { name: t('analytics.completed'), value: totalCompleted },
    { name: t('analytics.incomplete'), value: totalRequests - totalCompleted },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PieChartIcon className="size-4" />
          {t('analytics.completionRate')}
        </CardTitle>
        <CardDescription>
          {t('analytics.completionOf')
            .replace('{completed}', String(totalCompleted))
            .replace('{total}', String(totalRequests))
            .replace('{rate}', String(overallRate))}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={pieData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={2}
              dataKey="value"
              label={({ name, percent }) =>
                `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
              }
            >
              {pieData.map((_, i) => (
                <Cell key={i} fill={PIE_COLORS[i]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

function ResponseTrendChart({
  cycles,
}: {
  cycles: OrgAnalyticsResponse['cycles']
}) {
  const { t } = useI18n()

  if (cycles.length < 2) return null

  const data = cycles.map((c) => ({
    name: c.cycleName,
    completionRate: c.completionRate,
    responses: c.completedRequests,
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="size-4" />
          {t('analytics.trendTitle')}
        </CardTitle>
        <CardDescription>
          {t('analytics.trendDesc').replace('{count}', String(cycles.length))}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 12 }}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              formatter={(value, name) => [
                name === 'completionRate' ? `${value}%` : value,
                name === 'completionRate' ? t('analytics.trendRate') : t('analytics.responses'),
              ]}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="completionRate"
              name={t('analytics.trendRate')}
              stroke="hsl(220, 70%, 55%)"
              strokeWidth={2}
              dot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="responses"
              name={t('analytics.responses')}
              stroke="hsl(160, 60%, 45%)"
              strokeWidth={2}
              dot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

export default function AnalyticsPage() {
  const { t } = useI18n()

  const {
    data: profile,
    isLoading: profileLoading,
  } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => get<UserProfile>('/api/users/me'),
  })

  const isAuthorized =
    profile?.role === 'admin' || profile?.role === 'manager'

  const {
    data: analytics,
    isLoading: analyticsLoading,
    error: analyticsError,
  } = useQuery({
    queryKey: ['analytics', 'org'],
    queryFn: () => get<OrgAnalyticsResponse>('/api/analytics/org'),
    enabled: isAuthorized,
  })

  const {
    data: allCycles,
    isLoading: cyclesLoading,
  } = useQuery({
    queryKey: ['cycles'],
    queryFn: () => get<Cycle[]>('/api/cycles'),
    enabled: isAuthorized,
  })

  const isLoading = profileLoading || analyticsLoading || cyclesLoading

  // Access denied for non-admin/non-manager
  if (!profileLoading && !isAuthorized) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t('analytics.title')}</h1>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              {t('analytics.noAccess')}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Compute summary stats
  const totalCycles = allCycles?.length ?? 0
  const activeCycles = allCycles?.filter((c) => c.status === 'active').length ?? 0
  const totalResponses = analytics?.totalResponses ?? 0
  const avgCompletionRate =
    analytics && analytics.cycles.length > 0
      ? Math.round(
          analytics.cycles.reduce((s, c) => s + c.completionRate, 0) /
            analytics.cycles.length,
        )
      : 0

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('analytics.title')}</h1>

      {/* Summary stat cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title={t('analytics.totalCycles')}
            value={totalCycles}
            icon={Activity}
            description={t('analytics.closed').replace('{count}', String(analytics?.cycles.length ?? 0))}
          />
          <StatCard
            title={t('analytics.totalResponses')}
            value={totalResponses}
            icon={CheckCircle2}
          />
          <StatCard
            title={t('analytics.avgCompletion')}
            value={`${avgCompletionRate}%`}
            icon={TrendingUp}
            description={t('analytics.acrossClosed')}
          />
          <StatCard
            title={t('analytics.activeCycles')}
            value={activeCycles}
            icon={Users}
            description={t('analytics.currentlyRunning')}
          />
        </div>
      )}

      {/* Error state */}
      {analyticsError && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              {analyticsError.message.includes('MIN_RESPONSES_NOT_MET')
                ? t('analytics.minResponses')
                : t('analytics.noDimension')}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Charts */}
      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : analytics ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <DimensionBarChart dimensions={analytics.dimensions} />
          <CompletionPieChart cycles={analytics.cycles} />
          <div className="lg:col-span-2">
            <ResponseTrendChart cycles={analytics.cycles} />
          </div>
        </div>
      ) : null}
    </div>
  )
}
