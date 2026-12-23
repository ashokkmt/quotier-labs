import { Toaster } from '@/components/ui/toaster'
import { RestoreButton } from '../../settings/RestoreButton'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Check, ArrowRight, ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { Form } from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'
import { onboardingSchema, type OnboardingData } from '../schemas/onboarding-schema'

import { StepWelcome } from '../steps/StepWelcome'
import { StepCompanyInfo } from '../steps/StepCompanyInfo'
import { StepBranding } from '../steps/StepBranding'
import { StepGST } from '../steps/StepGST'
import { StepBank } from '../steps/StepBank'
import { StepSignature } from '../steps/StepSignature'
import { StepBackup } from '../steps/StepBackup'

import { CompleteOnboarding } from '../../../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import { toCompanyPayload } from '../../company/companyPayload'

const steps = [
  { id: 'welcome', title: 'Welcome to Quotier Labs', component: StepWelcome },
  {
    id: 'info',
    title: 'Company Information',
    component: StepCompanyInfo,
    fields: ['name', 'email', 'website'],
  },
  { id: 'branding', title: 'Branding', component: StepBranding },
  { id: 'gst', title: 'GST & Tax', component: StepGST, fields: ['state', 'gstin'] },
  { id: 'bank', title: 'Bank Details', component: StepBank },
  { id: 'signature', title: 'Signature & Stamp', component: StepSignature },
  { id: 'backup', title: 'Backup Recommendation', component: StepBackup },
]

export function OnboardingWizard() {
  const [currentStep, setCurrentStep] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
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

  const [error, setError] = useState('')
  const nextStep = async () => {
    setError('')
    const stepFields = steps[currentStep].fields
    if (stepFields) {
      const isValid = await form.trigger(stepFields as any)
      if (!isValid) return
    }

    if (currentStep < steps.length - 1) {
      setCurrentStep((prev) => prev + 1)
    } else {
      form.handleSubmit(onSubmit)()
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
      navigate('/')
    } catch (error) {
      console.error(error)
      setError('Could not save your company. Review your details and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const CurrentStepComponent = steps[currentStep].component

  return (
    <main className="h-dvh overflow-auto bg-background">
      <Toaster />
      <header className="sticky top-0 z-10 flex h-[70px] items-center justify-between border-b bg-card px-5 sm:px-10">
        <strong className="text-xl">Quotier Labs</strong>
        <div className="w-10">
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto grid max-w-[1060px] gap-6 p-4 sm:p-8 lg:grid-cols-[216px_minmax(0,1fr)] lg:py-14">
        <ol className="hidden lg:block space-y-1" aria-label="Setup progress">
          {steps.map(({ title, id }, i) => (
            <li
              key={id}
              aria-current={i === currentStep ? 'step' : undefined}
              className={
                'flex items-center gap-3 rounded-lg p-3 ' +
                (i === currentStep ? 'bg-accent font-medium text-primary' : 'text-muted-foreground')
              }
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full border bg-card text-xs">
                {i < currentStep ? <Check className="text-primary" size={14} /> : i + 1}
              </span>
              {i === 0 ? 'Welcome' : title}
            </li>
          ))}
        </ol>
        <Card className="min-w-0 rounded-xl shadow-none">
          <CardHeader className="p-5 sm:p-7">
            <div className="flex justify-between items-center text-primary mb-3">
              <span>
                Step {currentStep + 1} of {steps.length}
              </span>
              <div className="flex gap-1">
                {steps.map((step, i) => (
                  <span
                    key={step.id}
                    className={
                      'h-1 w-3 sm:w-6 rounded transition-colors ' +
                      (i <= currentStep ? 'bg-primary' : 'bg-muted')
                    }
                  />
                ))}
              </div>
            </div>
            <CardTitle aria-live="polite" className="text-xl sm:text-2xl">
              {steps[currentStep].title}
            </CardTitle>
            <CardDescription>
              {
                [
                  'Set up your quotation workspace.',
                  'Enter the business details for your company profile.',
                  'Choose your company logo.',
                  'Set your place of supply for tax calculations.',
                  'Tell customers how to pay you.',
                  'Save a signature or stamp in your profile.',
                  'Keep a copy of your work.',
                ][currentStep]
              }
            </CardDescription>
          </CardHeader>

          <Form {...form}>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!isSubmitting) void nextStep()
              }}
            >
              <CardContent key={currentStep} className="ql-step min-h-52 px-5 sm:px-7">
                <p role="alert" className="text-destructive">
                  {error}
                </p>
                <CurrentStepComponent form={form} />
              </CardContent>

              <CardFooter className="flex flex-wrap justify-between gap-3 border-t p-4 sm:p-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={prevStep}
                  disabled={currentStep === 0 || isSubmitting}
                >
                  <ArrowLeft size={16} className="mr-2" />
                  Back
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting
                    ? 'Setting up...'
                    : currentStep === steps.length - 1
                      ? 'Complete Setup'
                      : 'Continue'}
                  <ArrowRight size={16} className="ml-2" />
                </Button>
              </CardFooter>
            </form>
          </Form>
          {currentStep === 0 && (
            <div className="border-t p-5 sm:px-7 flex flex-wrap items-center justify-between gap-3">
              <span className="text-muted-foreground text-sm">
                Already have a Quotier Labs backup?
              </span>
              <RestoreButton setup loading={isSubmitting} setLoading={setIsSubmitting} />
            </div>
          )}
        </Card>
      </div>
    </main>
  )
}
