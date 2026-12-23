// Package flowlayout turns a validated V6 flow document into authoritative physical pages.
package flowlayout

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strconv"
	"strings"

	"quotierlabs/internal/application/documentlayout"
	"quotierlabs/internal/domain"
	"quotierlabs/internal/domain/documentv6"
)

const (
	// LayoutSchemaVersion is the stable contract shared by page-map preview and PDF painting.
	LayoutSchemaVersion = 1
	duPerMM             = 7200.0 / 25.4
)

type Diagnostic struct {
	Code    string `json:"code"`
	NodeID  string `json:"nodeId"`
	Message string `json:"message"`
}

type SourceRange struct {
	CellOffsets []int  `json:"cellOffsets,omitempty"`
	Offset      int    `json:"offset"`
	TableID     string `json:"tableId,omitempty"`
	Row         int    `json:"row"`
	Repeated    bool   `json:"repeated,omitempty"`
	NodeID      string `json:"nodeId"`
	Page        int    `json:"page"`
	X           int64  `json:"x"`
	Y           int64  `json:"y"`
	Width       int64  `json:"width"`
	Height      int64  `json:"height"`
}

type PageMap struct {
	BodyTop       int64         `json:"bodyTop"`
	BodyBottom    int64         `json:"bodyBottom"`
	SchemaVersion int           `json:"schemaVersion"`
	PageWidth     int64         `json:"pageWidth"`
	PageHeight    int64         `json:"pageHeight"`
	PageCount     int           `json:"pageCount"`
	Ranges        []SourceRange `json:"ranges"`
	Diagnostics   []Diagnostic  `json:"diagnostics"`
}

type Run struct {
	Text       string
	FontFamily string
	FontSizePt float64
	Bold       bool
	Italic     bool
	Underline  bool
	Strike     bool
	Color      string
	Highlight  string
	Link       string
	Field      string
}

type Line struct {
	HardBreak bool
	Runs      []Run
	Advance   float64
	Offset    int
}

func measureLines(lines []Line, style documentv6.ResolvedStyle) float64 {
	height := float64(style.SpacingBefore+style.SpacingAfter) / duPerMM
	for i, line := range lines {
		size := float64(style.FontSize) / 100
		for _, r := range line.Runs {
			size = math.Max(size, r.FontSizePt)
		}
		lines[i].Advance = size * 25.4 / 72 * style.LineHeight
		height += lines[i].Advance
	}
	return height
}

type TableRow struct {
	Cells []TableCell
}

type TableCell struct {
	Lines         []Line
	Text          string
	Background    string
	Align         string
	VerticalAlign string
	Column        int
	Colspan       int
	Rowspan       int
	Width         float64
	Height        float64
	Padding       float64
	BorderTop     *documentv6.TableBorderAttrs
	BorderRight   *documentv6.TableBorderAttrs
	BorderBottom  *documentv6.TableBorderAttrs
	BorderLeft    *documentv6.TableBorderAttrs
}

type Block struct {
	CellOffsets   []int
	Offset        int
	TableID       string
	Row           int
	Repeated      bool
	ID            string
	Kind          string
	X, Y          float64
	Width         float64
	Height        float64
	Align         string
	FirstLine     float64
	TextTop       float64
	ContentHeight float64
	Lines         []Line
	TableRows     []TableRow
	Columns       []float64
	Source        string
	Alt           string
	OffsetY       float64
	Layer         string
	LayoutMode    string
	CropLeft      float64
	CropTop       float64
	CropRight     float64
	CropBottom    float64
	Rotation      float64
	BorderColor   string
	BorderPreset  string
	TableFirst    bool
	TableLast     bool
	TableGroupEnd int
}

type Page struct {
	Width, Height float64
	Blocks        []Block
}

type Layout struct {
	BodyTop, BodyBottom int64
	SchemaVersion       int
	Pages               []Page
	Ranges              []SourceRange
	Diagnostics         []Diagnostic
}

type ResolveInput struct {
	Company   *domain.Company
	Customer  *domain.Customer
	Quotation *domain.Quotation
}

func Resolve(ctx context.Context, doc *documentv6.Document, input ResolveInput, metrics documentlayout.Metrics) (*Layout, error) {
	if err := documentv6.Validate(doc); err != nil {
		return nil, err
	}
	if metrics == nil {
		metrics = documentlayout.DefaultMetrics{}
	}
	input = withCalculatedTotals(doc, input)
	widthDU, heightDU := int64(documentv6.A4WidthDU), int64(documentv6.A4HeightDU)
	if doc.Settings.Orientation == "landscape" {
		widthDU, heightDU = heightDU, widthDU
	}
	pageWidth, pageHeight := float64(widthDU)/duPerMM, float64(heightDU)/duPerMM
	left, right := float64(doc.Settings.Margins.Left)/duPerMM, float64(doc.Settings.Margins.Right)/duPerMM
	top, bottom := float64(doc.Settings.Margins.Top)/duPerMM, float64(doc.Settings.Margins.Bottom)/duPerMM
	contentWidth := pageWidth - left - right
	// Reserve story space before placing body blocks, so headers/footers cannot
	// overlap content even when their text wraps.
	reservedHeader := math.Max(storyHeight(doc, doc.HeaderStory, contentWidth, metrics, input), storyHeight(doc, doc.FirstPageHeaderStory, contentWidth, metrics, input))
	reservedFooter := math.Max(storyHeight(doc, doc.FooterStory, contentWidth, metrics, input), storyHeight(doc, doc.FirstPageFooterStory, contentWidth, metrics, input))
	top = math.Max(top, reservedHeader+4)
	bottom = math.Max(bottom, reservedFooter+4)
	limit := pageHeight - bottom
	if limit <= top {
		return nil, fmt.Errorf("header and footer leave no printable body")
	}
	result := &Layout{BodyTop: int64(math.Round(top * duPerMM)), BodyBottom: int64(math.Round(limit * duPerMM)), SchemaVersion: LayoutSchemaVersion, Pages: []Page{{Width: pageWidth, Height: pageHeight}}, Ranges: []SourceRange{}, Diagnostics: []Diagnostic{}}
	pageIndex, y := 0, top

	newPage := func() {
		result.Pages = append(result.Pages, Page{Width: pageWidth, Height: pageHeight})
		pageIndex++
		y = top
	}
	place := func(block Block) {
		if y+block.Height > pageHeight-bottom+1e-7 && len(result.Pages[pageIndex].Blocks) > 0 {
			newPage()
		}
		block.Y = y + block.OffsetY
		result.Pages[pageIndex].Blocks = append(result.Pages[pageIndex].Blocks, block)
		result.Ranges = append(result.Ranges, SourceRange{CellOffsets: block.CellOffsets, Offset: block.Offset, TableID: block.TableID, Row: block.Row, Repeated: block.Repeated, NodeID: block.ID, Page: pageIndex + 1, X: int64(math.Round(block.X * duPerMM)), Y: int64(math.Round(block.Y * duPerMM)), Width: int64(math.Round(block.Width * duPerMM)), Height: int64(math.Round(block.Height * duPerMM))})
		y += block.Height
	}

	for _, node := range flattenBlocks(doc.Body.Content, 0) {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		switch node.Type {
		case "pageBreak":
			attrs := decode[documentv6.IDAttrs](node.Attrs)
			result.Ranges = append(result.Ranges, SourceRange{NodeID: attrs.ID, Page: pageIndex + 1, X: int64(math.Round(left * duPerMM)), Y: int64(math.Round(y * duPerMM)), Width: int64(math.Round(contentWidth * duPerMM))})
			newPage()
		case "paragraph":
			attrs := decode[documentv6.ParagraphAttrs](node.Attrs)
			style, styleErr := documentv6.ResolveParagraphStyle(doc, attrs)
			if styleErr != nil {
				return nil, styleErr
			}
			fontRuns := inlineRuns(node.Content, style, input, &result.Diagnostics, attrs.ID)
			available := contentWidth - float64(style.LeftIndent+style.RightIndent)/duPerMM
			if available < 10 {
				available = 10
			}
			firstLine := float64(style.FirstLineIndent-style.HangingIndent) / duPerMM
			lines := wrapRuns(fontRuns, math.Max(10, available-firstLine), metrics)
			measureLines(lines, style)
			before, after := float64(style.SpacingBefore)/duPerMM, float64(style.SpacingAfter)/duPerMM
			for len(lines) > 0 {
				h, n := before, 0
				for n < len(lines) {
					next := h + lines[n].Advance
					if n+1 == len(lines) {
						next += after
					}
					if y+next > limit {
						break
					}
					h = next
					n++
				}
				if n == 0 {
					if y > top {
						newPage()
						continue
					}
					return nil, fmt.Errorf("paragraph %s exceeds printable line height", attrs.ID)
				}
				place(Block{ID: attrs.ID, Kind: "paragraph", Offset: lines[0].Offset, X: left + float64(style.LeftIndent)/duPerMM, Width: available, Height: h, Align: style.Alignment, FirstLine: firstLine, TextTop: before, Lines: lines[:n]})
				lines = lines[n:]
				before = 0
				firstLine = 0
				if len(lines) > 0 {
					newPage()
				}
			}
		case "horizontalRule":
			attrs := decode[documentv6.IDAttrs](node.Attrs)
			place(Block{ID: attrs.ID, Kind: "horizontalRule", X: left, Width: contentWidth, Height: 3})
		case "imageBlock":
			attrs := decode[documentv6.ImageAttrs](node.Attrs)
			w, h := float64(attrs.Width)/duPerMM, float64(attrs.Height)/duPerMM
			angle := attrs.Rotation * math.Pi / 180
			c, s := math.Abs(math.Cos(angle)), math.Abs(math.Sin(angle))
			bw, bh := w*c+h*s, w*s+h*c
			spacing := float64(attrs.SpaceBefore+attrs.SpaceAfter) / duPerMM
			if spacing >= limit-top {
				return nil, fmt.Errorf("image spacing exceeds printable area")
			}
			scale := math.Min(1, math.Min(contentWidth/bw, (limit-top-spacing)/bh))
			w, h, bw, bh = w*scale, h*scale, bw*scale, bh*scale
			x := left
			if attrs.Alignment == "center" {
				x = left + (contentWidth-w)/2
			} else if attrs.Alignment == "right" {
				x = pageWidth - right - w
			}
			x = math.Max(left+(bw-w)/2, math.Min(x+float64(attrs.OffsetX)/duPerMM, pageWidth-right-(bw+w)/2))
			dy := math.Max(0, math.Min(float64(attrs.OffsetY)/duPerMM, limit-top-spacing-bh))
			place(Block{ID: attrs.ID, Kind: "image", X: x, Width: w, Height: bh + spacing + dy, TextTop: float64(attrs.SpaceBefore)/duPerMM + (bh-h)/2 + dy, ContentHeight: h, Align: attrs.Alignment, Source: attrs.Source, Alt: attrs.Alt, Layer: attrs.Layer, LayoutMode: defaultString(attrs.LayoutMode, defaultString(attrs.Positioning, "inline")), CropLeft: attrs.CropLeft, CropTop: attrs.CropTop, CropRight: attrs.CropRight, CropBottom: attrs.CropBottom, Rotation: attrs.Rotation})
		case "table":
			attrs := decode[documentv6.TableAttrs](node.Attrs)
			rows, sum := layoutTable(doc, node, attrs, contentWidth, input, metrics, &result.Diagnostics)
			x := left
			if attrs.Alignment == "center" {
				x = left + (contentWidth-sum)/2
			} else if attrs.Alignment == "right" {
				x = pageWidth - right - sum
			}
			headers := min(attrs.HeaderRows, len(rows))
			if err := paginateRows(attrs.ID, x, rows[:headers], rows[headers:], nil, attrs.KeepTogether, top, limit, &y, newPage, place); err != nil {
				return nil, err
			}
		case "lineItemTable":
			attrs := decode[documentv6.LineItemTableAttrs](node.Attrs)
			header, rows, totals := layoutLineItems(doc, attrs, input, contentWidth, metrics)
			x := left
			if attrs.Alignment == "center" {
				x = left + (contentWidth-header.Width)/2
			} else if attrs.Alignment == "right" {
				x = pageWidth - right - header.Width
			}
			if err := paginateRows(attrs.ID, x, []Block{header}, rows, totals, true, top, limit, &y, newPage, place); err != nil {
				return nil, err
			}
		}
	}
	for pageIndex := range result.Pages {
		header, footer := doc.HeaderStory, doc.FooterStory
		if pageIndex == 0 && doc.Settings.DifferentFirstPage {
			if doc.FirstPageHeaderStory != nil {
				header = doc.FirstPageHeaderStory
			}
			if doc.FirstPageFooterStory != nil {
				footer = doc.FirstPageFooterStory
			}
		}
		appendStory(doc, &result.Pages[pageIndex], header, left, 4, contentWidth, metrics, input, &result.Diagnostics, pageIndex+1, "header")
		appendStory(doc, &result.Pages[pageIndex], footer, left, pageHeight-bottom+2, contentWidth, metrics, input, &result.Diagnostics, pageIndex+1, "footer")
		resolveFields(result.Pages[pageIndex].Blocks, pageIndex+1, len(result.Pages))
	}
	return result, nil
}

func (l *Layout) PageMap(doc *documentv6.Document) PageMap {
	w, h := int64(documentv6.A4WidthDU), int64(documentv6.A4HeightDU)
	if doc.Settings.Orientation == "landscape" {
		w, h = h, w
	}
	return PageMap{BodyTop: l.BodyTop, BodyBottom: l.BodyBottom, SchemaVersion: LayoutSchemaVersion, PageWidth: w, PageHeight: h, PageCount: len(l.Pages), Ranges: l.Ranges, Diagnostics: l.Diagnostics}
}

func storyHeight(doc *documentv6.Document, story *documentv6.Node, width float64, metrics documentlayout.Metrics, input ResolveInput) float64 {
	if story == nil {
		return 0
	}
	height := 0.0
	for _, node := range flattenBlocks(story.Content, 0) {
		if node.Type == "horizontalRule" {
			height += 3
			continue
		}
		if node.Type != "paragraph" {
			continue
		}
		attrs := decode[documentv6.ParagraphAttrs](node.Attrs)
		style, err := documentv6.ResolveParagraphStyle(doc, attrs)
		if err != nil {
			continue
		}
		runs := inlineRuns(node.Content, style, input, &[]Diagnostic{}, attrs.ID)
		lines := wrapRuns(runs, width, metrics)
		height += measureLines(lines, style)
	}
	return height
}

func inlineRuns(nodes []documentv6.Node, base documentv6.ResolvedStyle, input ResolveInput, diagnostics *[]Diagnostic, ownerID string) []Run {
	result := []Run{}
	for _, node := range nodes {
		if node.Type == "hardBreak" {
			result = append(result, Run{Text: "\n", FontFamily: base.FontFamily, FontSizePt: float64(base.FontSize) / 100, Color: base.Color})
			continue
		}
		if node.Type == "pageNumber" || node.Type == "pageCount" {
			result = append(result, Run{Text: "8", FontFamily: base.FontFamily, FontSizePt: float64(base.FontSize) / 100, Bold: base.Bold, Italic: base.Italic, Underline: base.Underline, Strike: base.Strike, Color: base.Color, Highlight: base.Highlight, Field: node.Type})
			continue
		}
		if node.Type == "field" {
			attrs := decode[documentv6.FieldAttrs](node.Attrs)
			value, ok := resolveBusinessField(attrs.Key, input)
			if !ok || value == "" {
				switch defaultString(attrs.EmptyBehavior, "diagnostic") {
				case "fallback":
					value = attrs.Fallback
				case "diagnostic":
					*diagnostics = append(*diagnostics, Diagnostic{Code: "missing_field", NodeID: attrs.ID, Message: "Required field " + attrs.Key + " has no value"})
				}
			}
			result = append(result, Run{Text: value, FontFamily: base.FontFamily, FontSizePt: float64(base.FontSize) / 100, Bold: base.Bold, Italic: base.Italic, Underline: base.Underline, Strike: base.Strike, Color: base.Color, Highlight: base.Highlight, Field: attrs.Key})
			continue
		}
		r := Run{Text: node.Text, FontFamily: base.FontFamily, FontSizePt: float64(base.FontSize) / 100, Bold: base.Bold, Italic: base.Italic, Underline: base.Underline, Strike: base.Strike, Color: base.Color, Highlight: base.Highlight}
		for _, mark := range node.Marks {
			switch mark.Type {
			case "bold":
				r.Bold = true
			case "italic":
				r.Italic = true
			case "underline":
				r.Underline = true
			case "strike":
				r.Strike = true
			case "textStyle":
				a := decode[documentv6.TextStyleAttrs](mark.Attrs)
				if a.FontFamily != "" {
					r.FontFamily = a.FontFamily
				}
				if a.FontSize > 0 {
					r.FontSizePt = float64(a.FontSize) / 100
				}
				if a.Color != "" {
					r.Color = a.Color
				}
			case "highlight":
				a := decode[documentv6.ColorAttrs](mark.Attrs)
				r.Highlight = a.Color
			case "link":
				a := decode[documentv6.LinkAttrs](mark.Attrs)
				r.Link = a.Href
			}
		}
		result = append(result, r)
	}
	return result
}

func cellRuns(doc *documentv6.Document, cell documentv6.Node, input ResolveInput, diagnostics *[]Diagnostic) []Run {
	var runs []Run
	for i, paragraph := range flattenBlocks(cell.Content, 0) {
		if paragraph.Type != "paragraph" {
			continue
		}
		attrs := decode[documentv6.ParagraphAttrs](paragraph.Attrs)
		style, _ := documentv6.ResolveParagraphStyle(doc, attrs)
		if i > 0 {
			runs = append(runs, Run{Text: "\n", FontFamily: "Quotier Sans", FontSizePt: 10, Color: "#111827"})
		}
		runs = append(runs, inlineRuns(paragraph.Content, style, input, diagnostics, attrs.ID)...)
	}
	return runs
}

func flattenBlocks(nodes []documentv6.Node, depth int) []documentv6.Node {
	var result []documentv6.Node
	for _, node := range nodes {
		if node.Type != "bulletList" && node.Type != "orderedList" {
			result = append(result, node)
			continue
		}
		attrs := decode[documentv6.ListAttrs](node.Attrs)
		start := attrs.Start
		if start == 0 {
			start = 1
		}
		for index, item := range node.Content {
			for _, child := range item.Content {
				if child.Type == "paragraph" {
					paragraphAttrs := decode[documentv6.ParagraphAttrs](child.Attrs)
					paragraphAttrs.LeftIndent += int64(depth+1) * 1800
					paragraphAttrs.HangingIndent = 900
					prefix := "• "
					if node.Type == "orderedList" {
						prefix = strconv.Itoa(start+index) + ". "
					}
					child.Attrs, _ = json.Marshal(paragraphAttrs)
					child.Content = append([]documentv6.Node{{Type: "text", Text: prefix}}, child.Content...)
					result = append(result, child)
				} else {
					result = append(result, flattenBlocks([]documentv6.Node{child}, depth+1)...)
				}
			}
		}
	}
	return result
}

func appendStory(doc *documentv6.Document, page *Page, story *documentv6.Node, x, y, width float64, metrics documentlayout.Metrics, input ResolveInput, diagnostics *[]Diagnostic, pageNumber int, kind string) {
	if story == nil {
		return
	}
	for _, node := range flattenBlocks(story.Content, 0) {
		switch node.Type {
		case "paragraph":
			attrs := decode[documentv6.ParagraphAttrs](node.Attrs)
			style, err := documentv6.ResolveParagraphStyle(doc, attrs)
			if err != nil {
				continue
			}
			runs := inlineRuns(node.Content, style, input, diagnostics, attrs.ID)
			lines := wrapRuns(runs, width, metrics)
			height := measureLines(lines, style)
			page.Blocks = append(page.Blocks, Block{ID: fmt.Sprintf("%s-%d-%s", kind, pageNumber, attrs.ID), Kind: "paragraph", X: x, Y: y, Width: width, Height: height, TextTop: float64(style.SpacingBefore) / duPerMM, Align: style.Alignment, Lines: lines})
			y += height
		case "horizontalRule":
			attrs := decode[documentv6.IDAttrs](node.Attrs)
			page.Blocks = append(page.Blocks, Block{ID: fmt.Sprintf("%s-%d-%s", kind, pageNumber, attrs.ID), Kind: "horizontalRule", X: x, Y: y, Width: width, Height: 3})
			y += 3
		}
	}
}

func resolveFields(blocks []Block, page, count int) {
	for blockIndex := range blocks {
		for lineIndex := range blocks[blockIndex].Lines {
			for runIndex := range blocks[blockIndex].Lines[lineIndex].Runs {
				run := &blocks[blockIndex].Lines[lineIndex].Runs[runIndex]
				if run.Field == "pageNumber" {
					run.Text = strconv.Itoa(page)
				}
				if run.Field == "pageCount" {
					run.Text = strconv.Itoa(count)
				}
			}
		}
	}
}

func textTableRow(doc *documentv6.Document, styleName string, values []string, background string) TableRow {
	style, _ := documentv6.ResolveParagraphStyle(doc, documentv6.ParagraphAttrs{Style: styleName})
	cells := make([]TableCell, len(values))
	for i, value := range values {
		diagnostics := []Diagnostic{}
		cells[i] = TableCell{Text: value, Lines: []Line{{Runs: inlineRuns([]documentv6.Node{{Type: "text", Text: value}}, style, ResolveInput{}, &diagnostics, "")}}, Background: background, Align: style.Alignment, Colspan: 1, Rowspan: 1}
	}
	return TableRow{Cells: cells}
}

func wrapRuns(runs []Run, maxWidth float64, m documentlayout.Metrics) []Line {
	lines := []Line{{}}
	width, offset := 0.0, 0
	newline := func() { lines = append(lines, Line{Offset: offset}); width = 0 }
	for _, run := range runs {
		style := documentlayout.TextStyle{Family: fontKey(run.FontFamily), Bold: run.Bold, Italic: run.Italic}
		glyphs := []rune(run.Text)
		advances := make([]float64, len(glyphs))
		for i, r := range glyphs {
			advances[i] = m.TextWidthMM(string(r), run.FontSizePt, style)
		}
		start := 0
		flush := func(end int) {
			if end > start {
				l := &lines[len(lines)-1]
				l.Runs = append(l.Runs, withText(run, string(glyphs[start:end])))
			}
			start = end
		}
		for i, r := range glyphs {
			if r == '\n' {
				flush(i)
				lines[len(lines)-1].HardBreak = true
				start++
				offset++
				newline()
				continue
			}
			word := advances[i]
			if r != ' ' && (i == 0 || glyphs[i-1] == ' ') {
				for j := i + 1; j < len(glyphs) && glyphs[j] != ' ' && glyphs[j] != '\n'; j++ {
					word += advances[j]
				}
			}
			if width > 0 && width+word > maxWidth && r != ' ' {
				flush(i)
				newline()
			}
			width += advances[i]
			if run.Field == "" {
				offset++
				if r > 0xffff {
					offset++
				}
			}
		}
		flush(len(glyphs))
		if run.Field != "" {
			offset++
		}
	}
	return lines
}

func tableLinesHeight(lines []Line, metrics documentlayout.Metrics) float64 {
	if len(lines) == 0 {
		return metrics.LineHeightMM(10)
	}
	height := 0.0
	for i, line := range lines {
		maxPt := 0.0
		for _, run := range line.Runs {
			maxPt = math.Max(maxPt, run.FontSizePt)
		}
		if maxPt == 0 {
			maxPt = 10
		}
		lines[i].Advance = maxPt * 25.4 / 72 * 1.2
		height += lines[i].Advance
	}
	return height
}

func withText(run Run, text string) Run { run.Text = text; return run }
func plainText(n documentv6.Node) string {
	var b strings.Builder
	var visit func(documentv6.Node)
	visit = func(x documentv6.Node) {
		if x.Type == "text" {
			b.WriteString(x.Text)
		}
		for _, c := range x.Content {
			visit(c)
		}
	}
	visit(n)
	return b.String()
}
func decode[T any](raw json.RawMessage) T { var value T; _ = json.Unmarshal(raw, &value); return value }
func defaultString(v, f string) string {
	if v == "" {
		return f
	}
	return v
}
func fontKey(v string) string {
	if v == "Quotier Serif" {
		return "serif"
	}
	if v == "Quotier Mono" {
		return "mono"
	}
	return "sans"
}
func money(v int64) string { return fmt.Sprintf("₹%.2f", float64(v)/100) }
