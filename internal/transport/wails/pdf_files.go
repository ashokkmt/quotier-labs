package wails

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/wailsapp/wails/v3/pkg/application"
	"quotierlabs/internal/infrastructure/fileutil"
)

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
