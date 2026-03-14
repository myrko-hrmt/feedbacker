import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { UsersService } from './users.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'
import { eq } from 'drizzle-orm'
import { UpdateFrequencySchema } from '@feedbackloop/zod-schemas'

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMe(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      return {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: 'member',
        needsOrganization: true,
      }
    }
    return this.usersService.getMe(session.user.id, orgId)
  }

  @Get()
  async findAll(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    // Check caller role — only admin and manager can list users
    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.id, session.user.id))

    if (!profile || (profile.role !== 'admin' && profile.role !== 'manager')) {
      throw new NotFoundException()
    }

    return this.usersService.findAll(orgId, profile.role, session.user.id)
  }

  @Patch('me/frequency')
  async updateFrequency(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: unknown,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    const parsed = UpdateFrequencySchema.safeParse(body)
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten().fieldErrors)
    }

    return this.usersService.updateFrequency(
      session.user.id,
      orgId,
      parsed.data,
    )
  }

  @Patch(':id')
  async updateUser(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') targetUserId: string,
    @Body() body: { role?: string; managerId?: string | null },
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    // Check admin role — only admins can update other users
    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.id, session.user.id))

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }

    return this.usersService.updateUser(targetUserId, orgId, body)
  }
}
