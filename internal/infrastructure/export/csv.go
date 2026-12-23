package export

import (
	"context"
	"encoding/csv"
	"fmt"
	"os"
	"strings"

	"quotierlabs/internal/domain"
	backup_domain "quotierlabs/internal/domain/backup"
	"quotierlabs/internal/domain/quotation"
)

type QuotationLister interface {
	List(context.Context, string, domain.QuotationListFilter) ([]quotation.Record, error)
}

type CSVExportService struct {
	quotationRepo QuotationLister
	customerRepo  domain.CustomerRepository
}

func NewCSVExportService(qRepo QuotationLister, cRepo domain.CustomerRepository) *CSVExportService {
	return &CSVExportService{
		quotationRepo: qRepo,
		customerRepo:  cRepo,
	}
}

func (s *CSVExportService) ExportQuotations(ctx context.Context, companyID string, destPath string) (*backup_domain.ExportResult, error) {
	quotes, err := s.quotationRepo.List(ctx, companyID, domain.QuotationListFilter{})
	if err != nil {
		return nil, err
	}

	f, err := os.Create(destPath)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	w := csv.NewWriter(f)

	// Write header
	_ = w.Write([]string{"Number", "CustomerID", "Status", "GrandTotal", "Date"})
	for _, q := range quotes {
		number := q.Number
		if len(number) > 0 && strings.ContainsAny(number[:1], "=+-@\t\r\n") {
			number = "'" + number
		}
		_ = w.Write([]string{
			number,
			q.CustomerID,
			string(q.Status),
			fmt.Sprintf("%d.%02d", q.GrandTotal/100, q.GrandTotal%100),
			q.IssueDate,
		})
	}

	w.Flush()
	if err := w.Error(); err != nil {
		return nil, err
	}
	return &backup_domain.ExportResult{Path: destPath, Success: true}, nil
}

func (s *CSVExportService) ExportCustomers(ctx context.Context, companyID string, destPath string) (*backup_domain.ExportResult, error) {
	customers, err := s.customerRepo.List(ctx, companyID, domain.CustomerListFilter{})
	if err != nil {
		return nil, err
	}

	f, err := os.Create(destPath)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	w := csv.NewWriter(f)
	defer w.Flush()

	// Write header
	_ = w.Write([]string{"Name", "Email", "Phone", "Address", "GSTIN", "PAN"})
	for _, c := range customers {
		_ = w.Write([]string{
			c.Name,
			getStr(c.Email),
			getStr(c.Phone),
			getStr(c.Address),
			getStr(c.GSTIN),
			getStr(c.PAN),
		})
	}

	return &backup_domain.ExportResult{Path: destPath, Success: true}, nil
}

func getStr(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
