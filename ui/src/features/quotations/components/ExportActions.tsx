import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FileDown, Printer, Loader2 } from 'lucide-react'
import {
  SavePDF,
  PrintPDF,
} from '../../../../bindings/quotierlabs/internal/transport/wails/exporthandler'
import { useToast } from '@/hooks/use-toast'

export function ExportActions({
  companyId,
  quotationId,
  status,
}: {
  companyId: string
  quotationId: string
  status: string
}) {
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleSave = async () => {
    setLoading(true)
    try {
      const path = await SavePDF(companyId, quotationId)
      if (path) {
        toast({ title: 'PDF Saved', description: `Saved to ${path}` })
      }
    } catch (err: any) {
      toast({ title: 'Save Failed', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const handlePrint = async () => {
    setLoading(true)
    try {
      await PrintPDF(companyId, quotationId)
    } catch (err: any) {
      toast({ title: 'Print Failed', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  if (status === 'DRAFT') return null

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={handleSave}
        disabled={loading}
        aria-label="Save PDF"
        className="px-2 sm:px-3"
      >
        {loading ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
        <span className="hidden sm:inline">Save PDF</span>
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={handlePrint}
        disabled={loading}
        aria-label="Print PDF"
        className="px-2 sm:px-3"
      >
        <Printer className="size-4" />
        <span className="hidden sm:inline">Print</span>
      </Button>
    </div>
  )
}
