package wails

import (
	"context"
	"fmt"
	"log"

	"github.com/wailsapp/wails/v3/pkg/application"
	"quotierlabs/internal/application/company"
	"quotierlabs/internal/application/document"
	"quotierlabs/internal/application/quotation"
	"quotierlabs/internal/application/template"
	domainquote "quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/apppaths"
	"quotierlabs/internal/infrastructure/quotationpdf"
)

type QuotationHandler struct {
	printer        document.PrintService
	share          document.ShareService
	tempRoot       string
	pdfs           *quotationpdf.Store
	ctx            context.Context
	companyService *company.Service
	quotationSvc   *quotation.Service
	templateSvc    *template.Service
}

func NewQuotationHandler(
	companyService *company.Service,
	quotationSvc *quotation.Service,
	templateSvc *template.Service,
	pdfs *quotationpdf.Store,
	share document.ShareService,
	printer document.PrintService,
	paths apppaths.Paths,
) *QuotationHandler {
	return &QuotationHandler{
		printer:        printer,
		share:          share,
		tempRoot:       paths.TempRoot,
		companyService: companyService,
		quotationSvc:   quotationSvc,
		templateSvc:    templateSvc,
		pdfs:           pdfs,
	}
}

func (h *QuotationHandler) startup(ctx context.Context) {
	h.ctx = ctx
	if err := h.pdfs.Recover(ctx); err != nil {
		log.Print("Managed quotation cleanup deferred")
	}
}

func (h *QuotationHandler) getCompanyID() (string, error) {
	comp, err := h.companyService.GetActiveCompany(h.ctx)
	if err != nil {
		return "", fmt.Errorf("could not resolve active company: %v", err)
	}
	return comp.ID, nil
}

func (h *QuotationHandler) CreateQuotationDraft(input quotation.QuotationCreateDTO) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.CreateQuotationDraft(h.ctx, compID, input)
}

func (h *QuotationHandler) SaveQuotationDocument(input quotation.QuotationUpdateDocumentDTO) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.UpdateQuotationDocument(h.ctx, compID, input)
}

func (h *QuotationHandler) UpdateQuotationCustomer(input quotation.QuotationUpdateCustomerDTO) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.UpdateQuotationCustomer(h.ctx, compID, input)
}

func (h *QuotationHandler) UpdateQuotationExpectedTotal(input quotation.QuotationUpdateExpectedTotalDTO) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.UpdateQuotationExpectedTotal(h.ctx, compID, input)
}

func (h *QuotationHandler) GetQuotation(id string) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.GetQuotation(h.ctx, compID, id)
}

func (h *QuotationHandler) RecalculateQuotation(id string) (*quotation.CalculationResultDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.RecalculateQuotation(h.ctx, compID, id)
}

func (h *QuotationHandler) FinalizeQuotation(id string) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.FinalizeQuotation(h.ctx, compID, id)
}

func (h *QuotationHandler) UpdateQuotationStatus(id string, status string) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.UpdateQuotationStatus(h.ctx, compID, id, status)
}

func (h *QuotationHandler) DuplicateQuotation(id string) (*quotation.QuotationDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.DuplicateQuotation(h.ctx, compID, id)
}

func (h *QuotationHandler) ListQuotations(filter quotation.QuotationListFilterDTO) (*quotation.QuotationListResponse, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.quotationSvc.ListQuotations(h.ctx, compID, filter)
}

func (h *QuotationHandler) DeleteQuotation(id string) error {
	compID, err := h.getCompanyID()
	if err != nil {
		return err
	}
	return h.quotationSvc.DeleteQuotation(h.ctx, compID, id)
}

func (h *QuotationHandler) SaveAsTemplate(input quotation.SaveAsTemplateDTO) (*template.TemplateDTO, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	t, err := h.quotationSvc.SaveAsTemplate(h.ctx, compID, input)
	if err != nil {
		return nil, err
	}
	return &template.TemplateDTO{ID: t.ID, CompanyID: t.CompanyID, Name: t.Name, Description: t.Description, Layout: t.Layout, SchemaVersion: t.SchemaVersion, IsBuiltin: t.IsBuiltin, CurrentVersion: t.CurrentVersion, CreatedAt: t.CreatedAt, UpdatedAt: t.UpdatedAt}, nil
}

func (h *QuotationHandler) SelectQuotationPDF() (*quotationpdf.Attachment, error) {
	path, err := application.Get().Dialog.OpenFile().SetTitle("Select quotation PDF").AddFilter("PDF files", "*.pdf").PromptForSingleSelection()
	if err != nil {
		return nil, err
	}
	return quotationpdf.Selected(path)
}

func (h *QuotationHandler) SavePDFQuotation(input domainquote.Record, file *quotationpdf.Attachment) (*domainquote.Record, error) {
	co, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.pdfs.Save(h.ctx, co, input, file)
}

func (h *QuotationHandler) ReadQuotationPDF(quotationID string) (*quotationpdf.Attachment, error) {
	co, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.pdfs.Read(h.ctx, co, quotationID)
}

func (h *QuotationHandler) OpenQuotationPDF(quotationID string) error {
	return h.withPDFCopy(quotationID, h.share.OpenPDF)
}

func (h *QuotationHandler) PrintQuotationPDF(quotationID string) error {
	return h.withPDFCopy(quotationID, h.printer.PrintPDF)
}

func (h *QuotationHandler) withPDFCopy(quotationID string, action func(string) error) error {
	file, err := h.ReadQuotationPDF(quotationID)
	if err != nil {
		return err
	}
	// Give external editors a disposable copy, never the managed original.
	path, err := writeTempPDF(h.tempRoot, "quotation.pdf", file.Data)
	if err != nil {
		return err
	}
	return action(path)
}

func (h *QuotationHandler) DownloadQuotationPDF(id string) (string, error) {
	file, err := h.ReadQuotationPDF(id)
	if err != nil {
		return "", err
	}
	return savePDFCopy(file.Name, file.Data)
}

func (h *QuotationHandler) GetPDFQuotation(id string) (*domainquote.Record, error) {
	co, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.pdfs.Get(h.ctx, co, id)
}

func (h *QuotationHandler) UpdatePDFQuotation(input domainquote.Record) (*domainquote.Record, error) {
	co, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	return h.pdfs.Update(h.ctx, co, input)
}

func (h *QuotationHandler) DeletePDFQuotation(id string, version int) error {
	co, err := h.getCompanyID()
	if err != nil {
		return err
	}
	return h.pdfs.Delete(h.ctx, co, id, version)
}

func (h *QuotationHandler) ListPDFQuotations(input quotation.QuotationListFilterDTO) (*quotationpdf.Page, error) {
	co, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}
	f, err := input.Filter()
	if err != nil {
		return nil, err
	}
	return h.pdfs.List(h.ctx, co, f)
}
