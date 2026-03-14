'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { get, patch } from '@/lib/api-client'
import { useI18n } from '@/lib/i18n'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Users } from 'lucide-react'
import { toast } from 'sonner'

interface UserProfile {
  id: string
  organizationId: string
  role: string
  managerId: string | null
  feedbackFrequency: string | null
  feedbackFrequencyDays: number | null
  nextFeedbackDueAt: string | null
  createdAt: string
  email: string
  name: string | null
  image: string | null
}

const ROLE_VARIANT: Record<string, 'default' | 'secondary' | 'outline'> = {
  admin: 'default',
  manager: 'secondary',
  member: 'outline',
}

function TableSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </div>
  )
}

function RoleSelect({
  userId,
  currentRole,
  isAdmin,
}: {
  userId: string
  currentRole: string
  isAdmin: boolean
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (role: string) =>
      patch(`/api/users/${userId}`, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Role updated')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to update role')
    },
  })

  if (!isAdmin) {
    return <Badge variant={ROLE_VARIANT[currentRole] ?? 'outline'}>{currentRole}</Badge>
  }

  return (
    <Select
      value={currentRole}
      onValueChange={(val) => {
        if (val && val !== currentRole) {
          mutation.mutate(val)
        }
      }}
    >
      <SelectTrigger className="w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="admin">{t('users.roleAdmin')}</SelectItem>
        <SelectItem value="manager">{t('users.roleManager')}</SelectItem>
        <SelectItem value="member">{t('users.roleMember')}</SelectItem>
      </SelectContent>
    </Select>
  )
}

function ManagerSelect({
  userId,
  currentManagerId,
  isAdmin,
  users,
}: {
  userId: string
  currentManagerId: string | null
  isAdmin: boolean
  users: UserProfile[]
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (managerId: string | null) =>
      patch(`/api/users/${userId}`, { managerId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Manager updated')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to update manager')
    },
  })

  const managerName = currentManagerId
    ? users.find((u) => u.id === currentManagerId)?.name ?? 'Unknown'
    : '—'

  if (!isAdmin) {
    return <span className="text-sm text-muted-foreground">{managerName}</span>
  }

  const managerOptions = users.filter((u) => u.id !== userId)

  return (
    <Select
      value={currentManagerId ?? '__none__'}
      onValueChange={(val) => {
        const newManagerId = val === '__none__' ? null : (val ?? null)
        if (newManagerId !== currentManagerId) {
          mutation.mutate(newManagerId)
        }
      }}
    >
      <SelectTrigger className="w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none__">{t('common.noManager')}</SelectItem>
        {managerOptions.map((u) => (
          <SelectItem key={u.id} value={u.id}>
            {u.name ?? u.email}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default function UsersPage() {
  const { t } = useI18n()

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => get<UserProfile>('/api/users/me'),
  })

  const isAdmin = profile?.role === 'admin'
  const isAuthorized = isAdmin || profile?.role === 'manager'

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => get<UserProfile[]>('/api/users'),
    enabled: isAuthorized,
  })

  if (!profileLoading && !isAuthorized) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t('users.title')}</h1>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              {t('users.noAccess')}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const isLoading = profileLoading || usersLoading

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('users.title')}</h1>
        {users && (
          <Badge variant="secondary">
            {t('users.count').replace('{count}', String(users.length))}
          </Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-4" />
            {t('users.teamMembers')}
          </CardTitle>
          <CardDescription>
            {isAdmin
              ? t('users.manageDesc')
              : t('users.viewReports')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TableSkeleton />
          ) : !users || users.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-muted-foreground">{t('users.noUsers')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-3 pr-4 font-medium">{t('common.name')}</th>
                    <th className="pb-3 pr-4 font-medium">{t('common.email')}</th>
                    <th className="pb-3 pr-4 font-medium">{t('common.role')}</th>
                    <th className="pb-3 pr-4 font-medium">{t('users.roleManager')}</th>
                    <th className="pb-3 font-medium">{t('users.frequency')}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-b last:border-0">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          {user.image ? (
                            <img
                              src={user.image}
                              alt=""
                              className="size-8 rounded-full"
                            />
                          ) : (
                            <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium">
                              {(user.name ?? user.email).charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="font-medium">
                            {user.name ?? '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {user.email}
                      </td>
                      <td className="py-3 pr-4">
                        <RoleSelect
                          userId={user.id}
                          currentRole={user.role}
                          isAdmin={isAdmin}
                        />
                      </td>
                      <td className="py-3 pr-4">
                        <ManagerSelect
                          userId={user.id}
                          currentManagerId={user.managerId}
                          isAdmin={isAdmin}
                          users={users}
                        />
                      </td>
                      <td className="py-3">
                        <span className="text-muted-foreground capitalize">
                          {user.feedbackFrequency ?? '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
