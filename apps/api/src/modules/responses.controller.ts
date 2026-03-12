import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  BadRequestException,
  HttpCode,
} from '@nestjs/common'
import { AllowAnonymous } from '../common/decorators/allow-anonymous.decorator'
import { ResponsesService } from './responses.service'
import { SubmitResponseSchema } from '@feedbackloop/zod-schemas'

@Controller('responses')
export class ResponsesController {
  constructor(private readonly responsesService: ResponsesService) {}

  @Get('by-token/:token')
  @AllowAnonymous()
  async getByToken(@Param('token') token: string) {
    return this.responsesService.getByToken(token)
  }

  @Post('submit')
  @AllowAnonymous()
  @HttpCode(201)
  async submit(@Body() body: unknown) {
    const parsed = SubmitResponseSchema.safeParse(body)
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten().fieldErrors)
    }
    return this.responsesService.submit(parsed.data)
  }
}
