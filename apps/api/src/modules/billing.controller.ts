import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  Headers,
  NotFoundException,
  BadRequestException,
  HttpCode,
} from '@nestjs/common'
import * as BetterAuth from '@thallesp/nestjs-better-auth'
import { AllowAnonymous } from '../common/decorators/allow-anonymous.decorator'
import { BillingService } from './billing.service'
import { db } from '../db'
import { userProfiles } from '../db/schema'
import { eq } from 'drizzle-orm'
import type { FastifyRequest } from 'fastify'

@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  private async requireAdmin(userId: string): Promise<void> {
    const [profile] = await db
      .select({ role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.id, userId))

    if (!profile || profile.role !== 'admin') {
      throw new NotFoundException()
    }
  }

  @Post('checkout')
  async createCheckout(
    @BetterAuth.Session() session: BetterAuth.UserSession,
    @Body() body: { priceId: string },
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) throw new NotFoundException()

    await this.requireAdmin(session.user.id)

    if (!body.priceId) {
      throw new BadRequestException('priceId is required')
    }

    return this.billingService.createCheckoutSession(orgId, body.priceId)
  }

  @Get('subscription')
  async getSubscription(
    @BetterAuth.Session() session: BetterAuth.UserSession,
  ) {
    const orgId = session.session.activeOrganizationId
    if (!orgId) throw new NotFoundException()

    return this.billingService.getSubscription(orgId)
  }

  @Post('webhook')
  @AllowAnonymous()
  @HttpCode(200)
  async handleWebhook(
    @Req() req: FastifyRequest,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!signature) {
      throw new BadRequestException('Missing stripe-signature header')
    }

    const rawBody = await this.getRawBody(req)

    let event
    try {
      event = this.billingService.constructEvent(rawBody, signature)
    } catch {
      throw new BadRequestException('Invalid webhook signature')
    }

    await this.billingService.handleWebhookEvent(event)
    return { received: true }
  }

  private async getRawBody(req: FastifyRequest): Promise<Buffer> {
    // With bodyParser: false, Fastify gives us the raw body via rawBody or we collect it
    if ((req as any).rawBody) {
      return Buffer.from((req as any).rawBody)
    }

    // Collect raw body from the stream
    const chunks: Buffer[] = []
    for await (const chunk of req.raw) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    return Buffer.concat(chunks)
  }
}
