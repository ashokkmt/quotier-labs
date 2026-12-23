package quotation

import (
	"time"

	"quotierlabs/internal/domain"
)

type QuotationListFilterDTO struct {
	Limit      int     `json:"limit"`
	Offset     int     `json:"offset"`
	Status     *string `json:"status"`
	CustomerID *string `json:"customer_id"`
	Search     *string `json:"search"`
	StartDate  *string `json:"start_date"`
	EndDate    *string `json:"end_date"`
	MinAmount  *int64  `json:"min_amount"`
	MaxAmount  *int64  `json:"max_amount"`
	SortBy     *string `json:"sort_by"`
	SortDesc   bool    `json:"sort_desc"`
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
