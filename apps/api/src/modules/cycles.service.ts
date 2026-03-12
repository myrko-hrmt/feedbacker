import { Injectable, NotFoundException } from '@nestjs/common'
import { eq, and, desc, count, sql } from 'drizzle-orm'
import { db } from '../db'
import { feedbackCycles, feedbackRequests } from '../db/schema'

@Injectable()
export class CyclesService {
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
}
