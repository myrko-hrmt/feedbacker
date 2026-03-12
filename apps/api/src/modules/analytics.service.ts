import {
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common'
import { eq, and, sql, count, isNotNull } from 'drizzle-orm'
import { db } from '../db'
import {
  feedbackRequests,
  feedbackCycles,
  feedbackResponses,
  questionResponses,
  questions,
} from '../db/schema'

const MIN_RESPONSES = 3

@Injectable()
export class AnalyticsService {
  async getOrgAnalytics(orgId: string) {
    // Org-wide averages per dimension across all closed cycles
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
        feedbackCycles,
        eq(feedbackRequests.cycleId, feedbackCycles.id),
      )
      .innerJoin(
        questions,
        eq(questionResponses.questionId, questions.id),
      )
      .where(
        and(
          eq(feedbackCycles.organizationId, orgId),
          eq(feedbackCycles.status, 'closed'),
          eq(feedbackRequests.status, 'completed'),
          isNotNull(questionResponses.rating),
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

    // Cycle completion rates
    const cycleStats = await db
      .select({
        cycleId: feedbackCycles.id,
        cycleName: feedbackCycles.name,
        totalRequests: count(),
        completedRequests: sql<number>`count(CASE WHEN ${feedbackRequests.status} = 'completed' THEN 1 END)::int`,
      })
      .from(feedbackCycles)
      .innerJoin(
        feedbackRequests,
        eq(feedbackRequests.cycleId, feedbackCycles.id),
      )
      .where(
        and(
          eq(feedbackCycles.organizationId, orgId),
          eq(feedbackCycles.status, 'closed'),
        ),
      )
      .groupBy(feedbackCycles.id, feedbackCycles.name)

    const cycles = cycleStats.map((c) => ({
      cycleId: c.cycleId,
      cycleName: c.cycleName,
      totalRequests: c.totalRequests,
      completedRequests: c.completedRequests,
      completionRate:
        c.totalRequests > 0
          ? Math.round((c.completedRequests / c.totalRequests) * 100)
          : 0,
    }))

    // Total response count
    const [responseStats] = await db
      .select({ total: count() })
      .from(feedbackResponses)
      .innerJoin(
        feedbackRequests,
        eq(feedbackResponses.requestId, feedbackRequests.id),
      )
      .where(eq(feedbackRequests.organizationId, orgId))

    return {
      dimensions,
      cycles,
      totalResponses: responseStats?.total ?? 0,
    }
  }

  async getPersonalAnalytics(userId: string, orgId: string) {
    // Get all completed cycles where this user was the reviewee
    const cycleRows = await db
      .select({
        cycleId: feedbackCycles.id,
        cycleName: feedbackCycles.name,
        startsAt: feedbackCycles.startsAt,
        endsAt: feedbackCycles.endsAt,
      })
      .from(feedbackCycles)
      .innerJoin(
        feedbackRequests,
        and(
          eq(feedbackRequests.cycleId, feedbackCycles.id),
          eq(feedbackRequests.revieweeId, userId),
          eq(feedbackRequests.status, 'completed'),
        ),
      )
      .where(
        and(
          eq(feedbackCycles.organizationId, orgId),
          eq(feedbackCycles.status, 'closed'),
        ),
      )
      .groupBy(
        feedbackCycles.id,
        feedbackCycles.name,
        feedbackCycles.startsAt,
        feedbackCycles.endsAt,
      )

    if (cycleRows.length === 0) {
      return { cycles: [] }
    }

    // For each cycle, compute per-dimension averages
    const result: Array<{
      cycleId: string
      cycleName: string
      startsAt: Date
      endsAt: Date
      responseCount: number
      dimensions: Record<string, { average: number; count: number }>
    }> = []

    for (const cycle of cycleRows) {
      // Count distinct responses for this user in this cycle
      const [responseCountRow] = await db
        .select({ count: count() })
        .from(feedbackResponses)
        .innerJoin(
          feedbackRequests,
          eq(feedbackResponses.requestId, feedbackRequests.id),
        )
        .where(
          and(
            eq(feedbackRequests.cycleId, cycle.cycleId),
            eq(feedbackRequests.revieweeId, userId),
            eq(feedbackRequests.status, 'completed'),
          ),
        )

      const responseCount = responseCountRow?.count ?? 0

      if (responseCount < MIN_RESPONSES) {
        throw new UnprocessableEntityException({
          code: 'MIN_RESPONSES_NOT_MET',
          message: `Cycle "${cycle.cycleName}" has fewer than ${MIN_RESPONSES} responses`,
          cycleId: cycle.cycleId,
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
            eq(feedbackRequests.cycleId, cycle.cycleId),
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

      result.push({
        cycleId: cycle.cycleId,
        cycleName: cycle.cycleName,
        startsAt: cycle.startsAt,
        endsAt: cycle.endsAt,
        responseCount,
        dimensions,
      })
    }

    return { cycles: result }
  }
}
