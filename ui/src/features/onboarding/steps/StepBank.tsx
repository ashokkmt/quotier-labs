import { useState } from 'react'
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface StructuredBankFields {
  accountHolder: string
  accountNumber: string
  ifsc: string
  bankName: string
}

function parseBankDetails(raw: string | undefined): StructuredBankFields {
  const result: StructuredBankFields = {
    accountHolder: '',
    accountNumber: '',
    ifsc: '',
    bankName: '',
  }
  if (!raw) return result
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (trimmed.toLowerCase().startsWith('account holder:')) {
      result.accountHolder = trimmed.slice('account holder:'.length).trim()
    } else if (trimmed.toLowerCase().startsWith('account:')) {
      result.accountNumber = trimmed.slice('account:'.length).trim()
    } else if (trimmed.toLowerCase().startsWith('ifsc:')) {
      result.ifsc = trimmed.slice('ifsc:'.length).trim()
    } else if (trimmed.toLowerCase().startsWith('bank:')) {
      result.bankName = trimmed.slice('bank:'.length).trim()
    }
  }
  return result
}

function serializeBankDetails(fields: StructuredBankFields): string {
  const lines: string[] = []
  if (fields.accountHolder.trim()) lines.push(`Account Holder: ${fields.accountHolder.trim()}`)
  if (fields.accountNumber.trim()) lines.push(`Account: ${fields.accountNumber.trim()}`)
  if (fields.ifsc.trim()) lines.push(`IFSC: ${fields.ifsc.trim()}`)
  if (fields.bankName.trim()) lines.push(`Bank: ${fields.bankName.trim()}`)
  return lines.join('\n')
}

export function StepBank({ form, structured = false }: { form: any; structured?: boolean }) {
  const [bankFields, setBankFields] = useState<StructuredBankFields>(() =>
    parseBankDetails(form.getValues('bankDetails')),
  )

  if (!structured) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground">
          Add your bank details or UPI ID for customer payments.
        </p>
        <FormField
          control={form.control}
          name="bankDetails"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Bank / Payment Details (Optional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Bank Name: HDFC Bank&#10;Account: 1234567890&#10;IFSC: HDFC0001234&#10;UPI: acme@upi"
                  className="h-32 resize-none"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    )
  }

  const updateField = (key: keyof StructuredBankFields, value: string) => {
    const next = { ...bankFields, [key]: value }
    setBankFields(next)
    form.setValue('bankDetails', serializeBankDetails(next), {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="onb-account-holder">Account holder name</Label>
        <Input
          id="onb-account-holder"
          placeholder="Acme Corporation Pvt Ltd"
          value={bankFields.accountHolder}
          onChange={(e) => updateField('accountHolder', e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="onb-account-number">Account number</Label>
          <Input
            id="onb-account-number"
            placeholder="123456789012"
            value={bankFields.accountNumber}
            onChange={(e) => updateField('accountNumber', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="onb-ifsc">IFSC code</Label>
          <Input
            id="onb-ifsc"
            placeholder="HDFC0001234"
            value={bankFields.ifsc}
            onChange={(e) => updateField('ifsc', e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="onb-bank-name">Bank name</Label>
        <Input
          id="onb-bank-name"
          placeholder="HDFC Bank"
          value={bankFields.bankName}
          onChange={(e) => updateField('bankName', e.target.value)}
        />
      </div>
    </div>
  )
}
