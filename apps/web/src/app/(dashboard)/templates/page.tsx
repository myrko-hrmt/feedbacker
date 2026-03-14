'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { get, post, del } from '@/lib/api-client'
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog'
import { Plus, FileText, Copy, Trash2, Globe, Building2 } from 'lucide-react'

interface Template {
  id: string
  name: string
  category: string
  isGlobal: boolean
  organizationId: string
  createdBy: string | null
  createdAt: string
}

const CATEGORY_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  performance: 'default',
  leadership: 'secondary',
  peer: 'outline',
  onboarding: 'secondary',
  custom: 'outline',
}

function TemplateCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-32" />
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-16" />
        </div>
      </CardContent>
    </Card>
  )
}

export default function TemplatesPage() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const CATEGORY_LABEL: Record<string, string> = {
    performance: t('templates.catPerformance'),
    leadership: t('templates.catLeadership'),
    peer: t('templates.catPeer'),
    onboarding: t('templates.catOnboarding'),
    custom: t('templates.catCustom'),
  }

  const { data: templates, isLoading } = useQuery({
    queryKey: ['templates'],
    queryFn: () => get<Template[]>('/api/templates'),
  })

  const cloneMutation = useMutation({
    mutationFn: (id: string) => post(`/api/templates/${id}/clone`),
    onSuccess: () => {
      toast.success('Template cloned successfully')
      queryClient.invalidateQueries({ queryKey: ['templates'] })
    },
    onError: () => {
      toast.error('Failed to clone template')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => del(`/api/templates/${id}`),
    onSuccess: () => {
      toast.success('Template deleted')
      queryClient.invalidateQueries({ queryKey: ['templates'] })
      setDeleteDialogOpen(false)
      setDeleteId(null)
    },
    onError: () => {
      toast.error('Failed to delete template')
    },
  })

  const globalTemplates = templates?.filter((t) => t.isGlobal) ?? []
  const orgTemplates = templates?.filter((t) => !t.isGlobal) ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('templates.title')}</h1>
        <Button render={<Link href="/templates/new" />}>
          <Plus className="mr-1 size-4" />
          {t('templates.create')}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <TemplateCardSkeleton />
          <TemplateCardSkeleton />
          <TemplateCardSkeleton />
        </div>
      ) : !templates || templates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="mx-auto mb-3 size-10 text-muted-foreground" />
            <p className="text-lg font-medium">{t('templates.noTemplates')}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('templates.noTemplatesDesc')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {globalTemplates.length > 0 && (
            <div className="space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Globe className="size-5" />
                {t('templates.global')}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {globalTemplates.map((template) => (
                  <Card key={template.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{template.name}</CardTitle>
                        <Badge variant={CATEGORY_VARIANT[template.category] ?? 'outline'}>
                          {CATEGORY_LABEL[template.category] ?? template.category}
                        </Badge>
                      </div>
                      <CardDescription className="flex items-center gap-1">
                        <Globe className="size-3" />
                        {t('templates.globalLabel')}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => cloneMutation.mutate(template.id)}
                        disabled={cloneMutation.isPending}
                      >
                        <Copy className="mr-1 size-4" />
                        {t('templates.clone')}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {orgTemplates.length > 0 && (
            <div className="space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Building2 className="size-5" />
                {t('templates.organization')}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {orgTemplates.map((template) => (
                  <Card key={template.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{template.name}</CardTitle>
                        <Badge variant={CATEGORY_VARIANT[template.category] ?? 'outline'}>
                          {CATEGORY_LABEL[template.category] ?? template.category}
                        </Badge>
                      </div>
                      <CardDescription>{t('templates.orgLabel')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          render={<Link href={`/templates/${template.id}`} />}
                        >
                          {t('common.edit')}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDeleteId(template.id)
                            setDeleteDialogOpen(true)
                          }}
                        >
                          <Trash2 className="mr-1 size-4" />
                          {t('common.delete')}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('templates.deleteTitle')}</DialogTitle>
            <DialogDescription>
              {t('templates.deleteDesc')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              {t('common.cancel')}
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              disabled={deleteMutation.isPending}
            >
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
