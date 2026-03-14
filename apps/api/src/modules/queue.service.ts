import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { Queue, Worker } from 'bullmq'
import { eq, and, sql, lte, or, isNull } from 'drizzle-orm'
import { db } from '../db'
import {
  feedbackRequests,
  feedbackCycles,
  userProfiles,
  user as userTable,
} from '../db/schema'
import { EmailService } from './email.service'

interface FeedbackRequestEmailJob {
  type: 'feedback-request'
  to: string
  token: string
  dueAt: string
  revieweeName: string
}

interface ReminderEmailJob {
  type: 'reminder'
  to: string
  token: string
  daysLeft: number
}

interface CycleCompleteEmailJob {
  type: 'cycle-complete'
  to: string
  cycleName: string
}

interface OverdueNudgeEmailJob {
  type: 'overdue-nudge'
  to: string
  frequency: string
  nextDueAt: string
}

type EmailJob =
  | FeedbackRequestEmailJob
  | ReminderEmailJob
  | CycleCompleteEmailJob
  | OverdueNudgeEmailJob

const QUEUE_NAME = 'email'
const REDIS_CONNECTION = {
  host: '',
  port: 6379,
}

function parseRedisUrl(url: string): { host: string; port: number; password?: string } {
  try {
    const parsed = new URL(url)
    return {
      host: parsed.hostname || 'localhost',
      port: parseInt(parsed.port || '6379', 10),
      ...(parsed.password ? { password: parsed.password } : {}),
    }
  } catch {
    return { host: 'localhost', port: 6379 }
  }
}

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name)
  private emailQueue: Queue<EmailJob> | null = null
  private emailWorker: Worker<EmailJob> | null = null
  private connection: { host: string; port: number; password?: string }

  constructor(private readonly emailService: EmailService) {
    this.connection = parseRedisUrl(
      process.env.REDIS_URL || 'redis://localhost:6379',
    )
  }

  async onModuleInit(): Promise<void> {
    if (!process.env.REDIS_URL) {
      this.logger.warn('REDIS_URL not set — queue service disabled')
      return
    }

    const reachable = await new Promise<boolean>((resolve) => {
      const net = require('net') as typeof import('net')
      const sock = net.connect(this.connection.port, this.connection.host)
      sock.once('connect', () => { sock.destroy(); resolve(true) })
      sock.once('error', () => { sock.destroy(); resolve(false) })
      sock.setTimeout(2000, () => { sock.destroy(); resolve(false) })
    })
    if (!reachable) {
      this.logger.warn('Redis unavailable — queue service disabled')
      return
    }

    this.emailQueue = new Queue<EmailJob>(QUEUE_NAME, {
      connection: this.connection,
    })

    this.emailWorker = new Worker<EmailJob>(
      QUEUE_NAME,
      async (job) => {
        await this.processEmailJob(job.data)
      },
      { connection: this.connection, concurrency: 5 },
    )

    this.emailWorker.on('failed', (job, err) => {
      this.logger.error(`Email job ${job?.id} failed: ${err.message}`)
    })

    await this.emailQueue.upsertJobScheduler(
      'check-reminders',
      { pattern: '0 8 * * *' },
      {
        name: 'check-reminders',
        data: { type: 'reminder', to: '', token: '', daysLeft: 0 } as ReminderEmailJob,
      },
    )

    await this.emailQueue.upsertJobScheduler(
      'check-overdue',
      { pattern: '0 8 * * *' },
      {
        name: 'check-overdue',
        data: { type: 'overdue-nudge', to: '', frequency: '', nextDueAt: '' } as OverdueNudgeEmailJob,
      },
    )

    this.logger.log('Queue service initialized with repeatable jobs')
  }

  async onModuleDestroy(): Promise<void> {
    await this.emailWorker?.close()
    await this.emailQueue?.close()
  }

  private async processEmailJob(data: EmailJob): Promise<void> {
    // Repeatable scheduler jobs have empty `to` — these trigger batch checks
    if (data.type === 'reminder' && !data.to) {
      await this.runCheckReminders()
      return
    }
    if (data.type === 'overdue-nudge' && !data.to) {
      await this.runCheckOverdue()
      return
    }

    switch (data.type) {
      case 'feedback-request':
        await this.emailService.sendFeedbackRequest(
          data.to,
          data.token,
          new Date(data.dueAt),
          data.revieweeName,
        )
        break
      case 'reminder':
        await this.emailService.sendReminder(data.to, data.token, data.daysLeft)
        break
      case 'cycle-complete':
        await this.emailService.sendCycleComplete(data.to, data.cycleName)
        break
      case 'overdue-nudge':
        await this.emailService.sendOverdueNudge(
          data.to,
          data.frequency,
          new Date(data.nextDueAt),
        )
        break
    }
  }

  /**
   * Queue one feedback-request email per reviewer in the cycle.
   * Called from CyclesService.activate().
   */
  private get enabled(): boolean {
    return this.emailQueue !== null
  }

  private get queue(): Queue<EmailJob> {
    return this.emailQueue!
  }

  async queueCycleActivationEmails(cycleId: string): Promise<void> {
    if (!this.enabled) {
      this.logger.warn('Queue disabled — skipping cycle activation emails')
      return
    }
    const requests = await db
      .select({
        token: feedbackRequests.token,
        dueAt: feedbackRequests.dueAt,
        reviewerId: feedbackRequests.reviewerId,
        revieweeId: feedbackRequests.revieweeId,
      })
      .from(feedbackRequests)
      .where(eq(feedbackRequests.cycleId, cycleId))

    for (const req of requests) {
      if (!req.reviewerId) continue

      // Get reviewer email
      const [reviewer] = await db
        .select({ email: userTable.email })
        .from(userTable)
        .where(eq(userTable.id, req.reviewerId))

      // Get reviewee name
      const [reviewee] = await db
        .select({ name: userTable.name })
        .from(userTable)
        .where(eq(userTable.id, req.revieweeId))

      if (!reviewer?.email) continue

      await this.queue.add('feedback-request', {
        type: 'feedback-request',
        to: reviewer.email,
        token: req.token,
        dueAt: req.dueAt?.toISOString() ?? new Date().toISOString(),
        revieweeName: reviewee?.name ?? 'a colleague',
      })
    }

    this.logger.log(`Queued activation emails for cycle ${cycleId}`)
  }

  /**
   * Queue emails to cycle creator and all reviewees on cycle close.
   * Called from CyclesService.close().
   */
  async queueCycleCloseEmails(cycleId: string): Promise<void> {
    if (!this.enabled) {
      this.logger.warn('Queue disabled — skipping cycle close emails')
      return
    }
    // Get cycle info
    const [cycle] = await db
      .select({
        name: feedbackCycles.name,
        createdBy: feedbackCycles.createdBy,
      })
      .from(feedbackCycles)
      .where(eq(feedbackCycles.id, cycleId))

    if (!cycle) return

    const emailsQueued = new Set<string>()

    // Email cycle creator
    if (cycle.createdBy) {
      const [creator] = await db
        .select({ email: userTable.email })
        .from(userTable)
        .where(eq(userTable.id, cycle.createdBy))

      if (creator?.email) {
        await this.queue.add('cycle-complete', {
          type: 'cycle-complete',
          to: creator.email,
          cycleName: cycle.name,
        })
        emailsQueued.add(creator.email)
      }
    }

    // Email all reviewees
    const requests = await db
      .select({ revieweeId: feedbackRequests.revieweeId })
      .from(feedbackRequests)
      .where(eq(feedbackRequests.cycleId, cycleId))

    const revieweeIds = [...new Set(requests.map((r) => r.revieweeId))]

    for (const revieweeId of revieweeIds) {
      const [user] = await db
        .select({ email: userTable.email })
        .from(userTable)
        .where(eq(userTable.id, revieweeId))

      if (user?.email && !emailsQueued.has(user.email)) {
        await this.queue.add('cycle-complete', {
          type: 'cycle-complete',
          to: user.email,
          cycleName: cycle.name,
        })
        emailsQueued.add(user.email)
      }
    }

    this.logger.log(`Queued close emails for cycle ${cycleId}`)
  }

  /**
   * Repeatable job: find pending requests due in 3 or 1 days, queue reminder emails.
   * Skips if reminder already sent for that threshold (tracked via lastReminderDays).
   */
  private async runCheckReminders(): Promise<void> {
    const now = new Date()
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)
    const oneDayFromNow = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000)

    // Find pending requests with dueAt within 3 days
    const pendingRequests = await db
      .select({
        id: feedbackRequests.id,
        token: feedbackRequests.token,
        reviewerId: feedbackRequests.reviewerId,
        dueAt: feedbackRequests.dueAt,
        lastReminderDays: feedbackRequests.lastReminderDays,
      })
      .from(feedbackRequests)
      .where(
        and(
          eq(feedbackRequests.status, 'pending'),
          lte(feedbackRequests.dueAt, threeDaysFromNow),
        ),
      )

    for (const req of pendingRequests) {
      if (!req.reviewerId || !req.dueAt) continue

      const msUntilDue = req.dueAt.getTime() - now.getTime()
      const daysUntilDue = Math.ceil(msUntilDue / (24 * 60 * 60 * 1000))

      // Determine which threshold applies
      let threshold: number | null = null
      if (daysUntilDue <= 1) {
        threshold = 1
      } else if (daysUntilDue <= 3) {
        threshold = 3
      }

      if (threshold === null) continue

      // Skip if reminder already sent for this or a lower threshold
      if (req.lastReminderDays !== null && req.lastReminderDays <= threshold) {
        continue
      }

      // Get reviewer email
      const [reviewer] = await db
        .select({ email: userTable.email })
        .from(userTable)
        .where(eq(userTable.id, req.reviewerId))

      if (!reviewer?.email) continue

      await this.queue.add('reminder', {
        type: 'reminder',
        to: reviewer.email,
        token: req.token,
        daysLeft: threshold,
      })

      // Update lastReminderDays to prevent duplicate
      await db
        .update(feedbackRequests)
        .set({ lastReminderDays: threshold })
        .where(eq(feedbackRequests.id, req.id))
    }

    this.logger.log('Completed check-reminders job')
  }

  /**
   * Repeatable job: find users with overdue nextFeedbackDueAt, queue nudge emails.
   */
  private async runCheckOverdue(): Promise<void> {
    const now = new Date()

    const overdueProfiles = await db
      .select({
        id: userProfiles.id,
        feedbackFrequency: userProfiles.feedbackFrequency,
        nextFeedbackDueAt: userProfiles.nextFeedbackDueAt,
      })
      .from(userProfiles)
      .where(
        and(
          lte(userProfiles.nextFeedbackDueAt, now),
          // Only profiles that have a frequency set
          sql`${userProfiles.feedbackFrequency} IS NOT NULL`,
        ),
      )

    for (const profile of overdueProfiles) {
      if (!profile.nextFeedbackDueAt) continue

      const [user] = await db
        .select({ email: userTable.email })
        .from(userTable)
        .where(eq(userTable.id, profile.id))

      if (!user?.email) continue

      await this.queue.add('overdue-nudge', {
        type: 'overdue-nudge',
        to: user.email,
        frequency: profile.feedbackFrequency ?? 'monthly',
        nextDueAt: profile.nextFeedbackDueAt.toISOString(),
      })
    }

    this.logger.log('Completed check-overdue job')
  }
}
