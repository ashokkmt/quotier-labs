package export_test

import (
	"context"
	"encoding/csv"
	"os"
	"path/filepath"
	"testing"

	"quotierlabs/internal/domain"
	"quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/export"
)

type MockQuotationRepo struct{}

func (m *MockQuotationRepo) List(ctx context.Context, companyID string, filter domain.QuotationListFilter) ([]quotation.Record, error) {
	return []quotation.Record{
		{Number: "QT-1", CustomerID: "cust-1", Status: "SENT", GrandTotal: 10001, IssueDate: "2026-06-29"},
		{Number: "=1+1"},
	}, nil
}

func TestExportQuotations(t *testing.T) {
	tempDir := t.TempDir()

	svc := export.NewCSVExportService(&MockQuotationRepo{}, nil)
	path := filepath.Join(tempDir, "quotes.csv")

	res, err := svc.ExportQuotations(context.Background(), "comp-1", path)
	if err != nil {
		t.Fatalf("export failed: %v", err)
	}
	if !res.Success {
		t.Fatalf("export not successful")
	}

	f, _ := os.Open(path)
	defer f.Close()
	r := csv.NewReader(f)
	records, _ := r.ReadAll()

	if len(records) != 3 {
		t.Fatalf("expected 3 rows, got %v", len(records))
	}
	if records[1][2] != "SENT" || records[1][3] != "100.01" || records[1][4] != "2026-06-29" || records[2][0] != "'=1+1" {
		t.Fatal(records)
	}
	if records[1][0] != "QT-1" {
		t.Errorf("expected QT-1, got %v", records[1][0])
	}
}
