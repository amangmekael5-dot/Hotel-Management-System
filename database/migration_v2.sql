-- Hotel Management System - Phase 2 Enterprise Extension Migration
-- Safely extends existing schema without dropping existing data.
-- Compatible with MySQL 8+ and MariaDB 10.4+ (XAMPP).

USE `hotel_management_system`;

-- -----------------------------------------------------
-- 0. Safe column extensions on existing tables
-- -----------------------------------------------------

-- Extend rooms with housekeeping cleaning_status & last_cleaned_at
ALTER TABLE `rooms`
  ADD COLUMN IF NOT EXISTS `cleaning_status` ENUM('dirty','cleaning','clean','inspected') NOT NULL DEFAULT 'clean' AFTER `status`,
  ADD COLUMN IF NOT EXISTS `last_cleaned_at` DATETIME DEFAULT NULL AFTER `cleaning_status`,
  ADD COLUMN IF NOT EXISTS `last_inspected_at` DATETIME DEFAULT NULL AFTER `last_cleaned_at`;

-- Extend hotel_settings for Ethiopian localization & multi-currency
ALTER TABLE `hotel_settings`
  ADD COLUMN IF NOT EXISTS `secondary_currency_code` VARCHAR(10) NOT NULL DEFAULT 'USD' AFTER `currency_symbol`,
  ADD COLUMN IF NOT EXISTS `secondary_currency_symbol` VARCHAR(10) NOT NULL DEFAULT '$' AFTER `secondary_currency_code`,
  ADD COLUMN IF NOT EXISTS `exchange_rate_to_usd` DECIMAL(12, 4) NOT NULL DEFAULT 125.0000 AFTER `secondary_currency_symbol`,
  ADD COLUMN IF NOT EXISTS `timezone` VARCHAR(60) NOT NULL DEFAULT 'Africa/Addis_Ababa' AFTER `date_format`,
  ADD COLUMN IF NOT EXISTS `default_language` ENUM('en','am') NOT NULL DEFAULT 'en' AFTER `timezone`,
  ADD COLUMN IF NOT EXISTS `tin_number` VARCHAR(60) DEFAULT NULL AFTER `country`;

-- Extend reservations to allow optional notes for restaurant charges
ALTER TABLE `invoices`
  ADD COLUMN IF NOT EXISTS `cancelled_reason` VARCHAR(255) DEFAULT NULL AFTER `notes`,
  ADD COLUMN IF NOT EXISTS `cancelled_by` INT UNSIGNED DEFAULT NULL AFTER `cancelled_reason`,
  ADD COLUMN IF NOT EXISTS `cancelled_at` DATETIME DEFAULT NULL AFTER `cancelled_by`,
  ADD COLUMN IF NOT EXISTS `currency_code` VARCHAR(10) NOT NULL DEFAULT 'ETB' AFTER `status`;

-- Update default hotel settings to ETB / Africa/Addis_Ababa if currently untouched USD default
UPDATE `hotel_settings`
SET `currency_code` = 'ETB',
    `currency_symbol` = 'ETB ',
    `secondary_currency_code` = 'USD',
    `secondary_currency_symbol` = '$',
    `exchange_rate_to_usd` = 125.0000,
    `timezone` = 'Africa/Addis_Ababa',
    `default_language` = 'en',
    `city` = 'Addis Ababa',
    `country` = 'Ethiopia',
    `address` = 'Bole Sub-City, Cameroon Street',
    `phone` = '+251 911 234 567',
    `tin_number` = '0048192034'
WHERE `id` = 1;

-- Extend role permissions JSON with new modules
UPDATE `roles` SET `permissions` = JSON_OBJECT(
  'dashboard', true,
  'rooms', JSON_ARRAY('read','create','update','delete'),
  'reservations', JSON_ARRAY('read','create','update','delete'),
  'guests', JSON_ARRAY('read','create','update','delete'),
  'payments', JSON_ARRAY('read','create','update','delete'),
  'invoices', JSON_ARRAY('read','create','update','delete','export'),
  'housekeeping', JSON_ARRAY('read','create','update','delete'),
  'maintenance', JSON_ARRAY('read','create','update','delete'),
  'calendar', JSON_ARRAY('read','create','update'),
  'employees', JSON_ARRAY('read','create','update','delete'),
  'restaurant', JSON_ARRAY('read','create','update','delete'),
  'inventory', JSON_ARRAY('read','create','update','delete'),
  'notifications', JSON_ARRAY('read','create','update','delete'),
  'feedback', JSON_ARRAY('read','create','update','delete'),
  'reports', JSON_ARRAY('read','export'),
  'settings', JSON_ARRAY('read','update'),
  'users', JSON_ARRAY('read','create','update','delete')
) WHERE `name` = 'admin';

UPDATE `roles` SET `permissions` = JSON_OBJECT(
  'dashboard', true,
  'rooms', JSON_ARRAY('read','create','update','delete'),
  'reservations', JSON_ARRAY('read','create','update','delete'),
  'guests', JSON_ARRAY('read','create','update','delete'),
  'payments', JSON_ARRAY('read','create','update'),
  'invoices', JSON_ARRAY('read','create','update','export'),
  'housekeeping', JSON_ARRAY('read','create','update','delete'),
  'maintenance', JSON_ARRAY('read','create','update','delete'),
  'calendar', JSON_ARRAY('read','create','update'),
  'employees', JSON_ARRAY('read','create','update'),
  'restaurant', JSON_ARRAY('read','create','update'),
  'inventory', JSON_ARRAY('read','create','update'),
  'notifications', JSON_ARRAY('read','create','update'),
  'feedback', JSON_ARRAY('read','create','update'),
  'reports', JSON_ARRAY('read','export'),
  'settings', JSON_ARRAY('read'),
  'users', JSON_ARRAY('read')
) WHERE `name` = 'manager';

UPDATE `roles` SET `permissions` = JSON_OBJECT(
  'dashboard', true,
  'rooms', JSON_ARRAY('read'),
  'reservations', JSON_ARRAY('read','create','update'),
  'guests', JSON_ARRAY('read','create','update'),
  'payments', JSON_ARRAY('read','create'),
  'invoices', JSON_ARRAY('read','export'),
  'housekeeping', JSON_ARRAY('read','create','update'),
  'maintenance', JSON_ARRAY('read','create'),
  'calendar', JSON_ARRAY('read','create','update'),
  'employees', JSON_ARRAY('read'),
  'restaurant', JSON_ARRAY('read','create','update'),
  'inventory', JSON_ARRAY('read'),
  'notifications', JSON_ARRAY('read','update'),
  'feedback', JSON_ARRAY('read','create','update'),
  'reports', JSON_ARRAY('read'),
  'settings', JSON_ARRAY(),
  'users', JSON_ARRAY()
) WHERE `name` = 'receptionist';

UPDATE `roles` SET `permissions` = JSON_OBJECT(
  'dashboard', true,
  'rooms', JSON_ARRAY('read'),
  'reservations', JSON_ARRAY('read'),
  'guests', JSON_ARRAY('read'),
  'payments', JSON_ARRAY('read','create','update','delete'),
  'invoices', JSON_ARRAY('read','create','update','delete','export'),
  'housekeeping', JSON_ARRAY('read'),
  'maintenance', JSON_ARRAY('read'),
  'calendar', JSON_ARRAY('read'),
  'employees', JSON_ARRAY('read'),
  'restaurant', JSON_ARRAY('read'),
  'inventory', JSON_ARRAY('read','create','update'),
  'notifications', JSON_ARRAY('read','update'),
  'feedback', JSON_ARRAY('read'),
  'reports', JSON_ARRAY('read','export'),
  'settings', JSON_ARRAY('read'),
  'users', JSON_ARRAY()
) WHERE `name` = 'accountant';

-- -----------------------------------------------------
-- 1. Departments & Employees
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `departments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL UNIQUE,
  `description` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employees` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `employee_code` VARCHAR(30) NOT NULL UNIQUE,
  `user_id` INT UNSIGNED DEFAULT NULL,
  `department_id` INT UNSIGNED NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `position` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) DEFAULT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `hire_date` DATE NOT NULL,
  `salary` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `status` ENUM('active','on_leave','inactive') NOT NULL DEFAULT 'active',
  `address` VARCHAR(255) DEFAULT NULL,
  `emergency_contact` VARCHAR(120) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_emp_dept` (`department_id`),
  INDEX `idx_emp_user` (`user_id`),
  INDEX `idx_emp_status` (`status`),
  CONSTRAINT `fk_emp_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_emp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `shifts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(60) NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `description` VARCHAR(160) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `attendance` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `employee_id` INT UNSIGNED NOT NULL,
  `shift_id` INT UNSIGNED DEFAULT NULL,
  `work_date` DATE NOT NULL,
  `check_in` TIME DEFAULT NULL,
  `check_out` TIME DEFAULT NULL,
  `status` ENUM('present','absent','late','on_leave') NOT NULL DEFAULT 'present',
  `notes` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_emp_date` (`employee_id`, `work_date`),
  INDEX `idx_att_date` (`work_date`),
  CONSTRAINT `fk_att_emp` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_att_shift` FOREIGN KEY (`shift_id`) REFERENCES `shifts` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- 2. Housekeeping
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `housekeeping_tasks` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `room_id` INT UNSIGNED NOT NULL,
  `assigned_to` INT UNSIGNED DEFAULT NULL,
  `scheduled_date` DATE NOT NULL,
  `task_type` ENUM('checkout_clean','stayover_clean','deep_clean','turndown','inspection') NOT NULL DEFAULT 'checkout_clean',
  `priority` ENUM('low','normal','high','urgent') NOT NULL DEFAULT 'normal',
  `status` ENUM('dirty','cleaning','clean','inspected') NOT NULL DEFAULT 'dirty',
  `started_at` DATETIME DEFAULT NULL,
  `completed_at` DATETIME DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `created_by` INT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_hk_room` (`room_id`),
  INDEX `idx_hk_status` (`status`),
  INDEX `idx_hk_date` (`scheduled_date`),
  CONSTRAINT `fk_hk_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hk_emp` FOREIGN KEY (`assigned_to`) REFERENCES `employees` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_hk_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `housekeeping_inspections` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `task_id` INT UNSIGNED NOT NULL,
  `room_id` INT UNSIGNED NOT NULL,
  `inspector_id` INT UNSIGNED DEFAULT NULL,
  `result` ENUM('passed','failed','needs_attention') NOT NULL DEFAULT 'passed',
  `score` TINYINT UNSIGNED NOT NULL DEFAULT 100,
  `remarks` TEXT DEFAULT NULL,
  `inspected_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_hki_task` (`task_id`),
  CONSTRAINT `fk_hki_task` FOREIGN KEY (`task_id`) REFERENCES `housekeeping_tasks` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hki_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hki_user` FOREIGN KEY (`inspector_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- 3. Maintenance
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `maintenance_requests` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ticket_code` VARCHAR(30) NOT NULL UNIQUE,
  `room_id` INT UNSIGNED NOT NULL,
  `reported_by` INT UNSIGNED DEFAULT NULL,
  `assigned_to` INT UNSIGNED DEFAULT NULL,
  `title` VARCHAR(150) NOT NULL,
  `description` TEXT NOT NULL,
  `category` ENUM('electrical','plumbing','hvac','furniture','appliance','structural','other') NOT NULL DEFAULT 'other',
  `priority` ENUM('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
  `status` ENUM('open','in_progress','waiting_parts','resolved','closed') NOT NULL DEFAULT 'open',
  `estimated_cost` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `actual_cost` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `image_url` VARCHAR(255) DEFAULT NULL,
  `block_room` TINYINT(1) NOT NULL DEFAULT 1,
  `resolved_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_mnt_room` (`room_id`),
  INDEX `idx_mnt_status` (`status`),
  INDEX `idx_mnt_priority` (`priority`),
  CONSTRAINT `fk_mnt_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_mnt_reporter` FOREIGN KEY (`reported_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_mnt_tech` FOREIGN KEY (`assigned_to`) REFERENCES `employees` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `maintenance_updates` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `request_id` INT UNSIGNED NOT NULL,
  `updated_by` INT UNSIGNED DEFAULT NULL,
  `status` ENUM('open','in_progress','waiting_parts','resolved','closed') NOT NULL,
  `note` TEXT NOT NULL,
  `cost_added` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_mntu_req` (`request_id`),
  CONSTRAINT `fk_mntu_req` FOREIGN KEY (`request_id`) REFERENCES `maintenance_requests` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_mntu_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- 4. Restaurant & Room Service
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `menu_categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL UNIQUE,
  `description` VARCHAR(255) DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `menu_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `price` DECIMAL(10, 2) NOT NULL,
  `image_url` VARCHAR(255) DEFAULT NULL,
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  `preparation_minutes` INT UNSIGNED NOT NULL DEFAULT 20,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_menu_cat` (`category_id`),
  CONSTRAINT `fk_menu_cat` FOREIGN KEY (`category_id`) REFERENCES `menu_categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_code` VARCHAR(30) NOT NULL UNIQUE,
  `reservation_id` INT UNSIGNED DEFAULT NULL,
  `room_id` INT UNSIGNED DEFAULT NULL,
  `guest_id` INT UNSIGNED DEFAULT NULL,
  `order_type` ENUM('room_service','dine_in','takeaway') NOT NULL DEFAULT 'room_service',
  `customer_name` VARCHAR(120) DEFAULT NULL,
  `status` ENUM('pending','preparing','ready','delivered','cancelled') NOT NULL DEFAULT 'pending',
  `subtotal` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `charged_to_invoice` TINYINT(1) NOT NULL DEFAULT 0,
  `notes` TEXT DEFAULT NULL,
  `created_by` INT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_ord_res` (`reservation_id`),
  INDEX `idx_ord_status` (`status`),
  INDEX `idx_ord_date` (`created_at`),
  CONSTRAINT `fk_ord_res` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_ord_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_ord_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_ord_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `menu_item_id` INT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `unit_price` DECIMAL(10, 2) NOT NULL,
  `total_price` DECIMAL(12, 2) NOT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_oi_order` (`order_id`),
  CONSTRAINT `fk_oi_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_oi_item` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- 5. Inventory & Suppliers
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `inventory_categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL UNIQUE,
  `description` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `contact_person` VARCHAR(120) DEFAULT NULL,
  `phone` VARCHAR(30) DEFAULT NULL,
  `email` VARCHAR(150) DEFAULT NULL,
  `address` VARCHAR(255) DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inventory_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sku` VARCHAR(40) NOT NULL UNIQUE,
  `category_id` INT UNSIGNED NOT NULL,
  `supplier_id` INT UNSIGNED DEFAULT NULL,
  `name` VARCHAR(120) NOT NULL,
  `unit` VARCHAR(30) NOT NULL DEFAULT 'pcs',
  `quantity` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `min_stock_level` DECIMAL(12, 2) NOT NULL DEFAULT 10.00,
  `unit_cost` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `location` VARCHAR(100) DEFAULT 'Main Store',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_inv_cat` (`category_id`),
  INDEX `idx_inv_low` (`quantity`, `min_stock_level`),
  CONSTRAINT `fk_invitem_cat` FOREIGN KEY (`category_id`) REFERENCES `inventory_categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_invitem_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `purchases` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `purchase_code` VARCHAR(30) NOT NULL UNIQUE,
  `supplier_id` INT UNSIGNED DEFAULT NULL,
  `item_id` INT UNSIGNED NOT NULL,
  `quantity` DECIMAL(12, 2) NOT NULL,
  `unit_cost` DECIMAL(12, 2) NOT NULL,
  `total_cost` DECIMAL(12, 2) NOT NULL,
  `purchase_date` DATE NOT NULL,
  `reference_number` VARCHAR(80) DEFAULT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  `created_by` INT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_pur_date` (`purchase_date`),
  CONSTRAINT `fk_pur_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pur_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_pur_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `item_id` INT UNSIGNED NOT NULL,
  `movement_type` ENUM('in','out','adjustment') NOT NULL,
  `quantity` DECIMAL(12, 2) NOT NULL,
  `balance_after` DECIMAL(12, 2) NOT NULL,
  `reason` VARCHAR(255) DEFAULT NULL,
  `reference_type` VARCHAR(50) DEFAULT NULL,
  `reference_id` INT UNSIGNED DEFAULT NULL,
  `created_by` INT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_sm_item` (`item_id`),
  INDEX `idx_sm_date` (`created_at`),
  CONSTRAINT `fk_sm_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_sm_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- 6. Notifications
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `type` VARCHAR(50) NOT NULL DEFAULT 'system',
  `severity` ENUM('info','success','warning','urgent') NOT NULL DEFAULT 'info',
  `title` VARCHAR(160) NOT NULL,
  `message` TEXT NOT NULL,
  `target_roles` JSON DEFAULT NULL,
  `link` VARCHAR(200) DEFAULT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `read_by` INT UNSIGNED DEFAULT NULL,
  `read_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_notif_read` (`is_read`, `created_at`),
  INDEX `idx_notif_type` (`type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- 7. Reviews & Complaints
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `reviews` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `guest_id` INT UNSIGNED DEFAULT NULL,
  `reservation_id` INT UNSIGNED DEFAULT NULL,
  `service_area` ENUM('overall','room','housekeeping','restaurant','staff','amenities') NOT NULL DEFAULT 'overall',
  `rating` TINYINT UNSIGNED NOT NULL,
  `title` VARCHAR(150) DEFAULT NULL,
  `comment` TEXT DEFAULT NULL,
  `management_response` TEXT DEFAULT NULL,
  `responded_by` INT UNSIGNED DEFAULT NULL,
  `responded_at` DATETIME DEFAULT NULL,
  `status` ENUM('published','pending','hidden') NOT NULL DEFAULT 'published',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_rev_rating` (`rating`),
  CONSTRAINT `fk_rev_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_rev_res` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_rev_user` FOREIGN KEY (`responded_by`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `complaints` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `complaint_code` VARCHAR(30) NOT NULL UNIQUE,
  `guest_id` INT UNSIGNED DEFAULT NULL,
  `reservation_id` INT UNSIGNED DEFAULT NULL,
  `room_id` INT UNSIGNED DEFAULT NULL,
  `category` VARCHAR(60) NOT NULL DEFAULT 'service',
  `severity` ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  `subject` VARCHAR(160) NOT NULL,
  `description` TEXT NOT NULL,
  `status` ENUM('open','investigating','resolved','closed') NOT NULL DEFAULT 'open',
  `assigned_to` INT UNSIGNED DEFAULT NULL,
  `resolution_note` TEXT DEFAULT NULL,
  `resolved_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_cmp_status` (`status`),
  CONSTRAINT `fk_cmp_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_cmp_res` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_cmp_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_cmp_user` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- 8. Security: Login Attempt Monitoring
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(150) NOT NULL,
  `ip_address` VARCHAR(64) DEFAULT NULL,
  `user_agent` VARCHAR(255) DEFAULT NULL,
  `success` TINYINT(1) NOT NULL DEFAULT 0,
  `reason` VARCHAR(120) DEFAULT NULL,
  `attempted_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_login_email` (`email`, `attempted_at`),
  INDEX `idx_login_ip` (`ip_address`, `attempted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------
-- Seed Data for New Modules (idempotent via INSERT IGNORE)
-- -----------------------------------------------------
INSERT IGNORE INTO `departments` (`id`, `name`, `description`) VALUES
(1, 'Administration', 'Executive leadership, strategy, and hotel governance'),
(2, 'Reception', 'Front desk check-in, check-out, concierge, and guest relations'),
(3, 'Accounting', 'Billing, invoices, revenue reconciliation, and payroll'),
(4, 'Housekeeping', 'Room cleanliness, laundry, inspection, and guest amenities'),
(5, 'Maintenance', 'Electrical, plumbing, HVAC, and preventive engineering'),
(6, 'Restaurant', 'Fine dining, kitchen operations, and room service delivery');

INSERT IGNORE INTO `shifts` (`id`, `name`, `start_time`, `end_time`, `description`) VALUES
(1, 'Morning Shift', '06:00:00', '14:00:00', 'Early check-outs, breakfast & morning cleaning'),
(2, 'Afternoon Shift', '14:00:00', '22:00:00', 'Peak check-ins, dinner service & turndown'),
(3, 'Night Shift', '22:00:00', '06:00:00', 'Night audit, security & late arrivals');

INSERT IGNORE INTO `employees` (`id`, `employee_code`, `user_id`, `department_id`, `full_name`, `position`, `email`, `phone`, `hire_date`, `salary`, `status`) VALUES
(1, 'EMP-1001', 1, 1, 'Alexander Sterling', 'General Manager', 'admin@aureliagrand.com', '+251911100001', '2024-01-15', 45000.00, 'active'),
(2, 'EMP-1002', 2, 1, 'Victoria Hayes', 'Operations Manager', 'manager@aureliagrand.com', '+251911100002', '2024-02-01', 35000.00, 'active'),
(3, 'EMP-1003', 3, 2, 'Daniel Brooks', 'Front Desk Lead', 'frontdesk@aureliagrand.com', '+251911100003', '2024-03-10', 18000.00, 'active'),
(4, 'EMP-1004', 4, 3, 'Sophia Chen', 'Senior Accountant', 'accounts@aureliagrand.com', '+251911100004', '2024-03-18', 26000.00, 'active'),
(5, 'EMP-1005', NULL, 4, 'Selamawit Bekele', 'Housekeeping Supervisor', 'selam.hk@aureliagrand.com', '+251911220011', '2024-04-05', 14500.00, 'active'),
(6, 'EMP-1006', NULL, 4, 'Tigist Alemu', 'Room Attendant', 'tigist.hk@aureliagrand.com', '+251911220012', '2024-05-12', 9500.00, 'active'),
(7, 'EMP-1007', NULL, 5, 'Dawit Tesfaye', 'Chief Engineer', 'dawit.mnt@aureliagrand.com', '+251911330021', '2024-02-20', 22000.00, 'active'),
(8, 'EMP-1008', NULL, 6, 'Chef Yohannes Girma', 'Executive Chef', 'yohannes.chef@aureliagrand.com', '+251911440031', '2024-06-01', 32000.00, 'active');

INSERT IGNORE INTO `attendance` (`employee_id`, `shift_id`, `work_date`, `check_in`, `check_out`, `status`) VALUES
(1, 1, CURDATE(), '08:00:00', NULL, 'present'),
(2, 1, CURDATE(), '08:15:00', NULL, 'present'),
(3, 1, CURDATE(), '06:02:00', NULL, 'present'),
(5, 1, CURDATE(), '06:10:00', NULL, 'present'),
(6, 1, CURDATE(), '06:25:00', NULL, 'late'),
(7, 2, CURDATE(), '13:55:00', NULL, 'present'),
(8, 2, CURDATE(), '14:00:00', NULL, 'present');

-- Sync initial room cleaning_status
UPDATE `rooms` SET `cleaning_status` = 'dirty' WHERE `room_number` = '202';
UPDATE `rooms` SET `cleaning_status` = 'cleaning' WHERE `room_number` = '101';
UPDATE `rooms` SET `cleaning_status` = 'inspected' WHERE `room_number` IN ('102', '104', '302', '402', '404');

INSERT IGNORE INTO `housekeeping_tasks` (`id`, `room_id`, `assigned_to`, `scheduled_date`, `task_type`, `priority`, `status`, `notes`, `created_by`) VALUES
(1, 6, 6, CURDATE(), 'checkout_clean', 'high', 'dirty', 'Guest checked out — full sanitization & linen swap.', 2),
(2, 1, 5, CURDATE(), 'stayover_clean', 'normal', 'cleaning', 'Refresh towels, vacuum & replenish water bottles.', 2),
(3, 2, 5, CURDATE(), 'inspection', 'normal', 'inspected', 'Final supervisor inspection completed. Ready for VIP check-in.', 2),
(4, 11, 6, CURDATE(), 'deep_clean', 'low', 'dirty', 'Clean after HVAC filter maintenance completes.', 2);

INSERT IGNORE INTO `housekeeping_inspections` (`task_id`, `room_id`, `inspector_id`, `result`, `score`, `remarks`) VALUES
(3, 2, 2, 'passed', 98, 'Spotless linens, bathroom gleaming, minibar fully stocked.');

INSERT IGNORE INTO `maintenance_requests` (`id`, `ticket_code`, `room_id`, `reported_by`, `assigned_to`, `title`, `description`, `category`, `priority`, `status`, `estimated_cost`, `actual_cost`, `block_room`) VALUES
(1, 'MNT-2026-0001', 11, 2, 7, 'HVAC Filter & Lighting Fixture Upgrade', 'AC unit producing low airflow and bedside dimmable sconce flickers intermittently.', 'hvac', 'high', 'in_progress', 4500.00, 3200.00, 1),
(2, 'MNT-2026-0002', 5, 3, 7, 'Bathroom Sink Slow Drain', 'Minor drainage buildup noticed during morning housekeeping check.', 'plumbing', 'medium', 'open', 1200.00, 0.00, 0),
(3, 'MNT-2026-0003', 13, 3, 7, 'Terrace Door Lock Lubrication', 'Sliding door latch requires silicone adjustment for smooth locking.', 'structural', 'low', 'resolved', 650.00, 500.00, 0);

INSERT IGNORE INTO `maintenance_updates` (`request_id`, `updated_by`, `status`, `note`, `cost_added`) VALUES
(1, 2, 'open', 'Ticket logged and room 303 blocked from new reservations.', 0.00),
(1, 1, 'in_progress', 'Replaced main HEPA filter; waiting on brass sconce bulb.', 3200.00),
(3, 1, 'resolved', 'Lubricated lock assembly and verified smooth latch.', 500.00);

INSERT IGNORE INTO `menu_categories` (`id`, `name`, `description`) VALUES
(1, 'Ethiopian Specialties', 'Authentic local dishes prepared with fresh spices'),
(2, 'International Mains', 'Continental steaks, pasta, and signature entrees'),
(3, 'Breakfast & Bakery', 'Fresh morning pastries, omelettes, and platters'),
(4, 'Beverages & Coffee', 'Traditional Ethiopian coffee ceremony, juices & teas'),
(5, 'Desserts', 'Artisanal cakes, sorbets, and sweet platters');

INSERT IGNORE INTO `menu_items` (`id`, `category_id`, `name`, `description`, `price`, `image_url`, `is_available`, `preparation_minutes`) VALUES
(1, 1, 'Doro Wat Platter', 'Slow-simmered spicy chicken stew served with boiled egg, ayib, and fresh teff injera.', 650.00, '/rooms/standard.jpg', 1, 25),
(2, 1, 'Tibs Supreme', 'Sizzling rosemary beef tips sautéed with peppers, onions, and awaze dip.', 720.00, '/rooms/deluxe.jpg', 1, 20),
(3, 1, 'Shiro Tegabino', 'Velvety roasted chickpea stew served bubbling in a traditional clay pot.', 420.00, '/rooms/villa.jpg', 1, 15),
(4, 2, 'Grilled Nile Perch', 'Lemon-herb grilled fillet with roasted vegetables and saffron rice.', 880.00, '/rooms/executive.jpg', 1, 25),
(5, 2, 'Signature Club Sandwich', 'Triple-decker toasted brioche with smoked chicken, egg, cheese & fries.', 490.00, '/rooms/standard.jpg', 1, 15),
(6, 3, 'Aurelia Grand Breakfast', 'Fresh croissant, seasonal fruit, eggs to order, sausage & fresh mango juice.', 550.00, '/rooms/deluxe.jpg', 1, 15),
(7, 4, 'Ethiopian Macchiato', 'Single-origin Yirgacheffe espresso layered with velvety steamed milk.', 120.00, '/rooms/executive.jpg', 1, 5),
(8, 4, 'Fresh Avocado-Mango Juice', 'Layered fresh Addis Ababa tropical smoothie with lime drizzle.', 180.00, '/rooms/villa.jpg', 1, 5),
(9, 5, 'Golden Honey Cheesecake', 'Baked cheesecake topped with Tigray white honey and toasted almonds.', 340.00, '/rooms/presidential.jpg', 1, 10);

INSERT IGNORE INTO `orders` (`id`, `order_code`, `reservation_id`, `room_id`, `guest_id`, `order_type`, `customer_name`, `status`, `subtotal`, `tax_amount`, `total_amount`, `charged_to_invoice`, `notes`, `created_by`) VALUES
(1, 'ORD-2026-0001', 11, 1, 1, 'room_service', 'Eleanor Vance', 'delivered', 1370.00, 205.50, 1575.50, 0, 'Deliver before 8:00 PM', 3),
(2, 'ORD-2026-0002', 14, 13, 10, 'room_service', 'Omar Al-Mansoor', 'preparing', 1760.00, 264.00, 2024.00, 0, 'Extra chili dip on the side', 3),
(3, 'ORD-2026-0003', NULL, NULL, NULL, 'dine_in', 'Walk-in Table 4', 'delivered', 840.00, 126.00, 966.00, 0, 'Paid at restaurant bar', 3);

INSERT IGNORE INTO `order_items` (`order_id`, `menu_item_id`, `quantity`, `unit_price`, `total_price`) VALUES
(1, 1, 1, 650.00, 650.00),
(1, 2, 1, 720.00, 720.00),
(2, 4, 2, 880.00, 1760.00),
(3, 3, 2, 420.00, 840.00);

INSERT IGNORE INTO `inventory_categories` (`id`, `name`, `description`) VALUES
(1, 'Linens & Bedding', 'Towels, bedsheets, duvet covers, pillowcases'),
(2, 'Toiletries', 'Soaps, shampoos, lotions, dental kits'),
(3, 'Cleaning Materials', 'Disinfectants, glass cleaners, mops, gloves'),
(4, 'Food Supplies', 'Grains, spices, oils, dry pantry goods'),
(5, 'Beverages', 'Coffee beans, bottled water, juices, teas'),
(6, 'Office Materials', 'Paper, keycards, pens, thermal receipt rolls');

INSERT IGNORE INTO `suppliers` (`id`, `name`, `contact_person`, `phone`, `email`, `address`) VALUES
(1, 'Habesha Linens & Textile PLC', 'Mulugeta Kebede', '+251911550011', 'sales@habeshalinens.et', 'Akaki Kality Industrial Zone, Addis Ababa'),
(2, 'EthioFresh Food Distributors', 'Sara Tadesse', '+251911660022', 'orders@ethiofresh.et', 'Bole Bulbula, Addis Ababa'),
(3, 'CleanPro Hospitality Supplies', 'Biruk Hailu', '+251911770033', 'info@cleanpro.et', 'Kazanchis, Addis Ababa');

INSERT IGNORE INTO `inventory_items` (`id`, `sku`, `category_id`, `supplier_id`, `name`, `unit`, `quantity`, `min_stock_level`, `unit_cost`, `location`) VALUES
(1, 'LIN-TWL-001', 1, 1, 'Luxury Bath Towels', 'pcs', 85.00, 30.00, 420.00, 'Linen Room F1'),
(2, 'LIN-SHT-002', 1, 1, 'King Cotton Bedsheets', 'sets', 18.00, 25.00, 1650.00, 'Linen Room F1'),
(3, 'TOI-SOP-003', 2, 3, 'Botanical Guest Soap Bars', 'pcs', 240.00, 80.00, 45.00, 'Main Store'),
(4, 'CLN-DIS-004', 3, 3, 'Hospital-Grade Disinfectant', 'liters', 9.00, 15.00, 320.00, 'Housekeeping Closet'),
(5, 'FOD-COF-005', 5, 2, 'Yirgacheffe Roasted Coffee', 'kg', 12.00, 8.00, 950.00, 'Kitchen Pantry'),
(6, 'BEV-WTR-006', 5, 2, 'Sparkling Mineral Water', 'bottles', 110.00, 50.00, 65.00, 'Kitchen Pantry'),
(7, 'OFF-KCD-007', 6, 3, 'RFID Guest Keycards', 'pcs', 22.00, 40.00, 85.00, 'Reception Desk');

INSERT IGNORE INTO `purchases` (`purchase_code`, `supplier_id`, `item_id`, `quantity`, `unit_cost`, `total_cost`, `purchase_date`, `reference_number`, `created_by`) VALUES
('PUR-2026-0001', 1, 1, 50.00, 420.00, 21000.00, DATE_SUB(CURDATE(), INTERVAL 18 DAY), 'SUP-INV-441', 4),
('PUR-2026-0002', 2, 5, 10.00, 950.00, 9500.00, DATE_SUB(CURDATE(), INTERVAL 10 DAY), 'SUP-INV-882', 4),
('PUR-2026-0003', 3, 3, 150.00, 45.00, 6750.00, DATE_SUB(CURDATE(), INTERVAL 5 DAY), 'SUP-INV-910', 4);

INSERT IGNORE INTO `stock_movements` (`item_id`, `movement_type`, `quantity`, `balance_after`, `reason`, `reference_type`, `created_by`) VALUES
(1, 'in', 50.00, 85.00, 'Restock purchase PUR-2026-0001', 'purchase', 4),
(2, 'out', 12.00, 18.00, 'Issued to floors 2 & 3', 'housekeeping', 2),
(4, 'out', 6.00, 9.00, 'Deep cleaning allocation', 'housekeeping', 2);

INSERT IGNORE INTO `notifications` (`type`, `severity`, `title`, `message`, `target_roles`, `link`, `is_read`) VALUES
('inventory', 'warning', 'Low Stock Alert: King Cotton Bedsheets', 'Only 18 sets remaining (minimum level: 25). Consider reordering soon.', JSON_ARRAY('admin','manager','accountant'), '/inventory', 0),
('inventory', 'warning', 'Low Stock Alert: Disinfectant', 'Only 9 liters left (minimum level: 15).', JSON_ARRAY('admin','manager','housekeeping'), '/inventory', 0),
('maintenance', 'urgent', 'Room #303 HVAC Repair In Progress', 'Technician Dawit Tesfaye is servicing Room #303. Room is blocked from booking.', JSON_ARRAY('admin','manager','receptionist'), '/maintenance', 0),
('housekeeping', 'success', 'Room #102 Inspected & Ready', 'Supervisor confirmed Room #102 passed inspection (98/100) and is ready for check-in.', JSON_ARRAY('admin','manager','receptionist'), '/housekeeping', 0),
('payment', 'warning', 'Outstanding Balances Pending', 'Several active reservations have remaining balances due prior to check-out.', JSON_ARRAY('admin','manager','accountant','receptionist'), '/payments', 0);

INSERT IGNORE INTO `reviews` (`guest_id`, `reservation_id`, `service_area`, `rating`, `title`, `comment`, `management_response`, `responded_by`, `responded_at`, `status`) VALUES
(1, 1, 'overall', 5, 'Impeccable Stay & Warm Service', 'Every detail felt thoughtfully curated from the lobby coffee aroma to the quiet executive suite.', 'Thank you Eleanor! We look forward to welcoming you back on your next trip.', 2, DATE_SUB(NOW(), INTERVAL 100 DAY), 'published'),
(5, 2, 'room', 5, 'Stunning Presidential Penthouse', 'Spacious terrace, spotless housekeeping, and prompt room service.', NULL, NULL, NULL, 'published'),
(2, 3, 'restaurant', 4, 'Delicious Ethiopian Breakfast', 'Loved the fresh macchiato and Doro Wat platter. Slightly busy around 8 AM.', 'Thank you Marcus — we are adding morning buffet staff to reduce wait times.', 2, DATE_SUB(NOW(), INTERVAL 60 DAY), 'published'),
(7, 4, 'housekeeping', 5, 'Spotless Villa', 'The plunge pool and courtyard were immaculate every morning.', NULL, NULL, NULL, 'published');

INSERT IGNORE INTO `complaints` (`complaint_code`, `guest_id`, `reservation_id`, `room_id`, `category`, `severity`, `subject`, `description`, `status`, `assigned_to`, `resolution_note`) VALUES
('CMP-2026-0001', 4, 12, 5, 'plumbing', 'medium', 'Sink draining slowly', 'Bathroom sink took extra time to drain after morning use.', 'investigating', 2, 'Maintenance ticket MNT-2026-0002 assigned to engineering team.'),
('CMP-2026-0002', 8, 9, 12, 'noise', 'low', 'Corridor noise late evening', 'Heard hallway cart movement around 11 PM.', 'resolved', 2, 'Updated late-night housekeeping cart schedule; guest appreciated prompt response.');
