package backup

import (
	"bytes"
	"database/sql"
	"os"
	"path/filepath"
	"testing"

	"quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/apppaths"
	"quotierlabs/internal/infrastructure/id"
	"quotierlabs/internal/infrastructure/quotationpdf"
	"quotierlabs/internal/infrastructure/sqlite"
)

// Reopen through the same migration and managed-file checks as a desktop restart.
func compareProfiles(t *testing.T, source, restored apppaths.Paths) {
	t.Helper()
	db, err := sqlite.NewDB(restored.DBPath())
	must(t, err)
	conn, err := db.DB()
	must(t, err)
	defer conn.Close()
	tx, err := conn.Begin()
	must(t, err)
	defer tx.Rollback()
	_, err = tx.Exec("ATTACH DATABASE ? AS original", source.DBPath())
	must(t, err)
	for _, table := range []string{"companies", "customers", "settings", "number_sequences", "quotations"} {
		for _, schemas := range [][2]string{{"main", "original"}, {"original", "main"}} {
			var diff bool
			err := tx.QueryRow("SELECT EXISTS(SELECT * FROM " + schemas[0] + "." + table + " EXCEPT SELECT * FROM " + schemas[1] + "." + table + ")").Scan(&diff)
			must(t, err)
			if diff {
				t.Fatalf("different records in %s", table)
			}
		}
	}
	must(t, tx.Rollback())
	store := quotationpdf.NewStore(db, restored, id.NewULIDGenerator())
	must(t, store.Recover(t.Context()))
	quotes, err := store.Report(t.Context(), "co")
	must(t, err)
	for _, q := range quotes {
		got, err := store.Read(t.Context(), "co", q.ID)
		must(t, err)
		record, err := store.Get(t.Context(), "co", q.ID)
		must(t, err)
		rel, err := quotationpdf.Relative("co", q.ID, record.PDFKey)
		must(t, err)
		want, err := os.ReadFile(filepath.Join(source.AssetsRoot(), rel))
		must(t, err)
		if got.Name != record.PDFName || !bytes.Equal(want, got.Data) {
			t.Fatal("PDF changed", q.Number)
		}
	}
}

func TestFreshRestoreAndRollback(t *testing.T) {
	ctx := t.Context()
	src, store, svc, _ := setupPDF(t)
	must(t, svc.ConfigureAutoBackup(ctx, "co", src.BackupRoot, true))
	db, err := sql.Open("sqlite3", src.DBPath())
	must(t, err)
	defer db.Close()
	_, err = db.Exec("UPDATE companies SET bank_details='bank', logo_url='logo.png'; UPDATE customers SET phone='1234567890'")
	must(t, err)
	must(t, os.WriteFile(filepath.Join(src.AssetsRoot(), "logo.png"), []byte("test logo"), 0600))
	for i, status := range []quotation.Status{quotation.StatusSent, quotation.StatusAccepted, quotation.StatusRejected, quotation.StatusDraft, quotation.StatusCancelled} {
		_, err := store.Save(ctx, "co", quotation.Record{Subject: "Synthetic", CustomerID: "customer", IssueDate: "2024-02-29", GrandTotal: int64(i+1) * 10000, Status: status, Category: new("Equipment"), FollowUpDate: new("2024-03-02"), Notes: new("test")}, testPDF(t, 2+i%2))
		must(t, err)
	}
	info, err := svc.CreateBackup(ctx, src.BackupRoot)
	must(t, err)
	if info.Metadata.QuotationCount != 5 {
		t.Fatal(info.Metadata)
	}
	fresh, _, restore, _ := emptyProfile(t)
	must(t, restore.RestoreBackup(ctx, info.Path))
	compareProfiles(t, src, fresh)
	logo, err := os.ReadFile(filepath.Join(fresh.AssetsRoot(), "logo.png"))
	must(t, err)
	if string(logo) != "test logo" {
		t.Fatal("branding changed")
	}

	// A populated destination must retain a working, independent rollback archive.
	dest, other, replace, _ := setupPDF(t)
	prior := testPDF(t, 1)
	before, err := other.Save(ctx, "co", quotation.Record{CustomerID: "customer", Subject: "Original", GrandTotal: 12345}, prior)
	must(t, err)
	must(t, replace.RestoreBackup(ctx, info.Path))
	compareProfiles(t, src, dest)
	copies, err := filepath.Glob(filepath.Join(dest.StateRoot, "restore-backups", "*.zip"))
	must(t, err)
	if len(copies) != 1 {
		t.Fatalf("rollback copies: %v", copies)
	}
	rollback, _, recoverSvc, _ := emptyProfile(t)
	must(t, recoverSvc.RestoreBackup(ctx, copies[0]))
	reopened, err := sqlite.NewDB(rollback.DBPath())
	must(t, err)
	sqlDB, err := reopened.DB()
	must(t, err)
	defer sqlDB.Close()
	recovered := quotationpdf.NewStore(reopened, rollback, id.NewULIDGenerator())
	rows, err := recovered.Report(ctx, "co")
	must(t, err)
	if len(rows) != 1 || rows[0].ID != before.ID || rows[0].GrandTotal != before.GrandTotal {
		t.Fatal("wrong rollback generation")
	}
	file, err := recovered.Read(ctx, "co", before.ID)
	must(t, err)
	if !bytes.Equal(file.Data, prior.Data) {
		t.Fatal("rollback PDF differs")
	}
}
