import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'

export function StepGST({ form }: any) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <FormField
        control={form.control}
        name="state"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              State <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="Maharashtra" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="gstin"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              GSTIN <span className="font-normal text-muted-foreground">(Optional)</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="27ABCDE1234F1Z5" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="pan"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              PAN <span className="font-normal text-muted-foreground">(Optional)</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="ABCDE1234F" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )
}
