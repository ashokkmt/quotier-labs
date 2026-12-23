package quotationpdf

import (
	"strings"
	"testing"
)

func TestRejectUnsafeReference(t *testing.T) {
	key := strings.Repeat("A", 26) + "_" + strings.Repeat("a", 64)
	for _, bad := range []string{"", "..", "/abs", "a/b", "..\\b", "C:other"} {
		if _, err := Relative(bad, "quote", key); err == nil {
			t.Errorf("company %q accepted", bad)
		}
		if _, err := Relative("company", bad, key); err == nil {
			t.Errorf("quotation %q accepted", bad)
		}
		if _, err := Relative("company", "quote", bad); err == nil {
			t.Errorf("key %q accepted", bad)
		}
	}
}

func TestRejectMalformedPDF(t *testing.T) {
	for _, input := range []string{"", "%PDF-1.7\n/Root\nstartxref\n1000000\n%%EOF", "%PDF-1.4\n/Root\nstartxref\n0\n%%EOF", "%PDF-1.4\n/Root\nstartxref\n1"} {
		if Validate([]byte(input)) == nil {
			t.Errorf("accepted malformed PDF %q", input)
		}
	}
}
