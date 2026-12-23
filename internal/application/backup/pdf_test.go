package backup

import (
	"archive/zip"
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/go-pdf/fpdf"
	"go.uber.org/zap"
	"quotierlabs/internal/domain"
	backupdomain "quotierlabs/internal/domain/backup"
	"quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/appidentity"
	"quotierlabs/internal/infrastructure/apppaths"
	infra "quotierlabs/internal/infrastructure/backup"
	"quotierlabs/internal/infrastructure/id"
	"quotierlabs/internal/infrastructure/quotationpdf"
	"quotierlabs/internal/infrastructure/sqlite"
)

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func testPDF(t *testing.T, pages int) *quotationpdf.Attachment {
	pdf := fpdf.New("P", "mm", "A4", "")
	for range pages {
		pdf.AddPage()
		pdf.Line(10, 10, 100, 100)
	}
	var b bytes.Buffer
	must(t, pdf.Output(&b))
	return &quotationpdf.Attachment{Name: "drawing.PDF", Data: b.Bytes()}
}

func setupPDF(t *testing.T) (apppaths.Paths, *quotationpdf.Store, *Service, *AutoBackupManager) {
	t.Helper()
	p, store, svc, auto := emptyProfile(t)
	db, err := sql.Open("sqlite3", p.DBPath())
	must(t, err)
	defer db.Close()
	_, err = db.Exec("INSERT INTO companies(id,name,currency,is_active,created_at,updated_at) VALUES ('co','Test','INR',1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
	must(t, err)
	_, err = db.Exec("INSERT INTO customers(id,company_id,name,created_at,updated_at) VALUES ('customer','co','Test',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
	must(t, err)

	return p, store, svc, auto
}

func emptyProfile(t *testing.T) (apppaths.Paths, *quotationpdf.Store, *Service, *AutoBackupManager) {
	t.Helper()
	dir := t.TempDir()
	p := apppaths.Paths{DataRoot: dir, StateRoot: dir, TempRoot: dir, BackupRoot: filepath.Join(dir, "backups")}
	for _, d := range []string{filepath.Dir(p.DBPath()), p.AssetsRoot(), p.BackupRoot} {
		must(t, os.MkdirAll(d, 0700))
	}
	db, err := sqlite.NewDB(p.DBPath())
	must(t, err)
	conn, err := db.DB()
	must(t, err)
	t.Cleanup(func() { _ = conn.Close() })
	ids := id.NewULIDGenerator()
	settings := sqlite.NewSettingsRepository(db)
	companies := sqlite.NewCompanyRepository(db)
	schema, err := sqlite.TargetSchemaVersion()
	must(t, err)
	svc := NewService(infra.NewSQLiteBackupService(db, p), companies, sqlite.NewCustomerRepository(db), settings, ids, p.DBPath(), appidentity.BuildInfo{Channel: "development"}, p, schema)
	return p, quotationpdf.NewStore(db, p, ids), svc, NewAutoBackupManager(zap.NewNop(), svc, settings, companies)
}

func TestPDFReplacement(t *testing.T) {
	ctx := t.Context()
	p, store, _, _ := setupPDF(t)
	a, b := testPDF(t, 2), testPDF(t, 3)
	source := filepath.Join(p.TempRoot, a.Name)
	must(t, os.WriteFile(source, a.Data, 0600))
	if result, err := quotationpdf.Selected(""); err != nil || result != nil {
		t.Fatal("cancelled picker", err)
	}
	picked, err := quotationpdf.Selected(source)
	must(t, err)
	q, err := store.Save(ctx, "co", quotation.Record{CustomerID: "customer", Subject: "Crane", Status: quotation.StatusSent, GrandTotal: 100}, picked)
	must(t, err)
	must(t, os.Rename(source, source+".moved"))
	if _, err := store.Read(ctx, "other", q.ID); !errors.Is(err, domain.ErrNotFound) {
		t.Fatal(err)
	}
	if _, err := store.Save(ctx, "other", *q, b); !errors.Is(err, domain.ErrNotFound) {
		t.Fatal(err)
	}
	prev, err := quotationpdf.Relative("co", q.ID, q.PDFKey)
	must(t, err)
	old := filepath.Join(p.AssetsRoot(), prev)
	cancelled, cancel := context.WithCancel(ctx)
	cancel()
	if _, err := store.Save(cancelled, "co", *q, b); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	bad := *q
	bad.CustomerID = "missing"
	if _, err := store.Save(ctx, "co", bad, b); !errors.Is(err, domain.ErrNotFound) {
		t.Fatal(err)
	}
	for _, f := range []*quotationpdf.Attachment{nil, {Name: "copy.exe", Data: b.Data}, {Name: "bad.pdf", Data: []byte("%PDF-1.4\n%%EOF")}, {Name: "large.pdf", Data: make([]byte, quotationpdf.MaxBytes+1)}} {
		if _, err := store.Save(ctx, "co", *q, f); err == nil {
			t.Fatal("invalid replacement succeeded")
		}
	}
	entries, err := os.ReadDir(filepath.Dir(old))
	must(t, err)
	if len(entries) != 1 {
		t.Fatal("left staged files", entries)
	}
	got, err := store.Read(ctx, "co", q.ID)
	must(t, err)
	if !bytes.Equal(got.Data, a.Data) {
		t.Fatal("lost previous PDF")
	}
	q.GrandTotal = 200
	q.Status = quotation.StatusDraft
	updated, err := store.Save(ctx, "co", *q, b)
	must(t, err)
	if updated.ID != q.ID || updated.Version != 2 || updated.Status != quotation.StatusSent || updated.GrandTotal != 200 {
		t.Fatal(updated)
	}
	if _, err := os.Stat(old); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("old copy retained")
	}
	if _, err := store.Save(ctx, "co", *q, a); !errors.Is(err, domain.ErrConflict) {
		t.Fatal(err)
	}
	// Simulate interruption after commit but before cleanup.
	must(t, os.WriteFile(old, a.Data, 0600))
	current, err := quotationpdf.Relative("co", updated.ID, updated.PDFKey)
	must(t, err)
	current = filepath.Join(p.AssetsRoot(), current)
	must(t, os.Rename(current, current+".moved"))
	if store.Recover(ctx) == nil {
		t.Fatal("cleanup ignored missing current PDF")
	}
	if _, err := os.Stat(old); err != nil {
		t.Fatal("cleanup lost recoverable file", err)
	}
	must(t, os.Rename(current+".moved", current))
	must(t, store.Recover(ctx))
	if _, err := os.Stat(old); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("orphan retained")
	}
	got, err = store.Read(ctx, "co", q.ID)
	must(t, err)
	if !bytes.Equal(got.Data, b.Data) {
		t.Fatal("wrong replacement")
	}
}

func TestQuotationPDFBackupAndRecovery(t *testing.T) {
	ctx := t.Context()
	p, store, svc, auto := setupPDF(t)
	file := testPDF(t, 2)
	q, err := store.Save(ctx, "co", quotation.Record{CustomerID: "customer", Subject: "Crane", GrandTotal: 100}, file)
	must(t, err)
	legacy := filepath.Join(p.TempRoot, "incompatible.zip")
	_, err = svc.backupRepo.CreateBackup(ctx, legacy, backupdomain.BackupMetadata{FormatVersion: 1, SchemaVersion: 4}, p.AssetsRoot())
	if err == nil {
		t.Fatal("backup created with mismatched schema metadata")
	}
	info, err := svc.CreateBackup(ctx, p.BackupRoot)
	must(t, err)
	if info.Metadata.QuotationCount != 1 {
		t.Fatal(info)
	}
	must(t, svc.ConfigureAutoBackup(ctx, "co", p.BackupRoot, true))
	auto.runBackupIfEnabled(ctx)
	if svc.GetAutoBackupSettings(ctx, "co").LastStatus != "ok" {
		t.Fatal("automatic backup failed")
	}
	archives, err := filepath.Glob(filepath.Join(p.BackupRoot, "*.zip"))
	must(t, err)
	if len(archives) != 2 {
		t.Fatal(archives)
	}
	for _, path := range archives {
		check, err := svc.ValidateBackup(ctx, path)
		must(t, err)
		if !check.IsValid || check.Info.Metadata.QuotationCount != 1 {
			t.Fatal(check)
		}
	}
	// Retention must leave older applications' backups alone even after the age limit.
	oldArchive := filepath.Join(p.BackupRoot, "quotierlabs-backup-original.zip")
	other, _, older, _ := setupPDF(t)
	prior, err := sql.Open("sqlite3", other.DBPath())
	must(t, err)
	_, err = prior.Exec("DELETE FROM goose_db_version WHERE version_id>4")
	must(t, err)
	must(t, prior.Close())
	_, err = older.backupRepo.CreateBackup(ctx, oldArchive, backupdomain.BackupMetadata{FormatVersion: 1, SchemaVersion: 4}, other.AssetsRoot())
	must(t, err)
	if err := svc.RestoreBackup(ctx, oldArchive); err == nil {
		t.Fatal("incompatible backup promoted")
	}
	oldDate := time.Now().AddDate(0, 0, -45)
	must(t, os.Chtimes(oldArchive, oldDate, oldDate))
	svc.PruneAutomaticBackups(ctx, p.BackupRoot)
	if _, err := os.Stat(oldArchive); err != nil {
		t.Fatal("removed incompatible backup", err)
	}
	// Remove the PDF from both the archive and manifest, leaving the database reference.
	broken := filepath.Join(p.TempRoot, "broken.zip")
	omitPDF(t, info.Path, broken)
	if err := svc.RestoreBackup(ctx, broken); err == nil {
		t.Fatal("restored dangling reference")
	}
	rel, err := quotationpdf.Relative("co", q.ID, q.PDFKey)
	must(t, err)
	managed := filepath.Join(p.AssetsRoot(), rel)
	must(t, os.WriteFile(managed, testPDF(t, 1).Data, 0600))
	if _, err := store.Read(ctx, "co", q.ID); err == nil {
		t.Fatal("unexpected file change accepted")
	}
	if _, err := svc.CreateBackup(ctx, p.BackupRoot); !errors.Is(err, backupdomain.ErrDamagedPDF) {
		t.Fatal(err)
	}
	must(t, os.Remove(managed))
	if _, err := svc.CreateBackup(ctx, p.BackupRoot); !errors.Is(err, backupdomain.ErrDamagedPDF) {
		t.Fatal(err)
	}
	must(t, svc.RestoreBackup(ctx, info.Path))
	for _, name := range []string{p.DBPath(), p.AssetsRoot()} {
		copies, err := filepath.Glob(name + ".before-restore-*")
		must(t, err)
		if len(copies) != 1 {
			t.Fatalf("missing rollback copy of %s", name)
		}
	}
	db, err := sqlite.NewDB(p.DBPath())
	must(t, err)
	conn, err := db.DB()
	must(t, err)
	defer conn.Close()
	restored, err := quotationpdf.NewStore(db, p, id.NewULIDGenerator()).Read(ctx, "co", q.ID)
	must(t, err)
	if !bytes.Equal(restored.Data, file.Data) {
		t.Fatal("restored PDF differs")
	}
}

func omitPDF(t *testing.T, source, dest string) {
	t.Helper()
	r, err := zip.OpenReader(source)
	must(t, err)
	defer r.Close()
	f, err := os.Create(dest)
	must(t, err)
	w := zip.NewWriter(f)
	for _, entry := range r.File {
		if strings.HasSuffix(entry.Name, ".pdf") {
			continue
		}
		if entry.Name != "manifest.json" {
			must(t, w.Copy(entry))
			continue
		}
		in, err := entry.Open()
		must(t, err)
		var m struct {
			Version int               `json:"format_version"`
			Files   map[string]string `json:"files"`
		}
		must(t, json.NewDecoder(in).Decode(&m))
		must(t, in.Close())
		for path := range m.Files {
			if strings.HasSuffix(path, ".pdf") {
				delete(m.Files, path)
			}
		}
		out, err := w.Create(entry.Name)
		must(t, err)
		must(t, json.NewEncoder(out).Encode(m))
	}
	must(t, w.Close())
	must(t, f.Close())
}

func TestBackupDuringReplacement(t *testing.T) {
	ctx := t.Context()
	p, store, svc, _ := setupPDF(t)
	q, err := store.Save(ctx, "co", quotation.Record{CustomerID: "customer", Subject: "Crane"}, testPDF(t, 1))
	must(t, err)
	done := make(chan error, 1)
	go func() { _, err := svc.CreateBackup(ctx, p.BackupRoot); done <- err }()
	_, err = store.Save(ctx, "co", *q, testPDF(t, 3))
	must(t, err)
	must(t, <-done)
}
