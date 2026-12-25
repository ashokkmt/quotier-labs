import { useState } from 'react'
import {
  Building2,
  ChartColumn,
  FileText,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { ThemeToggle } from '@/components/ThemeToggle'

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Quotations', href: '/quotations', icon: FileText },
  { name: 'Analytics', href: '/analytics', icon: ChartColumn },
  { name: 'Customers', href: '/customers', icon: Users },
  { name: 'Products', href: '/products', icon: Package },
  { name: 'Company', href: '/company', icon: Building2 },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar({ collapsed: narrow = false }) {
  const [compact, setCompact] = useState(() => localStorage.getItem('ql-compact') === 'true')
  const [expanded, setExpanded] = useState(false)
  const collapsed = narrow ? !expanded : compact
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose
  return (
    <>
      {narrow && expanded && (
        <button
          type="button"
          aria-label="Dismiss navigation"
          className="fixed inset-0 z-20 bg-[#0a0b0d]/60 transition-opacity duration-200 ease-out"
          onClick={() => setExpanded(false)}
        />
      )}
      <div style={{ width: narrow ? 64 : undefined }} className="shrink-0">
        <aside
          className={
            'ql-side ' +
            (collapsed ? 'compact ' : '') +
            (narrow ? 'fixed inset-y-0 left-0 z-30' : '')
          }
          onKeyDown={(e) => {
            if (e.key === 'Escape') setExpanded(false)
          }}
        >
          <div className="flex h-[70px] shrink-0 items-center justify-between gap-2 border-b border-[var(--sidebar-border)] px-4">
            {collapsed ? (
              <strong
                aria-label="Quotier Labs"
                className="ql-icon-tile ql-icon-tile-md text-lg font-bold"
              >
                Q
              </strong>
            ) : (
              <strong className="whitespace-nowrap text-[20px] font-bold tracking-[-0.4px] text-foreground">
                Quotier Labs
              </strong>
            )}
            <button
              type="button"
              className="ql-switch size-9 shrink-0"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              onClick={() => {
                if (narrow) setExpanded(!expanded)
                else {
                  localStorage.setItem('ql-compact', String(!compact))
                  setCompact(!compact)
                }
              }}
            >
              <Toggle size={18} strokeWidth={1.75} />
            </button>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4" aria-label="Main navigation">
            {navigation.map(({ href, name, icon: Icon }) => (
              <NavLink
                key={href}
                to={href}
                end={href === '/'}
                title={name}
                aria-label={name}
                onClick={() => setExpanded(false)}
              >
                <Icon size={20} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">{name}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="px-2.5 pb-4">
            <ThemeToggle collapsed={collapsed} />
          </div>
        </aside>
      </div>
    </>
  )
}
