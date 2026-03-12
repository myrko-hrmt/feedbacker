import { Controller, Get, NotFoundException } from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { UsersService } from './users.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'
import { eq } from 'drizzle-orm'

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMe(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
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
}
