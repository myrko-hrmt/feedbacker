export type FeedbackType = 'peer' | 'manager' | 'direct_report' | 'self' | 'external'

export type CycleStatus = 'draft' | 'active' | 'closed' | 'archived'

export type RequestStatus = 'pending' | 'in_progress' | 'completed' | 'declined' | 'expired'

export type UserRole = 'admin' | 'manager' | 'member'

export type Plan = 'free' | 'starter' | 'pro' | 'enterprise'

export type FrequencyType = 'weekly' | 'biweekly' | 'monthly' | 'quarterly'

export type QuestionType = 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'

export type Dimension =
  | 'communication'
  | 'leadership'
  | 'technical'
  | 'teamwork'
  | 'innovation'
  | 'accountability'
  | 'growth'
  | 'custom'

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'PLAN_LIMIT_EXCEEDED'
  | 'MIN_RESPONSES_NOT_MET'
  | 'ANONYMOUS_ACCESS_DENIED'

export interface CompareResponse {
  cycles: Array<{
    cycleId: string
    cycleName: string
    dimensions: Record<
      string,
      {
        average: number
        count: number
      }
    >
  }>
  delta: Record<string, number>
}
