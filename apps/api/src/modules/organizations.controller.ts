import {
  Controller,
  Get,
  Patch,
  Body,
  NotFoundException,
} from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { OrganizationsService } from './organizations.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'
import { eq } from 'drizzle-orm'

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get('current')
  async getCurrent(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }
    return this.organizationsService.getCurrent(orgId)
  }

  @Patch('current')
  async updateCurrent(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: { name: string },
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    // Check admin role from user_profiles — returns NotFoundException per spec
    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.id, session.user.id))

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }

    return this.organizationsService.updateCurrent(orgId, { name: body.name })
  }
}
