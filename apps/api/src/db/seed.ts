import 'dotenv/config'
import { db } from './index'
import {
  user,
  account,
  organization,
  member,
  userProfiles,
  feedbackCycles,
  feedbackRequests,
  feedbackResponses,
  questionResponses,
  templates,
  questions,
  organizationSubscriptions,
  comparisonSnapshots,
} from './schema'
import { seedGlobalTemplates } from './seed-global-templates'
import { eq, and, count } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'

function randomRating(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

const strengthAnswers = [
  'Excellent communicator, always keeps the team informed.',
  'Very reliable and consistently delivers high-quality work.',
  'Great at mentoring junior team members.',
  'Strong problem-solving skills, especially under pressure.',
  'Proactive in identifying and resolving issues.',
  'Exceptional attention to detail in all deliverables.',
  'Natural leader who inspires the team to do their best.',
]

const improvementAnswers = [
  'Could benefit from delegating more tasks to team members.',
  'Sometimes takes on too much work — needs to prioritize better.',
  'Could improve on providing more timely feedback to peers.',
  'Would benefit from more structured documentation of decisions.',
  'Could be more vocal in team meetings and share ideas earlier.',
  'Should focus on cross-team collaboration opportunities.',
  'Could improve time management for long-term projects.',
]

const neutralAnswers = [
  'Solid contributor who meets expectations consistently.',
  'Good team player, always willing to help others.',
  'Continues to grow and develop their skills.',
  'Adapts well to changing priorities and requirements.',
  'Maintains a positive attitude even during challenging periods.',
]

function ratingProfile(type: 'strong' | 'average' | 'mixed'): [number, number] {
  switch (type) {
    case 'strong': return [4, 5]
    case 'average': return [3, 4]
    case 'mixed': return [2, 4]
  }
}

// ── Seed Data IDs ──

const ORG_ID = 'seed-org-acme-corp'
const ADMIN_ID = 'seed-user-admin'
const MANAGER_ID = 'seed-user-manager'
const EMPLOYEE_IDS = ['seed-user-emp-1', 'seed-user-emp-2', 'seed-user-emp-3']
const ALL_USER_IDS = [ADMIN_ID, MANAGER_ID, ...EMPLOYEE_IDS]

const USERS = [
  { id: ADMIN_ID, name: 'Alice Admin', email: 'alice@acme-seed.test', role: 'admin' as const },
  { id: MANAGER_ID, name: 'Bob Manager', email: 'bob@acme-seed.test', role: 'manager' as const },
  { id: EMPLOYEE_IDS[0], name: 'Carol Employee', email: 'carol@acme-seed.test', role: 'member' as const },
  { id: EMPLOYEE_IDS[1], name: 'Dave Employee', email: 'dave@acme-seed.test', role: 'member' as const },
  { id: EMPLOYEE_IDS[2], name: 'Eve Employee', email: 'eve@acme-seed.test', role: 'member' as const },
]

const SEED_PASSWORD = 'SeedPassword123!'

// ── Main Seed Function ──

async function seed() {
  console.log('Starting seed...\n')

  // 1. Seed global templates first
  await seedGlobalTemplates()
  console.log('')

  // 2. Create users with properly hashed passwords
  console.log('Creating users...')
  const hashedPw = await hashPassword(SEED_PASSWORD)
  for (const u of USERS) {
    await db
      .insert(user)
      .values({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing()

    await db
      .insert(account)
      .values({
        id: `account-${u.id}`,
        accountId: u.id,
        providerId: 'credential',
        userId: u.id,
        password: hashedPw,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: account.id,
        set: { password: hashedPw },
      })
  }
  console.log(`  Created ${USERS.length} users`)

  // 3. Create organization
  console.log('Creating organization...')
  await db
    .insert(organization)
    .values({
      id: ORG_ID,
      name: 'Acme Corp',
      slug: 'acme-corp',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing()

  // 4. Create members (Better Auth member table)
  console.log('Creating org members...')
  for (const u of USERS) {
    const memberRole = u.role === 'admin' ? 'owner' : 'member'
    await db
      .insert(member)
      .values({
        id: `member-${u.id}`,
        organizationId: ORG_ID,
        userId: u.id,
        role: memberRole,
        createdAt: new Date(),
      })
      .onConflictDoNothing()
  }

  // 5. Create user profiles (app-specific)
  console.log('Creating user profiles...')
  for (const u of USERS) {
    await db
      .insert(userProfiles)
      .values({
        id: u.id,
        organizationId: ORG_ID,
        role: u.role,
        managerId: u.role === 'member' ? MANAGER_ID : null,
        feedbackFrequency: 'monthly',
        createdAt: new Date(),
      })
      .onConflictDoNothing()
  }

  // 6. Create organization subscription (pro plan)
  console.log('Creating subscription...')
  await db
    .insert(organizationSubscriptions)
    .values({
      organizationId: ORG_ID,
      plan: 'pro',
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing()

  // 7. Clone a global template for the org
  console.log('Cloning template for org...')
  const [globalTemplate] = await db
    .select()
    .from(templates)
    .where(eq(templates.isGlobal, true))
    .limit(1)

  let orgTemplateId: string | null = null
  if (globalTemplate) {
    const [existingOrgTemplate] = await db
      .select({ id: templates.id })
      .from(templates)
      .where(eq(templates.name, `${globalTemplate.name} (Acme)`))
      .limit(1)

    if (existingOrgTemplate) {
      orgTemplateId = existingOrgTemplate.id
    } else {
      const [cloned] = await db
        .insert(templates)
        .values({
          organizationId: ORG_ID,
          name: `${globalTemplate.name} (Acme)`,
          category: globalTemplate.category,
          isGlobal: false,
          createdBy: ADMIN_ID,
          createdAt: new Date(),
        })
        .returning()

      orgTemplateId = cloned.id

      // Copy questions
      const globalQuestions = await db
        .select()
        .from(questions)
        .where(eq(questions.templateId, globalTemplate.id))

      if (globalQuestions.length > 0) {
        await db.insert(questions).values(
          globalQuestions.map((q) => ({
            templateId: cloned.id,
            text: q.text,
            type: q.type,
            options: q.options,
            dimension: q.dimension,
            order: q.order,
            isRequired: q.isRequired,
          })),
        )
      }
    }
    console.log(`  Org template: ${orgTemplateId}`)
  }

  // 8. Create feedback cycles (check for existing first)
  console.log('Creating feedback cycles...')

  const templateIdForCycles = orgTemplateId ?? globalTemplate?.id ?? null

  const cycleDefinitions = [
    { name: 'Q4 2025 Performance Review', type: '360' as const, startsAt: '2025-10-01', endsAt: '2025-12-31', status: 'closed' as const, createdAt: '2025-10-01' },
    { name: 'Q1 2026 Peer Feedback', type: 'peer' as const, startsAt: '2026-01-01', endsAt: '2026-03-31', status: 'closed' as const, createdAt: '2026-01-01' },
    { name: 'Q2 2026 Manager Review', type: 'manager' as const, startsAt: '2026-04-01', endsAt: '2026-06-30', status: 'active' as const, createdAt: '2026-03-01' },
  ]

  const cycles: { id: string; name: string; status: string }[] = []
  for (const def of cycleDefinitions) {
    // Check if cycle already exists by name + org
    const [existing] = await db
      .select({ id: feedbackCycles.id, name: feedbackCycles.name, status: feedbackCycles.status })
      .from(feedbackCycles)
      .where(and(eq(feedbackCycles.organizationId, ORG_ID), eq(feedbackCycles.name, def.name)))
      .limit(1)

    if (existing) {
      cycles.push(existing)
      console.log(`  Skipping "${def.name}" — already exists`)
      continue
    }

    const [inserted] = await db
      .insert(feedbackCycles)
      .values({
        organizationId: ORG_ID,
        name: def.name,
        type: def.type,
        startsAt: new Date(def.startsAt),
        endsAt: new Date(def.endsAt),
        status: def.status,
        templateId: templateIdForCycles,
        createdBy: ADMIN_ID,
        createdAt: new Date(def.createdAt),
      })
      .returning()

    cycles.push(inserted)
    console.log(`  Created "${def.name}"`)
  }

  const cycle1 = cycles[0] // Q4 2025 — closed
  const cycle2 = cycles[1] // Q1 2026 — closed
  const cycle3 = cycles[2] // Q2 2026 — active

  // Check if requests already exist for these cycles
  const [existingReqCount] = await db
    .select({ count: count() })
    .from(feedbackRequests)
    .where(eq(feedbackRequests.cycleId, cycle1.id))

  if (existingReqCount.count > 0) {
    console.log('  Requests already exist. Skipping request/response seeding.')
    console.log('\nSeed complete!')
    return
  }

  // Get template questions for generating responses
  const templateQuestions = templateIdForCycles
    ? await db.select().from(questions).where(eq(questions.templateId, templateIdForCycles))
    : []

  // 9. Closed cycle 1 (Q4 2025) — 4 completed reviews per user
  console.log('Creating requests for Q4 2025 (closed)...')
  const closedRequests = await createRequestsPerUser(cycle1.id, 4, 'completed', new Date('2025-12-15'))
  console.log(`  Created ${closedRequests.length} completed requests`)

  console.log('Creating responses for Q4 2025...')
  for (const req of closedRequests) {
    await createResponseWithAnswers(req.id, req.reviewerId, templateQuestions, 'strong')
  }

  // 10. Closed cycle 2 (Q1 2026) — 4 completed reviews per user
  console.log('Creating requests for Q1 2026 (closed)...')
  const closedRequests2 = await createRequestsPerUser(cycle2.id, 4, 'completed', new Date('2026-02-15'))
  console.log(`  Created ${closedRequests2.length} completed requests`)

  console.log('Creating responses for Q1 2026...')
  for (const req of closedRequests2) {
    const profile = pickRandom(['strong', 'average', 'mixed'] as const)
    await createResponseWithAnswers(req.id, req.reviewerId, templateQuestions, profile)
  }

  // 11. Active cycle (Q2 2026) — mix of statuses with future due dates
  console.log('Creating requests for Q2 2026 (active)...')
  const completedActive = await createRequestsPerUser(cycle3.id, 2, 'completed', new Date('2026-05-15'))
  const pendingActive = await createRequestsPerUser(cycle3.id, 1, 'pending', new Date('2026-06-15'))
  const inProgressActive = await createRequestsPerUser(cycle3.id, 1, 'in_progress', new Date('2026-06-15'))
  console.log(`  Created ${completedActive.length} completed, ${pendingActive.length} pending, ${inProgressActive.length} in-progress`)

  console.log('Creating responses for Q2 2026 completed...')
  for (const req of completedActive) {
    const profile = pickRandom(['strong', 'average', 'mixed'] as const)
    await createResponseWithAnswers(req.id, req.reviewerId, templateQuestions, profile)
  }

  // 11. Create comparison snapshot
  console.log('Creating comparison snapshot...')
  await db
    .insert(comparisonSnapshots)
    .values({
      organizationId: ORG_ID,
      userId: ADMIN_ID,
      name: 'Q4 2025 vs Q1 2026',
      selectedCycleIds: [cycle1.id],
      config: { dimensions: ['communication', 'leadership', 'technical', 'teamwork'] },
      createdAt: new Date(),
    })
    .onConflictDoNothing()

  console.log('\nSeed complete!')
}

// ── Helper: Create Feedback Requests (N per reviewee, round-robin) ──

async function createRequestsPerUser(
  cycleId: string,
  reviewsPerUser: number,
  status: 'pending' | 'in_progress' | 'completed',
  dueAt: Date,
) {
  const feedbackTypes: ('peer' | 'manager' | 'direct_report')[] = ['peer', 'manager', 'direct_report']
  const inserted: { id: string; reviewerId: string | null }[] = []

  for (const revieweeId of ALL_USER_IDS) {
    const possibleReviewers = ALL_USER_IDS.filter((id) => id !== revieweeId)
    for (let i = 0; i < reviewsPerUser; i++) {
      const reviewerId = possibleReviewers[i % possibleReviewers.length]

      const [req] = await db
        .insert(feedbackRequests)
        .values({
          organizationId: ORG_ID,
          cycleId,
          revieweeId,
          reviewerId,
          feedbackType: pickRandom(feedbackTypes),
          isAnonymous: Math.random() > 0.7,
          status,
          dueAt,
          completedAt: status === 'completed' ? new Date(dueAt.getTime() - Math.random() * 7 * 86400000) : null,
        })
        .returning()

      inserted.push({ id: req.id, reviewerId })
    }
  }

  return inserted
}

// ── Helper: Create Response with Question Answers ──

async function createResponseWithAnswers(
  requestId: string,
  reviewerId: string | null,
  templateQuestions: { id: string; type: string; dimension: string }[],
  profile: 'strong' | 'average' | 'mixed',
) {
  const [response] = await db
    .insert(feedbackResponses)
    .values({
      organizationId: ORG_ID,
      requestId,
      reviewerId,
      submittedAt: new Date(Date.now() - Math.random() * 30 * 86400000),
    })
    .returning()

  if (templateQuestions.length === 0) return

  const [min, max] = ratingProfile(profile)

  // Answer 7-8 questions (or all if fewer)
  const questionsToAnswer = templateQuestions.slice(0, Math.min(templateQuestions.length, 7 + Math.round(Math.random())))

  const answerValues = questionsToAnswer.map((q) => {
    if (q.type === 'rating' || q.type === 'scale') {
      return {
        responseId: response.id,
        questionId: q.id,
        rating: randomRating(min, max),
        textAnswer: null,
        choiceAnswer: null,
      }
    }
    // text question
    const isCustomDimension = q.dimension === 'custom'
    const answerPool = isCustomDimension
      ? [...strengthAnswers, ...improvementAnswers]
      : neutralAnswers
    return {
      responseId: response.id,
      questionId: q.id,
      rating: null,
      textAnswer: pickRandom(answerPool),
      choiceAnswer: null,
    }
  })

  await db.insert(questionResponses).values(answerValues)
}

// ── Run ──

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exit(1)
  })
