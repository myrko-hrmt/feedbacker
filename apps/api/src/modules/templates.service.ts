import { Injectable, NotFoundException } from '@nestjs/common'
import { eq, and, or } from 'drizzle-orm'
import { db } from '../db'
import { templates, questions } from '../db/schema'

@Injectable()
export class TemplatesService {
  async findAll(organizationId: string) {
    const rows = await db
      .select()
      .from(templates)
      .where(
        or(
          eq(templates.isGlobal, true),
          eq(templates.organizationId, organizationId),
        ),
      )

    return rows
  }

  async create(
    organizationId: string,
    createdBy: string,
    data: {
      name: string
      category: 'performance' | 'leadership' | 'peer' | 'onboarding' | 'custom'
      questions?: Array<{
        text: string
        type: 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'
        dimension: string
        order: number
        isRequired?: boolean
        options?: unknown
      }>
    },
  ) {
    const [template] = await db
      .insert(templates)
      .values({
        organizationId,
        name: data.name,
        category: data.category,
        isGlobal: false,
        createdBy,
      })
      .returning()

    if (data.questions && data.questions.length > 0) {
      await db.insert(questions).values(
        data.questions.map((q) => ({
          templateId: template.id,
          text: q.text,
          type: q.type,
          dimension: q.dimension as any,
          order: q.order,
          isRequired: q.isRequired ?? true,
          options: q.options ?? null,
        })),
      )
    }

    const templateQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.templateId, template.id))

    return { ...template, questions: templateQuestions }
  }

  async findOne(id: string, organizationId: string) {
    const [template] = await db
      .select()
      .from(templates)
      .where(
        and(
          eq(templates.id, id),
          or(
            eq(templates.isGlobal, true),
            eq(templates.organizationId, organizationId),
          ),
        ),
      )

    if (!template) {
      throw new NotFoundException()
    }

    const templateQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.templateId, template.id))

    return { ...template, questions: templateQuestions }
  }

  async update(
    id: string,
    organizationId: string,
    data: {
      name?: string
      category?: 'performance' | 'leadership' | 'peer' | 'onboarding' | 'custom'
      questions?: Array<{
        text: string
        type: 'rating' | 'text' | 'single_choice' | 'multi_choice' | 'scale'
        dimension: string
        order: number
        isRequired?: boolean
        options?: unknown
      }>
    },
  ) {
    // Only org-scoped templates can be edited (not globals)
    const [template] = await db
      .select()
      .from(templates)
      .where(
        and(
          eq(templates.id, id),
          eq(templates.organizationId, organizationId),
          eq(templates.isGlobal, false),
        ),
      )

    if (!template) {
      throw new NotFoundException()
    }

    const updateData: Record<string, unknown> = {}
    if (data.name !== undefined) updateData.name = data.name
    if (data.category !== undefined) updateData.category = data.category

    if (Object.keys(updateData).length > 0) {
      await db
        .update(templates)
        .set(updateData)
        .where(eq(templates.id, id))
    }

    // Replace questions if provided
    if (data.questions !== undefined) {
      await db.delete(questions).where(eq(questions.templateId, id))

      if (data.questions.length > 0) {
        await db.insert(questions).values(
          data.questions.map((q) => ({
            templateId: id,
            text: q.text,
            type: q.type,
            dimension: q.dimension as any,
            order: q.order,
            isRequired: q.isRequired ?? true,
            options: q.options ?? null,
          })),
        )
      }
    }

    // Return updated template with questions
    const [updated] = await db
      .select()
      .from(templates)
      .where(eq(templates.id, id))

    const updatedQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.templateId, id))

    return { ...updated, questions: updatedQuestions }
  }

  async clone(id: string, organizationId: string, createdBy: string) {
    // Find the source template (can be global or org-scoped)
    const [source] = await db
      .select()
      .from(templates)
      .where(
        and(
          eq(templates.id, id),
          or(
            eq(templates.isGlobal, true),
            eq(templates.organizationId, organizationId),
          ),
        ),
      )

    if (!source) {
      throw new NotFoundException()
    }

    // Create the cloned template
    const [cloned] = await db
      .insert(templates)
      .values({
        organizationId,
        name: `${source.name} (Copy)`,
        category: source.category,
        isGlobal: false,
        createdBy,
      })
      .returning()

    // Copy all questions from source template
    const sourceQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.templateId, source.id))

    if (sourceQuestions.length > 0) {
      await db.insert(questions).values(
        sourceQuestions.map((q) => ({
          templateId: cloned.id,
          text: q.text,
          type: q.type,
          dimension: q.dimension,
          order: q.order,
          isRequired: q.isRequired,
          options: q.options,
        })),
      )
    }

    const clonedQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.templateId, cloned.id))

    return { ...cloned, questions: clonedQuestions }
  }

  async remove(id: string, organizationId: string) {
    // Only org-scoped templates can be deleted (not globals)
    const [template] = await db
      .select()
      .from(templates)
      .where(
        and(
          eq(templates.id, id),
          eq(templates.organizationId, organizationId),
          eq(templates.isGlobal, false),
        ),
      )

    if (!template) {
      throw new NotFoundException()
    }

    // Delete questions first, then template
    await db.delete(questions).where(eq(questions.templateId, id))
    await db.delete(templates).where(eq(templates.id, id))

    return { success: true }
  }
}
