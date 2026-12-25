import { useState, useEffect } from 'react'
import { Building2, ChevronRight, Monitor, Moon, Palette, Sun } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/hooks/use-theme'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  GetAppInfo,
  GetPreferences,
  SetDensity,
} from '../../../bindings/quotierlabs/internal/transport/wails/apphandler'
import type * as wails from '../../../bindings/quotierlabs/internal/transport/wails/models'
import { BackupSettings } from './BackupSettings'
import { UpdateSettings } from './UpdateSettings'
import { DiagnosticsSettings } from './DiagnosticsSettings'

export function SettingsPage() {
  const [appInfo, setAppInfo] = useState<wails.AppInfo | null>(null)
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const [density, setDensityState] = useState(
    () => localStorage.getItem('quotierlabs-density') || 'default',
  )
  const updateDensity = (value: string) => {
    setDensityState(value)
    localStorage.setItem('quotierlabs-density', value)
    document.documentElement.dataset.density = value
    SetDensity(value).catch(console.error)
  }

  useEffect(() => {
    GetAppInfo().then(setAppInfo).catch(console.error)
    GetPreferences()
      .then((preferences) => {
        updateDensity(preferences.density)
      })
      .catch(console.error)
  }, [])

  return (
    <div className="ql-workspace-stack ql-settings mx-auto w-full max-w-[800px] !gap-[20px] pb-10">
      <header className="pb-[8px]">
        <h1 className="text-[26px] font-bold leading-[34px] tracking-[-0.5px] text-foreground">
          Settings
        </h1>
        <p className="mt-[6px] text-[14px] leading-[22px] text-muted-foreground">
          Manage application preferences, backups, and data.
        </p>
      </header>

      <section
        className="!mt-0 rounded-[12px] border border-border bg-[var(--surface-card)]"
        aria-labelledby="appearance-heading"
      >
        <div className="flex gap-3 border-b border-[var(--divider)] px-[24px] py-[20px]">
          <span className="ql-icon-tile size-[38px] rounded-[8px]" aria-hidden="true">
            <Palette className="h-[19px] w-[19px]" />
          </span>
          <div>
            <h2 id="appearance-heading" className="font-semibold text-foreground">
              Appearance
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Choose how the application feels on this device.
            </p>
          </div>
        </div>
        <div className="divide-y divide-[var(--divider)] px-[24px]">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">Theme</p>
              <p className="text-xs text-muted-foreground">
                Light, dark, or follow the operating system.
              </p>
            </div>
            <Select value={theme} onValueChange={(v) => setTheme(v as typeof theme)}>
              <SelectTrigger
                aria-label="Theme"
                className="h-[36px] min-w-[152px] gap-2 rounded-[8px] border-[var(--control-border)] bg-[var(--field)] text-[13px] font-semibold"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {theme === 'light' ? (
                    <Sun className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  ) : theme === 'dark' ? (
                    <Moon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  ) : (
                    <Monitor className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">Interface density</p>
              <p className="text-xs text-muted-foreground">
                Adjust spacing without changing document layout.
              </p>
            </div>
            <Select value={density} onValueChange={updateDensity}>
              <SelectTrigger
                aria-label="Interface density"
                className="h-[36px] min-w-[152px] rounded-[8px] border-[var(--control-border)] bg-[var(--field)] text-[13px] font-semibold"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="compact">Compact</SelectItem>
                <SelectItem value="default">Default</SelectItem>
                <SelectItem value="comfortable">Comfortable</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section className="!mt-0 flex flex-col gap-4 rounded-[12px] border border-border bg-[var(--surface-card)] px-[24px] py-[20px] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="ql-icon-tile size-[38px] rounded-[8px]" aria-hidden="true">
            <Building2 className="h-[19px] w-[19px]" />
          </span>
          <div>
            <h2 className="font-semibold text-foreground">Company profile</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Update the company details printed on your quotations.
            </p>
          </div>
        </div>
        <Button
          className="h-[36px] min-h-[36px] shrink-0 rounded-[8px] px-[12px] text-[13px] font-semibold"
          variant="outline"
          onClick={() => navigate('/company')}
        >
          Open company profile
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </section>

      <BackupSettings />
      <UpdateSettings appInfo={appInfo} />
      <DiagnosticsSettings channel={appInfo?.channel} />
    </div>
  )
}
