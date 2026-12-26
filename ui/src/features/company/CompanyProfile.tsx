import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Form } from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { onboardingSchema, type OnboardingData } from '../onboarding/schemas/onboarding-schema'

import { StepCompanyInfo } from '../onboarding/steps/StepCompanyInfo'
import { StepBranding } from '../onboarding/steps/StepBranding'
import { StepGST } from '../onboarding/steps/StepGST'
import { StepBank } from '../onboarding/steps/StepBank'
import {
  GetActiveCompany,
  UpdateCompany,
} from '../../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import { useToast } from '@/hooks/use-toast'
import { toCompanyPayload } from './companyPayload'

export function CompanyProfile() {
  const { toast } = useToast()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<OnboardingData>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: '',
      currency: 'INR',
      state: '',
    },
    mode: 'onChange',
  })

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const loadProfile = async () => {
    const c = await GetActiveCompany()
    if (!c) throw new Error('Company record unavailable')
    form.reset({
      name: c.name,
      legalName: c.legal_name || '',
      address: c.address || '',
      phone: c.phone || '',
      email: c.email || '',
      website: c.website || '',
      state: c.state || '',
      gstin: c.gstin || '',
      pan: c.pan || '',
      bankDetails: c.bank_details || '',
      currency: c.currency || 'INR',
      logoUrl: c.logo_url || '',
      signatureUrl: c.signature_url || '',
      stampUrl: c.stamp_url || '',
    })
  }
  useEffect(() => {
    loadProfile()
      .then(() => setLoadError(false))
      .catch(() => {
        setLoadError(true)
        toast({
          title: 'Could not load company profile',
          description: 'Please retry.',
          variant: 'destructive',
        })
      })
      .finally(() => setLoading(false)) // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form])

  const onSubmit = async (data: OnboardingData) => {
    setIsSubmitting(true)
    try {
      const current = await GetActiveCompany()
      if (!current) throw new Error('Company record unavailable')
      const updated = await UpdateCompany(toCompanyPayload(data, current.id) as any)
      if (!updated) throw new Error('Company record unavailable')
      form.reset({
        ...data,
        logoUrl: updated.logo_url || '',
        legalName: updated.legal_name || '',
        bankDetails: updated.bank_details || '',
      })
      setLoadError(false)
      toast({ title: 'Company profile saved' })
    } catch {
      toast({
        title: 'Could not save company profile',
        description: 'Your changes are still on this form.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="ql-workspace-stack ql-company-page mx-auto w-full max-w-[800px] !gap-[28px] pb-10">
      <header>
        <h1 className="text-[26px] font-bold leading-[34px] tracking-[-0.5px] text-foreground">
          Company Settings
        </h1>
        <p className="mt-[6px] text-[14px] leading-[22px] text-muted-foreground">
          Manage your business profile, branding, and tax information.
        </p>
      </header>

      {loading ? (
        <div
          className="rounded-[12px] border border-border bg-[var(--surface-card)] px-6 py-12 text-center text-sm text-muted-foreground"
          aria-busy="true"
        >
          Loading company profile...
        </div>
      ) : (
        <>
          {loadError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-[var(--surface-card)] px-4 py-3 text-sm text-muted-foreground">
              <span>Could not load company profile.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  loadProfile()
                    .then(() => setLoadError(false))
                    .catch(() =>
                      toast({
                        title: 'Could not reload company profile',
                        variant: 'destructive',
                      }),
                    )
                }}
              >
                Retry
              </Button>
            </div>
          )}

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="ql-company space-y-[24px] rounded-[12px] border border-border bg-[var(--surface-card)] p-[28px] [&_input]:h-[42px] [&_label]:text-[13px] [&_label]:font-medium [&_textarea[name='address']]:h-[72px] [&_textarea[name='address']]:min-h-[72px]"
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-[18px] font-semibold leading-[24px]">
                    Company Information
                  </CardTitle>
                  <CardDescription className="text-[14px] text-muted-foreground">
                    Primary details displayed on quotations.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <StepBranding form={form} profile />
                  <StepCompanyInfo form={form} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[18px] font-semibold leading-[24px]">
                    GST &amp; Tax
                  </CardTitle>
                  <CardDescription className="text-[14px] text-muted-foreground">
                    Required for tax calculations.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <StepGST form={form} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[18px] font-semibold leading-[24px]">
                    Bank Details
                  </CardTitle>
                  <CardDescription className="text-[14px] text-muted-foreground">
                    Payment information for customers.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <StepBank form={form} />
                </CardContent>
              </Card>

              <div className="flex flex-wrap justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    loadProfile()
                      .then(() => setLoadError(false))
                      .catch(() =>
                        toast({
                          title: 'Could not reload company profile',
                          variant: 'destructive',
                        }),
                      )
                  }}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </Form>
        </>
      )}
    </div>
  )
}
