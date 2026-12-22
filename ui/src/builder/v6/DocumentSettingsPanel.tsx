import { useState } from 'react'
import type { JSONContent } from '@tiptap/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { HeaderFooterEditor } from './HeaderFooterEditor'
import type { V6Settings, V6StoryKey } from './model'
import { BoundedNumberInput } from './BoundedNumberInput'

export function DocumentSettingsPanel({
  open,
  settings: initial,
  stories: initialStories,
  pageCount,
  pageMapFailed,
  onOpenChange,
  onApply,
  tab,
  onTabChange,
}: {
  open: boolean
  settings: V6Settings
  stories: Record<V6StoryKey, JSONContent>
  pageCount: number
  pageMapFailed: boolean
  onOpenChange: (open: boolean) => void
  onApply: (settings: V6Settings, stories: Record<V6StoryKey, JSONContent>) => void
  tab: 'document' | 'stories'
  onTabChange: (tab: 'document' | 'stories') => void
}) {
  const [settings, onSettingsChange] = useState(initial)
  const [stories, setStories] = useState(initialStories)
  const [area, setArea] = useState('Default header')
  const landscape = settings.orientation === 'landscape'
  const mm = (n: number) => n / 283.465
  const m = settings.margins
  const width = landscape ? 297 : 210,
    height = landscape ? 210 : 297
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="ql-setup w-[calc(100vw-2rem)] max-w-[764px] p-5 sm:px-7 sm:rounded-2xl gap-5"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById('v6-document-settings-trigger')?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-2xl">Page setup</DialogTitle>
          <DialogDescription>Set the page layout and what repeats on each page.</DialogDescription>
        </DialogHeader>
        <div
          className="grid grid-cols-2 rounded-lg bg-muted p-1"
          role="tablist"
          aria-label="Document settings sections"
        >
          <Button
            type="button"
            size="sm"
            variant={tab === 'document' ? 'secondary' : 'ghost'}
            role="tab"
            aria-selected={tab === 'document'}
            onClick={() => onTabChange('document')}
          >
            Document
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === 'stories' ? 'secondary' : 'ghost'}
            role="tab"
            aria-selected={tab === 'stories'}
            onClick={() => onTabChange('stories')}
          >
            Headers &amp; footers
          </Button>
        </div>
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_264px]">
          {tab === 'document' ? (
            <div className="grid gap-4" role="tabpanel">
              <label className="grid gap-2 text-sm">
                Page format
                <Input value="A4" readOnly aria-readonly="true" />
              </label>
              <fieldset className="grid gap-2">
                <legend className="text-sm font-medium">Orientation</legend>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    aria-pressed={!landscape}
                    variant={settings.orientation === 'portrait' ? 'secondary' : 'outline'}
                    onClick={() => onSettingsChange({ ...settings, orientation: 'portrait' })}
                  >
                    Portrait
                  </Button>
                  <Button
                    type="button"
                    aria-pressed={landscape}
                    variant={settings.orientation === 'landscape' ? 'secondary' : 'outline'}
                    onClick={() => onSettingsChange({ ...settings, orientation: 'landscape' })}
                  >
                    Landscape
                  </Button>
                </div>
              </fieldset>
              <fieldset className="grid grid-cols-2 gap-3">
                <legend className="col-span-2 text-sm font-medium">Margins (mm)</legend>
                {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                  <label key={side} className="grid gap-1 text-xs capitalize">
                    {side}
                    <BoundedNumberInput
                      label={`${side} margin in millimetres`}
                      min={5}
                      max={80}
                      value={Math.round(settings.margins[side] / 283.465)}
                      onCommit={(value) =>
                        onSettingsChange({
                          ...settings,
                          margins: {
                            ...settings.margins,
                            [side]: Math.round(value * 283.465),
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </fieldset>
            </div>
          ) : (
            <div className="min-w-0" role="tabpanel">
              <HeaderFooterEditor
                embedded
                stories={stories}
                differentFirstPage={Boolean(settings.different_first_page)}
                onAreaChange={setArea}
                onStoryChange={(key, story) => setStories((prev) => ({ ...prev, [key]: story }))}
                onDifferentFirstPageChange={(different_first_page) =>
                  onSettingsChange({ ...settings, different_first_page })
                }
              />
            </div>
          )}

          <aside className="rounded-lg border bg-muted/50 p-3.5 flex flex-col gap-4 items-center text-xs">
            <div className="flex w-full justify-between">
              <strong>Page preview</strong>
              <span className="capitalize text-muted-foreground">
                A4 &middot; {settings.orientation}
              </span>
            </div>
            <div
              className="relative m-auto bg-white rounded-sm shadow-sm"
              style={{ width: landscape ? 198 : 140, aspectRatio: width + '/' + height }}
            >
              <div
                className="absolute border border-dashed border-blue-300 p-2"
                style={{
                  inset: [
                    mm(m.top) / height,
                    mm(m.right) / width,
                    mm(m.bottom) / height,
                    mm(m.left) / width,
                  ]
                    .map((n) => n * 100 + '%')
                    .join(' '),
                }}
              >
                {[100, 80, 90, 60, 76, 45].map((w) => (
                  <div
                    key={w}
                    className="h-[3px] rounded bg-slate-300 mb-2"
                    style={{ width: w + '%' }}
                  />
                ))}
              </div>
              {tab === 'stories' && (
                <div
                  className={
                    'absolute inset-x-4 h-6 bg-blue-100 border border-blue-300 ' +
                    (area.includes('footer') ? 'bottom-3' : 'top-3')
                  }
                />
              )}
            </div>
            <span>{tab === 'stories' ? area + ' area' : width + ' × ' + height + ' mm'}</span>
          </aside>
        </div>
        <footer className="flex flex-wrap items-center gap-2 border-t pt-4">
          <span className="mr-auto text-xs text-muted-foreground" role="status">
            {pageMapFailed
              ? 'Page layout unavailable'
              : pageCount + (pageCount === 1 ? ' page' : ' pages') + ' · PDF layout'}
          </span>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="px-7"
            onClick={() => {
              onApply(settings, stories)
              onOpenChange(false)
            }}
          >
            Done
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
