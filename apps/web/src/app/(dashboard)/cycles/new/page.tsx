'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { get, post } from '@/lib/api-client'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface Template {
  id: string
  name: string
  category: string
  isGlobal: boolean
}

export default function NewCyclePage() {
  const { t } = useI18n()
  const router = useRouter()
  const [name, setName] = useState('')
  const [type, setType] = useState<string>('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [templateId, setTemplateId] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const CYCLE_TYPES = [
    { value: '360', label: t('cycles.type360') },
    { value: 'peer', label: t('cycles.typePeer') },
    { value: 'manager', label: t('cycles.typeManager') },
    { value: 'self', label: t('cycles.typeSelf') },
    { value: 'upward', label: t('cycles.typeUpward') },
  ] as const

  const { data: templates } = useQuery({
    queryKey: ['templates'],
    queryFn: () => get<Template[]>('/api/templates'),
  })

  function validate(): boolean {
    const newErrors: Record<string, string> = {}
    if (!name.trim()) newErrors.name = 'Name is required'
    if (!type) newErrors.type = 'Type is required'
    if (!startsAt) newErrors.startsAt = 'Start date is required'
    if (!endsAt) newErrors.endsAt = 'End date is required'
    if (startsAt && endsAt && new Date(startsAt) >= new Date(endsAt)) {
      newErrors.endsAt = 'End date must be after start date'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const body: Record<string, unknown> = {
        name: name.trim(),
        type,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      }
      if (templateId) {
        body.templateId = templateId
      }
      const cycle = await post<{ id: string }>('/api/cycles', body)
      toast.success('Cycle created successfully')
      router.push(`/cycles/${cycle.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create cycle')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('cycles.newTitle')}</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('cycles.detailsTitle')}</CardTitle>
          <CardDescription>
            {t('cycles.detailsDesc')}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">{t('common.name')}</Label>
              <Input
                id="name"
                type="text"
                placeholder={t('cycles.namePlaceholder')}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{t('common.type')}</Label>
              <Select
                value={type}
                onValueChange={(val) => {
                  if (val) setType(val)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t('cycles.selectType')} />
                </SelectTrigger>
                <SelectContent>
                  {CYCLE_TYPES.map((ct) => (
                    <SelectItem key={ct.value} value={ct.value}>
                      {ct.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.type && (
                <p className="text-sm text-destructive">{errors.type}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="startsAt">{t('cycles.startDate')}</Label>
                <Input
                  id="startsAt"
                  type="date"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
                {errors.startsAt && (
                  <p className="text-sm text-destructive">{errors.startsAt}</p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="endsAt">{t('cycles.endDate')}</Label>
                <Input
                  id="endsAt"
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
                {errors.endsAt && (
                  <p className="text-sm text-destructive">{errors.endsAt}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{t('cycles.template')}</Label>
              <Select
                value={templateId}
                onValueChange={(val) => setTemplateId(val ?? '')}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t('cycles.selectTemplate')} />
                </SelectTrigger>
                <SelectContent>
                  {templates?.map((tpl) => (
                    <SelectItem key={tpl.id} value={tpl.id}>
                      {tpl.name}
                      {tpl.isGlobal ? ' (Global)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
          <CardFooter className="flex justify-between">
            <Button type="button" variant="outline" render={<Link href="/cycles" />}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t('common.creating') : t('cycles.new')}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
