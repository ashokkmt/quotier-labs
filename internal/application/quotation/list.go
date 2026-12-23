package quotation

import (
	"context"
	"time"

	"quotierlabs/internal/domain"
)

func (s *Service) ListQuotations(ctx context.Context, companyID string, filterDTO QuotationListFilterDTO) (*QuotationListResponse, error) {
	filter, err := filterDTO.Filter()
	if err != nil {
		return nil, err
	}
	return s.listFiltered(ctx, companyID, filter)
}

func (filterDTO QuotationListFilterDTO) Filter() (domain.QuotationListFilter, error) {
	if filterDTO.MinAmount != nil && *filterDTO.MinAmount < 0 {
		return domain.QuotationListFilter{}, &domain.ValidationError{Field: "min_amount", Message: "minimum amount cannot be negative"}
	}
	if filterDTO.MaxAmount != nil && *filterDTO.MaxAmount < 0 {
		return domain.QuotationListFilter{}, &domain.ValidationError{Field: "max_amount", Message: "maximum amount cannot be negative"}
	}
	if filterDTO.MinAmount != nil && filterDTO.MaxAmount != nil && *filterDTO.MinAmount > *filterDTO.MaxAmount {
		return domain.QuotationListFilter{}, &domain.ValidationError{Field: "amount", Message: "minimum amount cannot exceed maximum amount"}
	}
	filter := domain.QuotationListFilter{
		Limit:      filterDTO.Limit,
		Offset:     filterDTO.Offset,
		Status:     filterDTO.Status,
		CustomerID: filterDTO.CustomerID,
		TemplateID: filterDTO.TemplateID,
		Search:     filterDTO.Search,
		SortBy:     filterDTO.SortBy,
		SortDesc:   filterDTO.SortDesc,
		MinAmount:  filterDTO.MinAmount,
		MaxAmount:  filterDTO.MaxAmount,
	}

	var err error
	filter.StartDate, err = filterDate(filterDTO.StartDate)
	if err != nil {
		return filter, err
	}
	filter.EndDate, err = filterDate(filterDTO.EndDate)
	if err != nil {
		return filter, err
	}
	if filter.StartDate != nil && filter.EndDate != nil && filter.StartDate.After(*filter.EndDate) {
		return filter, &domain.ValidationError{Field: "date", Message: "start date exceeds end date"}
	}
	return filter, nil
}

func filterDate(raw *string) (*time.Time, error) {
	if raw == nil || *raw == "" {
		return nil, nil
	}
	t, err := time.Parse(time.DateOnly, *raw)
	if err != nil {
		t, err = time.Parse(time.RFC3339, *raw)
	}
	if err != nil {
		return nil, &domain.ValidationError{Field: "date", Message: "invalid quotation date"}
	}
	return &t, nil
}

func (s *Service) listFiltered(ctx context.Context, companyID string, filter domain.QuotationListFilter) (*QuotationListResponse, error) {
	quotations, err := s.repo.List(ctx, companyID, filter)
	if err != nil {
		return nil, err
	}

	total, err := s.repo.Count(ctx, companyID, filter)
	if err != nil {
		return nil, err
	}

	// Fetch customer names for the list
	// This could be optimized, but for MVP fetching one by one or caching via a map is fine
	customerMap := make(map[string]string)
	items := make([]QuotationSummaryDTO, len(quotations))
	for i, q := range quotations {
		custName := "No customer"
		if q.CustomerID != "" {
			if name, ok := customerMap[q.CustomerID]; ok {
				custName = name
			} else {
				cust, err := s.customerRepo.GetByID(ctx, q.CustomerID, companyID)
				if err == nil {
					customerMap[q.CustomerID] = cust.Name
					custName = cust.Name
				}
			}
		}

		items[i] = QuotationSummaryDTO{
			ID:            q.ID,
			Number:        q.Number,
			CustomerID:    q.CustomerID,
			CustomerName:  custName,
			Status:        q.Status,
			GrandTotal:    q.GrandTotal,
			ExpectedTotal: q.ExpectedTotal,
			CreatedAt:     q.CreatedAt,
			UpdatedAt:     q.UpdatedAt,
		}
	}

	return &QuotationListResponse{
		Items: items,
		Total: total,
	}, nil
}
