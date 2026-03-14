'use client'

import { useParams } from 'next/navigation'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { get, post } from '@/lib/api-client'
import { useI18n } from '@/lib/i18n'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'

interface Question {
  id: string
  text: string
  type: 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'
  options: string[] | null
  dimension: string
  isRequired: boolean
  order: number
}

interface FormData {
  requestId: string
  token: string
  revieweeName: string
  cycleName: string
  feedbackType: string
  isAnonymous: boolean
  dueAt: string
  questions: Question[]
}

interface Answer {
  questionId: string
  rating?: number
  textAnswer?: string
  choiceAnswer?: string[]
}

function RatingInput({ value, onChange, max = 5 }: { value: number | undefined; onChange: (v: number) => void; max?: number }) {
  return (
    <div className="flex gap-2">
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={`h-10 w-10 rounded-full border text-sm font-medium transition-colors ${
            value === n
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:border-primary/50 hover:bg-muted'
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

function ScaleInput({ value, onChange }: { value: number | undefined; onChange: (v: number) => void }) {
  const { t } = useI18n()
  return (
    <div>
      <div className="flex justify-between text-xs text-muted-foreground mb-1">
        <span>{t('respond.notLikely')}</span>
        <span>{t('respond.extremelyLikely')}</span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: 11 }, (_, i) => i).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`h-9 w-9 rounded border text-xs font-medium transition-colors ${
              value === n
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border hover:border-primary/50 hover:bg-muted'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

function QuestionField({ question, answer, onUpdate }: { question: Question; answer: Answer; onUpdate: (a: Answer) => void }) {
  const { t } = useI18n()
  const options = (question.options ?? []) as string[]

  return (
    <div className="space-y-2">
      <Label className="text-base font-medium">
        {question.text}
        {question.isRequired && <span className="text-destructive ml-1">*</span>}
      </Label>
      {question.dimension && (
        <Badge variant="outline" className="text-xs">{question.dimension}</Badge>
      )}

      {question.type === 'rating' && (
        <RatingInput
          value={answer.rating}
          onChange={(v) => onUpdate({ ...answer, rating: v })}
        />
      )}

      {question.type === 'text' && (
        <Textarea
          value={answer.textAnswer ?? ''}
          onChange={(e) => onUpdate({ ...answer, textAnswer: e.target.value })}
          placeholder={t('respond.typePlaceholder')}
          rows={4}
        />
      )}

      {question.type === 'single_choice' && (
        <div className="space-y-2">
          {options.map((option) => (
            <label key={option} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name={`q-${question.id}`}
                value={option}
                checked={answer.choiceAnswer?.[0] === option}
                onChange={() => onUpdate({ ...answer, choiceAnswer: [option] })}
                className="h-4 w-4 accent-primary"
              />
              <span className="text-sm">{option}</span>
            </label>
          ))}
        </div>
      )}

      {question.type === 'multi_choice' && (
        <div className="space-y-2">
          {options.map((option) => {
            const selected = answer.choiceAnswer ?? []
            const isChecked = selected.includes(option)
            return (
              <label key={option} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {
                    const next = isChecked
                      ? selected.filter((s) => s !== option)
                      : [...selected, option]
                    onUpdate({ ...answer, choiceAnswer: next })
                  }}
                  className="h-4 w-4 accent-primary"
                />
                <span className="text-sm">{option}</span>
              </label>
            )
          })}
        </div>
      )}

      {question.type === 'scale' && (
        <ScaleInput
          value={answer.rating}
          onChange={(v) => onUpdate({ ...answer, rating: v })}
        />
      )}
    </div>
  )
}

function ErrorState({ status, message }: { status: number; message: string }) {
  const { t } = useI18n()
  const titles: Record<number, string> = {
    404: t('respond.invalidLink'),
    409: t('respond.submitted'),
    410: t('respond.expired'),
  }
  const descriptions: Record<number, string> = {
    404: t('respond.invalidLinkDesc'),
    409: t('respond.submittedDesc'),
    410: t('respond.expiredDesc'),
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-lg text-center">
        <CardHeader>
          <CardTitle>{titles[status] ?? t('respond.error')}</CardTitle>
          <CardDescription>{descriptions[status] ?? message}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}

function SuccessState() {
  const { t } = useI18n()
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-lg text-center">
        <CardHeader>
          <CardTitle className="text-2xl">{t('respond.thankYou')}</CardTitle>
          <CardDescription className="text-base">
            {t('respond.thankYouDesc')}
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}

function LoadingSkeleton() {
  const { t } = useI18n()
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-2xl space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
        <div className="space-y-6 mt-8">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function parseErrorStatus(error: Error): number {
  const msg = error.message.toLowerCase()
  if (msg.includes('gone') || msg.includes('expired')) return 410
  if (msg.includes('conflict') || msg.includes('already')) return 409
  return 404
}

export default function RespondPage() {
  const { t } = useI18n()
  const { token } = useParams<{ token: string }>()
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [submitted, setSubmitted] = useState(false)
  const [validationErrors, setValidationErrors] = useState<Set<string>>(new Set())

  const { data: formData, isLoading, error } = useQuery<FormData>({
    queryKey: ['respond', token],
    queryFn: () => get<FormData>(`/api/responses/by-token/${token}`),
    retry: false,
  })

  const submitMutation = useMutation({
    mutationFn: (payload: { token: string; answers: Answer[] }) =>
      post<{ success: boolean }>('/api/responses/submit', payload),
    onSuccess: () => {
      setSubmitted(true)
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to submit feedback')
    },
  })

  if (isLoading) return <LoadingSkeleton />

  if (error) {
    const status = parseErrorStatus(error as Error)
    return <ErrorState status={status} message={(error as Error).message} />
  }

  if (submitted) return <SuccessState />

  if (!formData) return null

  const getAnswer = (qId: string): Answer => answers[qId] ?? { questionId: qId }

  const updateAnswer = (qId: string, answer: Answer) => {
    setAnswers((prev) => ({ ...prev, [qId]: answer }))
    setValidationErrors((prev) => {
      const next = new Set(prev)
      next.delete(qId)
      return next
    })
  }

  const handleSubmit = () => {
    // Validate required questions
    const missing = new Set<string>()
    for (const q of formData.questions) {
      if (!q.isRequired) continue
      const a = answers[q.id]
      if (!a) {
        missing.add(q.id)
        continue
      }
      if (q.type === 'rating' || q.type === 'scale') {
        if (a.rating == null) missing.add(q.id)
      } else if (q.type === 'text') {
        if (!a.textAnswer?.trim()) missing.add(q.id)
      } else if (q.type === 'single_choice' || q.type === 'multi_choice') {
        if (!a.choiceAnswer?.length) missing.add(q.id)
      }
    }

    if (missing.size > 0) {
      setValidationErrors(missing)
      toast.error(t('respond.answerRequired'))
      return
    }

    const answerList = formData.questions
      .map((q) => answers[q.id])
      .filter((a): a is Answer => !!a)

    submitMutation.mutate({ token, answers: answerList })
  }

  return (
    <div className="min-h-screen bg-muted/30 py-8 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{t('respond.feedbackFor').replace('{name}', formData.revieweeName)}</CardTitle>
            <CardDescription>
              {formData.cycleName}
              {formData.isAnonymous && (
                <span className="ml-2 text-xs font-medium text-muted-foreground">{t('respond.anonymous')}</span>
              )}
            </CardDescription>
            {formData.dueAt && (
              <p className="text-sm text-muted-foreground">
                {t('respond.dueBy').replace('{date}', new Date(formData.dueAt).toLocaleDateString())}
              </p>
            )}
          </CardHeader>
        </Card>

        <Card>
          <CardContent className="pt-6 space-y-8">
            {formData.questions.map((question) => (
              <div
                key={question.id}
                className={validationErrors.has(question.id) ? 'rounded-md ring-2 ring-destructive p-3 -mx-3' : ''}
              >
                <QuestionField
                  question={question}
                  answer={getAnswer(question.id)}
                  onUpdate={(a) => updateAnswer(question.id, a)}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            onClick={handleSubmit}
            disabled={submitMutation.isPending}
            size="lg"
          >
            {submitMutation.isPending ? t('common.submitting') : t('respond.submit')}
          </Button>
        </div>
      </div>
    </div>
  )
}
