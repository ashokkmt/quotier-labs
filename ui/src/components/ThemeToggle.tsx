import { Moon, Sun } from 'lucide-react'
import { flushSync } from 'react-dom'
import { useTheme } from '@/hooks/use-theme'

export function ThemeToggle({ collapsed = true }) {
  const { setTheme } = useTheme()
  return (
    <button
      type="button"
      className="ql-switch h-10 w-full gap-2 whitespace-nowrap px-2 text-[13px] font-medium"
      aria-label="Toggle theme"
      title="Toggle theme"
      onClick={(e) => {
        const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark'
        if (
          !document.startViewTransition ||
          matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          setTheme(next)
          return
        }
        const rect = e.currentTarget.getBoundingClientRect()
        document.documentElement.style.setProperty(
          '--reveal',
          rect.left + rect.width / 2 + 'px ' + (rect.top + rect.height / 2) + 'px',
        )
        document.startViewTransition(() => flushSync(() => setTheme(next)))
      }}
    >
      <Sun size={18} strokeWidth={1.75} className="hidden shrink-0 dark:block" aria-hidden="true" />
      <Moon size={18} strokeWidth={1.75} className="shrink-0 dark:hidden" aria-hidden="true" />
      {!collapsed && (
        <>
          <span className="dark:hidden">Switch to dark mode</span>
          <span className="hidden dark:inline">Switch to light mode</span>
        </>
      )}
    </button>
  )
}
