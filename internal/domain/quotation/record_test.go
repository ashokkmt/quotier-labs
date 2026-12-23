package quotation

import (
	"math"
	"testing"
)

func TestPDFPricing(t *testing.T) {
	for _, tc := range []struct{ net, rate, tax int64 }{
		{217100000, 1800, 39078000}, {1, 5000, 1}, {1, 4999, 0}, {101, 0, 0}, {10000, 125, 125}, {4000000000000001, 10000, 4000000000000001},
	} {
		q := Record{NetAmount: &tc.net, GSTRateBps: &tc.rate}
		if err := q.CalculatePrice(); err != nil || q.GSTAmount == nil || *q.GSTAmount != tc.tax || q.GrandTotal != tc.net+tc.tax {
			t.Errorf("%+v: %+v, %v", tc, q, err)
		}
	}
	zero := int64(0)
	for _, q := range []Record{
		{GrandTotal: -1}, {GrandTotal: math.MaxInt64}, {NetAmount: &zero}, {GSTRateBps: &zero},
		{NetAmount: new(int64(-1)), GSTRateBps: &zero}, {NetAmount: &zero, GSTRateBps: new(int64(10001))},
		{NetAmount: new(int64(maxPaise)), GSTRateBps: new(int64(1))},
	} {
		if q.CalculatePrice() == nil {
			t.Errorf("accepted invalid price %+v", q)
		}
	}
}

func TestPDFRecordValidation(t *testing.T) {
	base := Record{ID: "q", CompanyID: "co", CustomerID: "c", Number: "QT", Subject: "Crane", IssueDate: "2026-06-29", PDFName: "quote.pdf", PDFKey: "asset-1", Status: StatusDraft}
	for _, s := range []Status{StatusDraft, StatusSent, StatusAccepted, StatusRejected, StatusCancelled} {
		q := base
		q.Status = s
		if err := q.Validate(); err != nil {
			t.Fatal(s, err)
		}
	}
	for _, change := range []func(*Record){
		func(q *Record) { q.Status = StatusExpired }, func(q *Record) { q.Status = StatusFinalized },
		func(q *Record) { q.Status = "unknown" }, func(q *Record) { q.Subject = "   " },
		func(q *Record) { q.Number = "" }, func(q *Record) { q.IssueDate = "2026-02-30" },
		func(q *Record) { q.ValidUntil = new("2026-06-28") }, func(q *Record) { q.FollowUpDate = new("invalid") },
		func(q *Record) { q.PDFName = "a.exe" }, func(q *Record) { q.PDFKey = "../escape" },
		func(q *Record) { q.PDFName = "folder/file.pdf" }, func(q *Record) { q.PDFKey = "" },
	} {
		q := base
		change(&q)
		if q.Validate() == nil {
			t.Errorf("accepted invalid record %+v", q)
		}
	}
}
