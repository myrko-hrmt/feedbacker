import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  NotFoundException,
  ConflictException,
} from '@nestjs/common'
import { AllowAnonymous } from '@thallesp/nestjs-better-auth'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { OrganizationsService } from './organizations.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'
import { eq, and } from 'drizzle-orm'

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

    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.id, session.user.id))

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }

    return this.organizationsService.updateCurrent(orgId, { name: body.name })
  }

  @Post('setup')
  async setup(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: { organizationId: string },
  ) {
    // Create user_profiles row with admin role for the org creator
    const existing = await db
      .select({ id: userProfiles.id })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.id, session.user.id),
          eq(userProfiles.organizationId, body.organizationId),
        ),
      )

    if (existing.length > 0) {
      return { success: true, alreadyExists: true }
    }

    await db.insert(userProfiles).values({
      id: session.user.id,
      organizationId: body.organizationId,
      role: 'admin',
    }).onConflictDoNothing()

    return { success: true }
  }

  @Post('invite-link')
  async createInviteLink(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: { role?: 'manager' | 'member'; maxUses?: number; expiresInDays?: number },
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.id, session.user.id),
          eq(userProfiles.organizationId, orgId),
        ),
      )

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }

    return this.organizationsService.createInviteLink(orgId, session.user.id, {
      role: body.role ?? 'member',
      maxUses: body.maxUses ?? null,
      expiresInDays: body.expiresInDays ?? 7,
    })
  }

  @Get('invite-link')
  async listInviteLinks(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.id, session.user.id),
          eq(userProfiles.organizationId, orgId),
        ),
      )

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }

    return this.organizationsService.listInviteLinks(orgId)
  }

  @Delete('invite-link/:id')
  async revokeInviteLink(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') inviteId: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.id, session.user.id),
          eq(userProfiles.organizationId, orgId),
        ),
      )

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }

    return this.organizationsService.revokeInviteLink(inviteId, orgId)
  }

  @Get('invite/:token/info')
  @AllowAnonymous()
  async getInviteInfo(@Param('token') token: string) {
    return this.organizationsService.getInviteInfo(token)
  }

  @Post('join')
  async joinOrganization(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: { token: string },
  ) {
    // Check if user already belongs to this org
    const invite = await this.organizationsService.getInviteInfo(body.token)

    const existing = await db
      .select({ id: userProfiles.id })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.id, session.user.id),
          eq(userProfiles.organizationId, invite.organizationId),
        ),
      )

    if (existing.length > 0) {
      throw new ConflictException('Already a member of this organization')
    }

    return this.organizationsService.joinViaInvite(
      body.token,
      session.user.id,
    )
  }
}
