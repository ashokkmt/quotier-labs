package wails

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"github.com/go-pdf/fpdf"
	"quotierlabs/internal/application/company"
	"quotierlabs/internal/application/customer"
	"quotierlabs/internal/application/onboarding"
	appquote "quotierlabs/internal/application/quotation"
	"quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/apppaths"
	"quotierlabs/internal/infrastructure/id"
	"quotierlabs/internal/infrastructure/quotationpdf"
	"quotierlabs/internal/infrastructure/sqlite"
)

type testViewer struct {
	path string
}

func (v *testViewer) OpenPDF(path string) error {
	v.path = path
	return os.WriteFile(path, []byte("edited externally"), 0600)
}

func (v *testViewer) PrintPDF(path string) error { return v.OpenPDF(path) }

func TestManagedQuotationLifecycle(t *testing.T) {
	paths := apppaths.Paths{DataRoot: t.TempDir(), TempRoot: t.TempDir()}
	for _, dir := range []string{filepath.Dir(paths.DBPath()), paths.AssetsRoot()} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	db, err := sqlite.NewDB(paths.DBPath())
	if err != nil {
		t.Fatal(err)
	}
	conn, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	ids := id.NewULIDGenerator()
	companies := company.NewService(sqlite.NewCompanyRepository(db), ids)
	setup := onboarding.NewService(companies, sqlite.NewGormTxManager(db), sqlite.NewNumberSequenceRepository(db), ids)
	state := "MH"
	if err := setup.CompleteOnboarding(t.Context(), company.CompanyCreateDTO{Name: "Test", State: &state}); err != nil {
		t.Fatal(err)
	}
	active, err := companies.GetActiveCompany(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	customers := customer.NewService(sqlite.NewCustomerRepository(db), ids)
	client, err := customers.CreateCustomer(t.Context(), active.ID, customer.CustomerCreateDTO{Name: "Customer"})
	if err != nil {
		t.Fatal(err)
	}
	viewer := &testViewer{}
	handler := NewQuotationHandler(companies, quotationpdf.NewStore(db, paths, ids), viewer, viewer, paths)
	handler.startup(t.Context())
	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.AddPage()
	pdf.AddPage()
	var raw bytes.Buffer
	if err := pdf.Output(&raw); err != nil {
		t.Fatal(err)
	}
	saved, err := handler.SavePDFQuotation(quotation.Record{CompanyID: "ignored", CustomerID: client.ID, Subject: "Crane", GrandTotal: 100}, &quotationpdf.Attachment{Name: "quote.pdf", Data: raw.Bytes()})
	if err != nil {
		t.Fatal(err)
	}
	if saved.CompanyID != active.ID {
		t.Fatal("caller supplied company accepted")
	}
	if err := handler.OpenQuotationPDF(saved.ID); err != nil {
		t.Fatal(err)
	}
	if rel, err := filepath.Rel(paths.TempRoot, viewer.path); err != nil || !filepath.IsLocal(rel) {
		t.Fatal("expected a temporary copy")
	}
	got, err := handler.ReadQuotationPDF(saved.ID)
	if err != nil || !bytes.Equal(raw.Bytes(), got.Data) {
		t.Fatal("viewer altered managed PDF", err)
	}

	if err := handler.PrintQuotationPDF(saved.ID); err != nil {
		t.Fatal(err)
	}
	q, err := handler.GetPDFQuotation(saved.ID)
	if err != nil || q.CustomerName != "Customer" || q.Status != "DRAFT" {
		t.Fatalf("details: %+v %v", q, err)
	}
	sort, search := "customer", "crane"
	page, err := handler.ListPDFQuotations(appquote.QuotationListFilterDTO{Limit: 10, Search: &search, SortBy: &sort, StartDate: &q.IssueDate, EndDate: &q.IssueDate})
	if err != nil || page.Total != 1 || len(page.Items) != 1 || page.Items[0].CustomerName != "Customer" {
		t.Fatalf("list: %+v %v", page, err)
	}
	q.Status = "SENT"
	q.PDFKey = "forged"
	q.CustomerName = "forged"
	updated, err := handler.UpdatePDFQuotation(*q)
	if err != nil || updated.Status != "SENT" || updated.CustomerName != "Customer" || updated.PDFKey != saved.PDFKey {
		t.Fatalf("update: %+v %v", updated, err)
	}
	if _, err := handler.UpdatePDFQuotation(*saved); err == nil {
		t.Fatal("accepted stale update")
	}
	if err := handler.DeletePDFQuotation(saved.ID, saved.Version); err == nil {
		t.Fatal("accepted stale deletion")
	}
	got, err = handler.ReadQuotationPDF(saved.ID)
	if err != nil || !bytes.Equal(raw.Bytes(), got.Data) {
		t.Fatal("metadata update or printing altered PDF", err)
	}
	if err := handler.DeletePDFQuotation(updated.ID, updated.Version); err != nil {
		t.Fatal(err)
	}
	if _, err := handler.GetPDFQuotation(saved.ID); err == nil {
		t.Fatal("deleted quotation still available")
	}
	if _, err := handler.ReadQuotationPDF(saved.ID); err == nil {
		t.Fatal("deleted file still available")
	}
}
