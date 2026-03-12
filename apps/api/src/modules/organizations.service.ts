import { Injectable, NotFoundException } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { organizations } from '../db/schema'

@Injectable()
export class OrganizationsService {
  async getCurrent(organizationId: string) {
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId))

    if (!org) {
      throw new NotFoundException()
    }

    return org
  }

  async updateCurrent(organizationId: string, data: { name: string }) {
    const [updated] = await db
      .update(organizations)
      .set({ name: data.name })
      .where(eq(organizations.id, organizationId))
      .returning()

    if (!updated) {
      throw new NotFoundException()
    }

    return updated
  }
}
