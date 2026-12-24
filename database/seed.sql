
-- ==========================================
-- VEHICLE RENTAL MANAGEMENT SYSTEM
-- SEED DATA
-- MySQL 8.0+
-- ==========================================

USE vehicle_rental_db;

START TRANSACTION;

-- ==========================================
-- 1. VEHICLE CATEGORIES
-- ==========================================

INSERT INTO vehicle_categories
(category_id, name, vehicle_type, default_24h_grace_mins)
VALUES
(1, 'Sedan', 'Car', 60),
(2, 'SUV', 'Car', 60),
(3, 'Motorcycle', 'Motorbike', 30),
(4, 'Pickup Truck', 'Truck', 60);

-- ==========================================
-- 2. STAFF
-- ==========================================

INSERT INTO staff
(staff_id, full_name, role, phone, email, password_hash, is_active)
VALUES
(1, 'Chantrea Bis', 'owner', '012345678', 'owner@example.com',
 '$2b$10$OWXEoW.DHSA9YRFdoUAYY.tSLhQTqUjqW7I9kPgl2x2WlFtPtWJTG', TRUE),
(2, 'Soksan Sou', 'staff', '098765432', 'staff@example.com',
 '$2b$10$OWXEoW.DHSA9YRFdoUAYY.tSLhQTqUjqW7I9kPgl2x2WlFtPtWJTG', TRUE),
(3, 'Vong Lyheng', 'admin', '011223344', 'admin@example.com',
 '$2b$10$OWXEoW.DHSA9YRFdoUAYY.tSLhQTqUjqW7I9kPgl2x2WlFtPtWJTG', TRUE);

-- ==========================================
-- 3. VEHICLES
-- ==========================================

INSERT INTO vehicles
(vehicle_id, category_id, plate_number, vin_or_frame,
 make_model, year, color, odometer_km, status)
VALUES
(1, 1, '2AB-1234', 'VIN001',
 'Toyota Camry', 2022, 'Black', 25000, 'available'),

(2, 3, '1AB-5678', 'FRAME001',
 'Honda Dream', 2023, 'Red', 12000, 'available'),

(3, 4, '2CD-9876', 'VIN002',
 'Ford Ranger', 2021, 'White', 35000, 'available'),

(4, 3, '1XY-8888', 'FRAME002',
 'Honda Click', 2022, 'Blue', 18000, 'maintenance');

-- ==========================================
-- 4. RATE PLANS
-- ==========================================

INSERT INTO rate_plans
(rate_plan_id, category_id, name, price_24h,
 extra_hour_rate, deposit_amount, km_limit_24h)
VALUES
(1, 1, 'Sedan Daily Plan', 50.00, 5.00, 100.00, 200),
(2, 3, 'Motorbike Daily Plan', 10.00, 1.00, 30.00, 150),
(3, 4, 'Pickup Daily Plan', 70.00, 7.00, 150.00, 250),
(4, 2, 'SUV Daily Plan', 80.00, 8.00, 200.00, 250);

-- ==========================================
-- 5. TOURISTS
-- ==========================================

INSERT INTO tourists
(tourist_id, full_name, phone, email,
 passport_or_id_no, license_no, license_expiry,
 home_country, id_scan_path, is_blacklisted)
VALUES
(1, 'Dara Sok', '012111222', 'dara@gmail.com',
 'P001', 'DL001', '2028-12-31',
 'Cambodia', 'uploads/ids/dara.jpg', FALSE),

(2, 'Sophea Chan', '098222333', 'sophea@gmail.com',
 'P002', 'DL002', '2029-06-30',
 'Cambodia', 'uploads/ids/sophea.jpg', FALSE),

(3, 'John Smith', '011333444', 'john@gmail.com',
 'P003', 'DL003', '2028-08-15',
 'USA', 'uploads/ids/john.jpg', FALSE);

-- ==========================================
-- 6. VEHICLE PHOTOS
-- ==========================================

INSERT INTO vehicle_photos
(photo_id, vehicle_id, file_path, tag, uploaded_at)
VALUES
(1, 1, 'uploads/vehicles/camry-front.jpg',
 'front', NOW()),

(2, 1, 'uploads/vehicles/camry-back.jpg',
 'back', NOW()),

(3, 2, 'uploads/vehicles/dream.jpg',
 'main', NOW()),

(4, 3, 'uploads/vehicles/ranger.jpg',
 'main', NOW()),

(5, 4, 'uploads/vehicles/click.jpg',
 'main', NOW());

-- ==========================================
-- 7. RENTALS
-- ==========================================

INSERT INTO rentals
(rental_id, tourist_id, vehicle_id, rate_plan_id,
 created_by_staff_id, pickup_at, due_at, returned_at,
 billing_24h_blocks, quoted_total, late_fee,
 damage_fee, status)
VALUES
(1, 1, 1, 1, 1,
 '2027-01-05 09:00:00',
 '2027-01-08 09:00:00',
 '2027-01-08 08:30:00',
 3, 150.00, 0.00, 0.00, 'completed'),

(2, 2, 2, 2, 2,
 '2027-01-10 10:00:00',
 '2027-01-12 10:00:00',
 '2027-01-12 09:00:00',
 2, 20.00, 0.00, 0.00, 'completed'),

(3, 3, 3, 3, 1,
 '2027-01-15 08:00:00',
 '2027-01-18 08:00:00',
 NULL,
 3, 210.00, 0.00, 0.00, 'confirmed');

-- ==========================================
-- 8. MAINTENANCE LOGS
-- ==========================================

INSERT INTO maintenance_logs
(maintenance_id, vehicle_id, logged_by_staff_id,
 maintenance_type, cost, odometer_km,
 started_at, completed_at, notes)
VALUES
(1, 1, 2, 'Engine oil change',
 25.00, 25500,
 '2027-01-09 09:00:00',
 '2027-01-09 11:00:00',
 'Regular engine oil replacement'),

(2, 4, 2, 'Brake system repair',
 40.00, 18000,
 '2027-01-13 08:00:00',
 NULL,
 'Brake system needs inspection');

-- ==========================================
-- 9. INSPECTION REPORTS
-- ==========================================

INSERT INTO inspection_reports
(inspection_id, rental_id, vehicle_id,
 inspected_by_staff_id, stage, odometer_km,
 fuel_pct, damage_notes, photo_folder_path, inspected_at)
VALUES
(1, 1, 1, 2, 'before',
 25000, 100,
 'No visible damage',
 'uploads/inspections/rental1/before/',
 '2027-01-05 08:30:00'),

(2, 1, 1, 2, 'after',
 25300, 70,
 'No new damage found',
 'uploads/inspections/rental1/after/',
 '2027-01-08 08:30:00'),

(3, 2, 2, 3, 'before',
 12000, 100,
 'Good condition',
 'uploads/inspections/rental2/before/',
 '2027-01-10 09:30:00');

-- ==========================================
-- 10. PAYMENTS
-- ==========================================

INSERT INTO payments
(payment_id, rental_id, purpose, method,
 amount, status, paid_at, recorded_by_staff_id, note)
VALUES
(1, 1, 'Deposit', 'aba',
 100.00, 'paid', '2027-01-05 09:00:00', 1,
 'Initial rental deposit'),

(2, 1, 'Payment', 'cash',
 50.00, 'paid', '2027-01-05 10:00:00', 1,
 'Rental payment'),

(3, 2, 'Payment', 'bank_transfer',
 20.00, 'paid', '2027-01-10 11:00:00', 2,
 'Full rental payment'),

(4, 3, 'Deposit', 'aba',
 150.00, 'paid', '2027-01-15 08:00:00', 1,
 'Initial deposit');

-- ==========================================
-- 11. RENTAL STATUS HISTORY
-- ==========================================

INSERT INTO rental_status_history
(history_id, rental_id, changed_by_staff_id,
 old_status, new_status, note, changed_at)
VALUES
(1, 1, 1, 'pending', 'confirmed',
 'Rental booking confirmed',
 '2027-01-05 08:00:00'),

(2, 1, 2, 'confirmed', 'completed',
 'Vehicle returned successfully',
 '2027-01-08 08:30:00'),

(3, 2, 2, 'pending', 'confirmed',
 'Rental approved',
 '2027-01-10 09:00:00'),

(4, 2, 3, 'confirmed', 'completed',
 'Rental completed',
 '2027-01-12 09:00:00'),

(5, 3, 1, 'pending', 'confirmed',
 'Booking approved',
 '2027-01-15 07:30:00');

COMMIT;

-- ==========================================
-- END OF SEED DATA
-- ==========================================
