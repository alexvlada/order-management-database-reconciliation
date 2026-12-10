
BEGIN;

INSERT INTO customers (
    first_name,
    last_name,
    email,
    phone,
    address
)
VALUES
    (
        'Marko',
        'Petrovic',
        'marko.petrovic@example.com',
        '+381641112233',
        'Bulevar oslobodjenja 12, Novi Sad, Serbia'
    ),
    (
        'Jelena',
        'Jovanovic',
        'jelena.jovanovic@example.com',
        '+381651234567',
        'Knez Mihailova 25, Belgrade, Serbia'
    ),
    (
        'Nikola',
        'Ilic',
        'nikola.ilic@example.com',
        NULL,
        'Cara Dusana 18, Nis, Serbia'
    ),
    (
        'Ana',
        'Markovic',
        'ana.markovic@example.com',
        '+381631234567',
        'Zmaj Jovina 7, Kragujevac, Serbia'
    ),
    (
        'Petar',
        'Nikolic',
        'petar.nikolic@example.com',
        '+381601234567',
        'Dunavska 31, Novi Sad, Serbia'
    )
ON CONFLICT (LOWER(BTRIM(email))) DO NOTHING;

COMMIT;
