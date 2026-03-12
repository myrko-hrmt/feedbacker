'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { get, put } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Plus, Trash2, ArrowLeft } from 'lucide-react'

interface Question {
  id: string
  templateId: string
  text: string
  type: 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'
  dimension: string
  order: number
  isRequired: boolean
  options: unknown
}

interface TemplateDetail {
  id: string
  name: string
  category: string
  isGlobal: boolean
  organizationId: string
  createdBy: string | null
  createdAt: string
  questions: Question[]
}

interface QuestionForm {
  key: string
  text: string
  type: 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'
  dimension: string
  isRequired: boolean
  options: string[]
}

const CATEGORIES = [
  { value: 'performance', label: 'Performance' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'peer', label: 'Peer' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'custom', label: 'Custom' },
] as const

const QUESTION_TYPES = [
  { value: 'rating', label: 'Rating (1-5)' },
  { value: 'text', label: 'Text' },
  { value: 'single_choice', label: 'Single Choice' },
  { value: 'multi_choice', label: 'Multiple Choice' },
  { value: 'scale', label: 'Scale (0-10)' },
] as const

const DIMENSIONS = [
  { value: 'communication', label: 'Communication' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'technical', label: 'Technical' },
  { value: 'teamwork', label: 'Teamwork' },
  { value: 'innovation', label: 'Innovation' },
  { value: 'accountability', label: 'Accountability' },
  { value: 'growth', label: 'Growth' },
  { value: 'custom', label: 'Custom' },
] as const

function makeQuestionForm(q: Question): QuestionForm {
  const opts = Array.isArray(q.options) ? (q.options as string[]) : []
  return {
    key: q.id,
    text: q.text,
    type: q.type,
    dimension: q.dimension,
    isRequired: q.isRequired,
    options: opts,
  }
}

function newQuestionForm(): QuestionForm {
  return {
    key: crypto.randomUUID(),
    text: '',
    type: 'rating',
    dimension: 'communication',
    isRequired: true,
    options: [],
  }
}

let keyCounter = 0
function nextKey() {
  return `new-${++keyCounter}`
}

export default function TemplateEditorPage() {
  const params = useParams()
  const router = useRouter()
  const queryClient = useQueryClient()
  const templateId = params.id as string

  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [questionForms, setQuestionForms] = useState<QuestionForm[]>([])
  const [initialized, setInitialized] = useState(false)
  const [removeIdx, setRemoveIdx] = useState<number | null>(null)

  const { data: template, isLoading } = useQuery({
    queryKey: ['templates', templateId],
    queryFn: () => get<TemplateDetail>(`/api/templates/${templateId}`),
  })

  useEffect(() => {
    if (template && !initialized) {
      setName(template.name)
      setCategory(template.category)
      setQuestionForms(
        template.questions
          .sort((a, b) => a.order - b.order)
          .map(makeQuestionForm),
      )
      setInitialized(true)
    }
  }, [template, initialized])

  const saveMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      put(`/api/templates/${templateId}`, body),
    onSuccess: () => {
      toast.success('Template saved')
      queryClient.invalidateQueries({ queryKey: ['templates'] })
      queryClient.invalidateQueries({ queryKey: ['templates', templateId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to save template')
    },
  })

  function updateQuestion(idx: number, patch: Partial<QuestionForm>) {
    setQuestionForms((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
    )
  }

  function addQuestion() {
    setQuestionForms((prev) => [...prev, { ...newQuestionForm(), key: nextKey() }])
  }

  function confirmRemove(idx: number) {
    setRemoveIdx(idx)
  }

  function removeQuestion() {
    if (removeIdx !== null) {
      setQuestionForms((prev) => prev.filter((_, i) => i !== removeIdx))
      setRemoveIdx(null)
    }
  }

  function addOption(idx: number) {
    setQuestionForms((prev) =>
      prev.map((q, i) =>
        i === idx ? { ...q, options: [...q.options, ''] } : q,
      ),
    )
  }

  function updateOption(qIdx: number, oIdx: number, value: string) {
    setQuestionForms((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? { ...q, options: q.options.map((o, j) => (j === oIdx ? value : o)) }
          : q,
      ),
    )
  }

  function removeOption(qIdx: number, oIdx: number) {
    setQuestionForms((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? { ...q, options: q.options.filter((_, j) => j !== oIdx) }
          : q,
      ),
    )
  }

  function handleSave() {
    if (!name.trim()) {
      toast.error('Template name is required')
      return
    }

    for (let i = 0; i < questionForms.length; i++) {
      const q = questionForms[i]
      if (!q.text.trim()) {
        toast.error(`Question ${i + 1} text is required`)
        return
      }
      if (
        (q.type === 'single_choice' || q.type === 'multi_choice') &&
        q.options.filter((o) => o.trim()).length < 2
      ) {
        toast.error(`Question ${i + 1} needs at least 2 options`)
        return
      }
    }

    saveMutation.mutate({
      name: name.trim(),
      category,
      questions: questionForms.map((q, i) => ({
        text: q.text.trim(),
        type: q.type,
        dimension: q.dimension,
        order: i + 1,
        isRequired: q.isRequired,
        options:
          q.type === 'single_choice' || q.type === 'multi_choice'
            ? q.options.filter((o) => o.trim())
            : null,
      })),
    })
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Skeleton className="h-8 w-48" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!template) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold">Template not found</h1>
        <Button variant="outline" render={<Link href="/dashboard/templates" />}>
          <ArrowLeft className="mr-1 size-4" />
          Back to Templates
        </Button>
      </div>
    )
  }

  if (template.isGlobal) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold">{template.name}</h1>
        <p className="text-muted-foreground">
          Global templates cannot be edited. Clone it to create an editable copy.
        </p>
        <Button variant="outline" render={<Link href="/dashboard/templates" />}>
          <ArrowLeft className="mr-1 size-4" />
          Back to Templates
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Edit Template</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Template Details</CardTitle>
          <CardDescription>Update the template name and category.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-name">Name</Label>
            <Input
              id="tpl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Template name"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Category</Label>
            <Select
              value={category}
              onValueChange={(val) => {
                if (val) setCategory(val)
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          Questions ({questionForms.length})
        </h2>
        <Button variant="outline" size="sm" onClick={addQuestion}>
          <Plus className="mr-1 size-4" />
          Add Question
        </Button>
      </div>

      {questionForms.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No questions yet. Click &quot;Add Question&quot; to get started.
          </CardContent>
        </Card>
      ) : (
        questionForms.map((q, idx) => (
          <Card key={q.key}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  Question {idx + 1}
                </CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => confirmRemove(idx)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Question Text</Label>
                <Input
                  value={q.text}
                  onChange={(e) =>
                    updateQuestion(idx, { text: e.target.value })
                  }
                  placeholder="Enter your question..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Type</Label>
                  <Select
                    value={q.type}
                    onValueChange={(val) => {
                      if (val)
                        updateQuestion(idx, {
                          type: val as QuestionForm['type'],
                        })
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {QUESTION_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Dimension</Label>
                  <Select
                    value={q.dimension}
                    onValueChange={(val) => {
                      if (val) updateQuestion(idx, { dimension: val })
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DIMENSIONS.map((d) => (
                        <SelectItem key={d.value} value={d.value}>
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id={`required-${q.key}`}
                  checked={q.isRequired}
                  onCheckedChange={(checked) =>
                    updateQuestion(idx, { isRequired: checked === true })
                  }
                />
                <Label htmlFor={`required-${q.key}`} className="text-sm">
                  Required
                </Label>
              </div>

              {(q.type === 'single_choice' || q.type === 'multi_choice') && (
                <div className="flex flex-col gap-2">
                  <Label>Options</Label>
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <Input
                        value={opt}
                        onChange={(e) =>
                          updateOption(idx, oIdx, e.target.value)
                        }
                        placeholder={`Option ${oIdx + 1}`}
                        className="flex-1"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeOption(idx, oIdx)}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-fit"
                    onClick={() => addOption(idx)}
                  >
                    <Plus className="mr-1 size-3" />
                    Add Option
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}

      <div className="flex justify-between">
        <Button
          variant="outline"
          render={<Link href="/dashboard/templates" />}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back
        </Button>
        <Button
          onClick={handleSave}
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? 'Saving...' : 'Save Template'}
        </Button>
      </div>

      <Dialog
        open={removeIdx !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveIdx(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Question</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this question?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveIdx(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={removeQuestion}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
