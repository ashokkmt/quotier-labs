-- +goose Up
-- The editor still serves its own records until the PDF screens replace it.
ALTER TABLE quotations RENAME TO editor_quotations;

CREATE UNIQUE INDEX customers_company_customer ON customers(company_id, id);
CREATE TABLE quotations (
    id TEXT PRIMARY KEY NOT NULL,
    company_id TEXT NOT NULL REFERENCES companies(id),
    customer_id TEXT NOT NULL,
    number TEXT NOT NULL COLLATE NOCASE CHECK (length(trim(number)) > 0 AND number = trim(number)),
    subject TEXT NOT NULL CHECK (length(trim(subject)) > 0),
    issue_date TEXT NOT NULL CHECK (date(issue_date, '+0 days') IS issue_date),
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SENT','ACCEPTED','REJECTED','CANCELLED')),
    valid_until TEXT CHECK (valid_until IS NULL OR (date(valid_until, '+0 days') IS valid_until AND valid_until >= issue_date)),
    follow_up_date TEXT CHECK (date(follow_up_date, '+0 days') IS follow_up_date),
    category TEXT,
    notes TEXT,
    pdf_key TEXT NOT NULL UNIQUE CHECK (length(pdf_key) > 0 AND pdf_key NOT GLOB '*[^A-Za-z0-9_-]*'),
    pdf_name TEXT NOT NULL CHECK (length(pdf_name) > 4 AND lower(substr(pdf_name,-4)) = '.pdf'),
    net_amount INTEGER,
    gst_rate_bps INTEGER,
    gst_amount INTEGER,
    grand_total INTEGER NOT NULL CHECK (grand_total BETWEEN 0 AND 9007199254740991),
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    created_by TEXT,
    updated_by TEXT,
    version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
    deleted_at DATETIME,
    UNIQUE(company_id, number),
    FOREIGN KEY(company_id, customer_id) REFERENCES customers(company_id, id),
    CHECK (typeof(grand_total) = 'integer' AND (
        (net_amount IS NULL AND gst_rate_bps IS NULL AND gst_amount IS NULL)
        OR (typeof(net_amount) = 'integer' AND typeof(gst_rate_bps) = 'integer'
            AND typeof(gst_amount) = 'integer' AND net_amount BETWEEN 0 AND grand_total
            AND gst_rate_bps BETWEEN 0 AND 10000 AND grand_total = net_amount + gst_amount
            AND gst_amount = (net_amount / 10000) * gst_rate_bps + ((net_amount % 10000) * gst_rate_bps + 5000) / 10000)
    ))
);
CREATE INDEX quotations_issue ON quotations(company_id, issue_date, id) WHERE deleted_at IS NULL;
CREATE INDEX quotations_status ON quotations(company_id, status, issue_date) WHERE deleted_at IS NULL;
CREATE INDEX quotations_customer ON quotations(company_id, customer_id) WHERE deleted_at IS NULL;
CREATE INDEX quotations_follow_up ON quotations(company_id, follow_up_date) WHERE deleted_at IS NULL AND follow_up_date IS NOT NULL;

-- +goose Down
DROP TABLE quotations;
DROP INDEX customers_company_customer;
ALTER TABLE editor_quotations RENAME TO quotations;
