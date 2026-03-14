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

export const neonOrganizations = neonAuth.table('organizations', {
  id: uuid('id').primaryKey(),
  name: text('name'),
  slug: text('slug'),
  logo: text('logo'),
  metadata: text('metadata'),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
})

export const neonMembers = neonAuth.table('members', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull(),
  organizationId: uuid('organization_id').notNull(),
  role: text('role').notNull(),
  createdAt: timestamp('created_at'),
})

// Better Auth tables (text IDs, not UUID)
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => user.id),
  activeOrganizationId: text('active_organization_id'),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => user.id),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
})

export const organization = pgTable('organization', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').unique(),
  logo: text('logo'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  metadata: text('metadata'),
})

export const member = pgTable('member', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull().references(() => organization.id),
  userId: text('user_id').notNull().references(() => user.id),
  role: text('role').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const invitation = pgTable('invitation', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull().references(() => organization.id),
  email: text('email').notNull(),
  role: text('role'),
  status: text('status').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  inviterId: text('inviter_id').notNull().references(() => user.id),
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

// App tables — use text IDs to match Better Auth
export const userProfiles = pgTable('user_profiles', {
  id: text('id').primaryKey().references(() => user.id),
  organizationId: text('organization_id').notNull().references(() => organization.id),
  role: userRoleEnum('role').notNull().default('member'),
  managerId: text('manager_id').references((): any => userProfiles.id),
  feedbackFrequency: feedbackFrequencyEnum('feedback_frequency').default('monthly'),
  feedbackFrequencyDays: integer('feedback_frequency_days'),
  nextFeedbackDueAt: timestamp('next_feedback_due_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const feedbackCycles = pgTable('feedback_cycles', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: text('organization_id').notNull().references(() => organization.id),
  name: text('name').notNull(),
  type: cycleTypeEnum('type').notNull(),
  startsAt: timestamp('starts_at').notNull(),
  endsAt: timestamp('ends_at').notNull(),
  status: cycleStatusEnum('status').notNull().default('draft'),
  templateId: uuid('template_id').references(() => templates.id),
  createdBy: text('created_by').references(() => user.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const feedbackRequests = pgTable('feedback_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: text('organization_id').notNull().references(() => organization.id),
  cycleId: uuid('cycle_id')
    .notNull()
    .references(() => feedbackCycles.id),
  revieweeId: text('reviewee_id')
    .notNull()
    .references(() => user.id),
  reviewerId: text('reviewer_id').references(() => user.id),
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
  organizationId: text('organization_id').notNull().references(() => organization.id),
  requestId: uuid('request_id')
    .notNull()
    .references(() => feedbackRequests.id),
  reviewerId: text('reviewer_id').references(() => user.id),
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
  organizationId: text('organization_id').notNull().references(() => organization.id),
  name: text('name').notNull(),
  category: templateCategoryEnum('category').notNull(),
  isGlobal: boolean('is_global').notNull().default(false),
  createdBy: text('created_by').references(() => user.id),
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
  organizationId: text('organization_id').notNull().unique().references(() => organization.id),
  plan: planEnum('plan').notNull().default('free'),
  status: subscriptionStatusEnum('status').notNull().default('active'),
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id'),
  currentPeriodEnd: timestamp('current_period_end'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const organizationInvites = pgTable('organization_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: text('organization_id').notNull().references(() => organization.id),
  token: text('token').notNull().unique(),
  role: userRoleEnum('role').notNull().default('member'),
  createdBy: text('created_by').notNull().references(() => user.id),
  expiresAt: timestamp('expires_at').notNull(),
  maxUses: integer('max_uses'),
  useCount: integer('use_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const comparisonSnapshots = pgTable('comparison_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: text('organization_id').notNull().references(() => organization.id),
  userId: text('user_id')
    .notNull()
    .references(() => user.id),
  name: text('name').notNull(),
  selectedCycleIds: jsonb('selected_cycle_ids').notNull(),
  config: jsonb('config'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})
