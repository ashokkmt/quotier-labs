package document

type PrintService interface {
	PrintPDF(filePath string) error
}

type ShareService interface {
	OpenPDF(filePath string) error
}
