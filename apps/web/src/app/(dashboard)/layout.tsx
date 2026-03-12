'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { authClient } from '@/lib/auth-client'
import { get } from '@/lib/api-client'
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
}

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'manager', 'member'] as UserRole[] },
  { href: '/dashboard/cycles', label: 'Cycles', icon: RefreshCcw, roles: ['admin', 'manager'] as UserRole[] },
  { href: '/dashboard/templates', label: 'Templates', icon: FileText, roles: ['admin'] as UserRole[] },
  { href: '/dashboard/compare', label: 'Compare', icon: GitCompareArrows, roles: ['admin', 'manager', 'member'] as UserRole[] },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3, roles: ['admin', 'manager'] as UserRole[] },
  { href: '/dashboard/users', label: 'Users', icon: Users, roles: ['admin'] as UserRole[] },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings, roles: ['admin'] as UserRole[] },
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
  onSignOut,
  onLinkClick,
}: {
  user: UserProfile | null
  loading: boolean
  pathname: string
  onSignOut: () => void
  onLinkClick?: () => void
}) {
  const visibleItems = navItems.filter(
    (item) => !user || item.roles.includes(user.role)
  )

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

      <Separator />

      <nav className="flex-1 space-y-1 p-2">
        {visibleItems.map((item) => {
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
              {item.label}
            </Link>
          )
        })}
      </nav>

      <Separator />

      <div className="p-2">
        <button
          onClick={onSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" />
          Sign out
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

  useEffect(() => {
    async function loadUser() {
      try {
        const session = await authClient.getSession()
        if (!session.data?.user) {
          router.replace('/sign-in')
          return
        }
        const profile = await get<UserProfile>('/api/users/me')
        setUser(profile)
      } catch {
        router.replace('/sign-in')
      } finally {
        setLoading(false)
      }
    }
    loadUser()
  }, [router])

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
