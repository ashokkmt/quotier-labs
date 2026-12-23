package pdf

import (
	_ "embed"
	"github.com/go-pdf/fpdf"

	"quotierlabs/internal/application/documentfonts"
)

// Liberation lacks U+20B9. This single glyph comes from @fontsource/inter latin-ext 400 (see currency-OFL.txt).
//
//go:embed currency.ttf
var currencyFont []byte

func registerDocumentFonts(pdf *fpdf.Fpdf) {
	pdf.AddUTF8FontFromBytes("QuotierCurrency", "", currencyFont)
	for _, asset := range documentfonts.Assets() {
		pdf.AddUTF8FontFromBytes(asset.PDFFamily, asset.PDFStyle, asset.TTF)
	}
}
