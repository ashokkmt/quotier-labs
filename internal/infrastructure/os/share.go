package os

import (
	"fmt"
	"os/exec"
	"runtime"
)

type ShareService struct{}

func NewShareService() *ShareService {
	return &ShareService{}
}

func (s *ShareService) OpenPDF(filePath string) error {
	var cmd *exec.Cmd

	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", filePath)
	case "darwin":
		cmd = exec.Command("open", filePath)
	case "linux":
		cmd = exec.Command("xdg-open", filePath)
	default:
		return fmt.Errorf("unsupported platform")
	}

	return cmd.Start()
}
