import { Controller, Get, Param } from '@nestjs/common'
import { AllowAnonymous } from '../common/decorators/allow-anonymous.decorator'
import { ResponsesService } from './responses.service'

@Controller('responses')
export class ResponsesController {
  constructor(private readonly responsesService: ResponsesService) {}

  @Get('by-token/:token')
  @AllowAnonymous()
  async getByToken(@Param('token') token: string) {
    return this.responsesService.getByToken(token)
  }
}
