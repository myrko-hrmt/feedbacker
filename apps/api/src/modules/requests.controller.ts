import { Controller, Get, Param, NotFoundException } from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { RequestsService } from './requests.service'

@Controller('requests')
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get()
  async findAll(@BetterAuth.Session() session: BetterAuth.UserSession) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) {
      throw new NotFoundException()
    }

    return this.requestsService.findAllPending(orgId, session.user.id)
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

    return this.requestsService.findOne(id, orgId, session.user.id)
  }
}
