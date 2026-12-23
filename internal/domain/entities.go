package domain

type Company struct {
	ID           string
	Name         string
	LegalName    *string
	TaxID        *string
	Address      *string
	Phone        *string
	Email        *string
	Website      *string
	LogoURL      *string
	State        *string
	GSTIN        *string
	PAN          *string
	BankDetails  *string
	SignatureURL *string
	StampURL     *string

	Currency string
	IsActive bool
	AuditMetadata
}

type Settings struct {
	ID        string
	CompanyID string
	Key       string
	Value     string
	AuditMetadata
}

type Customer struct {
	ID              string
	CompanyID       string
	Name            string
	CompanyName     *string
	ContactPerson   *string
	Address         *string
	Phone           *string
	Email           *string
	GSTIN           *string
	PAN             *string
	State           *string
	Country         *string
	BillingAddress  *string
	ShippingAddress *string
	Notes           *string
	AuditMetadata
}

type NumberSequence struct {
	ID           string
	CompanyID    string
	DocumentType string
	Prefix       string
	Pattern      string
	CurrentValue int
	Year         int
	AuditMetadata
}
