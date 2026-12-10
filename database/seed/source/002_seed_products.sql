
BEGIN;

INSERT INTO products (
    product_name,
    description,
    current_price,
    tax_rate,
    currency_code,
    is_active
)
SELECT
    seed.product_name,
    seed.description,
    seed.current_price,
    seed.tax_rate,
    seed.currency_code,
    seed.is_active
FROM (
    VALUES
        ('Wireless Mouse', 'Ergonomic wireless optical mouse', 25.00::NUMERIC, 20.00::NUMERIC, 'EUR', TRUE),
        ('Mechanical Keyboard', 'Mechanical keyboard with brown switches', 85.00::NUMERIC, 20.00::NUMERIC, 'EUR', TRUE),
        ('USB-C Hub', 'Multiport USB-C adapter', 45.50::NUMERIC, 20.00::NUMERIC, 'EUR', TRUE),
        ('Office Chair', 'Adjustable ergonomic office chair', 180.00::NUMERIC, 20.00::NUMERIC, 'EUR', TRUE),
        ('Laptop Stand', 'Aluminium adjustable laptop stand', 39.99::NUMERIC, 10.00::NUMERIC, 'USD', TRUE),
        ('Monitor 27 inch', '27-inch IPS monitor', 249.99::NUMERIC, 10.00::NUMERIC, 'USD', TRUE),
        ('Desk Lamp', 'LED desk lamp with adjustable brightness', 4500.00::NUMERIC, 20.00::NUMERIC, 'RSD', TRUE),
        ('Wireless Headphones', 'Over-ear wireless headphones', 12500.00::NUMERIC, 20.00::NUMERIC, 'JPY', TRUE)
) AS seed (
    product_name,
    description,
    current_price,
    tax_rate,
    currency_code,
    is_active
)
WHERE NOT EXISTS (
    SELECT 1
    FROM products existing
    WHERE existing.product_name = seed.product_name
      AND existing.currency_code = seed.currency_code
);

COMMIT;
