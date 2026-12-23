import {
  GetActiveCompany,
  GetImageDataURI,
  SelectImage,
} from '../../wailsjs/go/wails/CompanyHandler'
import { GetDocumentFonts } from '../../wailsjs/go/wails/DocumentHandler'
import { GetCustomer } from '../../wailsjs/go/wails/CustomerHandler'
import { SaveDOCX } from '../../wailsjs/go/wails/ExportHandler'
import { RecalculateQuotation } from '../../wailsjs/go/wails/QuotationHandler'

export const desktop = {
  GetActiveCompany,
  GetImageDataURI,
  SelectImage,
  GetDocumentFonts,
  GetCustomer,
  SaveDOCX,
  RecalculateQuotation,
}
