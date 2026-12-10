
CREATE TABLE customer_accounts (
    account_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_customer_id BIGINT NOT NULL,
    customer_name VARCHAR(201) NOT NULL,
    contact_email VARCHAR(255) NOT NULL,
    billing_address TEXT NOT NULL,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_customer_accounts_source_customer
        UNIQUE (source_customer_id)
);


CREATE TABLE product_catalog (
    product_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_product_id BIGINT NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    description TEXT,
    current_price NUMERIC(18, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_product_catalog_source_product
        UNIQUE (source_product_id),

    CONSTRAINT uq_product_catalog_id_currency
        UNIQUE (product_id, currency),

    CONSTRAINT chk_product_catalog_price
        CHECK (current_price >= 0),

    CONSTRAINT chk_product_catalog_tax_rate
        CHECK (tax_rate >= 0),

    CONSTRAINT chk_product_catalog_currency
        CHECK (currency IN ('EUR', 'USD', 'RSD', 'JPY')),

    CONSTRAINT chk_product_catalog_jpy_price
        CHECK (currency <> 'JPY' OR current_price = ROUND(current_price, 0))
);


CREATE TABLE sales_orders (
    sales_order_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_order_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    order_timestamp TIMESTAMPTZ NOT NULL,
    order_status VARCHAR(20) NOT NULL,
    discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) NOT NULL,

    gross_amount NUMERIC(18, 2) NOT NULL,
    discount_amount NUMERIC(18, 2) NOT NULL,
    taxable_amount NUMERIC(18, 2) NOT NULL,
    tax_amount NUMERIC(18, 2) NOT NULL,
    total_amount NUMERIC(18, 2) NOT NULL,

    shipping_address TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_sales_orders_source_order
        UNIQUE (source_order_id),

    CONSTRAINT fk_sales_orders_account
        FOREIGN KEY (account_id)
        REFERENCES customer_accounts(account_id),

    CONSTRAINT chk_sales_orders_status
        CHECK (
            order_status IN (
                'PENDING',
                'IN_PROGRESS',
                'COMPLETED',
                'CANCELLED'
            )
        ),

    CONSTRAINT chk_sales_orders_discount
        CHECK (discount_percent BETWEEN 0 AND 100),

    CONSTRAINT chk_sales_orders_currency
        CHECK (currency IN ('EUR', 'USD', 'RSD', 'JPY')),

    CONSTRAINT chk_sales_orders_amounts
        CHECK (
            gross_amount >= 0
            AND discount_amount >= 0
            AND discount_amount <= gross_amount
            AND taxable_amount >= 0
            AND tax_amount >= 0
            AND total_amount >= 0
            AND taxable_amount = gross_amount - discount_amount
            AND total_amount = taxable_amount + tax_amount
        ),

    CONSTRAINT chk_sales_orders_jpy_amounts
        CHECK (
            currency <> 'JPY'
            OR (
                gross_amount = ROUND(gross_amount, 0)
                AND discount_amount = ROUND(discount_amount, 0)
                AND taxable_amount = ROUND(taxable_amount, 0)
                AND tax_amount = ROUND(tax_amount, 0)
                AND total_amount = ROUND(total_amount, 0)
            )
        ),

    CONSTRAINT uq_sales_orders_id_currency
        UNIQUE (sales_order_id, currency)
);


CREATE TABLE sales_order_lines (
    sales_order_line_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_order_item_id BIGINT NOT NULL,
    sales_order_id BIGINT NOT NULL,
    source_product_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,

    quantity INTEGER NOT NULL,
    unit_price NUMERIC(18, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) NOT NULL,

    gross_amount NUMERIC(18, 2) NOT NULL,
    discount_amount NUMERIC(18, 2) NOT NULL,
    taxable_amount NUMERIC(18, 2) NOT NULL,
    tax_amount NUMERIC(18, 2) NOT NULL,
    total_amount NUMERIC(18, 2) NOT NULL,

    currency VARCHAR(3) NOT NULL,

    CONSTRAINT uq_sales_order_lines_source_item
        UNIQUE (source_order_item_id),

    CONSTRAINT fk_sales_order_lines_product
        FOREIGN KEY (product_id, currency)
        REFERENCES product_catalog(product_id, currency),

    CONSTRAINT fk_sales_order_lines_order
        FOREIGN KEY (sales_order_id, currency)
        REFERENCES sales_orders(sales_order_id, currency)
        ON DELETE CASCADE,

    CONSTRAINT chk_sales_order_lines_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_sales_order_lines_unit_price
        CHECK (unit_price >= 0),

    CONSTRAINT chk_sales_order_lines_tax_rate
        CHECK (tax_rate >= 0),

    CONSTRAINT chk_sales_order_lines_amounts
        CHECK (
            gross_amount >= 0
            AND discount_amount >= 0
            AND discount_amount <= gross_amount
            AND taxable_amount >= 0
            AND tax_amount >= 0
            AND total_amount >= 0
            AND taxable_amount = gross_amount - discount_amount
            AND total_amount = taxable_amount + tax_amount
        ),

    CONSTRAINT chk_sales_order_lines_jpy_amounts
        CHECK (
            currency <> 'JPY'
            OR (
                unit_price = ROUND(unit_price, 0)
                AND gross_amount = ROUND(gross_amount, 0)
                AND discount_amount = ROUND(discount_amount, 0)
                AND taxable_amount = ROUND(taxable_amount, 0)
                AND tax_amount = ROUND(tax_amount, 0)
                AND total_amount = ROUND(total_amount, 0)
            )
        ),

    CONSTRAINT chk_sales_order_lines_currency
        CHECK (currency IN ('EUR', 'USD', 'RSD', 'JPY'))
);


CREATE TABLE etl_batch_log (
    batch_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mode VARCHAR(20) NOT NULL,
    batch_status VARCHAR(30) NOT NULL DEFAULT 'RUNNING',

    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMPTZ,

    total_records INTEGER NOT NULL DEFAULT 0,
    processed_records INTEGER NOT NULL DEFAULT 0,
    successful_records INTEGER NOT NULL DEFAULT 0,
    failed_records INTEGER NOT NULL DEFAULT 0,

    error_message TEXT,

    CONSTRAINT chk_etl_batch_mode
        CHECK (mode IN ('FULL', 'INCREMENTAL')),

    CONSTRAINT chk_etl_batch_status
        CHECK (
            batch_status IN (
                'RUNNING',
                'COMPLETED',
                'COMPLETED_WITH_ERRORS',
                'FAILED'
            )
        ),

    CONSTRAINT chk_etl_batch_counts
        CHECK (
            total_records >= 0
            AND processed_records >= 0
            AND successful_records >= 0
            AND failed_records >= 0
            AND processed_records = successful_records + failed_records
            AND processed_records <= total_records
        ),

    CONSTRAINT chk_etl_batch_dates
        CHECK (
            finished_at IS NULL
            OR finished_at >= started_at
        ),

    CONSTRAINT chk_etl_batch_completion
        CHECK (
            (batch_status = 'RUNNING' AND finished_at IS NULL)
            OR
            (batch_status <> 'RUNNING' AND finished_at IS NOT NULL)
        )
);


CREATE TABLE etl_error_log (
    error_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batch_id BIGINT NOT NULL,
    error_type VARCHAR(30) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    entity_name VARCHAR(100) NOT NULL,
    source_record_id BIGINT,
    message TEXT NOT NULL,
    details JSONB,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_etl_error_batch
        FOREIGN KEY (batch_id)
        REFERENCES etl_batch_log(batch_id),

    CONSTRAINT chk_etl_error_type
        CHECK (
            error_type IN (
                'VALIDATION',
                'TRANSFORMATION',
                'DATABASE',
                'DUPLICATE',
                'MISSING_REFERENCE',
                'UNKNOWN'
            )
        ),

    CONSTRAINT chk_etl_error_severity
        CHECK (severity IN ('WARNING', 'ERROR', 'CRITICAL'))
);


CREATE TABLE reconciliation_results (
    result_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_order_id BIGINT NOT NULL,
    reconciliation_status VARCHAR(20) NOT NULL,
    differences JSONB NOT NULL DEFAULT '[]'::jsonb,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_reconciliation_status
        CHECK (
            reconciliation_status IN (
                'MATCHED',
                'MISMATCHED'
            )
        ),

    CONSTRAINT chk_reconciliation_differences
        CHECK (jsonb_typeof(differences) = 'array')
);


CREATE INDEX idx_sales_orders_account_id
    ON sales_orders(account_id);

CREATE INDEX idx_sales_orders_status
    ON sales_orders(order_status);

CREATE INDEX idx_sales_order_lines_order_id
    ON sales_order_lines(sales_order_id);

CREATE INDEX idx_sales_order_lines_product_id
    ON sales_order_lines(product_id);

CREATE INDEX idx_sales_order_lines_source_product_id
    ON sales_order_lines(source_product_id);

CREATE INDEX idx_etl_batch_log_started_at
    ON etl_batch_log(started_at);

CREATE INDEX idx_etl_error_log_batch_id
    ON etl_error_log(batch_id);

CREATE INDEX idx_reconciliation_source_order_id
    ON reconciliation_results(source_order_id);

CREATE INDEX idx_reconciliation_status
    ON reconciliation_results(reconciliation_status);
