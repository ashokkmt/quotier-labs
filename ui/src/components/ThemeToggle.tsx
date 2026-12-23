import { Moon, Sun } from 'lucide-react'
import { flushSync } from 'react-dom'
import { useTheme } from '@/hooks/use-theme'
export function ThemeToggle({ collapsed = true }) {
  const { setTheme } = useTheme()
  return (
    <button
      type="button"
      className="ql-switch w-full h-10 gap-2"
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
      <Sun size={18} className="hidden dark:block" />
      <Moon size={18} className="dark:hidden" />
      {!collapsed && (
        <>
          <span className="dark:hidden">Switch to dark mode</span>
          <span className="hidden dark:inline">Switch to light mode</span>
        </>
      )}
    </button>
  )
}
