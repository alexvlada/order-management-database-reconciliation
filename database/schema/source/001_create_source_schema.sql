
CREATE TABLE customers (
    customer_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    address TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_customers_email_ci
    ON customers (LOWER(BTRIM(email)));


CREATE TABLE products (
    product_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_name VARCHAR(200) NOT NULL,
    description TEXT,
    current_price NUMERIC(18, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_products_price
        CHECK (current_price >= 0),

    CONSTRAINT chk_products_jpy_price
        CHECK (
            currency_code <> 'JPY'
            OR current_price = ROUND(current_price, 0)
    ),

    CONSTRAINT chk_products_tax_rate
        CHECK (tax_rate >= 0),

    CONSTRAINT chk_products_currency
        CHECK (currency_code IN ('EUR', 'USD', 'RSD', 'JPY')),

    CONSTRAINT uq_products_id_currency
        UNIQUE (product_id, currency_code),

    CONSTRAINT uq_products_name_currency
        UNIQUE (product_name, currency_code)
);


CREATE TABLE orders (
    order_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id BIGINT NOT NULL,
    order_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'NEW',
    discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
    currency_code VARCHAR(3) NOT NULL,
    shipping_address TEXT NOT NULL,

    CONSTRAINT fk_orders_customer
        FOREIGN KEY (customer_id)
        REFERENCES customers(customer_id),

    CONSTRAINT chk_orders_status
        CHECK (status IN ('NEW', 'PROCESSING', 'SHIPPED', 'CANCELLED')),

    CONSTRAINT chk_orders_discount
        CHECK (discount_percent BETWEEN 0 AND 100),

    CONSTRAINT chk_orders_currency
        CHECK (currency_code IN ('EUR', 'USD', 'RSD', 'JPY')),

    CONSTRAINT uq_orders_id_currency
        UNIQUE (order_id, currency_code)
);

CREATE TABLE order_items (
    order_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price NUMERIC(18, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,

    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id, currency_code)
        REFERENCES orders(order_id, currency_code)
        ON DELETE CASCADE,

    CONSTRAINT fk_order_items_product
        FOREIGN KEY (product_id, currency_code)
        REFERENCES products(product_id, currency_code),

    CONSTRAINT chk_order_items_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_order_items_price
        CHECK (unit_price >= 0),

    CONSTRAINT chk_order_items_jpy_price
        CHECK (
            currency_code <> 'JPY'
            OR unit_price = ROUND(unit_price, 0)
    ),

    CONSTRAINT chk_order_items_tax_rate
        CHECK (tax_rate >= 0),

    CONSTRAINT chk_order_items_currency
        CHECK (currency_code IN ('EUR', 'USD', 'RSD', 'JPY'))
);


CREATE TABLE orders_archive (
    order_id BIGINT PRIMARY KEY,
    customer_id BIGINT NOT NULL,
    order_date TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL,
    discount_percent NUMERIC(5, 2) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    shipping_address TEXT NOT NULL,
    items_snapshot JSONB NOT NULL,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    archive_reason TEXT NOT NULL,

    CONSTRAINT chk_orders_archive_status
        CHECK (status IN ('SHIPPED', 'CANCELLED')),

    CONSTRAINT chk_orders_archive_currency
        CHECK (currency_code IN ('EUR', 'USD', 'RSD', 'JPY')),

    CONSTRAINT chk_orders_archive_discount
        CHECK (discount_percent BETWEEN 0 AND 100),

    CONSTRAINT chk_orders_archive_reason
        CHECK (archive_reason IN ('SHIPPED', 'CANCELLED')),

    CONSTRAINT chk_orders_archive_reason_matches_status
        CHECK (archive_reason = status),

    CONSTRAINT chk_orders_archive_items_array
        CHECK (jsonb_typeof(items_snapshot) = 'array')
);


CREATE INDEX idx_orders_customer_id
    ON orders(customer_id);

CREATE INDEX idx_orders_status
    ON orders(status);

CREATE INDEX idx_order_items_order_id
    ON order_items(order_id);

CREATE INDEX idx_order_items_product_id
    ON order_items(product_id);
