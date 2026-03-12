import { Controller, Get, Param, NotFoundException } from '@nestjs/common'
import { eq, and } from 'drizzle-orm'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { AnalyticsService } from './analytics.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('me')
  async getPersonal(
    @BetterAuth.Session() session: BetterAuth.UserSession,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    return this.analyticsService.getPersonalAnalytics(
      session.user.id,
      orgId,
    )
  }

  @Get('org')
  async getOrgAnalytics(
    @BetterAuth.Session() session: BetterAuth.UserSession,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdmin(session.user.id, orgId)

    return this.analyticsService.getOrgAnalytics(orgId)
  }

  @Get('reports/:userId')
  async getUserReport(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('userId') targetUserId: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdminOrManagerOf(session.user.id, orgId, targetUserId)

    return this.analyticsService.getPersonalAnalytics(targetUserId, orgId)
  }

  private async requireAdmin(userId: string, orgId: string): Promise<void> {
    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.id, userId),
          eq(userProfiles.organizationId, orgId),
        ),
      )

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }
  }

  private async requireAdminOrManagerOf(
    callerId: string,
    orgId: string,
    targetUserId: string,
  ): Promise<void> {
    const [callerProfile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.id, callerId),
          eq(userProfiles.organizationId, orgId),
        ),
      )

    if (!callerProfile) {
      throw new NotFoundException()
    }

    if (callerProfile.role === 'admin') {
      // Admin can access anyone in org — verify target exists in org
      const [target] = await db
        .select({ id: userProfiles.id })
        .from(userProfiles)
        .where(
          and(
            eq(userProfiles.id, targetUserId),
            eq(userProfiles.organizationId, orgId),
          ),
        )
      if (!target) {
        throw new NotFoundException()
      }
      return
    }

    if (callerProfile.role === 'manager') {
      // Manager can only access direct reports
      const [target] = await db
        .select({ id: userProfiles.id })
        .from(userProfiles)
        .where(
          and(
            eq(userProfiles.id, targetUserId),
            eq(userProfiles.organizationId, orgId),
            eq(userProfiles.managerId, callerId),
          ),
        )
      if (!target) {
        throw new NotFoundException()
      }
      return
    }

    // Non-admin, non-manager
    throw new NotFoundException()
  }
}
