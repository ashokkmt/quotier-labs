package onboarding

import (
	"context"
	"time"

	"quotierlabs/internal/application/company"
	"quotierlabs/internal/domain"
)

type Service struct {
	companyService *company.Service
	txManager      domain.TxManager
	sequencesRepo  domain.NumberSequenceRepository
	idGen          domain.IDGenerator
}

func NewService(
	companyService *company.Service,
	txManager domain.TxManager,
	sequencesRepo domain.NumberSequenceRepository,
	idGen domain.IDGenerator,
) *Service {
	return &Service{
		companyService: companyService,
		txManager:      txManager,
		sequencesRepo:  sequencesRepo,
		idGen:          idGen,
	}
}

func (s *Service) CompleteOnboarding(ctx context.Context, input company.CompanyCreateDTO) error {
	txCtx, err := s.txManager.BeginTx(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = s.txManager.Rollback(txCtx) }()

	comp, err := s.companyService.CreateCompany(txCtx, input)
	if err != nil {
		return err
	}

	// Seed default numbering sequence
	seq := &domain.NumberSequence{
		ID:           s.idGen.Generate(),
		CompanyID:    comp.ID,
		DocumentType: "QUOTATION",
		Prefix:       "QT",
		Pattern:      "{PREFIX}-{YYYY}-{0000}",
		CurrentValue: 0,
		Year:         time.Now().Year(),
		AuditMetadata: domain.AuditMetadata{
			CreatedAt: time.Now().UTC(),
			UpdatedAt: time.Now().UTC(),
			Version:   1,
		},
	}
	if err := s.sequencesRepo.Create(txCtx, seq); err != nil {
		return err
	}

	return s.txManager.Commit(txCtx)
}
