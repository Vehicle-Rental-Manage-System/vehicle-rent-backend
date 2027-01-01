
-- ==========================================
-- VEHICLE RENTAL MANAGEMENT SYSTEM
-- DATABASE SCHEMA
-- MySQL 8.0+
-- ==========================================

CREATE DATABASE IF NOT EXISTS vehicle_rental_db;

USE vehicle_rental_db;

-- ==========================================
-- 1. VEHICLE CATEGORIES
-- ==========================================

CREATE TABLE IF NOT EXISTS vehicle_categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL,
    default_24h_grace_mins INT DEFAULT 0
);

-- ==========================================
-- 2. VEHICLES
-- ==========================================

CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    plate_number VARCHAR(50) NOT NULL UNIQUE,
    vin_or_frame VARCHAR(100),
    make_model VARCHAR(150) NOT NULL,
    year INT,
    color VARCHAR(50),
    odometer_km INT DEFAULT 0,
    status VARCHAR(50) DEFAULT 'available',
    archived_at DATETIME DEFAULT NULL,

    FOREIGN KEY (category_id)
        REFERENCES vehicle_categories(category_id)
);

-- ==========================================
-- 3. RATE PLANS
-- ==========================================

CREATE TABLE IF NOT EXISTS rate_plans (
    rate_plan_id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    price_24h DECIMAL(10,2) NOT NULL,
    extra_hour_rate DECIMAL(10,2) NOT NULL,
    deposit_amount DECIMAL(10,2) NOT NULL,
    km_limit_24h INT NOT NULL,

    FOREIGN KEY (category_id)
        REFERENCES vehicle_categories(category_id)
);

-- ==========================================
-- 4. VEHICLE PHOTOS
-- ==========================================

CREATE TABLE IF NOT EXISTS vehicle_photos (
    photo_id INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_id INT NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    tag VARCHAR(100),
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (vehicle_id)
        REFERENCES vehicles(vehicle_id)
);

-- ==========================================
-- 5. TOURISTS
-- ==========================================

CREATE TABLE IF NOT EXISTS tourists (
    tourist_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(150),
    passport_or_id_no VARCHAR(100),
    license_no VARCHAR(100),
    license_expiry DATE,
    home_country VARCHAR(100),
    id_scan_path VARCHAR(500),
    is_blacklisted BOOLEAN DEFAULT FALSE
);

-- ==========================================
-- 6. STAFF
-- ==========================================

CREATE TABLE IF NOT EXISTS staff (
    staff_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(50) NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(150) UNIQUE,
    password_hash VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE
);

-- ==========================================
-- 7. RENTALS
-- ==========================================

CREATE TABLE IF NOT EXISTS rentals (
    rental_id INT AUTO_INCREMENT PRIMARY KEY,
    tourist_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    rate_plan_id INT NOT NULL,
    created_by_staff_id INT NOT NULL,
    pickup_at DATETIME NOT NULL,
    due_at DATETIME NOT NULL,
    returned_at DATETIME,
    billing_24h_blocks INT DEFAULT 0,
    quoted_total DECIMAL(12,2) NOT NULL,
    late_fee DECIMAL(12,2) DEFAULT 0,
    damage_fee DECIMAL(12,2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'pending',

    FOREIGN KEY (tourist_id)
        REFERENCES tourists(tourist_id),

    FOREIGN KEY (vehicle_id)
        REFERENCES vehicles(vehicle_id),

    FOREIGN KEY (rate_plan_id)
        REFERENCES rate_plans(rate_plan_id),

    FOREIGN KEY (created_by_staff_id)
        REFERENCES staff(staff_id)
);

-- ==========================================
-- 8. MAINTENANCE LOGS
-- ==========================================

CREATE TABLE IF NOT EXISTS maintenance_logs (
    maintenance_id INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_id INT NOT NULL,
    logged_by_staff_id INT NOT NULL,
    maintenance_type VARCHAR(150),
    cost DECIMAL(12,2) DEFAULT 0,
    odometer_km INT,
    started_at DATETIME,
    completed_at DATETIME,
    notes TEXT,

    FOREIGN KEY (vehicle_id)
        REFERENCES vehicles(vehicle_id),

    FOREIGN KEY (logged_by_staff_id)
        REFERENCES staff(staff_id)
);

-- ==========================================
-- 9. INSPECTION REPORTS
-- ==========================================

CREATE TABLE IF NOT EXISTS inspection_reports (
    inspection_id INT AUTO_INCREMENT PRIMARY KEY,
    rental_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    inspected_by_staff_id INT NOT NULL,
    stage VARCHAR(50),
    odometer_km INT,
    fuel_pct INT,
    damage_notes TEXT,
    photo_folder_path VARCHAR(500),
    inspected_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (rental_id)
        REFERENCES rentals(rental_id),

    FOREIGN KEY (vehicle_id)
        REFERENCES vehicles(vehicle_id),

    FOREIGN KEY (inspected_by_staff_id)
        REFERENCES staff(staff_id)
);

-- ==========================================
-- 10. PAYMENTS
-- ==========================================

CREATE TABLE IF NOT EXISTS payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    rental_id INT NOT NULL,
    purpose VARCHAR(100),
    method VARCHAR(50),
    amount DECIMAL(12,2) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    paid_at DATETIME,
    recorded_by_staff_id INT NOT NULL,
    voided_by_staff_id INT,
    voided_at DATETIME,
    void_reason TEXT,
    note TEXT,

    FOREIGN KEY (rental_id)
        REFERENCES rentals(rental_id),

    FOREIGN KEY (recorded_by_staff_id)
        REFERENCES staff(staff_id),

    FOREIGN KEY (voided_by_staff_id)
        REFERENCES staff(staff_id)
);

-- ==========================================
-- 11. RENTAL STATUS HISTORY
-- ==========================================

CREATE TABLE IF NOT EXISTS rental_status_history (
    history_id INT AUTO_INCREMENT PRIMARY KEY,
    rental_id INT NOT NULL,
    changed_by_staff_id INT NOT NULL,
    old_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    note TEXT,
    changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (rental_id)
        REFERENCES rentals(rental_id),

    FOREIGN KEY (changed_by_staff_id)
        REFERENCES staff(staff_id)
);

-- ==========================================
-- END OF DATABASE SCHEMA
-- ==========================================
