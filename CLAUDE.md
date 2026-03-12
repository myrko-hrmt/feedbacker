# FeedbackLoop SaaS — Claude Code Instructions

## Project Overview

Multi-tenant SaaS platform for collecting, analyzing, and comparing employee feedback within companies.
Supports 360°, manager→report, client→contractor, and anonymous pulse survey feedback types.

Architecture: separate **API** (NestJS) + **Frontend** (Next.js), connected via REST over HTTP.

---

## Tech Stack

### Frontend (`/apps/web`)

- **Framework**: Next.js 15 (App Router) + TypeScript strict
- **Styling**: Tailwind CSS v4 + shadcn/ui
- **Data fetching**: TanStack Query v5
- **Auth**: Neon Auth (`@neondatabase/neon-js`) — built on Better Auth
- **Charts**: Recharts

### API (`/apps/api`)

- **Framework**: NestJS + TypeScript strict
- **Database**: Neon PostgreSQL + Drizzle ORM
- **Auth**: Better Auth via `nestjs-better-auth` — validates sessions from Neon Auth
- **Email**: AWS SES (via `@aws-sdk/client-ses`) + MJML templates
- **Validation**: Zod + class-validator
- **Queue**: BullMQ (Redis) — email delivery, reminders, frequency nudges

### Infrastructure

- **Monorepo**: Turborepo + pnpm workspaces
- **DB + Auth**: Neon PostgreSQL (auth stored in `neon_auth` schema, same DB)
- **Email**: AWS SES
- **Deployment**: Vercel (web) + Railway/Fly.io (api)
- **Payments**: Stripe

---

## How Neon Auth Works in This Project

Auth lives in the database — users, sessions, organizations, and JWKS are stored in a dedicated `neon_auth` schema. Each branch gets its own isolated auth endpoint.

- Frontend uses `@neondatabase/neon-js` to handle sign-in/sign-up/org switching
- Organizations UI enabled via `organization` prop on `NeonAuthUIProvider`
- NestJS API uses `nestjs-better-auth` package to validate sessions and guard routes
- `AuthModule.forRoot({ auth })` registers a global `AuthGuard` — all routes protected by default; use `@AllowAnonymous()` for public routes like `/respond/[token]`
- Organization context flows through session — `session.user.organizationId` available in every request

---

## Monorepo Structure

```
apps/
├── web/                          # Next.js frontend
│   └── src/
│       ├── app/
│       │   ├── (auth)/           # Sign-in, sign-up pages with NeonAuthUIProvider
│       │   ├── (dashboard)/      # Protected routes
│       │   │   ├── layout.tsx
│       │   │   ├── dashboard/    # Personal user dashboard
│       │   │   ├── profile/      # User profile + feedback frequency
│       │   │   ├── cycles/       # Feedback cycles management
│       │   │   ├── compare/      # Multi-feedback comparison view
│       │   │   ├── analytics/    # Team analytics (admin/manager)
│       │   │   ├── templates/    # Question templates
│       │   │   └── settings/     # Org & billing
│       │   └── (public)/
│       │       └── respond/[token]/  # Public form — no auth required
│       ├── components/
│       │   ├── ui/               # shadcn/ui base
│       │   ├── feedback/
│       │   ├── analytics/        # RadarChart, Heatmap, TrendLine
│       │   ├── compare/          # CycleSelector, CompareOverlay, SnapshotSave
│       │   └── profile/          # FrequencyPicker, ProfileStats
│       ├── lib/
│       │   ├── auth-client.ts    # createAuthClient from @neondatabase/neon-js/auth
│       │   ├── api-client.ts     # Typed fetch wrapper → NestJS API
│       │   └── utils.ts
│       └── types/
│
├── api/                          # NestJS backend
│   └── src/
│       ├── main.ts               # bodyParser: false — required for Better Auth
│       ├── app.module.ts         # imports AuthModule.forRoot({ auth })
│       ├── auth.ts               # Better Auth instance config
│       ├── modules/
│       │   ├── organizations/    # Org management, member invites
│       │   ├── users/            # Members, roles, profile, frequency
│       │   ├── cycles/           # Feedback cycles CRUD
│       │   ├── requests/         # Feedback requests + token generation
│       │   ├── responses/        # Submit feedback (public, token-based)
│       │   ├── templates/        # Question templates + questions
│       │   ├── analytics/        # Aggregation, trends, heatmap
│       │   ├── compare/          # Multi-feedback comparison + snapshots
│       │   ├── email/            # AWS SES service + MJML templates
│       │   ├── queue/            # BullMQ: reminders, frequency nudges
│       │   └── billing/          # Stripe webhooks + plan limit guards
│       ├── db/
│       │   ├── schema.ts         # Drizzle schema (extends neon_auth schema)
│       │   ├── index.ts          # Neon client singleton
│       │   └── migrations/
│       └── common/
│           ├── guards/           # RoleGuard, BillingGuard
│           ├── decorators/       # @CurrentUser(), @OrgId(), @Roles()
│           └── pipes/            # ZodValidationPipe
│
packages/
├── types/                        # Shared TypeScript types
├── zod-schemas/                  # Shared Zod schemas (web + api)
└── config/                       # Shared ESLint, TS base config
```

---

## Auth Setup

### Frontend (`apps/web/src/lib/auth-client.ts`)

```typescript
import { createAuthClient } from '@neondatabase/neon-js/auth'

export const authClient = createAuthClient(process.env.NEXT_PUBLIC_NEON_AUTH_URL!)
```

### Frontend Provider (`apps/web/src/app/layout.tsx`)

```typescript
import { NeonAuthUIProvider } from '@neondatabase/neon-js/auth/react/ui'
import { authClient } from '@/lib/auth-client'

// Wrap root layout:
<NeonAuthUIProvider
  authClient={authClient}
  redirectTo="/dashboard"
  emailOTP
  social={{ providers: ['google', 'github'] }}
  credentials={{ forgotPassword: true }}
  organization   // enables org creation + switching UI
>
  {children}
</NeonAuthUIProvider>
```

### API Auth Instance (`apps/api/src/auth.ts`)

```typescript
import { betterAuth } from 'better-auth'
import { organization } from 'better-auth/plugins'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { db } from './db'

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg' }),
  plugins: [
    organization({
      // roles: admin, manager, employee (mapped to our app roles)
    }),
  ],
  trustedOrigins: [process.env.WEB_URL!],
})
```

### API Module (`apps/api/src/app.module.ts`)

```typescript
import { AuthModule } from '@thallesp/nestjs-better-auth'
import { auth } from './auth'

@Module({
  imports: [
    AuthModule.forRoot({ auth }), // global AuthGuard registered automatically
    // ... other modules
  ],
})
export class AppModule {}
```

### NestJS Route Usage

```typescript
import { Session, UserSession, AllowAnonymous } from '@thallesp/nestjs-better-auth'

@Controller('cycles')
export class CyclesController {
  @Get()
  findAll(@Session() session: UserSession) {
    // session.user.id, session.user.organizationId available
    return this.cyclesService.findAll(session.user.organizationId)
  }
}

// Public routes (feedback form — no auth needed)
@Controller('respond')
export class ResponsesController {
  @Get(':token')
  @AllowAnonymous()
  getForm(@Param('token') token: string) { ... }
}
```

---

## Database Schema

> ⚠️ **Critical**: Every app table MUST include `organization_id`.
> Filter by it in every query — cross-tenant access is never acceptable.

The `neon_auth` schema is managed automatically by Neon Auth — do NOT modify it.
Your app tables reference `neon_auth.users_sync` for user data.

```typescript
// apps/api/src/db/schema.ts

// neon_auth schema is auto-managed — reference only:
// neon_auth.users_sync  → id, email, name, createdAt
// neon_auth.organizations → id, name, createdAt
// neon_auth.members → userId, organizationId, role

// App-specific tables:
user_profiles             // extends neon_auth users with app-specific fields
  id (FK → neon_auth.users_sync.id), organization_id,
  role,                   // 'admin' | 'manager' | 'employee'
  manager_id,             // self-ref FK
  feedback_frequency,     // 'weekly' | 'monthly' | 'quarterly' | 'custom'
  feedback_frequency_days,
  next_feedback_due_at,
  created_at

feedback_cycles
  id, organization_id, name,
  type,                   // '360' | 'manager_report' | 'client_contractor' | 'pulse'
  starts_at, ends_at,
  status,                 // 'draft' | 'active' | 'closed'
  template_id, created_by, created_at

feedback_requests
  id, organization_id, cycle_id,
  reviewee_id, reviewer_id (nullable),
  token,                  // unique UUID for /respond/[token]
  feedback_type, is_anonymous,
  status,                 // 'pending' | 'completed' | 'expired'
  due_at, completed_at

feedback_responses
  id, organization_id, request_id,
  reviewer_id (nullable), // NULL if anonymous — never populate for pulse
  submitted_at

question_responses
  id, response_id, question_id,
  rating, text_answer, choice_answer (jsonb)

templates
  id, organization_id, name, category, is_global, created_by, created_at

questions
  id, template_id, text, type, options (jsonb), dimension, order, is_required

comparison_snapshots
  id, organization_id, user_id,
  name, selected_cycle_ids (jsonb), config (jsonb), created_at
```

---

## Access Control

`nestjs-better-auth` registers a global `AuthGuard` — all routes protected by default.

| Role       | Access                                                       |
| ---------- | ------------------------------------------------------------ |
| `admin`    | Full org data, billing, all analytics                        |
| `manager`  | Own team feedback + aggregated team analytics                |
| `employee` | Own received feedback only (aggregated, never raw anonymous) |
| `reviewer` | Only `/respond/[token]` via `@AllowAnonymous()`              |

Apply `@Roles('admin', 'manager')` decorator + `RoleGuard` for role-specific routes.

### Anonymity Rules — strictly enforced

- `pulse` and anonymous `360°`: `reviewer_id = NULL` in DB always, no exceptions
- Minimum **3 responses** before showing aggregated data — return `MIN_RESPONSES_NOT_MET`
- Even `admin` cannot retrieve anonymous reviewer identity
- Token: single-use UUID, expires after `due_at` or first successful submit

---

## Multi-Feedback Comparison

User selects **2–5 completed cycles** and compares dynamics across dimensions.

```typescript
// GET /analytics/compare?cycleIds=id1,id2,id3&userId=X
// Response:
{
  cycles: [{ id, name, period: { from, to } }],
  dimensions: ['communication', 'quality', 'initiative', 'leadership'],
  data: {
    [cycleId]: {
      [dimension]: { avg: 4.2, count: 8, trend: 'up' | 'down' | 'stable' }
    }
  },
  minResponsesMet: boolean
}
```

Visualization modes: **Radar** (overlay), **Grouped Bar**, **Trend Line**.
User can save as named `comparison_snapshot`.

---

## User Profile & Feedback Frequency

```typescript
// Daily BullMQ job: find users where next_feedback_due_at <= today
// → queue SES nudge email + optionally create draft pulse cycle
async updateFrequency(userId: string, frequency: FrequencyType, customDays?: number) {
  const days = { weekly: 7, monthly: 30, quarterly: 90, custom: customDays }[frequency]
  const nextDue = addDays(new Date(), days)
  await db.update(userProfiles).set({ feedbackFrequency: frequency, nextFeedbackDueAt: nextDue })
}
```

---

## Email via AWS SES

```typescript
// All emails dispatched via BullMQ queue — never synchronously in request lifecycle
@Injectable()
export class EmailService {
  private ses = new SESClient({ region: process.env.AWS_REGION })

  async queueFeedbackRequest(to: string, token: string, dueAt: Date, revieweeName: string) {}
  async queueReminder(to: string, token: string, daysLeft: number) {}
  async queueFeedbackReceived(to: string, cycleId: string) {}
  async queueFrequencyNudge(to: string, frequency: string, nextDueAt: Date) {}
}
```

Templates: MJML → compiled to HTML at build time.

---

## NestJS Module Convention

```
cycles/
├── cycles.module.ts
├── cycles.controller.ts
├── cycles.service.ts
├── cycles.repository.ts   # all Drizzle queries, separated from service
└── dto/
    ├── create-cycle.dto.ts
    └── update-cycle.dto.ts
```

### Multi-tenant query enforcement

```typescript
// Every repository method — organization_id ALWAYS first
.where(and(
  eq(table.organizationId, orgId),  // always first
  eq(table.id, resourceId)
))
// Not found → NotFoundException (never ForbiddenException — don't reveal existence)
```

---

## Environment Variables

```bash
# apps/api
DATABASE_URL=                   # Neon pooled connection string
NEON_AUTH_URL=                  # https://ep-<branch>.neonauth.<region>.aws.neon.tech/neondb/auth
AWS_REGION=eu-central-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_SES_FROM_EMAIL=noreply@yourdomain.com
REDIS_URL=redis://localhost:6379
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
WEB_URL=http://localhost:3000
PORT=3001

# apps/web
NEXT_PUBLIC_NEON_AUTH_URL=      # same as NEON_AUTH_URL above
NEXT_PUBLIC_API_URL=http://localhost:3001
```

---

## Code Conventions

- **TypeScript strict** everywhere — `noImplicitAny: true`, `strictNullChecks: true`
- Zod schemas from `packages/zod-schemas` — single source of truth for validation in both apps
- Types inferred from Drizzle: `typeof schema.userProfiles.$inferSelect`
- No `any` — use `unknown` + type guards or Zod `.parse()`
- Functions/methods max 40 lines — decompose into smaller units
- Server Components by default in Next.js; `'use client'` only for interactive UI
- TanStack Query for all HTTP calls in frontend — never raw fetch in components

---

## Plan Limits (enforced in `BillingGuard`)

| Plan                | Users     | Cycles/month | Templates       | Snapshots |
| ------------------- | --------- | ------------ | --------------- | --------- |
| Free                | 5         | 1            | 3               | 3         |
| Starter ($29/mo)    | 25        | 5            | 10              | 20        |
| Growth ($79/mo)     | 100       | unlimited    | unlimited       | unlimited |
| Enterprise (custom) | unlimited | unlimited    | unlimited + SSO | unlimited |
