import {
  Controller,
  Get,
  Post,
  Delete,
  Query,
  Param,
  Body,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { CompareService } from './compare.service'
import { CompareQuerySchema, CreateSnapshotSchema } from '@feedbackloop/zod-schemas'

@Controller('compare')
export class CompareController {
  constructor(private readonly compareService: CompareService) {}

  @Get()
  async compare(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Query('cycleIds') cycleIdsParam: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    // Parse comma-separated UUIDs and validate with Zod
    const cycleIds = cycleIdsParam ? cycleIdsParam.split(',') : []
    const parsed = CompareQuerySchema.safeParse({ cycleIds })
    if (!parsed.success) {
      throw new NotFoundException()
    }

    return this.compareService.compare(
      parsed.data.cycleIds,
      session.user.id,
      orgId,
    )
  }

  @Post('snapshots')
  async createSnapshot(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: unknown,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    const parsed = CreateSnapshotSchema.safeParse(body)
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten().fieldErrors)
    }

    return this.compareService.createSnapshot(
      parsed.data,
      session.user.id,
      orgId,
    )
  }

  @Get('snapshots')
  async findAllSnapshots(
    @BetterAuth.Session() session: BetterAuth.UserSession,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    return this.compareService.findAllSnapshots(session.user.id, orgId)
  }

  @Get('snapshots/:id')
  async findOneSnapshot(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    return this.compareService.findOneSnapshot(id, session.user.id, orgId)
  }

  @Delete('snapshots/:id')
  async deleteSnapshot(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Param('id') id: string,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    return this.compareService.deleteSnapshot(id, session.user.id, orgId)
  }
}
