import { Injectable, Logger } from '@nestjs/common'
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses'
import mjml2html from 'mjml'
import { readFileSync } from 'fs'
import { join } from 'path'

@Injectable()
export class EmailService {
  private readonly ses: SESClient
  private readonly fromEmail: string
  private readonly webUrl: string
  private readonly logger = new Logger(EmailService.name)
  private readonly compiledTemplates: Map<string, string> = new Map()

  constructor() {
    this.ses = new SESClient({
      region: process.env.AWS_REGION || 'eu-central-1',
    })
    this.fromEmail = process.env.AWS_SES_FROM_EMAIL || 'noreply@feedbackloop.app'
    this.webUrl = process.env.WEB_URL || 'http://localhost:3000'
    this.compileTemplates()
  }

  private compileTemplates(): void {
    const templateDir = join(__dirname, 'email', 'templates')
    const templateNames = [
      'feedback-request',
      'reminder',
      'cycle-complete',
      'overdue-nudge',
    ]

    for (const name of templateNames) {
      try {
        const mjmlContent = readFileSync(
          join(templateDir, `${name}.mjml`),
          'utf-8',
        )
        const { html, errors } = mjml2html(mjmlContent)
        if (errors.length > 0) {
          this.logger.warn(`MJML warnings for ${name}: ${JSON.stringify(errors)}`)
        }
        this.compiledTemplates.set(name, html)
      } catch (error) {
        this.logger.warn(`Failed to compile template ${name}: ${error}`)
      }
    }
  }

  private renderTemplate(
    name: string,
    variables: Record<string, string>,
  ): string {
    let html = this.compiledTemplates.get(name) || ''
    for (const [key, value] of Object.entries(variables)) {
      html = html.replace(new RegExp(`{{${key}}}`, 'g'), value)
    }
    return html
  }

  private async sendEmail(
    to: string,
    subject: string,
    html: string,
  ): Promise<void> {
    try {
      await this.ses.send(
        new SendEmailCommand({
          Source: this.fromEmail,
          Destination: { ToAddresses: [to] },
          Message: {
            Subject: { Data: subject, Charset: 'UTF-8' },
            Body: {
              Html: { Data: html, Charset: 'UTF-8' },
            },
          },
        }),
      )
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}: ${error}`)
      throw error
    }
  }

  async sendFeedbackRequest(
    to: string,
    token: string,
    dueAt: Date,
    revieweeName: string,
  ): Promise<void> {
    const html = this.renderTemplate('feedback-request', {
      revieweeName,
      dueAt: dueAt.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      respondUrl: `${this.webUrl}/respond/${token}`,
    })

    await this.sendEmail(
      to,
      `Feedback requested for ${revieweeName}`,
      html,
    )
  }

  async sendReminder(
    to: string,
    token: string,
    daysLeft: number,
  ): Promise<void> {
    const subject =
      daysLeft <= 1
        ? 'Urgent: Feedback due tomorrow'
        : `Reminder: Feedback due in ${daysLeft} days`

    const html = this.renderTemplate('reminder', {
      daysLeft: String(daysLeft),
      daysLeftPlural: daysLeft === 1 ? '' : 's',
      respondUrl: `${this.webUrl}/respond/${token}`,
    })

    await this.sendEmail(to, subject, html)
  }

  async sendCycleComplete(to: string, cycleName: string): Promise<void> {
    const html = this.renderTemplate('cycle-complete', {
      cycleName,
      dashboardUrl: `${this.webUrl}/dashboard`,
    })

    await this.sendEmail(
      to,
      `Feedback cycle complete — view your results`,
      html,
    )
  }

  async sendOverdueNudge(
    to: string,
    frequency: string,
    nextDueAt: Date,
  ): Promise<void> {
    const html = this.renderTemplate('overdue-nudge', {
      frequency,
      nextDueAt: nextDueAt.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      dashboardUrl: `${this.webUrl}/dashboard`,
    })

    await this.sendEmail(
      to,
      'Your feedback check-in is overdue',
      html,
    )
  }
}
