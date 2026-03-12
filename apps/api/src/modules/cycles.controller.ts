import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { CyclesService } from './cycles.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'
import { eq } from 'drizzle-orm'
import { CreateCycleSchema } from '@feedbackloop/zod-schemas'

@Controller('cycles')
export class CyclesController {
  constructor(private readonly cyclesService: CyclesService) {}

  @Post()
  async create(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: unknown,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdminOrManager(session.user.id)

    const parsed = CreateCycleSchema.safeParse(body)
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten().fieldErrors)
    }

    return this.cyclesService.create(orgId, session.user.id, parsed.data)
  }

  @Get()
  async findAll(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    const role = await this.requireAdminOrManager(session.user.id)

    return this.cyclesService.findAll(orgId, role, session.user.id)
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

    await this.requireAdminOrManager(session.user.id)

    return this.cyclesService.findOne(id, orgId)
  }

  @Patch(':id/activate')
  async activate(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdminOrManager(session.user.id)

    return this.cyclesService.activate(id, orgId)
  }

  @Patch(':id/close')
  async close(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdminOrManager(session.user.id)

    return this.cyclesService.close(id, orgId)
  }

  @Patch(':id')
  async update(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
    @Body()
    body: {
      name?: string
      startsAt?: string
      endsAt?: string
      templateId?: string
    },
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    await this.requireAdminOrManager(session.user.id)

    return this.cyclesService.update(id, orgId, body)
  }

  private async requireAdminOrManager(userId: string): Promise<string> {
    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.id, userId))

    if (!profile || (profile.role !== 'admin' && profile.role !== 'manager')) {
      throw new NotFoundException()
    }

    return profile.role
  }
}
