package quotation

import (
	"regexp"
	"strings"
	"time"

	"quotierlabs/internal/domain"
)

// Record contains one current PDF. Calendar dates are YYYY-MM-DD without a time zone.
type Record struct {
	CustomerName                     string `gorm:"->"`
	ID, CompanyID, CustomerID        string
	Number, Subject, IssueDate       string
	Status                           Status
	ValidUntil, FollowUpDate         *string
	Category, Notes                  *string
	PDFKey, PDFName                  string
	NetAmount, GSTRateBps, GSTAmount *int64
	GrandTotal                       int64
	domain.AuditMetadata
}

// Keep paise exact across the JavaScript bridge.
const maxPaise = 1<<53 - 1

var fileKey = regexp.MustCompile("^[A-Za-z0-9_-]+$")

func invalid(field, message string) error {
	return &domain.ValidationError{Field: field, Message: message}
}

// CalculatePrice uses basis points (1800 = 18%) and rounds half a paise up.
func (q *Record) CalculatePrice() error {
	if q.NetAmount == nil && q.GSTRateBps == nil {
		if q.GrandTotal < 0 || q.GrandTotal > maxPaise {
			return invalid("grand_total", "amount outside supported range")
		}
		q.GSTAmount = nil
		return nil
	}
	if q.NetAmount == nil || q.GSTRateBps == nil {
		return invalid("net_amount", "provide both net amount and GST rate")
	}
	net, rate := *q.NetAmount, *q.GSTRateBps
	if net < 0 || net > maxPaise {
		return invalid("net_amount", "amount outside supported range")
	}
	if rate < 0 || rate > 10000 {
		return invalid("gst_rate_bps", "GST must be between 0 and 100 percent")
	}
	// Split before multiplying to avoid overflowing int64.
	tax := net/10000*rate + (net%10000*rate+5000)/10000
	if net+tax > maxPaise {
		return invalid("grand_total", "amount outside supported range")
	}
	q.GSTAmount = &tax
	q.GrandTotal = net + tax
	return nil
}

func (q *Record) Validate() error {
	switch q.Status {
	case StatusDraft, StatusSent, StatusAccepted, StatusRejected, StatusCancelled:
	default:
		return ErrInvalidStatus
	}
	q.Number = strings.TrimSpace(q.Number)
	q.Subject = strings.TrimSpace(q.Subject)
	if q.ID == "" || q.CompanyID == "" || q.CustomerID == "" {
		return invalid("customer_id", "quotation, company and customer IDs are required")
	}
	if q.Number == "" {
		return invalid("number", "quotation number is required")
	}
	if q.Subject == "" {
		return invalid("subject", "subject is required")
	}
	for field, value := range map[string]*string{"issue_date": &q.IssueDate, "valid_until": q.ValidUntil, "follow_up_date": q.FollowUpDate} {
		if value != nil {
			if _, err := time.Parse(time.DateOnly, *value); err != nil {
				return invalid(field, "expected a valid calendar date")
			}
		}
	}
	if q.ValidUntil != nil && *q.ValidUntil < q.IssueDate {
		return invalid("valid_until", "validity cannot end before the issue date")
	}
	if !fileKey.MatchString(q.PDFKey) || len(q.PDFName) <= 4 || !strings.HasSuffix(strings.ToLower(q.PDFName), ".pdf") || strings.ContainsAny(q.PDFName, "/\\:\x00") {
		return invalid("pdf", "a managed PDF key and original filename are required")
	}
	return q.CalculatePrice()
}

// ReportRow leaves PDF references, private notes and audit fields out of the reporting bridge.
type ReportRow struct {
	ID, Number, CustomerID, CustomerName, Subject, IssueDate string
	Status                                                   Status
	GrandTotal                                               int64
	Category, FollowUpDate                                   *string
}
