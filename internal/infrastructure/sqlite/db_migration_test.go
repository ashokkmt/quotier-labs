package sqlite

import (
	"database/sql"
	"path/filepath"
	"testing"

	_ "github.com/mattn/go-sqlite3"
	"github.com/pressly/goose/v3"
	"quotierlabs/migrations"
)

func TestNewDBMigratesThroughStagedGeneration(t *testing.T) {
	path := filepath.Join(t.TempDir(), "quotierlabs.sqlite3")
	sqlDB, err := sql.Open("sqlite3", path)
	if err != nil {
		t.Fatal(err)
	}
	goose.SetBaseFS(migrations.FS)
	defer goose.SetBaseFS(nil)
	if err := goose.SetDialect("sqlite3"); err != nil {
		t.Fatal(err)
	}
	if err := goose.UpTo(sqlDB, ".", 3); err != nil {
		t.Fatal(err)
	}
	if _, err := sqlDB.Exec(`INSERT INTO companies (id, name, currency, is_active, created_at, updated_at, version) VALUES ('company-test', 'Migration Fixture', 'INR', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 1)`); err != nil {
		t.Fatal(err)
	}
	_ = sqlDB.Close()

	migrated, err := NewDB(path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { db, _ := migrated.DB(); _ = db.Close() }()
	var name string
	if err := migrated.Raw(`SELECT name FROM companies WHERE id = 'company-test'`).Scan(&name).Error; err != nil || name != "Migration Fixture" {
		t.Fatalf("staged migration lost existing data: name=%q err=%v", name, err)
	}
	if err := migrated.Exec("SELECT pdf_key FROM quotations").Error; err != nil {
		t.Fatal(err)
	}
	rollbacks, _ := filepath.Glob(path + ".rollback-*")
	if len(rollbacks) != 1 {
		t.Fatalf("expected one preserved pre-migration database, got %d", len(rollbacks))
	}
}

func TestNewDBRejectsNewerSchema(t *testing.T) {
	path := filepath.Join(t.TempDir(), "newer.sqlite3")
	db, err := NewDB(path)
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, _ := db.DB()
	if _, err := sqlDB.Exec(`INSERT INTO goose_db_version (version_id, is_applied, tstamp) VALUES (999, 1, CURRENT_TIMESTAMP)`); err != nil {
		t.Fatal(err)
	}
	_ = sqlDB.Close()
	if _, err := NewDB(path); err == nil {
		t.Fatal("expected newer schema to be rejected")
	}
}

func TestPreviousPDFDatabase(t *testing.T) {
	path := filepath.Join(t.TempDir(), "test.sqlite3")
	db, err := NewDB(path)
	if err != nil {
		t.Fatal(err)
	}
	conn, _ := db.DB()
	defer conn.Close()
	// The earlier company schema appended business details after the audit columns.
	_, err = conn.Exec(`
ALTER TABLE companies DROP COLUMN state;
ALTER TABLE companies ADD COLUMN state TEXT;
INSERT INTO companies(id,name,state,bank_details,created_at,updated_at) VALUES ('c','Example','MH','bank',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
INSERT INTO customers(id,company_id,name,created_at,updated_at) VALUES ('u','c','Customer',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
INSERT INTO quotations(id,company_id,customer_id,number,subject,issue_date,pdf_key,pdf_name,grand_total,created_at,updated_at)
VALUES ('q','c','u','Q1','Test','2026-06-29','key','test.pdf',101,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
CREATE TABLE unused(id TEXT);
INSERT INTO goose_db_version(version_id,is_applied) VALUES(13,1);
`)
	if err != nil {
		t.Fatal(err)
	}
	conn.Close()
	for range 2 {
		migrated, err := NewDB(path)
		if err != nil {
			t.Fatal(err)
		}
		sqlDB, _ := migrated.DB()
		defer sqlDB.Close()
		var count int
		if err := sqlDB.QueryRow("SELECT count(*) FROM quotations q JOIN companies c ON c.id=q.company_id WHERE q.pdf_key='key' AND q.grand_total=101 AND c.state='MH' AND c.bank_details='bank'").Scan(&count); err != nil || count != 1 || migrated.Migrator().HasTable("unused") {
			t.Fatalf("business data copy: count %d, %v", count, err)
		}
		if v, err := CurrentSchemaVersion(sqlDB); err != nil || v != 5 {
			t.Fatalf("schema %d: %v", v, err)
		}
		sqlDB.Close()
	}
	copies, _ := filepath.Glob(path + ".rollback-*")
	if len(copies) != 1 {
		t.Fatalf("expected one rollback copy: %v", copies)
	}
}

func TestVersionCollisionRefusesIncompatibleData(t *testing.T) {
	path := filepath.Join(t.TempDir(), "test.sqlite3")
	db, err := NewDB(path)
	if err != nil {
		t.Fatal(err)
	}
	conn, _ := db.DB()
	defer conn.Close()
	if _, err := conn.Exec("ALTER TABLE companies DROP COLUMN bank_details"); err != nil {
		t.Fatal(err)
	}
	conn.Close()
	if _, err := NewDB(path); err == nil {
		t.Fatal("opened an incompatible database with a matching version")
	}
}
