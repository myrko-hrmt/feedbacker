'use client'

import { useState, useEffect, useCallback } from 'react'
import { authClient } from '@/lib/auth-client'

interface Organization {
  id: string
  name: string
  slug: string | null
  logo: string | null
  createdAt: Date
}

interface UseActiveOrgResult {
  isReady: boolean
  activeOrgId: string | null
  organizations: Organization[]
  needsOnboarding: boolean
  switchOrg: (orgId: string) => Promise<void>
}

export function useActiveOrg(): UseActiveOrgResult {
  const [isReady, setIsReady] = useState(false)
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null)
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [needsOnboarding, setNeedsOnboarding] = useState(false)

  useEffect(() => {
    async function resolve() {
      try {
        const session = await authClient.getSession()
        if (!session.data?.user) return // not authenticated

        // If session already has an active org, use it
        if (session.data.session.activeOrganizationId) {
          setActiveOrgId(session.data.session.activeOrganizationId)

          // Also fetch org list for the switcher
          const orgs = await authClient.organization.list()
          if (orgs.data) setOrganizations(orgs.data as Organization[])

          setIsReady(true)
          return
        }

        // No active org — check if user belongs to any
        const orgs = await authClient.organization.list()
        if (orgs.data) setOrganizations(orgs.data as Organization[])

        if (orgs.data && orgs.data.length > 0) {
          // Auto-set first org
          await authClient.organization.setActive({
            organizationId: orgs.data[0].id,
          })
          setActiveOrgId(orgs.data[0].id)
          setIsReady(true)
          return
        }

        // No orgs at all — needs onboarding
        setNeedsOnboarding(true)
        setIsReady(true)
      } catch {
        // Auth error — caller should handle redirect
        setIsReady(true)
      }
    }
    resolve()
  }, [])

  const switchOrg = useCallback(async (orgId: string) => {
    await authClient.organization.setActive({ organizationId: orgId })
    // Full reload to reset all state with new org context
    window.location.reload()
  }, [])

  return { isReady, activeOrgId, organizations, needsOnboarding, switchOrg }
}
