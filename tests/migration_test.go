package tests

import (
	"database/sql"
	"testing"

	_ "github.com/mattn/go-sqlite3"
	"github.com/pressly/goose/v3"
)

func TestMigrations(t *testing.T) {
	db, err := sql.Open("sqlite3", "file::memory:?cache=shared")
	if err != nil {
		t.Fatalf("failed to open memory db: %v", err)
	}
	defer db.Close()

	// Configure goose
	goose.SetBaseFS(nil) // Use os filesystem for migrations directory
	_ = goose.SetDialect("sqlite3")

	for range 2 {
		if err := goose.Up(db, "../migrations"); err != nil {
			t.Fatal(err)
		}
		var tables string
		if err := db.QueryRow("SELECT group_concat(name) FROM (SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name)").Scan(&tables); err != nil || tables != "companies,customers,goose_db_version,number_sequences,quotations,settings" {
			t.Fatalf("unexpected schema %q: %v", tables, err)
		}
		var versions string
		if err := db.QueryRow("SELECT group_concat(version_id) FROM (SELECT version_id FROM goose_db_version WHERE version_id>0 AND is_applied=1 ORDER BY id)").Scan(&versions); err != nil || versions != "1,2,3,4,5" {
			t.Fatalf("unexpected migration chain %q: %v", versions, err)
		}
		if err := goose.DownTo(db, "../migrations", 0); err != nil {
			t.Fatal(err)
		}
	}
}
