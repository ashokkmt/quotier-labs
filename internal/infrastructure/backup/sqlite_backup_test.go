package backup_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	appsqlite "quotierlabs/internal/infrastructure/sqlite"

	backup_domain "quotierlabs/internal/domain/backup"
	"quotierlabs/internal/infrastructure/apppaths"
	"quotierlabs/internal/infrastructure/backup"
)

func TestBackupAndRestore(t *testing.T) {
	tempDir, err := os.MkdirTemp("", "quotierlabs_test_backup_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	dbPath := filepath.Join(tempDir, "source.db")
	db, err := appsqlite.NewDB(dbPath)
	if err != nil {
		t.Fatalf("failed to open source db: %v", err)
	}

	if err := db.Exec("INSERT INTO companies(id,name,created_at,updated_at) VALUES ('comp-1','test-record',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").Error; err != nil {
		t.Fatal(err)
	}
	svc := backup.NewSQLiteBackupService(db, apppaths.Paths{TempRoot: tempDir})

	backupPath := filepath.Join(tempDir, "backup.zip")
	meta := backup_domain.BackupMetadata{
		FormatVersion: 1,
		AppVersion:    "1.0.0",
		SchemaVersion: 5,
		CompanyID:     "comp-1",
		CompanyName:   "Test",
		CreatedAt:     time.Now(),
	}

	// 1. Create Backup
	assetsRoot := filepath.Join(tempDir, "assets")
	if err := os.MkdirAll(assetsRoot, 0700); err != nil {
		t.Fatal(err)
	}
	info, err := svc.CreateBackup(context.Background(), backupPath, meta, assetsRoot)
	if err != nil {
		t.Fatalf("create backup failed: %v", err)
	}
	if info.Size == 0 {
		t.Errorf("expected backup size > 0")
	}

	// 2. Validate Backup
	valRes, err := svc.ValidateBackup(context.Background(), backupPath)
	if err != nil {
		t.Fatalf("validate backup failed: %v", err)
	}
	if !valRes.IsValid {
		t.Errorf("expected backup to be valid, got error: %s", valRes.Error)
	}
	if valRes.Info.Metadata.CompanyName != "Test" {
		t.Errorf("expected metadata company Test, got %s", valRes.Info.Metadata.CompanyName)
	}

	// 3. Restore Backup to a new path
	restorePath := filepath.Join(tempDir, "restored.db")
	// For testing, we pass restorePath as the currentDBPath.
	err = svc.RestoreBackup(context.Background(), backupPath, restorePath, filepath.Join(tempDir, "restored-assets"))
	if err != nil {
		t.Fatalf("restore backup failed: %v", err)
	}

	// 4. Verify restored data
	restoredDB, err := gorm.Open(sqlite.Open(restorePath), &gorm.Config{})
	if err != nil {
		t.Fatalf("failed to open restored db: %v", err)
	}

	conn, _ := restoredDB.DB()
	defer conn.Close()
	var name string
	err = restoredDB.Raw("SELECT name FROM companies LIMIT 1").Scan(&name).Error
	if err != nil || name != "test-record" {
		t.Fatalf("failed to read from restored db, name=%s, err=%v", name, err)
	}
}

func TestBackupRejectsMissingQuotationTable(t *testing.T) {
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "source.db")
	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	assets := filepath.Join(tempDir, "assets")
	if err := os.MkdirAll(assets, 0700); err != nil {
		t.Fatal(err)
	}
	svc := backup.NewSQLiteBackupService(db, apppaths.Paths{TempRoot: tempDir})
	archive := filepath.Join(tempDir, "retired.zip")
	if _, err := svc.CreateBackup(context.Background(), archive, backup_domain.BackupMetadata{FormatVersion: 1, AppVersion: "test", SchemaVersion: 1, CompanyID: "comp", CreatedAt: time.Now()}, assets); err == nil {
		t.Fatal("backup without quotation metadata was accepted")
	}
}

func TestValidateInvalidBackup(t *testing.T) {
	tempDir, err := os.MkdirTemp("", "quotierlabs_test_invalid_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	invalidZipPath := filepath.Join(tempDir, "invalid.zip")
	_ = os.WriteFile(invalidZipPath, []byte("not a zip file"), 0644)

	svc := backup.NewSQLiteBackupService(nil, apppaths.Paths{TempRoot: tempDir})
	valRes, err := svc.ValidateBackup(context.Background(), invalidZipPath)
	if err != nil {
		t.Fatalf("unexpected error validating invalid zip: %v", err)
	}
	if valRes.IsValid {
		t.Errorf("expected validation to fail for invalid zip")
	}
}
