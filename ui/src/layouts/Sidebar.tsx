import { useState } from 'react'
import { PanelLeftOpen, PanelLeftClose } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  LayoutTemplate,
  Users,
  Package,
  Building2,
  Settings,
} from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Quotations', href: '/quotations', icon: FileText },
  { name: 'Templates', href: '/templates', icon: LayoutTemplate },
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
          aria-label="Dismiss navigation"
          className="fixed inset-0 z-20 bg-black/50"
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
          <div className="flex items-center justify-between h-[70px] px-4 border-b shrink-0">
            {collapsed ? (
              <strong
                aria-label="Quotier Labs"
                className="grid size-9 place-items-center bg-accent text-primary text-lg rounded-lg"
              >
                Q
              </strong>
            ) : (
              <strong className="text-xl">Quotier Labs</strong>
            )}
            <button
              className="ql-switch size-9"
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
              <Toggle size={18} />
            </button>
          </div>
          <nav className="space-y-1 flex-1 overflow-y-auto px-2 py-4">
            {navigation.map(({ href, name, icon: Icon }) => (
              <NavLink
                key={href}
                to={href}
                title={name}
                aria-label={name}
                onClick={() => setExpanded(false)}
              >
                <Icon size={18} strokeWidth={1.65} />
                {!collapsed && name}
              </NavLink>
            ))}
          </nav>
          <div className="px-3 pb-4">
            <ThemeToggle collapsed={collapsed} />
          </div>
        </aside>
      </div>
    </>
  )
}
