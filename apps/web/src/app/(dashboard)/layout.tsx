'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { authClient } from '@/lib/auth-client'
import { get } from '@/lib/api-client'
import { useActiveOrg } from '@/hooks/use-active-org'
import { useI18n } from '@/lib/i18n'
import { OrgSwitcher } from '@/components/org-switcher'
import { LanguageSwitcher } from '@/components/language-switcher'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  LayoutDashboard,
  RefreshCcw,
  FileText,
  GitCompareArrows,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Menu,
} from 'lucide-react'

type UserRole = 'admin' | 'manager' | 'member'

interface UserProfile {
  id: string
  name: string
  email: string
  role: UserRole
  needsOrganization?: boolean
}

const navItems = [
  { href: '/dashboard', labelKey: 'nav.dashboard' as const, icon: LayoutDashboard, roles: ['admin', 'manager', 'member'] as UserRole[] },
  { href: '/cycles', labelKey: 'nav.cycles' as const, icon: RefreshCcw, roles: ['admin', 'manager'] as UserRole[] },
  { href: '/templates', labelKey: 'nav.templates' as const, icon: FileText, roles: ['admin'] as UserRole[] },
  { href: '/compare', labelKey: 'nav.compare' as const, icon: GitCompareArrows, roles: ['admin', 'manager', 'member'] as UserRole[] },
  { href: '/analytics', labelKey: 'nav.analytics' as const, icon: BarChart3, roles: ['admin', 'manager'] as UserRole[] },
  { href: '/users', labelKey: 'nav.users' as const, icon: Users, roles: ['admin'] as UserRole[] },
  { href: '/settings', labelKey: 'nav.settings' as const, icon: Settings, roles: ['admin'] as UserRole[] },
]

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function SidebarContent({
  user,
  loading,
  pathname,
  organizations,
  activeOrgId,
  onSwitchOrg,
  onSignOut,
  onLinkClick,
}: {
  user: UserProfile | null
  loading: boolean
  pathname: string
  organizations: { id: string; name: string; slug: string | null }[]
  activeOrgId: string | null
  onSwitchOrg: (orgId: string) => void
  onSignOut: () => void
  onLinkClick?: () => void
}) {
  const { t } = useI18n()

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 p-4">
        {loading ? (
          <>
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </>
        ) : user ? (
          <>
            <Avatar>
              <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          </>
        ) : null}
      </div>

      <OrgSwitcher
        organizations={organizations}
        activeOrgId={activeOrgId}
        onSwitch={onSwitchOrg}
      />

      <Separator />

      <nav className="flex-1 space-y-1 p-2">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onLinkClick}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <item.icon className="size-4" />
              {t(item.labelKey)}
            </Link>
          )
        })}
      </nav>

      <Separator />

      <div className="space-y-1 p-2">
        <LanguageSwitcher />
        <button
          onClick={onSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" />
          {t('nav.signOut')}
        </button>
      </div>
    </div>
  )
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { isReady, activeOrgId, organizations, needsOnboarding, switchOrg } = useActiveOrg()

  useEffect(() => {
    if (!isReady) return

    if (needsOnboarding) {
      router.replace('/onboarding')
      return
    }

    if (!activeOrgId) {
      router.replace('/sign-in')
      return
    }

    async function loadProfile() {
      try {
        const profile = await get<UserProfile>('/api/users/me')
        if (profile.needsOrganization) {
          router.replace('/onboarding')
          return
        }
        setUser(profile)
      } catch {
        router.replace('/sign-in')
      } finally {
        setLoading(false)
      }
    }
    loadProfile()
  }, [isReady, activeOrgId, needsOnboarding, router])

  async function handleSignOut() {
    await authClient.signOut()
    router.replace('/sign-in')
  }

  return (
    <div className="flex h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r bg-background md:flex md:flex-col">
        <SidebarContent
          user={user}
          loading={loading}
          pathname={pathname}
          organizations={organizations}
          activeOrgId={activeOrgId}
          onSwitchOrg={switchOrg}
          onSignOut={handleSignOut}
        />
      </aside>

      {/* Mobile header + sheet */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-12 items-center gap-2 border-b px-4 md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={<Button variant="ghost" size="icon-sm" />}
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" showCloseButton={false} className="w-60 p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarContent
                user={user}
                loading={loading}
                pathname={pathname}
                organizations={organizations}
                activeOrgId={activeOrgId}
                onSwitchOrg={switchOrg}
                onSignOut={handleSignOut}
                onLinkClick={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <span className="text-sm font-semibold">FeedbackLoop</span>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  )
}
