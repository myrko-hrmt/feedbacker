'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { get, patch } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog'
import { ArrowLeft, Play, Square, Calendar, Users, CheckCircle, Clock, AlertTriangle } from 'lucide-react'

interface CycleDetail {
  id: string
  name: string
  type: string
  status: string
  startsAt: string
  endsAt: string
  templateId: string | null
  createdBy: string | null
  createdAt: string
  requestCounts: {
    total: number
    completed: number
    pending: number
    expired: number
  }
}

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  draft: 'secondary',
  active: 'default',
  closed: 'outline',
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  active: 'Active',
  closed: 'Closed',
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

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
      <Skeleton className="h-48 w-full" />
    </div>
  )
}

export default function CycleDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [activateOpen, setActivateOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)

  const { data: cycle, isLoading } = useQuery({
    queryKey: ['cycles', params.id],
    queryFn: () => get<CycleDetail>(`/api/cycles/${params.id}`),
  })

  const activateMutation = useMutation({
    mutationFn: () => patch<CycleDetail>(`/api/cycles/${params.id}/activate`),
    onSuccess: () => {
      toast.success('Cycle activated successfully')
      setActivateOpen(false)
      queryClient.invalidateQueries({ queryKey: ['cycles'] })
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to activate cycle')
    },
  })

  const closeMutation = useMutation({
    mutationFn: () => patch<CycleDetail>(`/api/cycles/${params.id}/close`),
    onSuccess: () => {
      toast.success('Cycle closed successfully')
      setCloseOpen(false)
      queryClient.invalidateQueries({ queryKey: ['cycles'] })
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to close cycle')
    },
  })

  if (isLoading) {
    return <DetailSkeleton />
  }

  if (!cycle) {
    return (
      <div className="text-center py-12">
        <p className="text-lg font-medium">Cycle not found</p>
        <Button className="mt-4" variant="outline" render={<Link href="/dashboard/cycles" />}>
          Back to Cycles
        </Button>
      </div>
    )
  }

  const completionPercent = cycle.requestCounts.total > 0
    ? Math.round((cycle.requestCounts.completed / cycle.requestCounts.total) * 100)
    : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" render={<Link href="/dashboard/cycles" />}>
          <ArrowLeft className="size-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{cycle.name}</h1>
            <Badge variant="outline">{TYPE_LABEL[cycle.type] ?? cycle.type}</Badge>
            <Badge variant={STATUS_VARIANT[cycle.status] ?? 'secondary'}>
              {STATUS_LABEL[cycle.status] ?? cycle.status}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDate(cycle.startsAt)} — {formatDate(cycle.endsAt)}
          </p>
        </div>
        <div className="flex gap-2">
          {cycle.status === 'draft' && (
            <Dialog open={activateOpen} onOpenChange={setActivateOpen}>
              <DialogTrigger render={<Button />}>
                <Play className="mr-1 size-4" />
                Activate
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Activate Cycle</DialogTitle>
                  <DialogDescription>
                    This will generate feedback requests for all participants and notify reviewers. This action cannot be undone.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose render={<Button variant="outline" />}>
                    Cancel
                  </DialogClose>
                  <Button
                    onClick={() => activateMutation.mutate()}
                    disabled={activateMutation.isPending}
                  >
                    {activateMutation.isPending ? 'Activating...' : 'Confirm Activate'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          {cycle.status === 'active' && (
            <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
              <DialogTrigger render={<Button variant="destructive" />}>
                <Square className="mr-1 size-4" />
                Close
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Close Cycle</DialogTitle>
                  <DialogDescription>
                    This will expire all pending requests and make analytics available. This action cannot be undone.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose render={<Button variant="outline" />}>
                    Cancel
                  </DialogClose>
                  <Button
                    variant="destructive"
                    onClick={() => closeMutation.mutate()}
                    disabled={closeMutation.isPending}
                  >
                    {closeMutation.isPending ? 'Closing...' : 'Confirm Close'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Users className="size-4" />
              Total Requests
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{cycle.requestCounts.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CheckCircle className="size-4" />
              Completed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{cycle.requestCounts.completed}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Clock className="size-4" />
              Pending
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{cycle.requestCounts.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <AlertTriangle className="size-4" />
              Expired
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{cycle.requestCounts.expired}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Completion Progress</CardTitle>
          <CardDescription>
            {cycle.requestCounts.completed} of {cycle.requestCounts.total} requests completed ({completionPercent}%)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={completionPercent} className="h-3" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Type</dt>
              <dd className="font-medium">{TYPE_LABEL[cycle.type] ?? cycle.type}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Status</dt>
              <dd className="font-medium">{STATUS_LABEL[cycle.status] ?? cycle.status}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Start Date</dt>
              <dd className="font-medium">{formatDate(cycle.startsAt)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">End Date</dt>
              <dd className="font-medium">{formatDate(cycle.endsAt)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Created</dt>
              <dd className="font-medium">{formatDate(cycle.createdAt)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}
