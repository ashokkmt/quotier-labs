package sqlite

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/mattn/go-sqlite3"
	"gorm.io/gorm"
	"quotierlabs/internal/domain"
	"quotierlabs/internal/domain/quotation"
	"quotierlabs/internal/infrastructure/id"
)

type PDFQuotationRepository struct{ db *gorm.DB }

func NewPDFQuotationRepository(db *gorm.DB) *PDFQuotationRepository {
	return &PDFQuotationRepository{db: db}
}

func (r *PDFQuotationRepository) active(ctx context.Context, companyID string) *gorm.DB {
	return GetDB(ctx, r.db).Table("quotations").Where("company_id = ? AND deleted_at IS NULL", companyID)
}

func checkCustomer(tx *gorm.DB, q *quotation.Record) error {
	var customer CustomerModel
	err := tx.Select("name").Where("company_id = ? AND id = ?", q.CompanyID, q.CustomerID).Take(&customer).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return domain.ErrNotFound
	}
	if err != nil {
		return err
	}
	q.CustomerName = customer.Name
	return nil
}

func quotationError(err error) error {
	var sqlErr sqlite3.Error
	if errors.As(err, &sqlErr) && sqlErr.ExtendedCode == sqlite3.ErrConstraintUnique && strings.Contains(sqlErr.Error(), "quotations.company_id, quotations.number") {
		return domain.ErrDuplicateNumber
	}
	return err
}

// Reserve in the same transaction as the insert. A manual number can occupy a future slot.
func nextPDFNumber(tx *gorm.DB, companyID string, year int) (string, error) {
	for {
		var seq int
		err := tx.Raw(`INSERT INTO number_sequences
    (id,company_id,document_type,prefix,pattern,current_value,year,created_at,updated_at)
    VALUES (?,?,'QUOTATION','QT','{PREFIX}-{YYYY}-{0000}',1,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
    ON CONFLICT(company_id,document_type,year) DO UPDATE SET
      current_value=current_value+1,version=version+1,updated_at=CURRENT_TIMESTAMP
    RETURNING current_value`, id.NewULIDGenerator().Generate(), companyID, year).Row().Scan(&seq)
		if err != nil {
			return "", err
		}
		number := fmt.Sprintf("QT-%d-%04d", year, seq)
		var count int64
		if err := tx.Table("quotations").Where("company_id = ? AND number = ?", companyID, number).Count(&count).Error; err != nil {
			return "", err
		}
		if count == 0 {
			return number, nil
		}
	}
}

func (r *PDFQuotationRepository) Create(ctx context.Context, q *quotation.Record) error {
	row := *q
	if row.ID == "" {
		row.ID = id.NewULIDGenerator().Generate()
	}
	if row.Status == "" {
		row.Status = quotation.StatusDraft
	}
	if row.IssueDate == "" {
		row.IssueDate = time.Now().Format(time.DateOnly)
	}
	row.AuditMetadata = domain.AuditMetadata{Version: 1}
	err := GetDB(ctx, r.db).Transaction(func(tx *gorm.DB) error {
		if strings.TrimSpace(row.Number) == "" {
			issued, err := time.Parse(time.DateOnly, row.IssueDate)
			if err != nil {
				return &domain.ValidationError{Field: "issue_date", Message: "invalid issue date"}
			}
			number, err := nextPDFNumber(tx, row.CompanyID, issued.Year())
			if err != nil {
				return err
			}
			row.Number = number
		}
		if err := row.Validate(); err != nil {
			return err
		}
		if err := checkCustomer(tx, &row); err != nil {
			return err
		}
		return tx.Table("quotations").Create(&row).Error
	})
	if err != nil {
		return quotationError(err)
	}
	*q = row
	return nil
}

func (r *PDFQuotationRepository) Update(ctx context.Context, q *quotation.Record) error {
	row := *q
	if err := row.Validate(); err != nil {
		return err
	}
	row.Version++
	row.UpdatedAt = time.Now().UTC()
	err := GetDB(ctx, r.db).Transaction(func(tx *gorm.DB) error {
		if err := checkCustomer(tx, &row); err != nil {
			return err
		}
		res := tx.Table("quotations").Where("company_id = ? AND id = ? AND version = ? AND deleted_at IS NULL", row.CompanyID, row.ID, q.Version).
			Select("*").Omit("ID", "CompanyID", "CreatedAt", "CreatedBy", "DeletedAt").Updates(&row)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			return domain.ErrConflict
		}
		return nil
	})
	if err != nil {
		return quotationError(err)
	}
	*q = row
	return nil
}

const withCustomer = "quotations.*, " + customerName
const customerName = "(SELECT name FROM customers WHERE id=quotations.customer_id AND company_id=quotations.company_id) AS customer_name"

func (r *PDFQuotationRepository) GetByID(ctx context.Context, id, companyID string) (*quotation.Record, error) {
	var row quotation.Record
	err := r.active(ctx, companyID).Select(withCustomer).Where("id = ?", id).Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, domain.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}

func (r *PDFQuotationRepository) List(ctx context.Context, companyID string, filter domain.QuotationListFilter) ([]quotation.Record, error) {
	var rows []quotation.Record
	query := filterQuotations(r.active(ctx, companyID), companyID, filter)
	err := pageQuotations(query.Select(withCustomer), filter).Find(&rows).Error
	return rows, err
}

func (r *PDFQuotationRepository) Count(ctx context.Context, companyID string, filter domain.QuotationListFilter) (int, error) {
	var count int64
	err := filterQuotations(r.active(ctx, companyID), companyID, filter).Count(&count).Error
	return int(count), err
}

func (r *PDFQuotationRepository) Delete(ctx context.Context, id, companyID string, version int) error {
	now := time.Now().UTC()
	res := r.active(ctx, companyID).Where("id = ? AND version = ?", id, version).Updates(map[string]any{"deleted_at": now, "updated_at": now, "version": version + 1})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected != 1 {
		return domain.ErrConflict
	}
	return nil
}

func filterQuotations(query *gorm.DB, companyID string, filter domain.QuotationListFilter) *gorm.DB {
	if filter.Status != nil && *filter.Status != "" && *filter.Status != "ALL" {
		query = query.Where("status = ?", *filter.Status)
	}
	if filter.CustomerID != nil && *filter.CustomerID != "" {
		query = query.Where("customer_id = ?", *filter.CustomerID)
	}
	if filter.Search != nil && *filter.Search != "" {
		term := "%" + *filter.Search + "%"
		match := "number LIKE ? OR customer_id IN (SELECT id FROM customers WHERE company_id = ? AND name LIKE ?)"
		query = query.Where(match+" OR subject LIKE ? OR category LIKE ?", term, companyID, term, term, term)
	}
	const date, amount = "issue_date", "grand_total"
	if filter.StartDate != nil {
		query = query.Where(date+" >= ?", filter.StartDate.Format(time.DateOnly))
	}
	if filter.EndDate != nil {
		query = query.Where(date+" <= ?", filter.EndDate.Format(time.DateOnly))
	}
	if filter.MinAmount != nil {
		query = query.Where(amount+" >= ?", *filter.MinAmount)
	}
	if filter.MaxAmount != nil {
		query = query.Where(amount+" <= ?", *filter.MaxAmount)
	}
	return query
}

func pageQuotations(query *gorm.DB, filter domain.QuotationListFilter) *gorm.DB {
	const date, amount = "issue_date", "grand_total"
	if filter.Limit > 0 {
		query = query.Limit(filter.Limit)
	}
	if filter.Offset > 0 {
		query = query.Offset(filter.Offset)
	}

	order := date + " DESC"
	if filter.SortBy != nil {
		dir := "ASC"
		if filter.SortDesc {
			dir = "DESC"
		}
		switch *filter.SortBy {
		case "date":
			order = date + " " + dir
		case "customer":
			order = "customer_name COLLATE NOCASE " + dir
		case "number":
			order = "number " + dir
		case "amount":
			order = amount + " " + dir
		case "status":
			order = "status " + dir
		}
	}

	return query.Order(order).Order("id DESC")
}

func (r *PDFQuotationRepository) Report(ctx context.Context, companyID string) ([]quotation.ReportRow, error) {
	var rows []quotation.ReportRow
	err := r.active(ctx, companyID).Select("id, number, customer_id, subject, issue_date, status, grand_total, category, follow_up_date, " + customerName).Order("issue_date DESC, id DESC").Find(&rows).Error
	return rows, err
}
