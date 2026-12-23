package wails

import (
	"context"
	"fmt"

	"github.com/wailsapp/wails/v3/pkg/application"
	"quotierlabs/internal/application/backup"
	"quotierlabs/internal/application/company"
	backup_domain "quotierlabs/internal/domain/backup"
	"quotierlabs/internal/infrastructure/export"
	csvimport "quotierlabs/internal/infrastructure/import"
)

type BackupHandler struct {
	backupSvc  *backup.Service
	companySvc *company.Service
	exportSvc  *export.CSVExportService
	importSvc  *csvimport.CSVImportService
	autoBackup *backup.AutoBackupManager
	ctx        context.Context
}

func NewBackupHandler(
	backupSvc *backup.Service,
	companySvc *company.Service,
	exportSvc *export.CSVExportService,
	importSvc *csvimport.CSVImportService,
	autoBackup *backup.AutoBackupManager,
) *BackupHandler {
	return &BackupHandler{
		backupSvc:  backupSvc,
		companySvc: companySvc,
		exportSvc:  exportSvc,
		importSvc:  importSvc,
		autoBackup: autoBackup,
	}
}

func (h *BackupHandler) startup(ctx context.Context) {
	h.ctx = ctx
}

func (h *BackupHandler) getCompanyID() (string, error) {
	comp, err := h.companySvc.GetActiveCompany(h.ctx)
	if err != nil {
		return "", err
	}
	return comp.ID, nil
}

func (h *BackupHandler) CreateBackup() (*backup_domain.BackupInfo, error) {
	// Let user pick directory
	dir, err := application.Get().Dialog.OpenFile().CanChooseFiles(false).CanChooseDirectories(true).SetTitle("Select Backup Location").PromptForSingleSelection()
	if err != nil || dir == "" {
		return nil, fmt.Errorf("backup cancelled")
	}

	return h.backupSvc.CreateBackup(h.ctx, dir)
}

func (h *BackupHandler) ValidateBackup() (*backup_domain.ValidationResult, error) {
	// Pick file
	file, err := application.Get().Dialog.OpenFile().SetTitle("Select Backup Archive").AddFilter("ZIP Archive", "*.zip").PromptForSingleSelection()
	if err != nil || file == "" {
		return nil, fmt.Errorf("restore cancelled")
	}

	return h.backupSvc.ValidateBackup(h.ctx, file)
}

func (h *BackupHandler) RestoreBackup(path string) error {
	h.autoBackup.Stop()
	err := h.backupSvc.RestoreBackup(h.ctx, path)
	if err == nil {
		// SQLite has been replaced while closed. A process restart is required so
		// every repository receives a fresh connection to the restored generation.
		application.Get().Quit()
	} else {
		h.autoBackup.Start()
	}
	return err
}

func (h *BackupHandler) GetAutoBackupSettings() (backup.AutoBackupSettings, error) {
	companyID, err := h.getCompanyID()
	if err != nil {
		return backup.AutoBackupSettings{}, err
	}
	return h.backupSvc.GetAutoBackupSettings(h.ctx, companyID), nil
}

func (h *BackupHandler) ChooseAutoBackupDirectory() (backup.AutoBackupSettings, error) {
	dir, err := application.Get().Dialog.OpenFile().CanChooseFiles(false).CanChooseDirectories(true).SetTitle("Choose Automatic Backup Location").PromptForSingleSelection()
	if err != nil || dir == "" {
		return backup.AutoBackupSettings{}, fmt.Errorf("backup location selection cancelled")
	}
	companyID, err := h.getCompanyID()
	if err != nil {
		return backup.AutoBackupSettings{}, err
	}
	if err := h.backupSvc.ConfigureAutoBackup(h.ctx, companyID, dir, true); err != nil {
		return backup.AutoBackupSettings{}, err
	}
	return h.backupSvc.GetAutoBackupSettings(h.ctx, companyID), nil
}

func (h *BackupHandler) DisableAutoBackup() error {
	companyID, err := h.getCompanyID()
	if err != nil {
		return err
	}
	current := h.backupSvc.GetAutoBackupSettings(h.ctx, companyID)
	return h.backupSvc.ConfigureAutoBackup(h.ctx, companyID, current.Directory, false)
}

func (h *BackupHandler) ExportQuotations() (*backup_domain.ExportResult, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}

	path, err := application.Get().Dialog.SaveFileWithOptions(&application.SaveFileDialogOptions{
		Title: "Export Quotations", Filename: "quotations_export.csv",
		Filters: []application.FileFilter{{DisplayName: "CSV", Pattern: "*.csv"}},
	}).PromptForSingleSelection()
	if err != nil || path == "" {
		return nil, fmt.Errorf("cancelled")
	}

	return h.exportSvc.ExportQuotations(h.ctx, compID, path)
}

func (h *BackupHandler) ExportCustomers() (*backup_domain.ExportResult, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return nil, err
	}

	path, err := application.Get().Dialog.SaveFileWithOptions(&application.SaveFileDialogOptions{
		Title: "Export Customers", Filename: "customers_export.csv",
		Filters: []application.FileFilter{{DisplayName: "CSV", Pattern: "*.csv"}},
	}).PromptForSingleSelection()
	if err != nil || path == "" {
		return nil, fmt.Errorf("cancelled")
	}

	return h.exportSvc.ExportCustomers(h.ctx, compID, path)
}

func (h *BackupHandler) PreviewImport(path string) (*backup_domain.ImportPreview, error) {
	return h.importSvc.PreviewCustomers(path)
}

func (h *BackupHandler) SelectImportFile() (string, error) {
	file, err := application.Get().Dialog.OpenFile().SetTitle("Select CSV File").AddFilter("CSV", "*.csv").PromptForSingleSelection()
	return file, err
}

func (h *BackupHandler) ImportCustomers(path string, mapping backup_domain.ImportMapping) (int, error) {
	compID, err := h.getCompanyID()
	if err != nil {
		return 0, err
	}

	return h.importSvc.ImportCustomers(h.ctx, compID, path, mapping)
}
