package calculation

import (
	"encoding/json"
	"os"
	"testing"
)

func TestSharedPrices(t *testing.T) {
	raw, err := os.ReadFile("testdata/prices.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Quantity                   float64
		Rate, Discount, Tax, Grand int64
		TaxRate                    float64 `json:"tax_rate"`
		Inclusive                  bool    `json:"tax_inclusive"`
	}
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, c := range cases {
		for _, mode := range []TaxMode{TaxModeIntraState, TaxModeInterState} {
			r := NewEngine().Calculate([]LineItemInput{{QuantityFloat: c.Quantity, Rate: c.Rate, Discount: c.Discount, TaxInclusive: c.Inclusive, TaxRateFloat: c.TaxRate}}, mode)
			if r.CGSTTotal+r.SGSTTotal+r.IGSTTotal != c.Tax || r.GrandTotal != c.Grand {
				t.Fatal(c, r)
			}
		}
	}
}
