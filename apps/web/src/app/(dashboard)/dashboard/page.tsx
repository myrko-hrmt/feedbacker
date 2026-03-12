'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { get } from '@/lib/api-client'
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
import { CalendarClock, ClipboardList, ArrowRight } from 'lucide-react'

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

export default function DashboardPage() {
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Next feedback due */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="size-4" />
            Next Feedback Due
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
                  return <Badge variant="destructive">Overdue</Badge>
                }
                if (days <= 3) {
                  return <Badge variant="secondary">{days}d left</Badge>
                }
                return (
                  <span className="text-sm text-muted-foreground">
                    {days} days from now
                  </span>
                )
              })()}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No feedback frequency set.{' '}
              {profile?.feedbackFrequency
                ? `Current frequency: ${profile.feedbackFrequency}`
                : 'Set your preferred frequency to get reminders.'}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Pending feedback requests */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <ClipboardList className="size-5" />
          Pending Feedback Requests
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
                No pending feedback requests. You&apos;re all caught up!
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
                        <Badge variant="destructive">Overdue</Badge>
                      )}
                      {days >= 0 && days <= 3 && (
                        <Badge variant="secondary">{days}d left</Badge>
                      )}
                    </div>
                    <Button
                      size="sm"
                      render={<Link href={`/respond/${req.token}`} />}
                    >
                      Respond
                      <ArrowRight className="ml-1 size-4" />
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
