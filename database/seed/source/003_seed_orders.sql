
BEGIN;

-- =====================================================
-- 1. SEED ORDERS
-- =====================================================

WITH order_data (
    customer_email,
    order_date,
    status,
    discount_percent,
    currency_code,
    shipping_address
) AS (
    VALUES
        ('marko.petrovic@example.com', TIMESTAMPTZ '2026-10-01 10:00:00+00', 'NEW',        0.00,  'EUR', 'Bulevar oslobodjenja 12, Novi Sad, Serbia'),
        ('jelena.jovanovic@example.com', TIMESTAMPTZ '2026-10-02 11:00:00+00', 'PROCESSING', 10.00, 'EUR', 'Knez Mihailova 25, Belgrade, Serbia'),
        ('nikola.ilic@example.com', TIMESTAMPTZ '2026-10-03 12:00:00+00', 'NEW',         5.00,  'USD', 'Cara Dusana 18, Nis, Serbia'),
        ('ana.markovic@example.com', TIMESTAMPTZ '2026-10-04 13:00:00+00', 'SHIPPED',     0.00,  'RSD', 'Zmaj Jovina 7, Kragujevac, Serbia'),
        ('petar.nikolic@example.com', TIMESTAMPTZ '2026-10-05 14:00:00+00', 'PROCESSING', 0.00,  'JPY', 'Dunavska 31, Novi Sad, Serbia'),
        ('marko.petrovic@example.com', TIMESTAMPTZ '2026-10-06 10:30:00+00', 'SHIPPED',    15.00, 'EUR', 'Bulevar oslobodjenja 12, Novi Sad, Serbia'),
        ('jelena.jovanovic@example.com', TIMESTAMPTZ '2026-10-07 11:30:00+00', 'CANCELLED', 0.00,  'USD', 'Knez Mihailova 25, Belgrade, Serbia'),
        ('nikola.ilic@example.com', TIMESTAMPTZ '2026-10-08 12:30:00+00', 'NEW',         100.00, 'EUR', 'Cara Dusana 18, Nis, Serbia'),
        ('ana.markovic@example.com', TIMESTAMPTZ '2026-10-09 13:30:00+00', 'PROCESSING', 5.00,  'RSD', 'Zmaj Jovina 7, Kragujevac, Serbia'),
        ('petar.nikolic@example.com', TIMESTAMPTZ '2026-10-10 14:30:00+00', 'SHIPPED',    7.50,  'EUR', 'Dunavska 31, Novi Sad, Serbia')
)
INSERT INTO orders (
    customer_id,
    order_date,
    status,
    discount_percent,
    currency_code,
    shipping_address
)
SELECT
    c.customer_id,
    od.order_date,
    od.status,
    od.discount_percent,
    od.currency_code,
    od.shipping_address
FROM order_data od
JOIN customers c
    ON c.email = od.customer_email
WHERE NOT EXISTS (
    SELECT 1
    FROM orders existing
    WHERE existing.customer_id = c.customer_id
      AND existing.order_date = od.order_date
      AND existing.currency_code = od.currency_code
);


-- =====================================================
-- 2. SEED ORDER ITEMS
-- =====================================================

WITH item_data (
    customer_email,
    order_date,
    product_name,
    quantity,
    unit_price,
    tax_rate,
    currency_code
) AS (
    VALUES
        ('marko.petrovic@example.com', TIMESTAMPTZ '2026-10-01 10:00:00+00', 'Wireless Mouse',       2, 24.00,  20.00, 'EUR'),
        ('marko.petrovic@example.com', TIMESTAMPTZ '2026-10-01 10:00:00+00', 'Mechanical Keyboard', 1, 80.00,  20.00, 'EUR'),

        ('jelena.jovanovic@example.com', TIMESTAMPTZ '2026-10-02 11:00:00+00', 'USB-C Hub',   1, 45.50, 20.00, 'EUR'),
        ('jelena.jovanovic@example.com', TIMESTAMPTZ '2026-10-02 11:00:00+00', 'Office Chair', 1, 175.00, 20.00, 'EUR'),

        ('nikola.ilic@example.com', TIMESTAMPTZ '2026-10-03 12:00:00+00', 'Laptop Stand',  2, 39.99, 10.00, 'USD'),
        ('nikola.ilic@example.com', TIMESTAMPTZ '2026-10-03 12:00:00+00', 'Monitor 27 inch', 1, 239.99, 10.00, 'USD'),

        ('ana.markovic@example.com', TIMESTAMPTZ '2026-10-04 13:00:00+00', 'Desk Lamp', 2, 4400.00, 20.00, 'RSD'),

        ('petar.nikolic@example.com', TIMESTAMPTZ '2026-10-05 14:00:00+00', 'Wireless Headphones', 1, 12000, 20.00, 'JPY'),

        ('marko.petrovic@example.com', TIMESTAMPTZ '2026-10-06 10:30:00+00', 'Wireless Mouse', 1, 25.00, 20.00, 'EUR'),
        ('marko.petrovic@example.com', TIMESTAMPTZ '2026-10-06 10:30:00+00', 'Office Chair',   1, 180.00, 20.00, 'EUR'),

        ('jelena.jovanovic@example.com', TIMESTAMPTZ '2026-10-07 11:30:00+00', 'Monitor 27 inch', 1, 249.99, 10.00, 'USD'),
        ('jelena.jovanovic@example.com', TIMESTAMPTZ '2026-10-07 11:30:00+00', 'Laptop Stand', 1, 38.50, 10.00, 'USD'),

        ('nikola.ilic@example.com', TIMESTAMPTZ '2026-10-08 12:30:00+00', 'Mechanical Keyboard', 1, 85.00, 20.00, 'EUR'),
        ('nikola.ilic@example.com', TIMESTAMPTZ '2026-10-08 12:30:00+00', 'Wireless Mouse', 1, 25.00, 20.00, 'EUR'),

        ('ana.markovic@example.com', TIMESTAMPTZ '2026-10-09 13:30:00+00', 'Desk Lamp', 1, 4500.00, 20.00, 'RSD'),

        ('petar.nikolic@example.com', TIMESTAMPTZ '2026-10-10 14:30:00+00', 'USB-C Hub', 2, 44.00, 20.00, 'EUR'),
        ('petar.nikolic@example.com', TIMESTAMPTZ '2026-10-10 14:30:00+00', 'Mechanical Keyboard', 1, 85.00, 20.00, 'EUR')
)
INSERT INTO order_items (
    order_id,
    product_id,
    quantity,
    unit_price,
    tax_rate,
    currency_code
)
SELECT
    o.order_id,
    p.product_id,
    id.quantity,
    id.unit_price,
    id.tax_rate,
    id.currency_code
FROM item_data id
JOIN customers c
    ON c.email = id.customer_email
JOIN orders o
    ON o.customer_id = c.customer_id
   AND o.order_date = id.order_date
   AND o.currency_code = id.currency_code
JOIN products p
    ON p.product_name = id.product_name
   AND p.currency_code = id.currency_code
WHERE NOT EXISTS (
    SELECT 1
    FROM order_items existing
    WHERE existing.order_id = o.order_id
      AND existing.product_id = p.product_id
);

COMMIT;
