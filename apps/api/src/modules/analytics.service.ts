import {
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common'
import { eq, and, sql, count } from 'drizzle-orm'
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
