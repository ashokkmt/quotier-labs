package application_test

import (
	"bytes"
	"context"
	"encoding/json"
	"testing"
	"time"

	"gorm.io/gorm"
	app_cust "quotierlabs/internal/application/customer"
	app_document "quotierlabs/internal/application/document"
	"quotierlabs/internal/application/flowlayout"
	app_quot "quotierlabs/internal/application/quotation"
	app_tmpl "quotierlabs/internal/application/template"
	"quotierlabs/internal/domain/documentv6"
	"quotierlabs/internal/infrastructure/id"
	"quotierlabs/internal/infrastructure/pdf"
	"quotierlabs/internal/infrastructure/sqlite"
)

func setupV6Env(t *testing.T) (*gorm.DB, *app_quot.Service, *app_tmpl.Service, *app_cust.Service, string) {
	t.Helper()
	db := setupDB(t)
	sqlDB, _ := db.DB()
	if err := sqlite.RunMigrations(sqlDB); err != nil {
		t.Fatal(err)
	}
	tx := sqlite.NewGormTxManager(db)
	companies, customers := sqlite.NewCompanyRepository(db), sqlite.NewCustomerRepository(db)
	templates, quotations := sqlite.NewTemplateRepository(db), sqlite.NewQuotationRepository(db)
	ids := id.NewULIDGenerator()
	quotationService := app_quot.NewService(quotations, templates, customers, companies, sqlite.NewNumberSequenceRepository(db), tx, ids, nil)
	templateService := app_tmpl.NewService(templates, tx, ids)
	customerService := app_cust.NewService(customers, ids)
	companyID := "v6-comp"
	now := time.Now()
	db.Exec("INSERT INTO companies (id, name, currency, is_active, created_at, updated_at, version) VALUES (?, 'V6 Company', 'INR', 1, ?, ?, 1)", companyID, now, now)
	db.Exec("INSERT INTO number_sequences (id, company_id, document_type, prefix, pattern, current_value, year, created_at, updated_at, version) VALUES ('v6-seq', ?, 'QUOTATION', 'QT', 'QT-YYYY-NNNN', 0, ?, ?, ?, 1)", companyID, now.Year(), now, now)
	return db, quotationService, templateService, customerService, companyID
}

func attachCustomer(t *testing.T, customers *app_cust.Service, quotations *app_quot.Service, ctx context.Context, companyID, quotationID string) {
	t.Helper()
	customer, err := customers.CreateCustomer(ctx, companyID, app_cust.CustomerCreateDTO{Name: "V6 Client"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := quotations.UpdateQuotationCustomer(ctx, companyID, app_quot.QuotationUpdateCustomerDTO{ID: quotationID, CustomerID: customer.ID}); err != nil {
		t.Fatal(err)
	}
}

func v6Fixture(t *testing.T) string {
	t.Helper()
	doc := documentv6.NewBlank("v6-title")
	paragraphAttrs, _ := json.Marshal(documentv6.ParagraphAttrs{ID: "v6-title", Style: "Title", Alignment: "justify"})
	doc.Body.Content[0].Attrs = paragraphAttrs
	style, _ := json.Marshal(documentv6.TextStyleAttrs{FontFamily: "Quotier Sans", FontSize: 1400, Color: "#1F2937"})
	link, _ := json.Marshal(documentv6.LinkAttrs{Href: "https://quotier.example"})
	doc.Body.Content[0].Content = []documentv6.Node{
		{Type: "text", Text: "A ", Marks: []documentv6.Mark{}},
		{Type: "text", Text: "useful", Marks: []documentv6.Mark{{Type: "bold"}, {Type: "underline"}, {Type: "strike"}, {Type: "textStyle", Attrs: style}, {Type: "link", Attrs: link}}},
		{Type: "hardBreak"},
		{Type: "text", Text: "quotation\u00a0document", Marks: []documentv6.Mark{}},
	}
	listAttrs, _ := json.Marshal(documentv6.ListAttrs{ID: "terms-list"})
	itemAttrs, _ := json.Marshal(documentv6.IDAttrs{ID: "terms-item"})
	termAttrs, _ := json.Marshal(documentv6.ParagraphAttrs{ID: "terms-paragraph", Style: "Terms"})
	ruleAttrs, _ := json.Marshal(documentv6.IDAttrs{ID: "terms-rule"})
	items, _ := json.Marshal(documentv6.LineItemTableAttrs{ID: "items", Rows: []documentv6.LineItem{{ID: "item-1", Description: "Design", Quantity: 2, Rate: 5000, TaxRate: 18}}})
	doc.Body.Content = append(doc.Body.Content,
		documentv6.Node{Type: "bulletList", Attrs: listAttrs, Content: []documentv6.Node{{Type: "listItem", Attrs: itemAttrs, Content: []documentv6.Node{{Type: "paragraph", Attrs: termAttrs, Content: []documentv6.Node{{Type: "text", Text: "Payment due on receipt"}}}}}}},
		documentv6.Node{Type: "horizontalRule", Attrs: ruleAttrs},
		documentv6.Node{Type: "lineItemTable", Attrs: items},
	)
	headerAttrs, _ := json.Marshal(documentv6.ParagraphAttrs{ID: "default-header", Style: "Body", Alignment: "right"})
	footerAttrs, _ := json.Marshal(documentv6.ParagraphAttrs{ID: "default-footer", Style: "Body", Alignment: "center"})
	firstHeaderAttrs, _ := json.Marshal(documentv6.ParagraphAttrs{ID: "first-header", Style: "Title"})
	doc.HeaderStory = &documentv6.Node{Type: "doc", Content: []documentv6.Node{{Type: "paragraph", Attrs: headerAttrs, Content: []documentv6.Node{{Type: "text", Text: "Page "}, {Type: "pageNumber"}}}}}
	doc.FooterStory = &documentv6.Node{Type: "doc", Content: []documentv6.Node{{Type: "paragraph", Attrs: footerAttrs, Content: []documentv6.Node{{Type: "pageNumber"}, {Type: "text", Text: " of "}, {Type: "pageCount"}}}}}
	doc.FirstPageHeaderStory = &documentv6.Node{Type: "doc", Content: []documentv6.Node{{Type: "paragraph", Attrs: firstHeaderAttrs, Content: []documentv6.Node{{Type: "text", Text: "Quotation"}}}}}
	doc.Settings.DifferentFirstPage = true
	raw, err := json.Marshal(doc)
	if err != nil {
		t.Fatal(err)
	}
	return string(raw)
}

func TestV6QuotationLifecycleAndCalculation(t *testing.T) {
	db, quotSvc, _, custSvc, compID := setupV6Env(t)
	ctx := context.Background()
	draft, err := quotSvc.CreateQuotationDraft(ctx, compID, app_quot.QuotationCreateDTO{})
	if err != nil {
		t.Fatal(err)
	}
	if draft.SchemaVersion != 6 {
		t.Fatalf("new V6 draft version=%d", draft.SchemaVersion)
	}
	document := v6Fixture(t)
	saved, err := quotSvc.UpdateQuotationDocument(ctx, compID, app_quot.QuotationUpdateDocumentDTO{ID: draft.ID, Document: document})
	if err != nil {
		t.Fatal(err)
	}
	if saved.SchemaVersion != 6 {
		t.Fatalf("saved version=%d", saved.SchemaVersion)
	}
	result, err := quotSvc.RecalculateQuotation(ctx, compID, draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if result.Subtotal != 10000 || result.GrandTotal != 11800 {
		t.Fatalf("unexpected calculation: %+v", result)
	}
	attachCustomer(t, custSvc, quotSvc, ctx, compID, draft.ID)
	finalized, err := quotSvc.FinalizeQuotation(ctx, compID, draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if finalized.Status != "FINALIZED" || finalized.Document != document || finalized.GrandTotal != 11800 {
		t.Fatalf("unexpected finalization: %+v", finalized)
	}
	service := app_document.NewService(sqlite.NewQuotationRepository(db), sqlite.NewCompanyRepository(db), sqlite.NewCustomerRepository(db), pdf.NewGenerator(), pdf.NewLayoutMetrics())
	preview, err := service.ResolvePreview(ctx, compID, draft.ID, "invalid client copy")
	pages, ok := preview.([]flowlayout.Page)
	if err != nil || !ok || len(pages) == 0 || len(pages[0].Blocks) == 0 {
		t.Fatalf("locked preview did not use saved content: %v", err)
	}
	if _, err := quotSvc.UpdateQuotationDocument(ctx, compID, app_quot.QuotationUpdateDocumentDTO{ID: draft.ID, Document: document}); err == nil {
		t.Fatal("finalized V6 document was mutable")
	}
	stored, err := sqlite.NewQuotationRepository(db).GetByID(ctx, draft.ID, compID)
	if err != nil || stored.CompanySnapshot == nil || stored.CustomerSnapshot == nil {
		t.Fatalf("snapshots missing: %+v %v", stored, err)
	}
}

func TestV6TemplateDeepCopyAndSaveAsTemplate(t *testing.T) {
	_, quotSvc, tmplSvc, _, compID := setupV6Env(t)
	ctx := context.Background()
	layout := v6Fixture(t)
	template, err := tmplSvc.CreateTemplate(ctx, compID, app_tmpl.TemplateCreateDTO{Name: "V6", Layout: layout})
	if err != nil {
		t.Fatal(err)
	}
	if template.SchemaVersion != 6 {
		t.Fatalf("template version=%d", template.SchemaVersion)
	}
	draft, err := quotSvc.CreateQuotationDraft(ctx, compID, app_quot.QuotationCreateDTO{TemplateID: template.ID})
	if err != nil {
		t.Fatal(err)
	}
	if draft.SchemaVersion != 6 {
		t.Fatalf("draft version=%d", draft.SchemaVersion)
	}
	edited := documentv6.NewBlank("edited")
	raw, _ := json.Marshal(edited)
	if _, err := quotSvc.UpdateQuotationDocument(ctx, compID, app_quot.QuotationUpdateDocumentDTO{ID: draft.ID, Document: string(raw)}); err != nil {
		t.Fatal(err)
	}
	original, err := tmplSvc.GetTemplate(ctx, compID, template.ID)
	if err != nil || original.Layout != layout {
		t.Fatal("source template changed")
	}
	copy, err := quotSvc.SaveAsTemplate(ctx, compID, app_quot.SaveAsTemplateDTO{QuotationID: draft.ID, Name: "Copy"})
	if err != nil {
		t.Fatal(err)
	}
	if copy.SchemaVersion != 6 || copy.Layout != string(raw) {
		t.Fatal("save-as-template lost V6")
	}
}

func TestV6PreviewExportParityAndPageMap(t *testing.T) {
	db, quotSvc, _, _, compID := setupV6Env(t)
	ctx := context.Background()
	draft, err := quotSvc.CreateQuotationDraft(ctx, compID, app_quot.QuotationCreateDTO{})
	if err != nil {
		t.Fatal(err)
	}
	document := v6Fixture(t)
	if _, err := quotSvc.UpdateQuotationDocument(ctx, compID, app_quot.QuotationUpdateDocumentDTO{ID: draft.ID, Document: document}); err != nil {
		t.Fatal(err)
	}
	docService := app_document.NewService(sqlite.NewQuotationRepository(db), sqlite.NewCompanyRepository(db), sqlite.NewCustomerRepository(db), pdf.NewGenerator(), pdf.NewLayoutMetrics())
	exportService := app_document.NewExportService(docService, sqlite.NewQuotationRepository(db), sqlite.NewCustomerRepository(db))
	preview, err := docService.GeneratePreviewPDF(ctx, compID, draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	exported, _, err := exportService.GeneratePDFBytes(ctx, compID, draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(preview, exported) || !bytes.HasPrefix(preview, []byte("%PDF")) {
		t.Fatal("V6 preview/export mismatch")
	}
	value, err := docService.ResolveDocumentLayoutDiagnostics(ctx, compID, draft.ID, document)
	if err != nil {
		t.Fatal(err)
	}
	pageMap, ok := value.(flowlayout.PageMap)
	if !ok || pageMap.PageCount < 1 || len(pageMap.Ranges) == 0 {
		t.Fatalf("unexpected page map: %#v", value)
	}
}
