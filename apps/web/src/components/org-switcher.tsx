'use client'

import { Building2, ChevronsUpDown, Check } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'

interface Organization {
  id: string
  name: string
  slug: string | null
}

export function OrgSwitcher({
  organizations,
  activeOrgId,
  onSwitch,
}: {
  organizations: Organization[]
  activeOrgId: string | null
  onSwitch: (orgId: string) => void
}) {
  const activeOrg = organizations.find((o) => o.id === activeOrgId)

  if (organizations.length <= 1) {
    // Single org — just show the name, no dropdown
    return (
      <div className="flex items-center gap-2 px-4 py-2">
        <Building2 className="size-4 text-muted-foreground" />
        <span className="truncate text-sm font-medium">
          {activeOrg?.name ?? 'Organization'}
        </span>
      </div>
    )
  }

  return (
    <div className="px-2 py-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" className="w-full justify-between px-2">
              <span className="flex items-center gap-2 truncate">
                <Building2 className="size-4 shrink-0" />
                <span className="truncate text-sm">
                  {activeOrg?.name ?? 'Select org'}
                </span>
              </span>
              <ChevronsUpDown className="ml-1 size-4 shrink-0 text-muted-foreground" />
            </Button>
          }
        />
        <DropdownMenuContent align="start" sideOffset={4}>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Organizations</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {organizations.map((org) => (
              <DropdownMenuItem
                key={org.id}
                onClick={() => {
                  if (org.id !== activeOrgId) onSwitch(org.id)
                }}
              >
                <Building2 className="size-4" />
                <span className="flex-1 truncate">{org.name}</span>
                {org.id === activeOrgId && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
