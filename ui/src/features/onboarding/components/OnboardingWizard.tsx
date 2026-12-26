import { Toaster } from '@/components/ui/toaster'
import { useToast } from '@/hooks/use-toast'
import { RestoreButton } from '../../settings/RestoreButton'
import { ThemeToggle } from '@/components/ThemeToggle'
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  Building2,
  Check,
  FileText,
  Landmark,
  Palette,
  PenTool,
  Receipt,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { Form } from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { onboardingSchema, type OnboardingData } from '../schemas/onboarding-schema'

import { StepWelcome } from '../steps/StepWelcome'
import { StepCompanyInfo } from '../steps/StepCompanyInfo'
import { CompanyLogo } from '../../company/CompanyLogo'
import { StepBranding } from '../steps/StepBranding'
import { StepGST } from '../steps/StepGST'
import { StepBank } from '../steps/StepBank'
import { StepSignature } from '../steps/StepSignature'
import { StepBackup } from '../steps/StepBackup'

import { CompleteOnboarding } from '../../../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import { toCompanyPayload } from '../../company/companyPayload'
import { cn } from '@/lib/utils'

interface StepConfig {
  id: string
  title: string
  description: string
  icon: LucideIcon
  optional?: boolean
  nextLabel?: string
  fields?: (keyof OnboardingData)[]
}

const steps: StepConfig[] = [
  {
    id: 'welcome',
    title: 'Welcome to Quotier Labs',
    description: 'Set up your quotation workspace.',
    icon: Sparkles,
    nextLabel: 'Continue',
  },
  {
    id: 'info',
    title: 'Company Information',
    description: 'Enter the business details for your company profile.',
    icon: Building2,
    fields: ['name', 'email', 'website'],
    nextLabel: 'Continue',
  },
  {
    id: 'branding',
    title: 'Branding',
    description: 'Choose your company logo.',
    icon: Palette,
    optional: true,
    nextLabel: 'Next',
  },
  {
    id: 'gst',
    title: 'GST & Tax',
    description: 'Set your place of supply for tax calculations.',
    icon: Receipt,
    fields: ['state', 'gstin'],
    nextLabel: 'Continue',
  },
  {
    id: 'bank',
    title: 'Bank Details',
    description: 'Tell customers how to pay you.',
    icon: Landmark,
    optional: true,
    nextLabel: 'Next',
  },
  {
    id: 'signature',
    title: 'Signature & Stamp',
    description: 'Save a signature or stamp in your profile.',
    icon: PenTool,
    optional: true,
    nextLabel: 'Next',
  },
  {
    id: 'backup',
    title: 'Backup Recommendation',
    description: 'Keep a copy of your work.',
    icon: ShieldCheck,
    nextLabel: 'Complete Setup',
  },
]

export function OnboardingWizard() {
  const { toast } = useToast()
  const [currentStep, setCurrentStep] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [setupComplete, setSetupComplete] = useState(false)
  const [completedCompanyName, setCompletedCompanyName] = useState('')
  const navigate = useNavigate()

  const form = useForm<OnboardingData>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: '',
      currency: 'INR',
      state: '',
      legalName: '',
      address: '',
      phone: '',
      email: '',
      website: '',
      logoUrl: '',
      gstin: '',
      pan: '',
      bankDetails: '',
      signatureUrl: '',
      stampUrl: '',
    },
    mode: 'onChange',
  })

  const nextStep = async () => {
    const stepFields = steps[currentStep].fields
    if (stepFields) {
      const isValid = await form.trigger(stepFields)
      if (!isValid) return
    }

    if (currentStep < steps.length - 1) {
      setCurrentStep((prev) => prev + 1)
    } else {
      void form.handleSubmit(onSubmit)()
    }
  }

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1)
    }
  }

  const onSubmit = async (data: OnboardingData) => {
    setIsSubmitting(true)
    try {
      await CompleteOnboarding(toCompanyPayload(data) as any)
      setCompletedCompanyName(data.name.trim())
      setSetupComplete(true)
    } catch (err) {
      console.error(err)
      toast({
        title: 'Could not save your company',
        description: 'Review your details and try again.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const step = steps[currentStep]
  const StepIcon = step.icon
  const isLastStep = currentStep === steps.length - 1

  const renderStepContent = () => {
    switch (step.id) {
      case 'welcome':
        return <StepWelcome />
      case 'info':
        return <StepCompanyInfo form={form} />
      case 'branding':
        return <StepBranding form={form} />
      case 'gst':
        return <StepGST form={form} />
      case 'bank':
        return <StepBank form={form} structured />
      case 'signature':
        return <StepSignature form={form} />
      case 'backup':
        return <StepBackup />
      default:
        return null
    }
  }

  return (
    <main className="flex h-dvh flex-col overflow-auto bg-background">
      <Toaster />
      <header className="sticky top-0 z-20 flex h-[64px] shrink-0 items-center justify-between border-b border-[var(--sidebar-border)] bg-[var(--sidebar)] px-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span
            className="grid size-8 place-items-center rounded-[9px] bg-[var(--primary)] text-[var(--primary-foreground)]"
            aria-hidden="true"
          >
            <FileText size={16} strokeWidth={2.2} />
          </span>
          <strong className="text-[15px] font-bold tracking-tight text-foreground">
            Quotier Labs
          </strong>
        </div>
        <div className="w-10">
          <ThemeToggle />
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        {setupComplete ? (
          <section
            aria-live="polite"
            className="ql-step mx-auto w-full max-w-[640px] overflow-hidden rounded-[16px] border bg-card shadow-[var(--shadow-floating)]"
          >
            <div className="flex flex-col items-center px-6 pb-10 pt-12 text-center sm:px-8 sm:pb-12 sm:pt-14">
              <div className="relative grid size-[136px] place-items-center" aria-hidden="true">
                <span className="absolute inset-0 rounded-full border border-primary/15" />
                <span className="absolute size-[102px] rounded-full border border-primary/25 bg-[color-mix(in_srgb,var(--surface-tinted)_50%,transparent)]" />
                <span className="absolute left-4 top-5 size-2 rounded-full bg-primary/35" />
                <span className="absolute right-5 top-3 size-1.5 rounded-full bg-[color-mix(in_srgb,var(--trend-accepted)_60%,transparent)]" />
                <span className="absolute bottom-4 left-6 size-1.5 rounded-full bg-primary/25" />
                <span className="absolute bottom-6 right-4 size-2 rounded-full bg-primary/30" />
                <div className="relative grid size-[96px] place-items-center">
                  <CompanyLogo logoValue={form.getValues('logoUrl')}>
                    <div className="relative grid size-[68px] place-items-center rounded-[18px] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-[var(--shadow-floating)]">
                      <Boxes size={30} strokeWidth={1.8} />
                    </div>
                  </CompanyLogo>
                </div>
              </div>

              <span className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--trend-accepted)_30%,transparent)] bg-[color-mix(in_srgb,var(--trend-accepted)_10%,transparent)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.9px] text-[var(--trend-accepted)]">
                <Check size={12} strokeWidth={2.8} aria-hidden="true" />
                Setup complete
              </span>

              <h1 className="mt-4 font-heading text-[26px] font-bold leading-[32px] tracking-[-0.6px] text-foreground sm:text-[32px] sm:leading-[38px] sm:tracking-[-0.7px]">
                Welcome, {completedCompanyName || 'to Quotier Labs'}!
              </h1>

              <p className="mt-2.5 max-w-[380px] text-[13px] leading-[20px] text-[var(--muted-onboarding)]">
                Your registration is complete. You&apos;re ready to create your first quotation.
              </p>
            </div>

            <div className="flex justify-center border-t border-[var(--divider)] px-6 py-5 sm:px-8">
              <Button
                type="button"
                className="min-h-[42px] rounded-[9px] px-6 text-[14px]"
                onClick={() => navigate('/')}
              >
                Open workspace
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </section>
        ) : (
          <div className="mx-auto w-full max-w-[640px] overflow-hidden rounded-[16px] border bg-card shadow-[var(--shadow-floating)]">
            <div className="px-6 pb-5 pt-6 sm:px-8 sm:pt-7">
              <div className="mb-2.5 flex items-center justify-between gap-4">
                <span className="ql-eyebrow">Workspace setup</span>
                <span className="text-[12px] font-semibold text-[var(--eyebrow)]">
                  Step {currentStep + 1} of {steps.length}
                </span>
              </div>

              <div
                className="grid grid-cols-7 gap-1.5"
                role="progressbar"
                aria-label="Setup progress"
                aria-valuemin={1}
                aria-valuemax={steps.length}
                aria-valuenow={currentStep + 1}
              >
                {steps.map((s, i) => (
                  <span
                    key={s.id}
                    className={cn(
                      'h-[4px] rounded-full transition-colors duration-200',
                      i <= currentStep ? 'bg-primary' : 'bg-muted',
                    )}
                  />
                ))}
              </div>

              <div className="mt-6">
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="ql-icon-tile ql-icon-tile-onb" aria-hidden="true">
                    <StepIcon size={18} strokeWidth={1.8} />
                  </span>
                  {step.optional && (
                    <span className="inline-flex items-center rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      Optional
                    </span>
                  )}
                </div>

                <h1
                  aria-live="polite"
                  className="font-heading text-[26px] font-bold leading-[32px] tracking-[-0.6px] text-foreground sm:text-[32px] sm:leading-[38px] sm:tracking-[-0.7px]"
                >
                  {step.title}
                </h1>
                <p className="mt-1.5 text-[13px] leading-[19px] text-[var(--muted-onboarding)]">
                  {step.description}
                </p>
              </div>
            </div>

            <Form {...form}>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!isSubmitting) void nextStep()
                }}
              >
                <div key={currentStep} className="ql-step min-h-[120px] px-6 pb-6 sm:px-8 sm:pb-7">
                  {renderStepContent()}
                </div>

                <div
                  className={cn(
                    'flex flex-wrap items-center gap-3 border-t border-[var(--divider)] px-6 py-4 sm:px-8 sm:py-5',
                    currentStep > 0 ? 'justify-between' : 'justify-end',
                  )}
                >
                  {currentStep > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={prevStep}
                      disabled={isSubmitting}
                      className="min-h-[42px] rounded-[9px] px-4 text-[14px]"
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      Back
                    </Button>
                  )}
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[42px] rounded-[9px] px-5 text-[14px]"
                  >
                    {isSubmitting ? (
                      'Setting up...'
                    ) : isLastStep ? (
                      <>
                        Complete Setup
                        <Check size={16} aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        {step.nextLabel ?? 'Continue'}
                        <ArrowRight size={16} aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Form>

            {currentStep === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider)] bg-[color-mix(in_srgb,var(--field)_60%,transparent)] px-6 py-3.5 sm:px-8">
                <span className="text-[13px] text-[var(--muted-onboarding)]">
                  Already have a Quotier Labs backup?
                </span>
                <RestoreButton setup loading={isSubmitting} setLoading={setIsSubmitting} />
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
