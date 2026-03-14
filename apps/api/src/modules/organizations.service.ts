import { Injectable, NotFoundException, GoneException } from '@nestjs/common'
import { eq, and, gt, sql } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { db } from '../db'
import { organization, organizationInvites, userProfiles, member } from '../db/schema'

@Injectable()
export class OrganizationsService {
  async getCurrent(organizationId: string) {
    const [org] = await db
      .select()
      .from(organization)
      .where(eq(organization.id, organizationId))

    if (!org) {
      throw new NotFoundException()
    }

    return org
  }

  async updateCurrent(organizationId: string, data: { name: string }) {
    const [updated] = await db
      .update(organization)
      .set({ name: data.name })
      .where(eq(organization.id, organizationId))
      .returning()

    if (!updated) {
      throw new NotFoundException()
    }

    return updated
  }

  async createInviteLink(
    organizationId: string,
    createdBy: string,
    options: { role: 'manager' | 'member'; maxUses: number | null; expiresInDays: number },
  ) {
    const token = randomUUID()
    const expiresAt = new Date(Date.now() + options.expiresInDays * 24 * 60 * 60 * 1000)

    const [invite] = await db
      .insert(organizationInvites)
      .values({
        organizationId,
        token,
        role: options.role,
        createdBy,
        expiresAt,
        maxUses: options.maxUses,
      })
      .returning()

    return {
      id: invite.id,
      inviteLink: `${process.env.WEB_URL}/invite/${token}`,
      token: invite.token,
      role: invite.role,
      expiresAt: invite.expiresAt,
      maxUses: invite.maxUses,
    }
  }

  async listInviteLinks(organizationId: string) {
    const invites = await db
      .select()
      .from(organizationInvites)
      .where(
        and(
          eq(organizationInvites.organizationId, organizationId),
          gt(organizationInvites.expiresAt, new Date()),
        ),
      )

    return invites.map((invite) => ({
      ...invite,
      inviteLink: `${process.env.WEB_URL}/invite/${invite.token}`,
    }))
  }

  async revokeInviteLink(inviteId: string, organizationId: string) {
    const [deleted] = await db
      .delete(organizationInvites)
      .where(
        and(
          eq(organizationInvites.id, inviteId),
          eq(organizationInvites.organizationId, organizationId),
        ),
      )
      .returning()

    if (!deleted) {
      throw new NotFoundException()
    }

    return { success: true }
  }

  async getInviteInfo(token: string) {
    const [invite] = await db
      .select({
        id: organizationInvites.id,
        organizationId: organizationInvites.organizationId,
        role: organizationInvites.role,
        expiresAt: organizationInvites.expiresAt,
        maxUses: organizationInvites.maxUses,
        useCount: organizationInvites.useCount,
        orgName: organization.name,
      })
      .from(organizationInvites)
      .innerJoin(organization, eq(organizationInvites.organizationId, organization.id))
      .where(eq(organizationInvites.token, token))

    if (!invite) {
      throw new NotFoundException()
    }

    if (invite.expiresAt < new Date()) {
      throw new GoneException('Invite link has expired')
    }

    if (invite.maxUses !== null && invite.useCount >= invite.maxUses) {
      throw new GoneException('Invite link has reached maximum uses')
    }

    return {
      organizationId: invite.organizationId,
      organizationName: invite.orgName,
      role: invite.role,
    }
  }

  async joinViaInvite(token: string, userId: string) {
    const [invite] = await db
      .select()
      .from(organizationInvites)
      .where(eq(organizationInvites.token, token))

    if (!invite) {
      throw new NotFoundException()
    }

    if (invite.expiresAt < new Date()) {
      throw new GoneException('Invite link has expired')
    }

    if (invite.maxUses !== null && invite.useCount >= invite.maxUses) {
      throw new GoneException('Invite link has reached maximum uses')
    }

    // Add to Better Auth's member table
    const memberId = randomUUID()
    await db.insert(member).values({
      id: memberId,
      organizationId: invite.organizationId,
      userId,
      role: invite.role ?? 'member',
    })

    // Create user_profiles row
    await db.insert(userProfiles).values({
      id: userId,
      organizationId: invite.organizationId,
      role: invite.role ?? 'member',
    })

    // Increment use count
    await db
      .update(organizationInvites)
      .set({ useCount: sql`${organizationInvites.useCount} + 1` })
      .where(eq(organizationInvites.id, invite.id))

    return {
      organizationId: invite.organizationId,
      role: invite.role,
    }
  }
}
