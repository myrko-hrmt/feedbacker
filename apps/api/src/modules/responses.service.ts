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
  feedbackResponses,
  questionResponses,
  user as userTable,
  questions,
} from '../db/schema'
import type { SubmitResponseInput } from '@feedbackloop/zod-schemas'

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
        revieweeName: userTable.name,
        cycleName: feedbackCycles.name,
        cycleStatus: feedbackCycles.status,
        templateId: feedbackCycles.templateId,
      })
      .from(feedbackRequests)
      .innerJoin(userTable, eq(feedbackRequests.revieweeId, userTable.id))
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

  async submit(data: SubmitResponseInput) {
    // Look up request by token
    const [request] = await db
      .select({
        id: feedbackRequests.id,
        organizationId: feedbackRequests.organizationId,
        reviewerId: feedbackRequests.reviewerId,
        isAnonymous: feedbackRequests.isAnonymous,
        status: feedbackRequests.status,
        cycleStatus: feedbackCycles.status,
      })
      .from(feedbackRequests)
      .innerJoin(
        feedbackCycles,
        eq(feedbackRequests.cycleId, feedbackCycles.id),
      )
      .where(eq(feedbackRequests.token, data.token))

    if (!request) {
      throw new NotFoundException()
    }

    if (request.status === 'completed') {
      throw new ConflictException('This feedback has already been submitted')
    }

    if (
      request.status === 'expired' ||
      request.cycleStatus === 'closed' ||
      request.cycleStatus === 'archived'
    ) {
      throw new GoneException('This feedback request has expired')
    }

    // Create feedback response — reviewer NULL if anonymous
    const reviewerId = request.isAnonymous ? null : request.reviewerId

    const [response] = await db
      .insert(feedbackResponses)
      .values({
        organizationId: request.organizationId,
        requestId: request.id,
        reviewerId,
      })
      .returning({ id: feedbackResponses.id })

    // Create question responses
    if (data.answers.length > 0) {
      await db.insert(questionResponses).values(
        data.answers.map((answer) => ({
          responseId: response.id,
          questionId: answer.questionId,
          rating: answer.rating ?? null,
          textAnswer: answer.textAnswer ?? null,
          choiceAnswer: answer.choiceAnswer ?? null,
        })),
      )
    }

    // Mark request as completed
    await db
      .update(feedbackRequests)
      .set({
        status: 'completed',
        completedAt: new Date(),
      })
      .where(eq(feedbackRequests.id, request.id))

    return { success: true }
  }
}
