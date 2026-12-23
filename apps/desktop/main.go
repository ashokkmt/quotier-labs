package main

import (
	"context"
	"fmt"
	"log"
	"os"

	"github.com/wailsapp/wails/v3/pkg/application"
	"go.uber.org/zap"
	"quotierlabs/internal/infrastructure/appidentity"
	"quotierlabs/internal/infrastructure/apppaths"
	"quotierlabs/internal/infrastructure/di"
	"quotierlabs/internal/infrastructure/lifecycle"
	transport "quotierlabs/internal/transport/wails"
	"quotierlabs/ui"
)

type DesktopApp struct {
	diApp *di.App
}

func NewDesktopApp(diApp *di.App) *DesktopApp {
	return &DesktopApp{
		diApp: diApp,
	}
}

func (a *DesktopApp) ServiceStartup(ctx context.Context, _ application.ServiceOptions) error {
	a.diApp.Logger.Info("Quotier Labs Desktop App Started")

	// Start Wails handlers
	transport.StartHandlers(ctx,
		a.diApp.AppHandler,
		a.diApp.DiagnosticsHandler,
		a.diApp.CompanyHandler,
		a.diApp.CustomerHandler,
		a.diApp.TemplateHandler,
		a.diApp.QuotationHandler,
		a.diApp.DocumentHandler,
		a.diApp.ExportHandler,
		a.diApp.BackupHandler,
		a.diApp.UpdateHandler,
		a.diApp.LegacyHandler,
	)

	a.diApp.AutoBackup.Start()
	lifecycle.MarkHealthy(a.diApp.Paths, a.diApp.Build)
	return nil
}

func (a *DesktopApp) ServiceShutdown() error {
	if a.diApp.AutoBackup != nil {
		a.diApp.AutoBackup.Stop()
	}
	if a.diApp.Diagnostics != nil {
		a.diApp.Diagnostics.Shutdown()
	}
	if a.diApp.DB != nil {
		if sqlDB, err := a.diApp.DB.DB(); err == nil {
			_ = sqlDB.Close()
		}
	}
	if a.diApp.LogSink != nil {
		_ = a.diApp.LogSink.Close()
	}
	_ = os.RemoveAll(a.diApp.Paths.TempRoot)
	return nil
}

func main() {
	build := appidentity.Current()
	paths, err := apppaths.Resolve(apppaths.Options{Build: build})
	if err != nil {
		log.Fatalf("Quotier Labs could not prepare its application data: %v", err)
	}
	defer func() {
		if recovered := recover(); recovered != nil {
			lifecycle.RecordPanic(paths, build, "main", recovered)
			fmt.Fprintf(os.Stderr, "Quotier Labs stopped unexpectedly. A local crash report was saved.\n")
			os.Exit(2)
		}
	}()
	lifecycle.CleanupTemp(paths)
	lifecycle.CleanupDiagnostics(paths)
	instance, err := lifecycle.AcquireInstanceLock(paths)
	if err != nil {
		log.Print(err)
		return
	}
	defer instance.Close()
	if err := lifecycle.ValidatePendingUpdate(paths, build); err != nil {
		lifecycle.RecordPanic(paths, build, "update-transaction-validation", err)
		log.Fatalf("could not validate the pending application update: %v", err)
	}

	diApp, err := di.InitializeApp(paths, build)
	if err != nil {
		lifecycle.RecordPanic(paths, build, "dependency-initialization", err)
		log.Fatalf("failed to initialize dependencies: %v", err)
	}
	defer func() { _ = diApp.Logger.Sync() }()
	diApp.Logger.Info("application initialized", zap.String("data_class", "resolved"))

	app := NewDesktopApp(diApp)

	desktop := application.New(application.Options{
		Name:    build.Name,
		Assets:  application.AssetOptions{Handler: application.AssetFileServerFS(frontend.Assets)},
		Mac:     application.MacOptions{ApplicationShouldTerminateAfterLastWindowClosed: true},
		Windows: application.WindowsOptions{WebviewUserDataPath: paths.WebViewRoot},
		Services: []application.Service{
			application.NewService(app),
			application.NewService(diApp.AppHandler),
			application.NewService(diApp.DiagnosticsHandler),
			application.NewService(diApp.CompanyHandler),
			application.NewService(diApp.CustomerHandler),
			application.NewService(diApp.TemplateHandler),
			application.NewService(diApp.QuotationHandler),
			application.NewService(diApp.DocumentHandler),
			application.NewService(diApp.ExportHandler),
			application.NewService(diApp.BackupHandler),
			application.NewService(diApp.UpdateHandler),
			application.NewService(diApp.LegacyHandler),
		},
	})
	desktop.Window.NewWithOptions(application.WebviewWindowOptions{Title: build.Name, Width: 1024, Height: 768, URL: "/"})
	err = desktop.Run()

	if err != nil {
		lifecycle.RecordPanic(paths, build, "wails-runtime", err)
		diApp.Logger.Error("desktop runtime stopped unexpectedly")
		_ = diApp.Logger.Sync()
		os.Exit(1)
	}
}
