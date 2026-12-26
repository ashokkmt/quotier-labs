import { renderToStaticMarkup } from 'react-dom/server'
import { useForm } from 'react-hook-form'
import { expect, it, vi } from 'vitest'
import { Form } from '@/components/ui/form'
import { StepBranding } from '../onboarding/steps/StepBranding'
import type { OnboardingData } from '../onboarding/schemas/onboarding-schema'

vi.mock('../../../bindings/quotierlabs/internal/transport/wails/companyhandler', () => ({}))

function Profile({ logoUrl }: { logoUrl: string }) {
  const form = useForm<OnboardingData>({ defaultValues: { logoUrl } })
  return (
    <Form {...form}>
      <StepBranding form={form} profile />
    </Form>
  )
}

it('offers upload for an empty profile and replacement for a saved logo', () => {
  expect(renderToStaticMarkup(<Profile logoUrl="" />)).toContain('Upload logo')
  const saved = renderToStaticMarkup(<Profile logoUrl="asset:example.png" />)
  expect(saved).toContain('Replace logo')
  expect(saved).toContain('Remove')
  expect(saved).not.toContain('asset:example.png')
})
