import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  NotFoundException,
} from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { TemplatesService } from './templates.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'
import { eq } from 'drizzle-orm'

@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  async findAll(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }
    return this.templatesService.findAll(orgId)
  }

  @Post()
  async create(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body()
    body: {
      name: string
      category: 'performance' | 'leadership' | 'peer' | 'onboarding' | 'custom'
      questions?: Array<{
        text: string
        type: 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'
        dimension: string
        order: number
        isRequired?: boolean
        options?: unknown
      }>
    },
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdmin(session.user.id)

    return this.templatesService.create(orgId, session.user.id, body)
  }

  @Get(':id')
  async findOne(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }
    return this.templatesService.findOne(id, orgId)
  }

  @Put(':id')
  async update(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
    @Body()
    body: {
      name?: string
      category?: 'performance' | 'leadership' | 'peer' | 'onboarding' | 'custom'
      questions?: Array<{
        text: string
        type: 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'
        dimension: string
        order: number
        isRequired?: boolean
        options?: unknown
      }>
    },
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdmin(session.user.id)

    return this.templatesService.update(id, orgId, body)
  }

  @Post(':id/clone')
  async clone(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdmin(session.user.id)

    return this.templatesService.clone(id, orgId, session.user.id)
  }

  @Delete(':id')
  async remove(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdmin(session.user.id)

    return this.templatesService.remove(id, orgId)
  }

  private async requireAdmin(userId: string): Promise<void> {
    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.id, userId))

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }
  }
}
