import { Controller, Get, NotFoundException } from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { AnalyticsService } from './analytics.service'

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
}
