import { z } from 'zod'

export const CreateCycleSchema = z.object({
  name: z.string().min(1).max(255),
  type: z.enum(['360', 'peer', 'manager', 'self', 'upward']),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  templateId: z.string().uuid().optional(),
})
export type CreateCycleInput = z.infer<typeof CreateCycleSchema>

export const UpdateFrequencySchema = z.object({
  frequency: z.enum(['weekly', 'biweekly', 'monthly', 'quarterly']),
  frequencyDays: z.number().int().positive().optional(),
})
export type UpdateFrequencyInput = z.infer<typeof UpdateFrequencySchema>

export const CompareQuerySchema = z.object({
  cycleIds: z.array(z.string().uuid()).min(2).max(5),
})
export type CompareQueryInput = z.infer<typeof CompareQuerySchema>

export const CreateSnapshotSchema = z.object({
  name: z.string().min(1).max(255),
  selectedCycleIds: z.array(z.string().uuid()).min(2).max(5),
  config: z.record(z.string(), z.unknown()).optional(),
})
export type CreateSnapshotInput = z.infer<typeof CreateSnapshotSchema>

export const SubmitResponseSchema = z.object({
  token: z.string().uuid(),
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      rating: z.number().int().min(1).max(10).optional(),
      textAnswer: z.string().max(5000).optional(),
      choiceAnswer: z.array(z.string()).optional(),
    }),
  ),
})
export type SubmitResponseInput = z.infer<typeof SubmitResponseSchema>
