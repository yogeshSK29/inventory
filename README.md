# Stockify – Smart Retail Inventory Management System

**Stockify** is a full-stack, web-based Inventory Management & Point-of-Sale (POS) application built with **Java 21**, **Spring Boot**, **Spring Security**, **Spring Data JPA**, **SQLite**, and a modern light-themed **HTML5 / CSS3 / JavaScript** frontend.

---

## Key Features

- **Role-Based Authentication & Security**:
  - BCrypt password hashing with Spring Security session-based authentication.
  - **Admin** role: Full access to products, categories, suppliers, stock in/out, POS sales, staff management, reports, and store settings.
  - **Staff** role: Access to dashboard, viewing products/categories/suppliers, POS billing, recording incoming stock, notifications, and personal profile. Restricted from admin settings, staff management, and destructive catalog changes.
- **Real-Time Dashboard**:
  - Live database-driven KPIs: Total Products, Total Stock Quantity, Total Inventory Value, Today's Sales, Low Stock Products, Out of Stock Products.
  - Interactive **Chart.js** Sales Overview (7-day line chart) and Sales by Category (doughnut chart).
  - Low-stock alerts, recent transactions, recently added products, and quick action shortcuts.
- **Product Management**:
  - Auto-generated product codes (`PRD-0001`), unique SKU/barcode validation, category & supplier linking, purchase & selling prices, minimum stock level, optional image upload/URL, search, category filter, sorting, pagination, and stock status badges.
- **Category & Supplier Management**:
  - Full CRUD with search, category-wise and supplier-wise product views, and safe category deletion with product reassignment.
- **Stock Management**:
  - **Stock In** (arrivals with supplier & purchase date) and **Stock Out** (removals with reason), complete movement audit log (`stock_movements`), and strict negative-stock prevention.
- **POS Sales & Printable Invoices**:
  - Fast product search & grid, interactive cart with quantity controls, discount calculation, payment method selection (`CASH`, `UPI`, `CARD`), transactional (`@Transactional`) stock deduction, unique invoice generation (`INV-YYYYMMDD-XXXXXX`), and printable invoices.
- **Reports & Analytics**:
  - Daily, Weekly, Monthly, and custom date-range sales reports; best-selling products; category-wise sales; inventory valuation; low-stock & out-of-stock reports; CSV export and printable PDF view.
- **Notifications & Alerts**:
  - Automatic alerts for Low Stock, Out of Stock, Completed Sales, and Stock Arrivals with unread badge counter and dropdown panel.
- **Settings & Profile**:
  - Configurable business name, contact details, address, and currency symbol, plus user profile & password management.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Language | Java 21 |
| Backend Framework | Spring Boot 3.4.3 (Web, Data JPA, Security, Validation) |
| Database | SQLite (`org.xerial:sqlite-jdbc` + `hibernate-community-dialects`) |
| Build Tool | Apache Maven |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Charts & Icons | Chart.js 4, Lucide Icons, Inter Font |

---

## Java Concepts & Architecture Demonstrated

- **Layered Architecture**: Clean separation across `entity`, `enums`, `repository`, `service`, `controller`, `dto`, `config`, and `exception` packages.
- **OOP Principles**:
  - **Inheritance**: `BaseEntity` (`@MappedSuperclass`) provides shared `createdAt` / `updatedAt` auditing across entities.
  - **Encapsulation**: Domain logic on entities (e.g., `Product.isLowStock()`, `Product.isOutOfStock()`, `Product.getStockStatus()`, `Sale.addItem()`).
  - **Modern Java 21**: Immutable `record` DTOs with Bean Validation annotations and `switch` expressions.
- **Database Transactions**: `@Transactional` on sales, stock movements, and category reassignment ensures atomicity.
- **Global Exception Handling**: `@RestControllerAdvice` (`GlobalExceptionHandler`) maps validation, duplicate, not-found, and authorization errors to structured JSON responses.

---

## Database Structure (SQLite)

Database file: `./data/stockify.db` (auto-created on startup, persists across restarts).

1. `users` — Admin and Staff accounts (`id`, `username`, `full_name`, `email`, `password_hash`, `role`, `active`, `phone`, `last_login_at`)
2. `categories` — Product categories (`id`, `name`, `description`)
3. `suppliers` — Vendor records (`id`, `supplier_code`, `supplier_name`, `contact_number`, `email`, `address`, `company_name`, `notes`)
4. `products` — Inventory items (`id`, `product_code`, `name`, `image_url`, `sku`, `category_id`, `purchase_price`, `selling_price`, `available_quantity`, `min_stock_level`, `supplier_id`, `description`, `date_added`)
5. `sales` — POS invoices (`id`, `invoice_number`, `subtotal`, `discount`, `total_amount`, `payment_method`, `sold_by_user_id`, `customer_name`, `sale_date`)
6. `sale_items` — Line items per sale (`id`, `sale_id`, `product_id`, `product_name_snapshot`, `sku_snapshot`, `category_name_snapshot`, `quantity`, `unit_price`, `line_total`)
7. `stock_movements` — Audit trail of all stock IN/OUT (`id`, `product_id`, `movement_type`, `quantity`, `previous_quantity`, `new_quantity`, `supplier_id`, `reason`, `reference_date`, `notes`, `performed_by_user_id`)
8. `notifications` — System alerts (`id`, `type`, `title`, `message`, `is_read`, `related_entity_type`, `related_entity_id`)
9. `app_settings` — Business configuration (`id`, `business_name`, `contact_email`, `contact_phone`, `address`, `currency_symbol`)

---

## Installation & Running

### Prerequisites
- **Java 21** (JDK 21+)
- **Apache Maven 3.9+**

### Steps to Run
1. Clone or open the project directory:
   ```bash
   cd d:\inventory
   ```
2. Build and run tests:
   ```bash
   mvn test
   ```
3. Start the Spring Boot application:
   ```bash
   mvn spring-boot:run
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:8080
   ```

---

## Default Admin Login

On first startup (when the `users` table is empty), `DataInitializer` safely creates a default administrator account:

- **Username**: `admin`
- **Password**: `Admin@123`

> You can override these defaults before first run using environment variables: `STOCKIFY_ADMIN_USERNAME`, `STOCKIFY_ADMIN_PASSWORD`, `STOCKIFY_ADMIN_EMAIL`, and `STOCKIFY_ADMIN_FULLNAME`.
> Please change the default password after your first login from **My Profile**.
