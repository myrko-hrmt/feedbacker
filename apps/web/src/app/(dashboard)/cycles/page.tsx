'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { get } from '@/lib/api-client'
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
import { Progress } from '@/components/ui/progress'
import { Plus, RefreshCw } from 'lucide-react'

interface Cycle {
  id: string
  name: string
  type: string
  status: string
  startsAt: string
  endsAt: string
  templateId: string | null
  createdBy: string | null
  createdAt: string
}

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  draft: 'secondary',
  active: 'default',
  closed: 'outline',
}

const TYPE_LABEL: Record<string, string> = {
  '360': '360°',
  peer: 'Peer',
  manager: 'Manager',
  self: 'Self',
  upward: 'Upward',
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function CycleCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-32" />
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-16" />
        </div>
        <Skeleton className="mt-3 h-2 w-full" />
      </CardContent>
    </Card>
  )
}

export default function CyclesPage() {
  const { t } = useI18n()

  const STATUS_LABEL: Record<string, string> = {
    draft: t('cycles.status.draft'),
    active: t('cycles.status.active'),
    closed: t('cycles.status.closed'),
  }

  const {
    data: cycles,
    isLoading,
  } = useQuery({
    queryKey: ['cycles'],
    queryFn: () => get<Cycle[]>('/api/cycles'),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('cycles.title')}</h1>
        <Button render={<Link href="/cycles/new" />}>
          <Plus className="mr-1 size-4" />
          {t('cycles.new')}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <CycleCardSkeleton />
          <CycleCardSkeleton />
          <CycleCardSkeleton />
        </div>
      ) : !cycles || cycles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <RefreshCw className="mx-auto mb-3 size-10 text-muted-foreground" />
            <p className="text-lg font-medium">{t('cycles.noCycles')}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('cycles.noCyclesDesc')}
            </p>
            <Button className="mt-4" render={<Link href="/cycles/new" />}>
              <Plus className="mr-1 size-4" />
              {t('cycles.new')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {cycles.map((cycle) => (
            <Link key={cycle.id} href={`/cycles/${cycle.id}`} className="block">
              <Card className="transition-colors hover:bg-muted/50">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{cycle.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {TYPE_LABEL[cycle.type] ?? cycle.type}
                      </Badge>
                      <Badge variant={STATUS_VARIANT[cycle.status] ?? 'secondary'}>
                        {STATUS_LABEL[cycle.status] ?? cycle.status}
                      </Badge>
                    </div>
                  </div>
                  <CardDescription>
                    {formatDate(cycle.startsAt)} — {formatDate(cycle.endsAt)}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
