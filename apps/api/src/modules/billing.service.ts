import { Injectable, HttpException } from '@nestjs/common'
import Stripe from 'stripe'
import { eq, and, count } from 'drizzle-orm'
import { db } from '../db'
import {
  organizationSubscriptions,
  feedbackCycles,
  userProfiles,
} from '../db/schema'
import type { Plan } from '@feedbackloop/types'

let _stripe: Stripe | undefined
function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? '')
  }
  return _stripe
}

const PLAN_PRICE_MAP: Record<string, Plan> = {}

interface PlanLimits {
  maxUsers: number | null // null = unlimited
  maxActiveCycles: number | null
  comparisonAllowed: boolean
}

const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: { maxUsers: 5, maxActiveCycles: 1, comparisonAllowed: false },
  starter: { maxUsers: 25, maxActiveCycles: 3, comparisonAllowed: true },
  pro: { maxUsers: null, maxActiveCycles: null, comparisonAllowed: true },
  enterprise: { maxUsers: null, maxActiveCycles: null, comparisonAllowed: true },
}

@Injectable()
export class BillingService {
  async getOrCreateSubscription(organizationId: string) {
    const [existing] = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, organizationId))

    if (existing) return existing

    const [created] = await db
      .insert(organizationSubscriptions)
      .values({ organizationId, plan: 'free', status: 'active' })
      .returning()

    return created
  }

  async createCheckoutSession(organizationId: string, priceId: string) {
    const sub = await this.getOrCreateSubscription(organizationId)
    let customerId = sub.stripeCustomerId

    if (!customerId) {
      const customer = await getStripe().customers.create({
        metadata: { organizationId },
      })
      customerId = customer.id
      await db
        .update(organizationSubscriptions)
        .set({ stripeCustomerId: customerId, updatedAt: new Date() })
        .where(eq(organizationSubscriptions.organizationId, organizationId))
    }

    const session = await getStripe().checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${process.env.WEB_URL}/dashboard/settings?billing=success`,
      cancel_url: `${process.env.WEB_URL}/dashboard/settings?billing=canceled`,
      metadata: { organizationId },
    })

    return { url: session.url }
  }

  async getSubscription(organizationId: string) {
    const sub = await this.getOrCreateSubscription(organizationId)

    const [userCount] = await db
      .select({ count: count() })
      .from(userProfiles)
      .where(eq(userProfiles.organizationId, organizationId))

    const [cycleCount] = await db
      .select({ count: count() })
      .from(feedbackCycles)
      .where(
        and(
          eq(feedbackCycles.organizationId, organizationId),
          eq(feedbackCycles.status, 'active'),
        ),
      )

    return {
      plan: sub.plan,
      status: sub.status,
      currentPeriodEnd: sub.currentPeriodEnd,
      usage: {
        userCount: userCount?.count ?? 0,
        activeCycleCount: cycleCount?.count ?? 0,
      },
    }
  }

  async handleWebhookEvent(event: Stripe.Event) {
    switch (event.type) {
      case 'invoice.paid':
        await this.handleInvoicePaid(event.data.object as Stripe.Invoice)
        break
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(
          event.data.object as Stripe.Subscription,
        )
        break
      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(
          event.data.object as Stripe.Subscription,
        )
        break
    }
  }

  private async handleInvoicePaid(invoice: Stripe.Invoice) {
    const subDetails = invoice.parent?.subscription_details
    if (!subDetails) return

    const subscriptionId =
      typeof subDetails.subscription === 'string'
        ? subDetails.subscription
        : subDetails.subscription?.id
    if (!subscriptionId) return

    const subscription = await getStripe().subscriptions.retrieve(subscriptionId)
    const plan = this.resolvePlan(subscription)
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer.id

    const periodEnd = subscription.cancel_at
      ? new Date(subscription.cancel_at * 1000)
      : null

    await db
      .update(organizationSubscriptions)
      .set({
        plan,
        status: 'active',
        stripeSubscriptionId: subscriptionId,
        currentPeriodEnd: periodEnd,
        updatedAt: new Date(),
      })
      .where(eq(organizationSubscriptions.stripeCustomerId, customerId))
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
    const plan = this.resolvePlan(subscription)
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer.id

    const status = subscription.status === 'active' ? 'active' : 'past_due'
    const periodEnd = subscription.cancel_at
      ? new Date(subscription.cancel_at * 1000)
      : null

    await db
      .update(organizationSubscriptions)
      .set({
        plan,
        status,
        stripeSubscriptionId: subscription.id,
        currentPeriodEnd: periodEnd,
        updatedAt: new Date(),
      })
      .where(eq(organizationSubscriptions.stripeCustomerId, customerId))
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer.id

    await db
      .update(organizationSubscriptions)
      .set({
        plan: 'free',
        status: 'canceled',
        stripeSubscriptionId: null,
        currentPeriodEnd: null,
        updatedAt: new Date(),
      })
      .where(eq(organizationSubscriptions.stripeCustomerId, customerId))
  }

  private resolvePlan(subscription: Stripe.Subscription): Plan {
    const priceId = subscription.items.data[0]?.price?.id
    if (priceId && PLAN_PRICE_MAP[priceId]) {
      return PLAN_PRICE_MAP[priceId]
    }
    const nickname = subscription.items.data[0]?.price?.nickname?.toLowerCase()
    if (nickname?.includes('enterprise')) return 'enterprise'
    if (nickname?.includes('pro')) return 'pro'
    if (nickname?.includes('starter')) return 'starter'
    return 'starter'
  }

  async checkCycleLimit(organizationId: string): Promise<void> {
    const sub = await this.getOrCreateSubscription(organizationId)
    const limits = PLAN_LIMITS[sub.plan as Plan] ?? PLAN_LIMITS.free
    if (limits.maxActiveCycles === null) return

    const [result] = await db
      .select({ count: count() })
      .from(feedbackCycles)
      .where(
        and(
          eq(feedbackCycles.organizationId, organizationId),
          eq(feedbackCycles.status, 'active'),
        ),
      )

    if ((result?.count ?? 0) >= limits.maxActiveCycles) {
      throw new HttpException(
        { code: 'PLAN_LIMIT_EXCEEDED', message: `Your plan allows ${limits.maxActiveCycles} active cycle(s)` },
        402,
      )
    }
  }

  async checkComparisonAllowed(organizationId: string): Promise<void> {
    const sub = await this.getOrCreateSubscription(organizationId)
    const limits = PLAN_LIMITS[sub.plan as Plan] ?? PLAN_LIMITS.free
    if (!limits.comparisonAllowed) {
      throw new HttpException(
        { code: 'PLAN_LIMIT_EXCEEDED', message: 'Comparison is not available on the free plan' },
        402,
      )
    }
  }

  async checkUserLimit(organizationId: string): Promise<void> {
    const sub = await this.getOrCreateSubscription(organizationId)
    const limits = PLAN_LIMITS[sub.plan as Plan] ?? PLAN_LIMITS.free
    if (limits.maxUsers === null) return

    const [result] = await db
      .select({ count: count() })
      .from(userProfiles)
      .where(eq(userProfiles.organizationId, organizationId))

    if ((result?.count ?? 0) >= limits.maxUsers) {
      throw new HttpException(
        { code: 'PLAN_LIMIT_EXCEEDED', message: `Your plan allows ${limits.maxUsers} user(s)` },
        402,
      )
    }
  }

  constructEvent(rawBody: Buffer, signature: string): Stripe.Event {
    return getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET ?? '',
    )
  }
}
