package quotationpdf

import (
	"bytes"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"

	"gorm.io/gorm"
	"quotierlabs/internal/domain"
	"quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/apppaths"
	"quotierlabs/internal/infrastructure/sqlite"
)

const MaxBytes = 25 << 20
const Directory = "quotations"

// A snapshot must retain the same files from VACUUM through the last archive write.
var Files sync.RWMutex

type Store struct {
	root string
	db   *gorm.DB
	repo *sqlite.PDFQuotationRepository
	ids  domain.IDGenerator
}

func NewStore(db *gorm.DB, paths apppaths.Paths, ids domain.IDGenerator) *Store {
	return &Store{paths.AssetsRoot(), db, sqlite.NewPDFQuotationRepository(db), ids}
}

type Attachment struct {
	Name string `json:"name"`
	Data []byte `json:"data"`
}

var (
	header     = regexp.MustCompile("^%PDF-(1\\.[0-7]|2\\.0)[\\r\\n]")
	trailer    = regexp.MustCompile("startxref\\s+([0-9]+)\\s+%%EOF\\s*$")
	xref       = regexp.MustCompile("^(xref\\s+[0-9]+\\s+[0-9]+\\s|[0-9]+\\s+[0-9]+\\s+obj\\s*<<)")
	component  = regexp.MustCompile("^[A-Za-z0-9_-]+$")
	keyPattern = regexp.MustCompile("^[0-9A-HJKMNP-TV-Z]{26}_[0-9a-f]{64}$")
)

// Check the PDF envelope and final cross-reference pointer without rendering the file.
func Validate(raw []byte) error {
	if len(raw) > MaxBytes {
		return errors.New("PDF exceeds the 25 MiB limit")
	}
	end := trailer.FindSubmatch(raw[max(0, len(raw)-1024):])
	if !header.Match(raw) || end == nil {
		return errors.New("invalid or incomplete PDF")
	}
	offset, err := strconv.Atoi(string(end[1]))
	if err != nil || offset >= len(raw) || !xref.Match(raw[offset:]) || !bytes.Contains(raw, []byte("/Root")) {
		return errors.New("invalid PDF cross-reference")
	}
	return nil
}

func readFile(f *os.File) ([]byte, error) {
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Size() > MaxBytes {
		return nil, errors.New("select a regular PDF up to 25 MiB")
	}
	raw, err := io.ReadAll(io.LimitReader(f, MaxBytes+1))
	if err != nil {
		return nil, err
	}
	return raw, Validate(raw)
}

// Only the native dialog supplies local paths. Dropped files arrive as bytes.
func Selected(path string) (*Attachment, error) {
	if path == "" {
		return nil, nil
	}
	if !strings.EqualFold(filepath.Ext(path), ".pdf") {
		return nil, errors.New("select a PDF file")
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	raw, err := readFile(f)
	if err != nil {
		return nil, err
	}
	return &Attachment{filepath.Base(path), raw}, nil
}

func Relative(company, quote, key string) (string, error) {
	if !component.MatchString(company) || !component.MatchString(quote) || !keyPattern.MatchString(key) {
		return "", errors.New("invalid managed PDF reference")
	}
	return filepath.Join(Directory, company, quote, key+".pdf"), nil
}

func digest(raw []byte) string {
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:])
}

func readManaged(root *os.Root, rel, key string) ([]byte, error) {
	f, err := root.Open(rel)
	if err != nil {
		return nil, fmt.Errorf("quotation PDF unavailable, replace it or restore a backup: %w", err)
	}
	raw, err := readFile(f)
	if err != nil {
		return nil, err
	}
	if digest(raw) != key[27:] {
		return nil, errors.New("quotation PDF changed on disk, replace it or restore a backup")
	}
	return raw, nil
}

func (s *Store) Read(ctx context.Context, company, quote string) (*Attachment, error) {
	Files.RLock()
	defer Files.RUnlock()
	q, err := s.repo.GetByID(ctx, quote, company)
	if err != nil {
		return nil, err
	}
	rel, err := Relative(company, q.ID, q.PDFKey)
	if err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(s.root)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	raw, err := readManaged(root, rel, q.PDFKey)
	if err != nil {
		return nil, err
	}
	return &Attachment{q.PDFName, raw}, nil
}

// A fresh exclusive file is invisible to readers until its database reference commits.
func stage(root *os.Root, rel, key string, data []byte) error {
	if err := root.MkdirAll(filepath.Dir(rel), 0700); err != nil {
		return err
	}
	f, err := root.OpenFile(rel, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	err = errors.Join(err, f.Close())
	if err == nil {
		_, err = readManaged(root, rel, key)
	}
	if err != nil {
		_ = root.Remove(rel)
	}
	return err
}

func (s *Store) Save(ctx context.Context, company string, q quotation.Record, file *Attachment) (*quotation.Record, error) {
	if file == nil {
		return nil, errors.New("select a quotation PDF")
	}
	if !strings.EqualFold(filepath.Ext(file.Name), ".pdf") || filepath.Base(file.Name) != file.Name {
		return nil, errors.New("select a PDF filename without a path")
	}
	if err := Validate(file.Data); err != nil {
		return nil, err
	}
	Files.Lock()
	defer Files.Unlock()
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	q.CompanyID = company
	var old string
	if q.ID == "" {
		q.ID = s.ids.Generate()
	} else {
		prev, err := s.repo.GetByID(ctx, q.ID, company)
		if err != nil {
			return nil, err
		}
		if prev.Version != q.Version {
			return nil, domain.ErrConflict
		}
		old, err = Relative(company, q.ID, prev.PDFKey)
		if err != nil {
			return nil, err
		}
		q.AuditMetadata = prev.AuditMetadata
		q.Status = prev.Status
	}
	q.PDFKey = s.ids.Generate() + "_" + digest(file.Data)
	q.PDFName = file.Name
	rel, err := Relative(company, q.ID, q.PDFKey)
	if err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(s.root)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	if err = stage(root, rel, q.PDFKey, file.Data); err != nil {
		return nil, err
	}
	if err = ctx.Err(); err == nil {
		if old == "" {
			err = s.repo.Create(ctx, &q)
		} else {
			err = s.repo.Update(ctx, &q)
		}
	}
	if err != nil {
		return nil, errors.Join(err, root.Remove(rel))
	}
	if old != "" {
		_ = root.Remove(old) // Retry interrupted cleanup at startup.
	}
	return &q, nil
}

// Recover only removes files in the generated namespace after a successful reference scan.
func (s *Store) Recover(ctx context.Context) error {
	Files.Lock()
	defer Files.Unlock()
	db, err := s.db.DB()
	if err != nil {
		return err
	}
	live, _, err := References(ctx, db, "")
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(s.root)
	if err != nil {
		return err
	}
	defer root.Close()
	if _, err := root.Lstat(Directory); len(live) == 0 && errors.Is(err, os.ErrNotExist) {
		return nil
	}
	// Only read a current PDF if there is another copy to retire in its directory.
	current := make(map[string]string, len(live))
	for name := range live {
		rel := filepath.FromSlash(name)
		current[filepath.Dir(rel)] = rel
	}
	return fs.WalkDir(root.FS(), Directory, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.Type().IsRegular() || live[path] != "" {
			return nil
		}
		parts := strings.Split(path, "/")
		if len(parts) != 4 || !strings.HasSuffix(path, ".pdf") {
			return nil
		}
		rel, err := Relative(parts[1], parts[2], strings.TrimSuffix(parts[3], ".pdf"))
		if err != nil {
			return nil
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if active := current[filepath.Dir(rel)]; active != "" {
			key := strings.TrimSuffix(filepath.Base(active), ".pdf")
			if _, err := readManaged(root, active, key); err != nil {
				return err
			}
		}
		return root.Remove(rel)
	})
}

// References maps portable asset names to their expected file digests in a single database generation.
func References(ctx context.Context, db *sql.DB, company string) (map[string]string, int, error) {
	rows, err := db.QueryContext(ctx, "SELECT company_id,id,pdf_key FROM quotations WHERE deleted_at IS NULL")
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	live := map[string]string{}
	count := 0
	for rows.Next() {
		var co, quote, key string
		if err := rows.Scan(&co, &quote, &key); err != nil {
			return nil, 0, err
		}
		rel, err := Relative(co, quote, key)
		if err != nil {
			return nil, 0, err
		}
		live[filepath.ToSlash(rel)] = key[27:]
		if co == company {
			count++
		}
	}
	return live, count, rows.Err()
}

type Page struct {
	Items []quotation.Record
	Total int
}

func (s *Store) List(ctx context.Context, company string, filter domain.QuotationListFilter) (*Page, error) {
	if filter.Limit < 1 || filter.Limit > 100 || filter.Offset < 0 {
		return nil, errors.New("invalid quotation page")
	}
	items, err := s.repo.List(ctx, company, filter)
	if err != nil {
		return nil, err
	}
	count, err := s.repo.Count(ctx, company, filter)
	if err != nil {
		return nil, err
	}
	return &Page{Items: items, Total: count}, nil
}

func (s *Store) Get(ctx context.Context, company, quote string) (*quotation.Record, error) {
	return s.repo.GetByID(ctx, quote, company)
}

func (s *Store) Update(ctx context.Context, company string, q quotation.Record) (*quotation.Record, error) {
	Files.Lock()
	defer Files.Unlock()
	prev, err := s.Get(ctx, company, q.ID)
	if err != nil {
		return nil, err
	}
	if q.Version != prev.Version {
		return nil, domain.ErrConflict
	}
	q.CompanyID = company
	q.AuditMetadata = prev.AuditMetadata
	q.PDFKey, q.PDFName = prev.PDFKey, prev.PDFName
	if err := s.repo.Update(ctx, &q); err != nil {
		return nil, err
	}
	return &q, nil
}

func (s *Store) Delete(ctx context.Context, company, quote string, version int) error {
	Files.Lock()
	defer Files.Unlock()
	prev, err := s.Get(ctx, company, quote)
	if err != nil {
		return err
	}
	rel, err := Relative(company, quote, prev.PDFKey)
	if err != nil {
		return err
	}
	if err = s.repo.Delete(ctx, quote, company, version); err != nil {
		return err
	}
	// The record is now deleted. Startup recovery retries any interrupted removal.
	if root, err := os.OpenRoot(s.root); err == nil {
		defer root.Close()
		_ = root.Remove(rel)
	}
	return nil
}

func (s *Store) Report(ctx context.Context, company string) ([]quotation.ReportRow, error) {
	return s.repo.Report(ctx, company)
}
