USE vehicle_management;

INSERT INTO users (name, email, password_hash, role)
VALUES
  ('Demo Owner', 'owner@example.com',
   '$2b$12$L3iE1fzjYLyHBmyix.6FbebrH6OBl7DAxrfILapK/hT9/8uTAz06a', 'owner'),
  ('Demo Staff', 'staff@example.com',
   '$2b$12$L3iE1fzjYLyHBmyix.6FbebrH6OBl7DAxrfILapK/hT9/8uTAz06a', 'staff'),
  ('Demo Admin', 'admin@example.com',
   '$2b$12$L3iE1fzjYLyHBmyix.6FbebrH6OBl7DAxrfILapK/hT9/8uTAz06a', 'admin')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  role = VALUES(role);

INSERT INTO vehicles (name, brand, model, year, plate_number, daily_rate, status, description)
VALUES
  ('City Bicycle', 'Giant', 'Escape 3', 2024, 'BIC-1001', 5.00, 'available',
   'Lightweight bicycle for city rides'),
  ('Honda Motorcycle', 'Honda', 'Wave Alpha', 2023, 'MOT-2001', 12.00, 'available',
   'Fuel-efficient motorcycle for daily travel')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  daily_rate = VALUES(daily_rate),
  status = VALUES(status);

