import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import { eq, and } from 'drizzle-orm'
import { db } from '../db'
import { userProfiles, user as userTable, member } from '../db/schema'
import type { UpdateFrequencyInput } from '@feedbackloop/zod-schemas'
import { BillingService } from './billing.service'

@Injectable()
export class UsersService {
  constructor(private readonly billingService: BillingService) {}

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
        email: userTable.email,
        name: userTable.name,
        image: userTable.image,
      })
      .from(userProfiles)
      .innerJoin(userTable, eq(userProfiles.id, userTable.id))
      .where(
        and(
          eq(userProfiles.id, userId),
          eq(userProfiles.organizationId, organizationId),
        ),
      )

    if (existing) {
      return existing
    }

    // Check user limit before creating new profile
    await this.billingService.checkUserLimit(organizationId)

    // Check Better Auth member table for the user's role in this org
    // If they're owner/admin there, create profile with admin role
    const [memberRecord] = await db
      .select({ role: member.role })
      .from(member)
      .where(
        and(
          eq(member.userId, userId),
          eq(member.organizationId, organizationId),
        ),
      )

    const profileRole =
      memberRecord?.role === 'owner' || memberRecord?.role === 'admin'
        ? ('admin' as const)
        : ('member' as const)

    // Create profile on first access
    await db.insert(userProfiles).values({
      id: userId,
      organizationId,
      role: profileRole,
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
        email: userTable.email,
        name: userTable.name,
        image: userTable.image,
      })
      .from(userProfiles)
      .innerJoin(userTable, eq(userProfiles.id, userTable.id))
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
        email: userTable.email,
        name: userTable.name,
        image: userTable.image,
      })
      .from(userProfiles)
      .innerJoin(userTable, eq(userProfiles.id, userTable.id))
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

  async updateFrequency(
    userId: string,
    organizationId: string,
    input: UpdateFrequencyInput,
  ) {
    const frequencyDaysMap: Record<string, number> = {
      weekly: 7,
      biweekly: 14,
      monthly: 30,
      quarterly: 90,
    }

    const days = input.frequencyDays ?? frequencyDaysMap[input.frequency]
    const nextFeedbackDueAt = new Date(
      Date.now() + days * 24 * 60 * 60 * 1000,
    )

    const [updated] = await db
      .update(userProfiles)
      .set({
        feedbackFrequency: input.frequency,
        feedbackFrequencyDays: input.frequencyDays ?? null,
        nextFeedbackDueAt,
      })
      .where(
        and(
          eq(userProfiles.id, userId),
          eq(userProfiles.organizationId, organizationId),
        ),
      )
      .returning()

    if (!updated) {
      throw new NotFoundException()
    }

    return updated
  }

  async updateUser(
    targetUserId: string,
    organizationId: string,
    body: { role?: string; managerId?: string | null },
  ) {
    // Validate role if provided
    const validRoles = ['admin', 'manager', 'member'] as const
    if (body.role && !validRoles.includes(body.role as (typeof validRoles)[number])) {
      throw new BadRequestException('Invalid role')
    }

    // Validate target user exists in same org
    const [target] = await db
      .select({ id: userProfiles.id })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.organizationId, organizationId),
          eq(userProfiles.id, targetUserId),
        ),
      )

    if (!target) {
      throw new NotFoundException()
    }

    // Validate managerId references a user in the same org
    if (body.managerId) {
      const [manager] = await db
        .select({ id: userProfiles.id })
        .from(userProfiles)
        .where(
          and(
            eq(userProfiles.organizationId, organizationId),
            eq(userProfiles.id, body.managerId),
          ),
        )

      if (!manager) {
        throw new BadRequestException('Manager not found in organization')
      }
    }

    const updateData: Record<string, unknown> = {}
    if (body.role) {
      updateData.role = body.role as 'admin' | 'manager' | 'member'
    }
    if (body.managerId !== undefined) {
      updateData.managerId = body.managerId
    }

    if (Object.keys(updateData).length === 0) {
      return target
    }

    const [updated] = await db
      .update(userProfiles)
      .set(updateData)
      .where(
        and(
          eq(userProfiles.organizationId, organizationId),
          eq(userProfiles.id, targetUserId),
        ),
      )
      .returning()

    if (!updated) {
      throw new NotFoundException()
    }

    return updated
  }
}
