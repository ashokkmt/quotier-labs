package document

import (
	"context"
	"fmt"
	appdiagnostics "quotierlabs/internal/application/diagnostics"
	"quotierlabs/internal/application/documentlayout"
	"quotierlabs/internal/application/flowlayout"
	"quotierlabs/internal/domain"
	"quotierlabs/internal/domain/documentv6"
	domain_quotation "quotierlabs/internal/domain/quotation"
	"time"
)

type Service struct {
	quotationRepo domain.QuotationRepository
	companyRepo   domain.CompanyRepository
	customerRepo  domain.CustomerRepository
	pdfGenerator  PDFGenerator
	metrics       documentlayout.Metrics
	recorder      appdiagnostics.Recorder
}

// ResolveQuotationLayoutDiagnostics exposes safe, renderer-derived diagnostics for preview UI.
func (s *Service) ResolveQuotationLayoutDiagnostics(ctx context.Context, companyID, quotationID string) (interface{}, error) {
	q, err := s.quotationRepo.GetByID(ctx, quotationID, companyID)
	if err != nil {
		return nil, fmt.Errorf("get quotation: %w", err)
	}
	return s.resolveDiagnostics(ctx, q, companyID, q.Document, false)
}

// ResolveDocumentLayoutDiagnostics resolves diagnostics for an in-progress document without
// persisting it, letting the editor surface authoritative warnings between autosaves. The raw
// document is size-bounded and strictly validated; only typed diagnostics are returned.
func (s *Service) ResolveDocumentLayoutDiagnostics(ctx context.Context, companyID, quotationID, rawDocument string) (interface{}, error) {
	return s.resolveDocument(ctx, companyID, quotationID, rawDocument, false)
}

// ResolvePreview returns the same physical pages used by the PDF writer. Locked quotations always use persisted content.
func (s *Service) ResolvePreview(ctx context.Context, companyID, quotationID, rawDocument string) (interface{}, error) {
	return s.resolveDocument(ctx, companyID, quotationID, rawDocument, true)
}

func (s *Service) resolveDocument(ctx context.Context, companyID, quotationID, rawDocument string, preview bool) (interface{}, error) {
	const maxDocumentBytes = 8 << 20
	if len(rawDocument) == 0 || len(rawDocument) > maxDocumentBytes {
		return nil, &domain.ValidationError{Field: "document", Message: "document size is out of bounds"}
	}
	// Template drafts have no quotation or customer. Never look up records in this mode.
	if quotationID == "" && companyID == "" {
		doc, err := documentv6.Parse([]byte(rawDocument))
		if err != nil {
			return nil, err
		}
		layout, err := flowlayout.Resolve(ctx, doc, flowlayout.ResolveInput{}, s.metrics)
		if err != nil {
			return nil, err
		}
		if preview {
			return layout.Pages, nil
		}
		return layout.PageMap(doc), nil
	}
	q, err := s.quotationRepo.GetByID(ctx, quotationID, companyID)
	if err != nil {
		return nil, fmt.Errorf("get quotation: %w", err)
	}
	if q.Status != string(domain_quotation.StatusDraft) {
		if !preview {
			return nil, domain.ErrInvalidTransition
		}
		rawDocument = q.Document
	}
	return s.resolveDiagnostics(ctx, q, companyID, rawDocument, preview)
}

func (s *Service) resolveDiagnostics(ctx context.Context, q *domain.Quotation, companyID, rawDocument string, preview bool) (diagnostics interface{}, err error) {
	started := time.Now()
	defer func() {
		result := "success"
		if err != nil {
			result = "error"
		}
		s.recorder.RecordOperation(ctx, "layout.resolve", time.Since(started), result, nil)
	}()
	company, err := s.companyRepo.GetByID(ctx, companyID)
	if err != nil {
		return nil, fmt.Errorf("get company: %w", err)
	}
	var customer *domain.Customer
	if q.CustomerID != "" {
		customer, _ = s.customerRepo.GetByID(ctx, q.CustomerID, companyID)
	}
	doc, parseErr := documentv6.Parse([]byte(rawDocument))
	if parseErr != nil {
		return nil, parseErr
	}
	layout, resolveErr := flowlayout.Resolve(ctx, doc, flowlayout.ResolveInput{Company: company, Customer: customer, Quotation: q}, s.metrics)
	if resolveErr != nil {
		return nil, fmt.Errorf("resolve V6 layout: %w", resolveErr)
	}
	if preview {
		return layout.Pages, nil
	}
	return layout.PageMap(doc), nil
}

func NewService(
	quotationRepo domain.QuotationRepository,
	companyRepo domain.CompanyRepository,
	customerRepo domain.CustomerRepository,
	pdfGenerator PDFGenerator,
	metrics documentlayout.Metrics,
	recorders ...appdiagnostics.Recorder,
) *Service {
	if metrics == nil {
		metrics = documentlayout.DefaultMetrics{}
	}
	recorder := appdiagnostics.Recorder(appdiagnostics.NopRecorder{})
	if len(recorders) > 0 && recorders[0] != nil {
		recorder = recorders[0]
	}
	return &Service{
		quotationRepo: quotationRepo,
		companyRepo:   companyRepo,
		customerRepo:  customerRepo,
		pdfGenerator:  pdfGenerator,
		metrics:       metrics,
		recorder:      recorder,
	}
}
