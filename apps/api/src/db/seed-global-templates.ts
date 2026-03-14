import { db } from './index'
import { templates, questions, organization } from './schema'
import { eq } from 'drizzle-orm'

const SYSTEM_ORG_ID = '00000000-0000-0000-0000-000000000000'

/** Ensure the system org row exists so global templates can reference it via FK. */
export async function ensureSystemOrg() {
  await db
    .insert(organization)
    .values({
      id: SYSTEM_ORG_ID,
      name: 'System',
      slug: '_system',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing()
}

const globalTemplates = [
  {
    name: 'Quarterly Performance Review',
    category: 'performance' as const,
    questions: [
      { text: 'How effectively does this person meet their goals and deadlines?', type: 'rating' as const, dimension: 'accountability' as const, order: 1 },
      { text: 'How well does this person communicate with their team?', type: 'rating' as const, dimension: 'communication' as const, order: 2 },
      { text: 'Rate this person\'s technical skills and domain expertise.', type: 'rating' as const, dimension: 'technical' as const, order: 3 },
      { text: 'How effectively does this person collaborate with others?', type: 'rating' as const, dimension: 'teamwork' as const, order: 4 },
      { text: 'How well does this person adapt to new challenges and learn new skills?', type: 'rating' as const, dimension: 'growth' as const, order: 5 },
      { text: 'What are this person\'s key strengths?', type: 'text' as const, dimension: 'custom' as const, order: 6 },
      { text: 'What areas could this person improve in?', type: 'text' as const, dimension: 'custom' as const, order: 7 },
      { text: 'Overall performance rating', type: 'scale' as const, dimension: 'custom' as const, order: 8 },
    ],
  },
  {
    name: 'Leadership 360',
    category: 'leadership' as const,
    questions: [
      { text: 'How well does this leader communicate vision and strategy?', type: 'rating' as const, dimension: 'communication' as const, order: 1 },
      { text: 'How effectively does this leader make decisions?', type: 'rating' as const, dimension: 'leadership' as const, order: 2 },
      { text: 'How well does this leader develop and mentor team members?', type: 'rating' as const, dimension: 'growth' as const, order: 3 },
      { text: 'How effectively does this leader handle conflicts and challenges?', type: 'rating' as const, dimension: 'leadership' as const, order: 4 },
      { text: 'How well does this leader foster innovation and creative thinking?', type: 'rating' as const, dimension: 'innovation' as const, order: 5 },
      { text: 'How accountable is this leader for team outcomes?', type: 'rating' as const, dimension: 'accountability' as const, order: 6 },
      { text: 'What leadership qualities does this person demonstrate most effectively?', type: 'text' as const, dimension: 'custom' as const, order: 7 },
      { text: 'What should this leader focus on improving?', type: 'text' as const, dimension: 'custom' as const, order: 8 },
    ],
  },
  {
    name: 'Peer Feedback — Engineering',
    category: 'peer' as const,
    questions: [
      { text: 'How would you rate the quality of this person\'s code and technical contributions?', type: 'rating' as const, dimension: 'technical' as const, order: 1 },
      { text: 'How well does this person participate in code reviews and provide constructive feedback?', type: 'rating' as const, dimension: 'teamwork' as const, order: 2 },
      { text: 'How effectively does this person communicate technical concepts?', type: 'rating' as const, dimension: 'communication' as const, order: 3 },
      { text: 'How well does this person handle production issues and incidents?', type: 'rating' as const, dimension: 'accountability' as const, order: 4 },
      { text: 'How often does this person propose innovative solutions or improvements?', type: 'rating' as const, dimension: 'innovation' as const, order: 5 },
      { text: 'What is this person\'s greatest technical strength?', type: 'text' as const, dimension: 'custom' as const, order: 6 },
      { text: 'How could this person better contribute to the team?', type: 'text' as const, dimension: 'custom' as const, order: 7 },
    ],
  },
  {
    name: '30-Day New Hire Check-in',
    category: 'onboarding' as const,
    questions: [
      { text: 'How well has this person adapted to the team culture?', type: 'rating' as const, dimension: 'teamwork' as const, order: 1 },
      { text: 'How effectively has this person been communicating with the team?', type: 'rating' as const, dimension: 'communication' as const, order: 2 },
      { text: 'How quickly is this person picking up required technical skills?', type: 'rating' as const, dimension: 'growth' as const, order: 3 },
      { text: 'How well does this person take ownership of their tasks?', type: 'rating' as const, dimension: 'accountability' as const, order: 4 },
      { text: 'How would you rate their overall onboarding progress?', type: 'scale' as const, dimension: 'custom' as const, order: 5 },
      { text: 'What has impressed you most about this new hire?', type: 'text' as const, dimension: 'custom' as const, order: 6 },
      { text: 'What areas should they focus on in the next 30 days?', type: 'text' as const, dimension: 'custom' as const, order: 7 },
    ],
  },
]

export async function seedGlobalTemplates() {
  await ensureSystemOrg()

  for (const tmpl of globalTemplates) {
    // Check if already seeded by name + isGlobal
    const [existing] = await db
      .select({ id: templates.id })
      .from(templates)
      .where(eq(templates.name, tmpl.name))
      .limit(1)

    if (existing) {
      console.log(`Skipping "${tmpl.name}" — already exists`)
      continue
    }

    const [inserted] = await db
      .insert(templates)
      .values({
        organizationId: SYSTEM_ORG_ID,
        name: tmpl.name,
        category: tmpl.category,
        isGlobal: true,
        createdBy: null,
      })
      .returning()

    await db.insert(questions).values(
      tmpl.questions.map((q) => ({
        templateId: inserted.id,
        text: q.text,
        type: q.type,
        dimension: q.dimension,
        order: q.order,
        isRequired: true,
        options: null,
      })),
    )

    console.log(`Seeded "${tmpl.name}" with ${tmpl.questions.length} questions`)
  }

  console.log('Global template seeding complete')
}

// Allow running directly: npx tsx apps/api/src/db/seed-global-templates.ts
if (require.main === module) {
  seedGlobalTemplates()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err)
      process.exit(1)
    })
}
