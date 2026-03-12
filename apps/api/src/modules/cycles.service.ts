import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common'
import { eq, and, desc, count, sql, inArray, or } from 'drizzle-orm'
import { db } from '../db'
import { feedbackCycles, feedbackRequests, userProfiles } from '../db/schema'
import { QueueService } from './queue.service'
import { BillingService } from './billing.service'

@Injectable()
export class CyclesService {
  constructor(
    private readonly queueService: QueueService,
    private readonly billingService: BillingService,
  ) {}
  async create(
    organizationId: string,
    createdBy: string,
    data: {
      name: string
      type: '360' | 'peer' | 'manager' | 'self' | 'upward'
      startsAt: string
      endsAt: string
      templateId?: string
    },
  ) {
    await this.billingService.checkCycleLimit(organizationId)

    const [cycle] = await db
      .insert(feedbackCycles)
      .values({
        organizationId,
        name: data.name,
        type: data.type,
        startsAt: new Date(data.startsAt),
        endsAt: new Date(data.endsAt),
        status: 'draft',
        templateId: data.templateId ?? null,
        createdBy,
      })
      .returning()

    return cycle
  }

  async findAll(
    organizationId: string,
    callerRole: string,
    callerId: string,
  ) {
    let rows
    if (callerRole === 'admin') {
      rows = await db
        .select()
        .from(feedbackCycles)
        .where(eq(feedbackCycles.organizationId, organizationId))
        .orderBy(desc(feedbackCycles.createdAt))
    } else {
      // Managers see only cycles they created
      rows = await db
        .select()
        .from(feedbackCycles)
        .where(
          and(
            eq(feedbackCycles.organizationId, organizationId),
            eq(feedbackCycles.createdBy, callerId),
          ),
        )
        .orderBy(desc(feedbackCycles.createdAt))
    }

    return rows
  }

  async findOne(id: string, organizationId: string) {
    const [cycle] = await db
      .select()
      .from(feedbackCycles)
      .where(
        and(
          eq(feedbackCycles.id, id),
          eq(feedbackCycles.organizationId, organizationId),
        ),
      )

    if (!cycle) {
      throw new NotFoundException()
    }

    // Get request counts
    const [stats] = await db
      .select({
        total: count(),
        completed: count(
          sql`CASE WHEN ${feedbackRequests.status} = 'completed' THEN 1 END`,
        ),
        pending: count(
          sql`CASE WHEN ${feedbackRequests.status} = 'pending' THEN 1 END`,
        ),
        expired: count(
          sql`CASE WHEN ${feedbackRequests.status} = 'expired' THEN 1 END`,
        ),
      })
      .from(feedbackRequests)
      .where(
        and(
          eq(feedbackRequests.cycleId, id),
          eq(feedbackRequests.organizationId, organizationId),
        ),
      )

    return {
      ...cycle,
      requestCounts: {
        total: stats?.total ?? 0,
        completed: stats?.completed ?? 0,
        pending: stats?.pending ?? 0,
        expired: stats?.expired ?? 0,
      },
    }
  }

  async update(
    id: string,
    organizationId: string,
    data: {
      name?: string
      startsAt?: string
      endsAt?: string
      templateId?: string
    },
  ) {
    // Only allow updates to draft cycles
    const [cycle] = await db
      .select()
      .from(feedbackCycles)
      .where(
        and(
          eq(feedbackCycles.id, id),
          eq(feedbackCycles.organizationId, organizationId),
        ),
      )

    if (!cycle) {
      throw new NotFoundException()
    }

    if (cycle.status !== 'draft') {
      throw new NotFoundException()
    }

    const updateData: Record<string, unknown> = {}
    if (data.name !== undefined) updateData.name = data.name
    if (data.startsAt !== undefined) updateData.startsAt = new Date(data.startsAt)
    if (data.endsAt !== undefined) updateData.endsAt = new Date(data.endsAt)
    if (data.templateId !== undefined) updateData.templateId = data.templateId

    if (Object.keys(updateData).length === 0) {
      return cycle
    }

    const [updated] = await db
      .update(feedbackCycles)
      .set(updateData)
      .where(eq(feedbackCycles.id, id))
      .returning()

    return updated
  }

  async activate(id: string, organizationId: string) {
    const [cycle] = await db
      .select()
      .from(feedbackCycles)
      .where(
        and(
          eq(feedbackCycles.id, id),
          eq(feedbackCycles.organizationId, organizationId),
        ),
      )

    if (!cycle) {
      throw new NotFoundException()
    }

    if (cycle.status !== 'draft') {
      throw new UnprocessableEntityException(
        'Cycle must be in draft status to activate',
      )
    }

    // Get all org members
    const orgMembers = await db
      .select({ id: userProfiles.id, managerId: userProfiles.managerId })
      .from(userProfiles)
      .where(eq(userProfiles.organizationId, organizationId))

    // Generate reviewer-reviewee pairs based on cycle type
    const pairs = this.generatePairs(cycle.type, orgMembers)

    // Determine if anonymous
    const forceAnonymous = cycle.type === '360' || cycle.type === 'peer'

    // Insert feedback requests
    const requestValues = pairs.map((pair) => ({
      organizationId,
      cycleId: id,
      revieweeId: pair.revieweeId,
      reviewerId: pair.reviewerId,
      feedbackType: pair.feedbackType as
        | 'peer'
        | 'manager'
        | 'direct_report'
        | 'self'
        | 'external',
      isAnonymous: forceAnonymous || false,
      status: 'pending' as const,
      dueAt: cycle.endsAt,
    }))

    let requestCount = 0
    if (requestValues.length > 0) {
      const inserted = await db
        .insert(feedbackRequests)
        .values(requestValues)
        .returning({ id: feedbackRequests.id })
      requestCount = inserted.length
    }

    // Update cycle status to active
    const [activated] = await db
      .update(feedbackCycles)
      .set({ status: 'active' })
      .where(eq(feedbackCycles.id, id))
      .returning()

    // Queue activation emails to reviewers
    await this.queueService.queueCycleActivationEmails(id)

    return { ...activated, requestCount }
  }

  async close(id: string, organizationId: string) {
    const [cycle] = await db
      .select()
      .from(feedbackCycles)
      .where(
        and(
          eq(feedbackCycles.id, id),
          eq(feedbackCycles.organizationId, organizationId),
        ),
      )

    if (!cycle) {
      throw new NotFoundException()
    }

    if (cycle.status !== 'active') {
      throw new UnprocessableEntityException(
        'Cycle must be in active status to close',
      )
    }

    // Expire all pending and in_progress requests for this cycle
    await db
      .update(feedbackRequests)
      .set({ status: 'expired' })
      .where(
        and(
          eq(feedbackRequests.cycleId, id),
          eq(feedbackRequests.organizationId, organizationId),
          or(
            eq(feedbackRequests.status, 'pending'),
            eq(feedbackRequests.status, 'in_progress'),
          ),
        ),
      )

    // Get all unique participant IDs (reviewees and reviewers) from this cycle
    const requests = await db
      .select({
        revieweeId: feedbackRequests.revieweeId,
        reviewerId: feedbackRequests.reviewerId,
      })
      .from(feedbackRequests)
      .where(
        and(
          eq(feedbackRequests.cycleId, id),
          eq(feedbackRequests.organizationId, organizationId),
        ),
      )

    const participantIds = new Set<string>()
    for (const req of requests) {
      participantIds.add(req.revieweeId)
      if (req.reviewerId) {
        participantIds.add(req.reviewerId)
      }
    }

    // Recalculate nextFeedbackDueAt for all participants
    if (participantIds.size > 0) {
      const profiles = await db
        .select({
          id: userProfiles.id,
          feedbackFrequency: userProfiles.feedbackFrequency,
          feedbackFrequencyDays: userProfiles.feedbackFrequencyDays,
        })
        .from(userProfiles)
        .where(inArray(userProfiles.id, Array.from(participantIds)))

      const now = new Date()
      for (const profile of profiles) {
        const days = this.getFrequencyDays(
          profile.feedbackFrequency,
          profile.feedbackFrequencyDays,
        )
        const nextDue = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)

        await db
          .update(userProfiles)
          .set({ nextFeedbackDueAt: nextDue })
          .where(eq(userProfiles.id, profile.id))
      }
    }

    // Update cycle status to closed
    const [closed] = await db
      .update(feedbackCycles)
      .set({ status: 'closed' })
      .where(eq(feedbackCycles.id, id))
      .returning()

    // Queue close notification emails
    await this.queueService.queueCycleCloseEmails(id)

    return closed
  }

  private getFrequencyDays(
    frequency: string | null,
    customDays: number | null,
  ): number {
    switch (frequency) {
      case 'weekly':
        return 7
      case 'biweekly':
        return 14
      case 'monthly':
        return 30
      case 'quarterly':
        return 90
      default:
        return customDays ?? 30
    }
  }

  private generatePairs(
    cycleType: string,
    members: { id: string; managerId: string | null }[],
  ): {
    revieweeId: string
    reviewerId: string | null
    feedbackType: string
  }[] {
    const pairs: {
      revieweeId: string
      reviewerId: string | null
      feedbackType: string
    }[] = []

    switch (cycleType) {
      case '360':
        // Everyone reviews everyone else
        for (const reviewee of members) {
          for (const reviewer of members) {
            if (reviewer.id !== reviewee.id) {
              pairs.push({
                revieweeId: reviewee.id,
                reviewerId: reviewer.id,
                feedbackType: 'peer',
              })
            }
          }
        }
        break

      case 'peer':
        // Same as 360 — peer reviews
        for (const reviewee of members) {
          for (const reviewer of members) {
            if (reviewer.id !== reviewee.id) {
              pairs.push({
                revieweeId: reviewee.id,
                reviewerId: reviewer.id,
                feedbackType: 'peer',
              })
            }
          }
        }
        break

      case 'manager':
        // Managers review their direct reports
        for (const member of members) {
          if (member.managerId) {
            pairs.push({
              revieweeId: member.id,
              reviewerId: member.managerId,
              feedbackType: 'manager',
            })
          }
        }
        break

      case 'self':
        // Everyone reviews themselves
        for (const member of members) {
          pairs.push({
            revieweeId: member.id,
            reviewerId: member.id,
            feedbackType: 'self',
          })
        }
        break

      case 'upward':
        // Direct reports review their manager
        for (const member of members) {
          if (member.managerId) {
            pairs.push({
              revieweeId: member.managerId,
              reviewerId: member.id,
              feedbackType: 'direct_report',
            })
          }
        }
        break
    }

    return pairs
  }
}
