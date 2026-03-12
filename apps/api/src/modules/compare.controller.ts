import { Controller, Get, Query, NotFoundException } from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { CompareService } from './compare.service'
import { CompareQuerySchema } from '@feedbackloop/zod-schemas'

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
}
