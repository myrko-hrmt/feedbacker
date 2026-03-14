import { betterAuth } from 'better-auth'
import { organization, bearer } from 'better-auth/plugins'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { db } from './db'

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg' }),
  emailAndPassword: { enabled: true },
  plugins: [organization(), bearer()],
  trustedOrigins: [process.env.WEB_URL!],
})
