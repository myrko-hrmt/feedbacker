import { Injectable, NotFoundException } from '@nestjs/common'
import { eq, and, inArray } from 'drizzle-orm'
import { db } from '../db'
import { feedbackRequests, feedbackCycles, user as userTable } from '../db/schema'

@Injectable()
export class RequestsService {
  async findAllPending(organizationId: string, reviewerId: string) {
    const rows = await db
      .select({
        id: feedbackRequests.id,
        cycleId: feedbackRequests.cycleId,
        revieweeId: feedbackRequests.revieweeId,
        token: feedbackRequests.token,
        feedbackType: feedbackRequests.feedbackType,
        isAnonymous: feedbackRequests.isAnonymous,
        status: feedbackRequests.status,
        dueAt: feedbackRequests.dueAt,
        revieweeName: userTable.name,
        revieweeEmail: userTable.email,
        cycleName: feedbackCycles.name,
      })
      .from(feedbackRequests)
      .innerJoin(userTable, eq(feedbackRequests.revieweeId, userTable.id))
      .innerJoin(
        feedbackCycles,
        eq(feedbackRequests.cycleId, feedbackCycles.id),
      )
      .where(
        and(
          eq(feedbackRequests.organizationId, organizationId),
          eq(feedbackRequests.reviewerId, reviewerId),
          inArray(feedbackRequests.status, ['pending', 'in_progress']),
        ),
      )

    return rows
  }

  async findOne(id: string, organizationId: string, reviewerId: string) {
    const [row] = await db
      .select({
        id: feedbackRequests.id,
        cycleId: feedbackRequests.cycleId,
        revieweeId: feedbackRequests.revieweeId,
        token: feedbackRequests.token,
        feedbackType: feedbackRequests.feedbackType,
        isAnonymous: feedbackRequests.isAnonymous,
        status: feedbackRequests.status,
        dueAt: feedbackRequests.dueAt,
        completedAt: feedbackRequests.completedAt,
        revieweeName: userTable.name,
        revieweeEmail: userTable.email,
        cycleName: feedbackCycles.name,
      })
      .from(feedbackRequests)
      .innerJoin(userTable, eq(feedbackRequests.revieweeId, userTable.id))
      .innerJoin(
        feedbackCycles,
        eq(feedbackRequests.cycleId, feedbackCycles.id),
      )
      .where(
        and(
          eq(feedbackRequests.id, id),
          eq(feedbackRequests.organizationId, organizationId),
          eq(feedbackRequests.reviewerId, reviewerId),
        ),
      )

    if (!row) {
      throw new NotFoundException()
    }

    return row
  }
}
