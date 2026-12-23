import { useLayoutEffect, createContext, useContext, useEffect, useState } from 'react'
import {
  GetPreferences,
  SetTheme,
} from '../../bindings/quotierlabs/internal/transport/wails/apphandler'

type Theme = 'dark' | 'light' | 'system'

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const initialState: ThemeProviderState = {
  theme: 'system',
  setTheme: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'quotierlabs-ui-theme',
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(storageKey) as Theme) || defaultTheme,
  )

  useEffect(() => {
    GetPreferences()
      .then((preferences) => {
        if (preferences?.theme) {
          setTheme(preferences.theme as Theme)
          localStorage.setItem(storageKey, preferences.theme)
        }
      })
      .catch(() => {
        // The local cache keeps first paint stable if native preferences are unavailable.
      })
  }, [storageKey])

  useLayoutEffect(() => {
    const root = window.document.documentElement

    root.classList.remove('light', 'dark')

    if (theme === 'system') {
      const media = matchMedia('(prefers-color-scheme: dark)')
      const sync = () => {
        root.classList.toggle('dark', media.matches)
        root.classList.toggle('light', !media.matches)
      }
      sync()
      media.addEventListener('change', sync)
      return () => media.removeEventListener('change', sync)
    }

    root.classList.add(theme)
  }, [theme])

  const value = {
    theme,
    setTheme: (theme: Theme) => {
      localStorage.setItem(storageKey, theme)
      setTheme(theme)
      SetTheme(theme).catch(console.error)
    },
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined) throw new Error('useTheme must be used within a ThemeProvider')

  return context
}
