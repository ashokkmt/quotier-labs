import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { AppSelect } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isCancelledError } from '@/lib/utils'
import {
  SelectImportFile,
  PreviewImport,
  ImportCustomers,
} from '../../../bindings/quotierlabs/internal/transport/wails/backuphandler'
import { FileUp, Loader2, CheckCircle2 } from 'lucide-react'

export function CustomerImport({ onComplete }: { onComplete: () => void }) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [file, setFile] = useState('')
  const [preview, setPreview] = useState<any>(null)

  const [mapping, setMapping] = useState({
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    address: 'Address',
    gstin: 'GSTIN',
    pan: 'PAN',
  })

  const handleSelectFile = async () => {
    try {
      const path = await SelectImportFile()
      if (path) {
        setFile(path)
        const prev = await PreviewImport(path)
        setPreview(prev)
      }
    } catch (err: any) {
      if (!isCancelledError(err)) {
        toast({
          title: 'Failed to read file',
          description: errorMessage(err),
          variant: 'destructive',
        })
      }
    }
  }

  const handleImport = async () => {
    if (!file) return
    setLoading(true)
    try {
      const importedCount = await ImportCustomers(file, mapping)
      toast({ title: 'Import Successful', description: `Imported ${importedCount} customers.` })
      onComplete()
    } catch (err: any) {
      toast({ title: 'Import Failed', description: err.toString(), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {!preview ? (
        <div className="rounded-lg border-2 border-dashed bg-muted/20 p-6 text-center sm:p-12">
          <FileUp className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Import Customers</h3>
          <p className="text-muted-foreground mb-4">Select a CSV file to import customers.</p>
          <Button onClick={handleSelectFile}>Choose File</Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col items-start justify-between gap-3 border-b pb-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-semibold text-lg">Preview Data</h3>
              <p className="text-sm text-muted-foreground">
                Found {preview.total} rows ({preview.valid} valid to import)
              </p>
            </div>
            <Button className="w-full sm:w-auto" variant="outline" onClick={() => setPreview(null)}>
              Change File
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {Object.keys(mapping).map((field) => (
              <div key={field} className="space-y-1">
                <label className="text-sm font-medium capitalize">{field}</label>
                <AppSelect
                  label={`${field} CSV column`}
                  value={mapping[field as keyof typeof mapping] || '__ignore__'}
                  options={[
                    { value: '__ignore__', label: 'Ignore' },
                    ...preview.headers.map((header: string) => ({
                      value: header,
                      label: header,
                    })),
                  ]}
                  onValueChange={(value) =>
                    setMapping({ ...mapping, [field]: value === '__ignore__' ? '' : value })
                  }
                />
              </div>
            ))}
          </div>

          <div className="border rounded bg-muted/30 p-4">
            <h4 className="text-sm font-medium mb-3">Sample Row Data</h4>
            {preview.rows.slice(0, 1).map((r: any, i: number) => (
              <div key={i} className="text-sm font-mono bg-background border p-3 rounded">
                {Object.entries(r.data).map(([k, v]) => (
                  <div key={k}>
                    <span className="text-muted-foreground">{k}:</span> {v as string}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <Button onClick={handleImport} disabled={loading} className="w-full">
            {loading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mr-2" />
            )}
            Confirm Import
          </Button>
        </div>
      )}
    </div>
  )
}
