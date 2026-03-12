import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common'
import { eq, and, sql, count, inArray, desc } from 'drizzle-orm'
import { db } from '../db'
import {
  feedbackRequests,
  feedbackCycles,
  feedbackResponses,
  questionResponses,
  questions,
  comparisonSnapshots,
} from '../db/schema'
import type { CompareResponse } from '@feedbackloop/types'
import type { CreateSnapshotInput } from '@feedbackloop/zod-schemas'
import { BillingService } from './billing.service'

const MIN_RESPONSES = 3

@Injectable()
export class CompareService {
  constructor(private readonly billingService: BillingService) {}

  async compare(
    cycleIds: string[],
    userId: string,
    orgId: string,
  ): Promise<CompareResponse> {
    await this.billingService.checkComparisonAllowed(orgId)

    // Verify all cycles belong to the user's org and are closed
    const cycles = await db
      .select({
        id: feedbackCycles.id,
        name: feedbackCycles.name,
      })
      .from(feedbackCycles)
      .where(
        and(
          eq(feedbackCycles.organizationId, orgId),
          eq(feedbackCycles.status, 'closed'),
          inArray(feedbackCycles.id, cycleIds),
        ),
      )

    if (cycles.length !== cycleIds.length) {
      throw new NotFoundException()
    }

    const result: CompareResponse = {
      cycles: [],
      delta: {},
    }

    for (const cycle of cycles) {
      // Check response count for this user in this cycle
      const [responseCountRow] = await db
        .select({ count: count() })
        .from(feedbackResponses)
        .innerJoin(
          feedbackRequests,
          eq(feedbackResponses.requestId, feedbackRequests.id),
        )
        .where(
          and(
            eq(feedbackRequests.cycleId, cycle.id),
            eq(feedbackRequests.revieweeId, userId),
            eq(feedbackRequests.status, 'completed'),
          ),
        )

      if ((responseCountRow?.count ?? 0) < MIN_RESPONSES) {
        throw new UnprocessableEntityException({
          code: 'MIN_RESPONSES_NOT_MET',
          message: `Cycle "${cycle.name}" has fewer than ${MIN_RESPONSES} responses`,
          cycleId: cycle.id,
        })
      }

      // Aggregate ratings per dimension
      const dimensionRows = await db
        .select({
          dimension: questions.dimension,
          average: sql<number>`round(avg(${questionResponses.rating})::numeric, 2)::float`,
          count: count(),
        })
        .from(questionResponses)
        .innerJoin(
          feedbackResponses,
          eq(questionResponses.responseId, feedbackResponses.id),
        )
        .innerJoin(
          feedbackRequests,
          eq(feedbackResponses.requestId, feedbackRequests.id),
        )
        .innerJoin(
          questions,
          eq(questionResponses.questionId, questions.id),
        )
        .where(
          and(
            eq(feedbackRequests.cycleId, cycle.id),
            eq(feedbackRequests.revieweeId, userId),
            eq(feedbackRequests.status, 'completed'),
            sql`${questionResponses.rating} IS NOT NULL`,
          ),
        )
        .groupBy(questions.dimension)

      const dimensions: Record<string, { average: number; count: number }> = {}
      for (const row of dimensionRows) {
        dimensions[row.dimension] = {
          average: row.average,
          count: row.count,
        }
      }

      result.cycles.push({
        cycleId: cycle.id,
        cycleName: cycle.name,
        dimensions,
      })
    }

    // Compute delta: difference between first and last cycle per dimension
    if (result.cycles.length >= 2) {
      const first = result.cycles[0]
      const last = result.cycles[result.cycles.length - 1]
      const allDimensions = new Set([
        ...Object.keys(first.dimensions),
        ...Object.keys(last.dimensions),
      ])

      for (const dim of allDimensions) {
        const firstAvg = first.dimensions[dim]?.average ?? 0
        const lastAvg = last.dimensions[dim]?.average ?? 0
        result.delta[dim] = Math.round((lastAvg - firstAvg) * 100) / 100
      }
    }

    return result
  }

  async createSnapshot(
    data: CreateSnapshotInput,
    userId: string,
    orgId: string,
  ) {
    const [snapshot] = await db
      .insert(comparisonSnapshots)
      .values({
        organizationId: orgId,
        userId,
        name: data.name,
        selectedCycleIds: data.selectedCycleIds,
        config: data.config ?? null,
      })
      .returning()

    return snapshot
  }

  async findAllSnapshots(userId: string, orgId: string) {
    return db
      .select()
      .from(comparisonSnapshots)
      .where(
        and(
          eq(comparisonSnapshots.organizationId, orgId),
          eq(comparisonSnapshots.userId, userId),
        ),
      )
      .orderBy(desc(comparisonSnapshots.createdAt))
  }

  async findOneSnapshot(id: string, userId: string, orgId: string) {
    const [snapshot] = await db
      .select()
      .from(comparisonSnapshots)
      .where(
        and(
          eq(comparisonSnapshots.organizationId, orgId),
          eq(comparisonSnapshots.userId, userId),
          eq(comparisonSnapshots.id, id),
        ),
      )

    if (!snapshot) {
      throw new NotFoundException()
    }

    return snapshot
  }

  async deleteSnapshot(id: string, userId: string, orgId: string) {
    const [deleted] = await db
      .delete(comparisonSnapshots)
      .where(
        and(
          eq(comparisonSnapshots.organizationId, orgId),
          eq(comparisonSnapshots.userId, userId),
          eq(comparisonSnapshots.id, id),
        ),
      )
      .returning()

    if (!deleted) {
      throw new NotFoundException()
    }

    return { success: true }
  }
}
