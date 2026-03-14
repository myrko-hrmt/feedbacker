import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AuthModule } from '@thallesp/nestjs-better-auth'
import { auth } from './auth'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { EmailModule } from './modules/email/email.module'
import { EmailService } from './modules/email.service'
import { QueueModule } from './modules/queue/queue.module'
import { QueueService } from './modules/queue.service'
import { OrganizationsModule } from './modules/organizations/organizations.module'
import { OrganizationsController } from './modules/organizations.controller'
import { OrganizationsService } from './modules/organizations.service'
import { UsersModule } from './modules/users/users.module'
import { UsersController } from './modules/users.controller'
import { UsersService } from './modules/users.service'
import { CyclesModule } from './modules/cycles/cycles.module'
import { CyclesController } from './modules/cycles.controller'
import { CyclesService } from './modules/cycles.service'
import { RequestsModule } from './modules/requests/requests.module'
import { RequestsController } from './modules/requests.controller'
import { RequestsService } from './modules/requests.service'
import { ResponsesModule } from './modules/responses/responses.module'
import { ResponsesController } from './modules/responses.controller'
import { ResponsesService } from './modules/responses.service'
import { TemplatesModule } from './modules/templates/templates.module'
import { TemplatesController } from './modules/templates.controller'
import { TemplatesService } from './modules/templates.service'
import { AnalyticsModule } from './modules/analytics/analytics.module'
import { AnalyticsController } from './modules/analytics.controller'
import { AnalyticsService } from './modules/analytics.service'
import { CompareModule } from './modules/compare/compare.module'
import { CompareController } from './modules/compare.controller'
import { CompareService } from './modules/compare.service'
import { BillingModule } from './modules/billing/billing.module'
import { BillingController } from './modules/billing.controller'
import { BillingService } from './modules/billing.service'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule.forRoot({
      auth,
      disableTrustedOriginsCors: true,
    }),
    EmailModule,
    QueueModule,
    OrganizationsModule,
    UsersModule,
    CyclesModule,
    RequestsModule,
    ResponsesModule,
    TemplatesModule,
    AnalyticsModule,
    CompareModule,
    BillingModule,
  ],
  controllers: [
    AppController,
    OrganizationsController,
    UsersController,
    CyclesController,
    RequestsController,
    ResponsesController,
    TemplatesController,
    AnalyticsController,
    CompareController,
    BillingController,
  ],
  providers: [
    AppService,
    EmailService,
    QueueService,
    BillingService,
    OrganizationsService,
    UsersService,
    CyclesService,
    RequestsService,
    ResponsesService,
    TemplatesService,
    AnalyticsService,
    CompareService,
  ],
})
export class AppModule {}
