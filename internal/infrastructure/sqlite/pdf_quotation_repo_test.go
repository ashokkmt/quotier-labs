package sqlite_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"quotierlabs/internal/domain"
	"quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/sqlite"
)

func TestPDFQuotationRepository(t *testing.T) {
	db := setupTestDB(t)
	ctx := context.Background()
	for _, co := range []string{"a", "b"} {
		if err := db.Exec("INSERT INTO companies(id,name,currency,created_at,updated_at) VALUES (?,?,'INR',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)", co, co).Error; err != nil {
			t.Fatal(err)
		}
		if err := db.Exec("INSERT INTO customers(id,company_id,name,created_at,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)", "customer-"+co, co, "Customer "+co).Error; err != nil {
			t.Fatal(err)
		}
	}
	repo := sqlite.NewPDFQuotationRepository(db)
	q := quotation.Record{
		CompanyID: "a", CustomerID: "customer-a", Number: "QT-2026-0001", IssueDate: "2026-06-29",
		Subject: "Gantry Crane", PDFName: "June.PDF", PDFKey: "key1",
		NetAmount: new(int64(217100000)), GSTRateBps: new(int64(1800)),
		Category: new("Equipment"), Notes: new("note"), ValidUntil: new("2026-07-10"), FollowUpDate: new("2026-07-01"),
	}
	if err := repo.Create(ctx, &q); err != nil {
		t.Fatal(err)
	}
	if q.ID == "" || q.Status != quotation.StatusDraft || q.Version != 1 || q.GrandTotal != 256178000 {
		t.Fatal(q)
	}
	stored, err := repo.GetByID(ctx, q.ID, "a")
	if err != nil || stored.CreatedAt.IsZero() || *stored.GSTAmount != 39078000 || *stored.GSTRateBps != 1800 || *stored.FollowUpDate != "2026-07-01" || *stored.Notes != "note" {
		t.Fatal(stored, err)
	}
	if _, err := repo.GetByID(ctx, q.ID, "b"); !errors.Is(err, domain.ErrNotFound) {
		t.Fatal(err)
	}
	second := quotation.Record{CompanyID: "a", CustomerID: "customer-b", Subject: "Other", IssueDate: "2026-01-20", PDFName: "second.pdf", PDFKey: "key2", GrandTotal: 35000}
	if err := repo.Create(ctx, &second); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("foreign customer: %v", err)
	}
	second.CustomerID = "customer-a"
	second.Number = " qt-2026-0001 "
	if err := repo.Create(ctx, &second); !errors.Is(err, domain.ErrDuplicateNumber) {
		t.Fatalf("duplicate: %v", err)
	}
	second.Number = ""
	if err := repo.Create(ctx, &second); err != nil || second.Number != "QT-2026-0002" {
		t.Fatal(second, err)
	}
	other := quotation.Record{CompanyID: "b", CustomerID: "customer-b", Number: q.Number, Subject: q.Subject, PDFName: q.PDFName, PDFKey: "key3"}
	if err := repo.Create(ctx, &other); err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("UPDATE quotations SET customer_id='customer-b' WHERE id=?", q.ID).Error; err == nil {
		t.Fatal("cross-company FK missing")
	}
	if err := db.Exec("UPDATE quotations SET gst_amount=1 WHERE id=?", q.ID).Error; err == nil {
		t.Fatal("invalid price persisted")
	}
	if err := db.Exec("UPDATE quotations SET status='UNKNOWN' WHERE id=?", q.ID).Error; err == nil {
		t.Fatal("unknown status accepted")
	}
	start := time.Date(2026, 6, 29, 0, 0, 0, 0, time.UTC)
	filter := domain.QuotationListFilter{StartDate: &start, EndDate: &start, Search: new("Crane"), MinAmount: new(int64(256178000))}
	if n, err := repo.Count(ctx, "a", filter); err != nil || n != 1 {
		t.Fatal(n, err)
	}
	rows, err := repo.List(ctx, "a", domain.QuotationListFilter{Limit: 1})
	if err != nil || len(rows) != 1 || rows[0].ID != q.ID {
		t.Fatal(rows, err)
	}
	q.Status = quotation.StatusSent
	if err := repo.Update(ctx, &q); err != nil {
		t.Fatal(err)
	}
	if err := repo.Update(ctx, stored); !errors.Is(err, domain.ErrConflict) {
		t.Fatal(err)
	}
	q.Number = second.Number
	if err := repo.Update(ctx, &q); !errors.Is(err, domain.ErrDuplicateNumber) {
		t.Fatal(err)
	}
	q.Number = "CUSTOM-1"
	q.PDFKey = "replacement"
	q.NetAmount, q.GSTRateBps, q.Category, q.ValidUntil = nil, nil, nil, nil
	q.GrandTotal = 15000
	if err := repo.Update(ctx, &q); err != nil {
		t.Fatal(err)
	}
	s, err := repo.GetByID(ctx, q.ID, "a")
	if err != nil || s.Version != 3 || s.Status != quotation.StatusSent || s.GSTAmount != nil || s.NetAmount != nil || s.GSTRateBps != nil || s.GrandTotal != 15000 || s.PDFKey != "replacement" || s.Category != nil || s.ValidUntil != nil || s.Number != "CUSTOM-1" {
		t.Fatal(s, err)
	}
	report, err := repo.Report(ctx, "a")
	if err != nil || len(report) != 2 || report[0].ID != q.ID || report[0].GrandTotal != 15000 || report[0].Status != quotation.StatusSent || report[0].CustomerName != "Customer a" || report[0].FollowUpDate == nil || *report[0].FollowUpDate != "2026-07-01" {
		t.Fatalf("report after replacement: %+v %v", report, err)
	}
	for _, status := range []quotation.Status{quotation.StatusAccepted, quotation.StatusRejected, quotation.StatusCancelled, quotation.StatusDraft} {
		q.Status = status
		if err := repo.Update(ctx, &q); err != nil {
			t.Fatal(err)
		}
		got, err := repo.GetByID(ctx, q.ID, "a")
		if err != nil || got.Status != status {
			t.Fatal(got, err)
		}
	}
	if err := repo.Delete(ctx, q.ID, "a", 1); !errors.Is(err, domain.ErrConflict) {
		t.Fatal(err)
	}
	if err := repo.Delete(ctx, q.ID, "a", q.Version); err != nil {
		t.Fatal(err)
	}
	if n, err := repo.Count(ctx, "a", domain.QuotationListFilter{}); err != nil || n != 1 {
		t.Fatal(n, err)
	}
	report, err = repo.Report(ctx, "a")
	if err != nil || len(report) != 1 || report[0].ID != second.ID {
		t.Fatalf("report after deletion: %+v %v", report, err)
	}
	if _, err := repo.GetByID(ctx, q.ID, "a"); !errors.Is(err, domain.ErrNotFound) {
		t.Fatal(err)
	}
}
