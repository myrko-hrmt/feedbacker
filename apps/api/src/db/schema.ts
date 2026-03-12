import {
  pgTable,
  pgEnum,
  pgSchema,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
} from 'drizzle-orm/pg-core'

// Reference to Neon Auth managed schema
const neonAuth = pgSchema('neon_auth')

export const usersSync = neonAuth.table('users_sync', {
  id: uuid('id').primaryKey(),
  email: text('email'),
  name: text('name'),
  image: text('image'),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
})

export const organizations = neonAuth.table('organizations', {
  id: uuid('id').primaryKey(),
  name: text('name'),
  slug: text('slug'),
  logo: text('logo'),
  metadata: text('metadata'),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
})

export const members = neonAuth.table('members', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull(),
  organizationId: uuid('organization_id').notNull(),
  role: text('role').notNull(),
  createdAt: timestamp('created_at'),
})

// Enums
export const userRoleEnum = pgEnum('user_role', ['admin', 'manager', 'member'])
export const feedbackFrequencyEnum = pgEnum('feedback_frequency', [
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
])
export const cycleTypeEnum = pgEnum('cycle_type', ['360', 'peer', 'manager', 'self', 'upward'])
export const cycleStatusEnum = pgEnum('cycle_status', ['draft', 'active', 'closed', 'archived'])
export const feedbackTypeEnum = pgEnum('feedback_type', [
  'peer',
  'manager',
  'direct_report',
  'self',
  'external',
])
export const requestStatusEnum = pgEnum('request_status', [
  'pending',
  'in_progress',
  'completed',
  'declined',
  'expired',
])
export const questionTypeEnum = pgEnum('question_type', [
  'rating',
  'text',
  'single_choice',
  'multi_choice',
  'scale',
])
export const dimensionEnum = pgEnum('dimension', [
  'communication',
  'leadership',
  'technical',
  'teamwork',
  'innovation',
  'accountability',
  'growth',
  'custom',
])
export const templateCategoryEnum = pgEnum('template_category', [
  'performance',
  'leadership',
  'peer',
  'onboarding',
  'custom',
])

// Tables
export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').primaryKey().references(() => usersSync.id),
  organizationId: uuid('organization_id').notNull(),
  role: userRoleEnum('role').notNull().default('member'),
  managerId: uuid('manager_id').references((): any => userProfiles.id),
  feedbackFrequency: feedbackFrequencyEnum('feedback_frequency').default('monthly'),
  feedbackFrequencyDays: integer('feedback_frequency_days'),
  nextFeedbackDueAt: timestamp('next_feedback_due_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const feedbackCycles = pgTable('feedback_cycles', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull(),
  name: text('name').notNull(),
  type: cycleTypeEnum('type').notNull(),
  startsAt: timestamp('starts_at').notNull(),
  endsAt: timestamp('ends_at').notNull(),
  status: cycleStatusEnum('status').notNull().default('draft'),
  templateId: uuid('template_id').references(() => templates.id),
  createdBy: uuid('created_by').references(() => usersSync.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const feedbackRequests = pgTable('feedback_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull(),
  cycleId: uuid('cycle_id')
    .notNull()
    .references(() => feedbackCycles.id),
  revieweeId: uuid('reviewee_id')
    .notNull()
    .references(() => usersSync.id),
  reviewerId: uuid('reviewer_id').references(() => usersSync.id),
  token: uuid('token').notNull().unique().defaultRandom(),
  feedbackType: feedbackTypeEnum('feedback_type').notNull(),
  isAnonymous: boolean('is_anonymous').notNull().default(false),
  status: requestStatusEnum('status').notNull().default('pending'),
  dueAt: timestamp('due_at'),
  completedAt: timestamp('completed_at'),
  lastReminderDays: integer('last_reminder_days'),
})

export const feedbackResponses = pgTable('feedback_responses', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull(),
  requestId: uuid('request_id')
    .notNull()
    .references(() => feedbackRequests.id),
  reviewerId: uuid('reviewer_id').references(() => usersSync.id),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
})

export const questionResponses = pgTable('question_responses', {
  id: uuid('id').primaryKey().defaultRandom(),
  responseId: uuid('response_id')
    .notNull()
    .references(() => feedbackResponses.id),
  questionId: uuid('question_id')
    .notNull()
    .references(() => questions.id),
  rating: integer('rating'),
  textAnswer: text('text_answer'),
  choiceAnswer: jsonb('choice_answer'),
})

export const templates = pgTable('templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull(),
  name: text('name').notNull(),
  category: templateCategoryEnum('category').notNull(),
  isGlobal: boolean('is_global').notNull().default(false),
  createdBy: uuid('created_by').references(() => usersSync.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const questions = pgTable('questions', {
  id: uuid('id').primaryKey().defaultRandom(),
  templateId: uuid('template_id')
    .notNull()
    .references(() => templates.id),
  text: text('text').notNull(),
  type: questionTypeEnum('type').notNull(),
  options: jsonb('options'),
  dimension: dimensionEnum('dimension').notNull(),
  order: integer('order').notNull(),
  isRequired: boolean('is_required').notNull().default(true),
})

export const planEnum = pgEnum('plan', ['free', 'starter', 'pro', 'enterprise'])
export const subscriptionStatusEnum = pgEnum('subscription_status', [
  'active',
  'past_due',
  'canceled',
  'trialing',
])

export const organizationSubscriptions = pgTable('organization_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull().unique(),
  plan: planEnum('plan').notNull().default('free'),
  status: subscriptionStatusEnum('status').notNull().default('active'),
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id'),
  currentPeriodEnd: timestamp('current_period_end'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const comparisonSnapshots = pgTable('comparison_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull(),
  userId: uuid('user_id')
    .notNull()
    .references(() => usersSync.id),
  name: text('name').notNull(),
  selectedCycleIds: jsonb('selected_cycle_ids').notNull(),
  config: jsonb('config'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})
