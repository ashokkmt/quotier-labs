import { useEffect, useState, type ReactNode } from 'react'
import { GetImageDataURI } from '../../../bindings/quotierlabs/internal/transport/wails/companyhandler'

export function CompanyLogo({ logoValue, children }: { logoValue?: string; children: ReactNode }) {
  const [preview, setPreview] = useState<{ value: string; uri: string }>({ value: '', uri: '' })
  const previewUri = logoValue && preview.value === logoValue ? preview.uri : ''

  useEffect(() => {
    let active = true
    if (!logoValue) return
    GetImageDataURI(logoValue)
      .then((uri) => {
        if (active) setPreview({ value: logoValue, uri: uri || '' })
      })
      .catch(() => {
        if (active) setPreview({ value: logoValue, uri: '' })
      })
    return () => {
      active = false
    }
  }, [logoValue])

  return previewUri ? (
    <img
      src={previewUri}
      alt="Company logo"
      className="size-full rounded-full bg-white object-contain p-[14%]"
    />
  ) : (
    children
  )
}
