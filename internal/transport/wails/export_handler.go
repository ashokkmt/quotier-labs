package wails

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/wailsapp/wails/v3/pkg/application"

	"quotierlabs/internal/application/document"
	"quotierlabs/internal/infrastructure/apppaths"
	"quotierlabs/internal/infrastructure/fileutil"
)

type ExportHandler struct {
	exportService *document.ExportService
	printService  document.PrintService
	shareService  document.ShareService
	ctx           context.Context
	paths         apppaths.Paths
}

func NewExportHandler(
	exportService *document.ExportService,
	printService document.PrintService,
	shareService document.ShareService,
	paths apppaths.Paths,
) *ExportHandler {
	return &ExportHandler{
		exportService: exportService,
		printService:  printService,
		shareService:  shareService,
		paths:         paths,
	}
}

func (h *ExportHandler) startup(ctx context.Context) {
	h.ctx = ctx
}

// SaveDOCX writes a browser-generated, bounded DOCX package through the desktop save dialog.
// Export never mutates the quotation and the final destination is replaced atomically.
func (h *ExportHandler) SaveDOCX(encoded, defaultFilename string) (string, error) {
	if len(encoded) == 0 || len(encoded) > 48<<20 {
		return "", fmt.Errorf("DOCX output is empty or exceeds the size limit")
	}
	data, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil || len(data) == 0 || len(data) > 32<<20 || !bytes.HasPrefix(data, []byte("PK")) {
		return "", fmt.Errorf("DOCX output is invalid")
	}
	if err := validateDOCXPackage(data); err != nil {
		return "", err
	}
	name := filepath.Base(strings.TrimSpace(defaultFilename))
	if name == "." || name == "" {
		name = "quotation.docx"
	}
	if !strings.EqualFold(filepath.Ext(name), ".docx") {
		name += ".docx"
	}
	savePath, err := application.Get().Dialog.SaveFileWithOptions(&application.SaveFileDialogOptions{
		Title: "Save Quotation DOCX", Filename: name,
		Filters: []application.FileFilter{{DisplayName: "Word Documents (*.docx)", Pattern: "*.docx"}},
	}).PromptForSingleSelection()
	if err != nil || savePath == "" {
		return "", err
	}
	if err := fileutil.AtomicWrite(savePath, data, 0644); err != nil {
		return "", fmt.Errorf("could not save DOCX")
	}
	return savePath, nil
}

func (h *ExportHandler) SavePDF(companyID, quotationID string) (string, error) {
	bytes, defaultFilename, err := h.exportService.GeneratePDFBytes(h.ctx, companyID, quotationID)
	if err != nil {
		return "", err
	}

	return savePDFCopy(defaultFilename, bytes)
}

func savePDFCopy(defaultFilename string, bytes []byte) (string, error) {
	savePath, err := application.Get().Dialog.SaveFileWithOptions(&application.SaveFileDialogOptions{
		Title: "Save Quotation PDF", Filename: defaultFilename,
		Filters: []application.FileFilter{{DisplayName: "PDF Files (*.pdf)", Pattern: "*.pdf"}},
	}).PromptForSingleSelection()
	if err != nil {
		return "", fmt.Errorf("dialog error: %w", err)
	}

	if savePath == "" {
		return "", nil // user cancelled
	}

	if !strings.EqualFold(filepath.Ext(savePath), ".pdf") {
		savePath += ".pdf"
	}
	if err := fileutil.AtomicWrite(savePath, bytes, 0600); err != nil {
		return "", fmt.Errorf("write error: %w", err)
	}

	return savePath, nil
}

func (h *ExportHandler) PrintPDF(companyID, quotationID string) error {
	// For Print, if we don't have a path, we should save to temp file first
	path, err := h.GenerateTempPDF(companyID, quotationID)
	if err != nil {
		return err
	}
	return h.printService.PrintPDF(path)
}

func (h *ExportHandler) SharePDF(companyID, quotationID string) error {
	path, err := h.GenerateTempPDF(companyID, quotationID)
	if err != nil {
		return err
	}
	return h.shareService.SharePDF(path)
}

func (h *ExportHandler) OpenPDF(companyID, quotationID string) error {
	path, err := h.GenerateTempPDF(companyID, quotationID)
	if err != nil {
		return err
	}
	return h.shareService.OpenPDF(path)
}

func (h *ExportHandler) GenerateTempPDF(companyID, quotationID string) (string, error) {
	bytes, defaultFilename, err := h.exportService.GeneratePDFBytes(h.ctx, companyID, quotationID)
	if err != nil {
		return "", err
	}

	return writeTempPDF(h.paths.TempRoot, defaultFilename, bytes)
}

func writeTempPDF(root, defaultFilename string, bytes []byte) (string, error) {
	sessionDir, err := os.MkdirTemp(root, "pdf-*")
	if err != nil {
		return "", err
	}
	tempFile := filepath.Join(sessionDir, filepath.Base(defaultFilename))
	if err := os.WriteFile(tempFile, bytes, 0600); err != nil {
		return "", err
	}
	return tempFile, nil
}
