import {
  GetActiveCompany,
  GetImageDataURI,
  SelectImage,
} from '../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import { GetDocumentFonts } from '../../bindings/quotierlabs/internal/transport/wails/documenthandler'
import { GetCustomer } from '../../bindings/quotierlabs/internal/transport/wails/customerhandler'
import { SaveDOCX } from '../../bindings/quotierlabs/internal/transport/wails/exporthandler'
import { RecalculateQuotation } from '../../bindings/quotierlabs/internal/transport/wails/quotationhandler'

export const desktop = {
  GetActiveCompany,
  GetImageDataURI,
  SelectImage,
  GetDocumentFonts,
  GetCustomer,
  SaveDOCX,
  RecalculateQuotation,
}
