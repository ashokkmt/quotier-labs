import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export function StepCompanyInfo({ form }: any) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Company Name <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="Acme Corp" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="legalName"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Legal Name <span className="font-normal text-muted-foreground">(Optional)</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="Acme Corporation Pvt Ltd" {...field} />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="email"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Email <span className="font-normal text-muted-foreground">(Optional)</span>
            </FormLabel>
            <FormControl>
              <Input type="email" placeholder="contact@acme.com" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="phone"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Phone <span className="font-normal text-muted-foreground">(Optional)</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="+91 9876543210" {...field} />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="website"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>
              Website <span className="font-normal text-muted-foreground">(Optional)</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="https://acme.com" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="address"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>
              Address <span className="font-normal text-muted-foreground">(Optional)</span>
            </FormLabel>
            <FormControl>
              <Textarea
                rows={3}
                placeholder="123 Business Park, Suite 400..."
                className="resize-none"
                {...field}
              />
            </FormControl>
          </FormItem>
        )}
      />
    </div>
  )
}
