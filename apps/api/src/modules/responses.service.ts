import {
  Injectable,
  NotFoundException,
  GoneException,
  ConflictException,
} from '@nestjs/common'
import { eq, and, asc } from 'drizzle-orm'
import { db } from '../db'
import {
  feedbackRequests,
  feedbackCycles,
  usersSync,
  questions,
} from '../db/schema'

@Injectable()
export class ResponsesService {
  async getByToken(token: string) {
    // Look up request by token
    const [request] = await db
      .select({
        id: feedbackRequests.id,
        organizationId: feedbackRequests.organizationId,
        cycleId: feedbackRequests.cycleId,
        revieweeId: feedbackRequests.revieweeId,
        token: feedbackRequests.token,
        feedbackType: feedbackRequests.feedbackType,
        isAnonymous: feedbackRequests.isAnonymous,
        status: feedbackRequests.status,
        dueAt: feedbackRequests.dueAt,
        revieweeName: usersSync.name,
        cycleName: feedbackCycles.name,
        cycleStatus: feedbackCycles.status,
        templateId: feedbackCycles.templateId,
      })
      .from(feedbackRequests)
      .innerJoin(usersSync, eq(feedbackRequests.revieweeId, usersSync.id))
      .innerJoin(
        feedbackCycles,
        eq(feedbackRequests.cycleId, feedbackCycles.id),
      )
      .where(eq(feedbackRequests.token, token))

    if (!request) {
      throw new NotFoundException()
    }

    // 409 if already completed
    if (request.status === 'completed') {
      throw new ConflictException('This feedback has already been submitted')
    }

    // 410 if expired or cycle closed
    if (
      request.status === 'expired' ||
      request.cycleStatus === 'closed' ||
      request.cycleStatus === 'archived'
    ) {
      throw new GoneException('This feedback request has expired')
    }

    // Fetch template questions ordered by order field
    if (!request.templateId) {
      throw new NotFoundException()
    }

    const questionRows = await db
      .select({
        id: questions.id,
        text: questions.text,
        type: questions.type,
        options: questions.options,
        dimension: questions.dimension,
        isRequired: questions.isRequired,
        order: questions.order,
      })
      .from(questions)
      .where(eq(questions.templateId, request.templateId))
      .orderBy(asc(questions.order))

    return {
      requestId: request.id,
      token: request.token,
      revieweeName: request.revieweeName,
      cycleName: request.cycleName,
      feedbackType: request.feedbackType,
      isAnonymous: request.isAnonymous,
      dueAt: request.dueAt,
      questions: questionRows,
    }
  }
}
