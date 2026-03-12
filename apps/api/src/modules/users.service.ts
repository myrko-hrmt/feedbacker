import { Injectable, NotFoundException } from '@nestjs/common'
import { eq, and } from 'drizzle-orm'
import { db } from '../db'
import { userProfiles, usersSync } from '../db/schema'

@Injectable()
export class UsersService {
  async getMe(userId: string, organizationId: string) {
    const [existing] = await db
      .select({
        id: userProfiles.id,
        organizationId: userProfiles.organizationId,
        role: userProfiles.role,
        managerId: userProfiles.managerId,
        feedbackFrequency: userProfiles.feedbackFrequency,
        feedbackFrequencyDays: userProfiles.feedbackFrequencyDays,
        nextFeedbackDueAt: userProfiles.nextFeedbackDueAt,
        createdAt: userProfiles.createdAt,
        email: usersSync.email,
        name: usersSync.name,
        image: usersSync.image,
      })
      .from(userProfiles)
      .innerJoin(usersSync, eq(userProfiles.id, usersSync.id))
      .where(
        and(
          eq(userProfiles.id, userId),
          eq(userProfiles.organizationId, organizationId),
        ),
      )

    if (existing) {
      return existing
    }

    // Create profile on first access
    await db.insert(userProfiles).values({
      id: userId,
      organizationId,
    })

    const [created] = await db
      .select({
        id: userProfiles.id,
        organizationId: userProfiles.organizationId,
        role: userProfiles.role,
        managerId: userProfiles.managerId,
        feedbackFrequency: userProfiles.feedbackFrequency,
        feedbackFrequencyDays: userProfiles.feedbackFrequencyDays,
        nextFeedbackDueAt: userProfiles.nextFeedbackDueAt,
        createdAt: userProfiles.createdAt,
        email: usersSync.email,
        name: usersSync.name,
        image: usersSync.image,
      })
      .from(userProfiles)
      .innerJoin(usersSync, eq(userProfiles.id, usersSync.id))
      .where(
        and(
          eq(userProfiles.id, userId),
          eq(userProfiles.organizationId, organizationId),
        ),
      )

    if (!created) {
      throw new NotFoundException()
    }

    return created
  }

  async findAll(
    organizationId: string,
    callerRole: string,
    callerId: string,
  ) {
    const rows = await db
      .select({
        id: userProfiles.id,
        organizationId: userProfiles.organizationId,
        role: userProfiles.role,
        managerId: userProfiles.managerId,
        feedbackFrequency: userProfiles.feedbackFrequency,
        feedbackFrequencyDays: userProfiles.feedbackFrequencyDays,
        nextFeedbackDueAt: userProfiles.nextFeedbackDueAt,
        createdAt: userProfiles.createdAt,
        email: usersSync.email,
        name: usersSync.name,
        image: usersSync.image,
      })
      .from(userProfiles)
      .innerJoin(usersSync, eq(userProfiles.id, usersSync.id))
      .where(
        callerRole === 'manager'
          ? and(
              eq(userProfiles.organizationId, organizationId),
              eq(userProfiles.managerId, callerId),
            )
          : eq(userProfiles.organizationId, organizationId),
      )

    return rows
  }
}
