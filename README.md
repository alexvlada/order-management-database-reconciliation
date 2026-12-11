# Order Management & Database Reconciliation System

A TypeScript and PostgreSQL project that demonstrates the migration of order-management data from a source database to a separate target database, followed by data reconciliation.

The implementation focuses on **data integrity, transactional consistency, accurate financial calculations, error isolation, and verification of migrated data**.

## 1. Project Overview

The system works with two independent PostgreSQL databases:

- **Source database** – stores the original customers, products, orders, and order items.
- **Target database** – stores transformed customer accounts, product catalog entries, sales orders, and sales order lines. It also stores ETL execution logs and reconciliation results.

The target schema intentionally uses different table and column names. This models a realistic migration or integration scenario rather than a direct database copy.

## 2. Technology Stack

| Technology             | Purpose                                             |
|------------------------|-----------------------------------------------------|
| Node.js                | JavaScript runtime                                  |
| TypeScript 7           | Application implementation and static type checking |
| PostgreSQL 17          | Source and Target relational databases              |
| Docker Compose         | Local database infrastructure                       |
| `pg` (node-postgres)   | PostgreSQL connectivity and connection pooling      |
| `decimal.js`           | Decimal arithmetic for financial calculations       |
| Vitest 5               | Unit and integration testing                        |
| `dotenv`               | Environment-based configuration                     |

## 3. Project Structure

```text
order-management-database-reconciliation/
│
├── database/
│   ├── schema/
│   │   ├── source/
│   │   │   └── 001_create_source_schema.sql
│   │   └── target/
│   │       ├── 001_create_target_schema.sql
│   │       └── 001_create_target_schema.backup.sql
│   │
│   └── seed/
│       └── source/
│           ├── 001_seed_customers.sql
│           ├── 002_seed_products.sql
│           └── 003_seed_orders.sql
│
├── fixtures/
│   ├── order-basic.json
│   ├── order-small-amounts.json
│   └── order-with-discount.json
│
├── src/
│   ├── config/
│   │   └── database-config.ts
│   │
│   ├── domain/
│   │   ├── currency.ts
│   │   ├── customer.ts
│   │   ├── etl-batch.ts
│   │   ├── etl-error.ts
│   │   ├── money.ts
│   │   ├── order-calculation.ts
│   │   ├── order-financials.ts
│   │   ├── order-status-rules.ts
│   │   ├── order-status.ts
│   │   ├── order-validation.ts
│   │   ├── order.ts
│   │   ├── product.ts
│   │   └── reconciliation.ts
│   │
│   ├── etl/
│   │   ├── dto/
│   │   │   ├── target-customer.dto.ts
│   │   │   ├── target-order.dto.ts
│   │   │   └── target-product.dto.ts
│   │   ├── services/
│   │   │   ├── etl-orchestration.service.ts
│   │   │   └── source-data-extraction.service.ts
│   │   ├── customer-transformation.service.ts
│   │   ├── order-transformation.service.ts
│   │   ├── product-transformation.service.ts
│   │   └── source-order-extraction.service.ts
│   │
│   ├── infrastructure/
│   │   └── database/
│   │       ├── repositories/
│   │       │   ├── source-customer.repository.ts
│   │       │   ├── source-order.repository.ts
│   │       │   ├── source-product.repository.ts
│   │       │   ├── target-customer.repository.ts
│   │       │   ├── target-etl-batch.repository.ts
│   │       │   ├── target-etl-error.repository.ts
│   │       │   ├── target-order.repository.ts
│   │       │   └── target-product.repository.ts
│   │       ├── database-connections.ts
│   │       ├── test-connections.ts
│   │       ├── test-transactions.ts
│   │       └── transaction-manager.ts
│   │
│   ├── reconciliation/
│   │   ├── repositories/
│   │   │   ├── source-reconciliation.repository.ts
│   │   │   ├── target-reconciliation.repository.ts
│   │   │   └── target-reconciliation-results.repository.ts
│   │   └── services/
│   │       ├── reconciliation-orchestration.service.ts
│   │       └── reconciliation.service.ts
│   │
│   └── index.ts
│
├── tests/
│   ├── helpers/
│   │   ├── fixture-loader.ts
│   │   └── order-factory.ts
│   ├── integration/
│   │   ├── database/
│   │   ├── etl/
│   │   └── reconciliation/
│   └── unit/
│       ├── domain/
│       ├── etl/
│       └── reconciliation/
│
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsconfig.build.json
└── vitest.config.ts
```

### Main application layers

| Layer                      | Responsibility                                                                           |
|----------------------------|------------------------------------------------------------------------------------------|
| `domain`                   | Core business logic, validation, financial calculations, and status rules                |
| `etl`                      | Source data extraction, transformation, target DTOs, and ETL orchestration               |
| `infrastructure/database`  | Database pools, transaction management, and persistence repositories                     |
| `reconciliation`           | Reading Source and Target data, comparing records, and persisting reconciliation results |
| `database`                 | SQL schema definitions and Source seed data                                              |
| `tests`                    | Unit and integration test coverage                                                       |

## 4. Database Design

The project uses two separate PostgreSQL databases. Their schemas represent different sides of the migration.

### 4.1 Source database

The Source database represents the original order-management system.

| Table          | Purpose                                       | Main Relationship                              |
|----------------|-----------------------------------------------|------------------------------------------------|
| `customers`    | Customer master data                          | One customer can have multiple orders          |
| `products`     | Product master data and current information   | One product can appear in multiple order items |
| `orders`       | Order details, status, discount, and currency | References `customers`                         |
| `order_items`  | Order lines, quantity, and unit price         | References `orders` and `products`             |

**Source relationships**

```text
customers
    │
    └──< orders
             │
             └──< order_items >── products
```

The `order_items` table stores the unit price used when the order was created. This preserves the historical transaction price even if the current product price changes later.

### 4.2 Target database

The Target database represents the transformed structure.

| Table                     | Purpose                                       | Main Relationship                               |
|---------------------------|-----------------------------------------------|-------------------------------------------------|
| `customer_accounts`       | Transformed customer/account data             | Referenced by `sales_orders`                    |
| `product_catalog`         | Transformed products and currency             | Referenced by `sales_order_lines`               |
| `sales_orders`            | Order headers and calculated financial totals | References `customer_accounts`                  |
| `sales_order_lines`       | Order lines and calculated amounts            | References `sales_orders` and `product_catalog` |
| `etl_batch_log`           | ETL execution status and record counts        | Parent of ETL error entries                     |
| `etl_error_log`           | ETL errors and processing details             | References an ETL batch                         |
| `reconciliation_results`  | Order reconciliation outcomes and differences | Stores source order results                     |

**Target relationships**

```text
customer_accounts
        │
        └──< sales_orders
                   │
                   └──< sales_order_lines >── product_catalog

etl_batch_log
        │
        └──< etl_error_log

reconciliation_results
        └── stores reconciliation outcomes for source orders
```

The Target schema also uses database constraints to protect data integrity. These include primary and foreign keys, uniqueness rules, checks on financial values and supported currencies, and currency consistency between order headers and lines.

### 4.3 Source-to-Target mapping

| Source Table | Target Table          |
|--------------|-----------------------|
| `customers`  | `customer_accounts`   |
| `products`   | `product_catalog`     |
| `orders`     | `sales_orders`        |
| `order_items`| `sales_order_lines`   |

The Target database uses its own generated identifiers while retaining source identifiers in dedicated columns for traceability and reconciliation.

## 5. Order Status Rules

Source and Target use different status vocabularies.

### 5.1 Status mapping

| Source Status | Target Status | Description                                    |
|---------------|---------------|------------------------------------------------|
| `NEW`         | `PENDING`     | Created; awaiting processing                   |
| `PROCESSING`  | `IN_PROGRESS` | Processing in progress                         |
| `SHIPPED`     | `COMPLETED`   | Successfully completed                         |
| `CANCELLED`   | `CANCELLED`   | Cancelled                                      |

### 5.2 Allowed Source status transitions

The Source domain defines the following transition rules:

```text
NEW
 ├──> PROCESSING
 └──> CANCELLED

PROCESSING
 ├──> SHIPPED
 └──> CANCELLED

SHIPPED
 └──> No further transitions

CANCELLED
 └──> No further transitions
```

Additional status-related rules define which orders are included in financial aggregates and which are eligible for archiving. These rules are maintained separately from the Source-to-Target status mapping.

## 6. ETL Processing

The ETL orchestration is implemented in:

`src/etl/services/etl-orchestration.service.ts`

The main entry function is `runEtl()`.

### Processing sequence

1. Create an ETL batch record in the Target database.
2. Extract customers, products, and orders from the Source database.
3. Transform and validate customer records.
4. Load customers in a Target transaction.
5. Transform and validate product records.
6. Load products in a Target transaction.
7. Transform each order and its lines.
8. Load each order in its own Target transaction.
9. Persist processing errors when an individual order fails.
10. Finalize the batch with its execution status and record counts.

### Transaction boundaries

The ETL process does not use one global transaction for the entire migration.

| Processing Unit       | Transaction Boundary                                      |
|-----------------------|-----------------------------------------------------------|
| ETL batch creation    | Separate transaction                                      |
| Customer loading      | One transaction for the customer set                      |
| Product loading       | One transaction for the product set                       |
| Each order            | One transaction per order, including its header and lines |
| ETL error logging     | Separate transaction                                      |
| Batch finalization    | Separate transaction                                      |

This design allows an individual order to fail without leaving a partially inserted order or preventing subsequent orders from being processed.

### ETL batch statuses

| Status                  | Meaning                                          |
|-------------------------|--------------------------------------------------|
| `COMPLETED`             | Batch completed without record-level failures    |
| `COMPLETED_WITH_ERRORS` | Batch completed, but one or more records failed  |
| `FAILED`                | Batch-level failure prevented normal completion  |

Errors are classified by type, severity, entity, and processing phase.

## 7. Financial Calculations

Financial values are calculated using `decimal.js`, avoiding JavaScript floating-point arithmetic for monetary calculations.

The calculation is performed per order line:

1. Gross line amount = quantity × unit price.
2. Discount amount = gross amount × discount percentage, rounded according to currency precision.
3. Taxable amount = gross amount − rounded discount.
4. Tax amount = taxable amount × tax rate, rounded according to currency precision.
5. Line total = taxable amount + tax amount.
6. Order totals are calculated by summing the already rounded line amounts.

The rounding mode is `ROUND_HALF_UP`.

Currency precision is respected: for example, EUR and USD use two decimal places, while JPY uses zero decimal places.

## 8. Reconciliation

The reconciliation orchestration is implemented in:

`src/reconciliation/services/reconciliation-orchestration.service.ts`

The main entry function is `reconcileOrders(orderIds)`.

For the supplied source order IDs, the service:

1. Rejects duplicate IDs.
2. Reads Source orders and their lines in a read-only `REPEATABLE READ` transaction.
3. Verifies that every requested Source order exists.
4. Reads the corresponding Target orders and lines.
5. Verifies that every requested Target order exists.
6. Compares order headers and order lines.
7. Assigns `MATCHED` or `MISMATCHED` status based on detected differences.
8. Persists reconciliation results in the Target database.

Target reading, comparison, and result persistence take place within one `REPEATABLE READ` transaction.

The returned summary contains the total number of checked orders, matched and mismatched counts, execution timestamps, and individual results.

## 9. Local Setup

### Prerequisites

- Node.js and npm
- Docker Desktop with Docker Compose
- Git (if cloning the repository)

### 9.1 Install dependencies

From the project root:

```bash
npm install
```

### 9.2 Configure environment variables

Create a local `.env` file from the example:

```powershell
Copy-Item .env.example .env
```

Configure the Source and Target database connection values in `.env`:

```dotenv
SOURCE_DB_HOST=localhost
SOURCE_DB_PORT=5433
SOURCE_DB_NAME=source_db
SOURCE_DB_USER=source_user
SOURCE_DB_PASSWORD=your_source_password

TARGET_DB_HOST=localhost
TARGET_DB_PORT=5434
TARGET_DB_NAME=target_db
TARGET_DB_USER=target_user
TARGET_DB_PASSWORD=your_target_password
```

Use credentials consistent with the local Docker Compose database configuration. Do not commit `.env` files or real credentials.

### 9.3 Start the databases

```bash
docker compose up -d
```

Docker Compose starts two PostgreSQL 17 containers:

| Database | Container          | Host Port |
|----------|--------------------|-----------|
| Source   | `order-source-db`  | `5433`    |
| Target   | `order-target-db`  | `5434`    |

Database data is stored in named Docker volumes.

### 9.4 Create database schemas

Apply the Source schema:

```powershell
cmd /c "docker exec -i order-source-db psql -U source_user -d source_db < database\schema\source\001_create_source_schema.sql"
```

Apply the Target schema:

```powershell
cmd /c "docker exec -i order-target-db psql -U target_user -d target_db < database\schema\target\001_create_target_schema.sql"
```

### 9.5 Seed the Source database

Run the seed scripts in order:

```powershell
cmd /c "docker exec -i order-source-db psql -U source_user -d source_db < database\seed\source\001_seed_customers.sql"
cmd /c "docker exec -i order-source-db psql -U source_user -d source_db < database\seed\source\002_seed_products.sql"
cmd /c "docker exec -i order-source-db psql -U source_user -d source_db < database\seed\source\003_seed_orders.sql"
```

The seed scripts are designed to avoid inserting duplicate seed records when run again.

## 10. Running, Testing, and Building

The ETL and reconciliation functionality is currently exposed through TypeScript service modules:

- `runEtl()` – `src/etl/services/etl-orchestration.service.ts`
- `reconcileOrders(orderIds)` – `src/reconciliation/services/reconciliation-orchestration.service.ts`

`src/index.ts` is currently a minimal entry file. There is no dedicated CLI command or `npm start` script for executing ETL or reconciliation.

### Available npm scripts

| Command                  | Purpose                                           |
|--------------------------|---------------------------------------------------|
| `npm test`               | Run the complete unit and integration test suite  |
| `npm run test:watch`     | Run Vitest in watch mode                          |
| `npm run typecheck`      | Check TypeScript types without emitting files     |
| `npm run build`          | Compile using `tsconfig.build.json`               |

Integration tests must use the dedicated test databases (`source_test_db` and `target_test_db`), not the development databases. Keep test and development database configuration separate.

## 11. Current Verification

The current project verification run completed successfully:

| Check                       | Result     |
|-----------------------------|------------|
| Test files                  | 20 passed  |
| Unit and integration tests  | 108 passed |
| TypeScript type checking    | Passed     |
| TypeScript build            | Passed     |

## 12. Project Scope

This repository demonstrates database-oriented backend engineering practices:

- relational database design and source-to-target mapping;
- ETL extraction, transformation, and loading;
- domain validation and status mapping;
- accurate monetary calculations and currency-specific rounding;
- transactional loading and per-order failure isolation;
- ETL batch tracking and error logging;
- source-to-target reconciliation and persistence of differences;
- unit testing and database integration testing.

The implementation is intentionally focused on these core requirements rather than introducing additional infrastructure or frameworks that are not needed for the current scope.

## 13. SQL Examples

This section contains practical SQL examples for querying and validating data in the Source and Target PostgreSQL databases.

All examples use the PostgreSQL containers provided by the project's Docker Compose configuration.

### 13.1 Database Setup and Connection

Start the database containers from the project root directory:

```powershell
docker compose up -d
```

Verify that both containers are running:

```powershell
docker compose ps
```

The project uses two separate PostgreSQL databases:

| Connection Parameter | Source Database | Target Database |
|----------------------|-----------------|-----------------|
| Container            | order-source-db | order-target-db |
| Host                 | localhost       | localhost       |
| Port                 | 5433            | 5434            |
| Database             | source_db       | target_db       |
| Username             | source_user     | target_user     |

Connect to the Source database:

```powershell
docker exec -it order-source-db psql -U source_user -d source_db
```

Connect to the Target database:

```powershell
docker exec -it order-target-db psql -U target_user -d target_db
```

To list available tables in either database:

```sql
\dt
```

To exit the PostgreSQL interactive session:

```sql
\q
```

### 13.2 Source Database Queries

The following examples are executed in the `source_db` database.

#### Order Details

Retrieve order details, including customer information, product names, quantities, and historical item prices.

```sql
SELECT
    o.order_id,
    o.order_date,
    o.status,
    c.first_name || ' ' || c.last_name AS customer_name,
    p.product_name,
    oi.quantity,
    oi.unit_price,
    oi.currency_code
FROM orders o
JOIN customers c
    ON c.customer_id = o.customer_id
JOIN order_items oi
    ON oi.order_id = o.order_id
JOIN products p
    ON p.product_id = oi.product_id
   AND p.currency_code = oi.currency_code
ORDER BY
    o.order_id,
    oi.order_item_id;
```

#### Customer Order Statistics

Calculate the number of orders and total ordered quantities for each customer.

```sql
SELECT
    c.customer_id,
    c.first_name || ' ' || c.last_name AS customer_name,
    COUNT(DISTINCT o.order_id) AS total_orders,
    COALESCE(SUM(oi.quantity), 0) AS total_items
FROM customers c
LEFT JOIN orders o
    ON o.customer_id = c.customer_id
LEFT JOIN order_items oi
    ON oi.order_id = o.order_id
GROUP BY
    c.customer_id,
    c.first_name,
    c.last_name
ORDER BY
    total_orders DESC,
    customer_name;
```

### 13.3 Target Database Queries

The following examples are executed in the `target_db` database.

#### Financial Integrity Check

Verify that order header amounts match the aggregated amounts of their corresponding order lines.

```sql
SELECT
    so.source_order_id,
    so.currency,
    so.gross_amount AS header_gross,
    COALESCE(SUM(sol.gross_amount), 0) AS lines_gross,
    so.discount_amount AS header_discount,
    COALESCE(SUM(sol.discount_amount), 0) AS lines_discount,
    so.taxable_amount AS header_taxable,
    COALESCE(SUM(sol.taxable_amount), 0) AS lines_taxable,
    so.tax_amount AS header_tax,
    COALESCE(SUM(sol.tax_amount), 0) AS lines_tax,
    so.total_amount AS header_total,
    COALESCE(SUM(sol.total_amount), 0) AS lines_total
FROM sales_orders so
LEFT JOIN sales_order_lines sol
    ON sol.sales_order_id = so.sales_order_id
GROUP BY
    so.sales_order_id,
    so.source_order_id,
    so.currency,
    so.gross_amount,
    so.discount_amount,
    so.taxable_amount,
    so.tax_amount,
    so.total_amount
HAVING
       so.gross_amount <> COALESCE(SUM(sol.gross_amount), 0)
    OR so.discount_amount <> COALESCE(SUM(sol.discount_amount), 0)
    OR so.taxable_amount <> COALESCE(SUM(sol.taxable_amount), 0)
    OR so.tax_amount <> COALESCE(SUM(sol.tax_amount), 0)
    OR so.total_amount <> COALESCE(SUM(sol.total_amount), 0);
```

An empty result indicates that all order header amounts match the corresponding aggregated order line amounts.

#### Reconciliation History

Retrieve the latest reconciliation results, including detected differences.

```sql
SELECT
    result_id,
    source_order_id,
    reconciliation_status,
    differences,
    checked_at
FROM reconciliation_results
ORDER BY checked_at DESC
LIMIT 20;
```

#### ETL Batch Monitoring

Monitor ETL batch execution, processing statistics, and recorded errors.

```sql
SELECT
    b.batch_id,
    b.mode,
    b.batch_status,
    b.started_at,
    b.finished_at,
    b.total_records,
    b.processed_records,
    b.successful_records,
    b.failed_records,
    COUNT(e.error_id) AS logged_errors
FROM etl_batch_log b
LEFT JOIN etl_error_log e
    ON e.batch_id = b.batch_id
GROUP BY
    b.batch_id,
    b.mode,
    b.batch_status,
    b.started_at,
    b.finished_at,
    b.total_records,
    b.processed_records,
    b.successful_records,
    b.failed_records
ORDER BY b.started_at DESC;

```

### 13.4 Database Access

The databases can also be accessed using any PostgreSQL-compatible SQL client with the connection parameters listed in Section 13.1.

Source and Target are separate database instances. Queries must be executed against the appropriate database.