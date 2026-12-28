-- Hotel Management System - Sample Seed Data
-- Default demo password for all seeded users: Admin@123
-- (Hashed with bcryptjs cost 10; run `npm run db:init` to load with fresh hashes)
USE `hotel_management_system`;

-- Roles
INSERT INTO `roles` (`id`, `name`, `display_name`, `description`, `permissions`, `is_system`) VALUES
(1, 'admin', 'Administrator', 'Full system access including settings, users, roles, and audit logs',
 JSON_OBJECT('dashboard', true, 'rooms', JSON_ARRAY('read','create','update','delete'), 'reservations', JSON_ARRAY('read','create','update','delete'), 'guests', JSON_ARRAY('read','create','update','delete'), 'payments', JSON_ARRAY('read','create','update','delete'), 'reports', JSON_ARRAY('read','export'), 'settings', JSON_ARRAY('read','update'), 'users', JSON_ARRAY('read','create','update','delete')), 1),
(2, 'manager', 'Hotel Manager', 'Manage operations, rooms, reservations, guests, payments, and reports',
 JSON_OBJECT('dashboard', true, 'rooms', JSON_ARRAY('read','create','update','delete'), 'reservations', JSON_ARRAY('read','create','update','delete'), 'guests', JSON_ARRAY('read','create','update','delete'), 'payments', JSON_ARRAY('read','create','update'), 'reports', JSON_ARRAY('read','export'), 'settings', JSON_ARRAY('read'), 'users', JSON_ARRAY('read')), 1),
(3, 'receptionist', 'Receptionist', 'Front desk check-in/out, bookings, guest records, and collecting payments',
 JSON_OBJECT('dashboard', true, 'rooms', JSON_ARRAY('read'), 'reservations', JSON_ARRAY('read','create','update'), 'guests', JSON_ARRAY('read','create','update'), 'payments', JSON_ARRAY('read','create'), 'reports', JSON_ARRAY('read'), 'settings', JSON_ARRAY(), 'users', JSON_ARRAY()), 1),
(4, 'accountant', 'Accountant', 'Payments, invoices, refunds, and financial reporting',
 JSON_OBJECT('dashboard', true, 'rooms', JSON_ARRAY('read'), 'reservations', JSON_ARRAY('read'), 'guests', JSON_ARRAY('read'), 'payments', JSON_ARRAY('read','create','update','delete'), 'reports', JSON_ARRAY('read','export'), 'settings', JSON_ARRAY('read'), 'users', JSON_ARRAY()), 1);

-- Users (Password for all seeded users: Admin@123)
INSERT INTO `users` (`id`, `role_id`, `full_name`, `email`, `phone`, `password_hash`, `is_active`, `last_login`) VALUES
(1, 1, 'Alexander Sterling', 'admin@aureliagrand.com', '+1 (555) 100-0001', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 1, NOW()),
(2, 2, 'Victoria Hayes', 'manager@aureliagrand.com', '+1 (555) 100-0002', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 1, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(3, 3, 'Daniel Brooks', 'frontdesk@aureliagrand.com', '+1 (555) 100-0003', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(4, 4, 'Sophia Chen', 'accounts@aureliagrand.com', '+1 (555) 100-0004', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 1, DATE_SUB(NOW(), INTERVAL 2 DAY));

-- Hotel Settings
INSERT INTO `hotel_settings` (
  `id`, `hotel_name`, `tagline`, `email`, `phone`, `website`, `address`, `city`, `country`,
  `logo_url`, `currency_code`, `currency_symbol`, `tax_rate`, `service_charge_rate`,
  `check_in_time`, `check_out_time`, `receipt_footer`, `date_format`
) VALUES (
  1, 'Aurelia Grand Hotel', 'Luxury Hospitality & Timeless Elegance',
  'concierge@aureliagrand.com', '+1 (555) 234-8900', 'https://aureliagrand.com',
  '740 Fifth Avenue', 'New York', 'United States',
  '/logo.png', 'USD', '$', 10.00, 5.00,
  '14:00', '12:00', 'Thank you for choosing Aurelia Grand Hotel. We look forward to welcoming you back.', 'YYYY-MM-DD'
);

-- Room Types
INSERT INTO `room_types` (`id`, `name`, `description`, `base_price`, `capacity`, `bed_type`, `amenities`) VALUES
(1, 'Standard King', 'Refined urban comfort with plush king bedding, marble shower, and city outlook.', 180.00, 2, '1 King Bed', JSON_ARRAY('Free Wi-Fi','Smart TV','Mini Bar','Rainfall Shower','Coffee Machine')),
(2, 'Deluxe Twin', 'Spacious dual-bed retreat ideal for colleagues or companions seeking extra space.', 240.00, 2, '2 Queen Beds', JSON_ARRAY('Free Wi-Fi','Smart TV','Mini Bar','Work Desk','Balcony','Bathrobe')),
(3, 'Executive Suite', 'Corner suite with separate living lounge, soaking tub, and club lounge access.', 390.00, 3, '1 King Bed + Sofa Bed', JSON_ARRAY('Free Wi-Fi','Club Lounge','Soaking Tub','Espresso Bar','City View','Butler Service')),
(4, 'Presidential Suite', 'Top-floor penthouse sanctuary featuring dining salon, private terrace, and dedicated host.', 850.00, 4, '2 King Beds', JSON_ARRAY('Private Terrace','Grand Piano','24/7 Butler','Jacuzzi','Chauffeur','Private Dining')),
(5, 'Garden Villa', 'Secluded courtyard suite surrounded by landscaped greenery with private plunge pool.', 540.00, 4, '1 King + 1 Queen', JSON_ARRAY('Plunge Pool','Private Garden','Outdoor Lounge','Free Wi-Fi','Breakfast Included'));

-- Rooms (16 rooms)
INSERT INTO `rooms` (`room_number`, `room_type_id`, `floor`, `price_per_night`, `capacity`, `status`, `image_url`, `description`) VALUES
('101', 1, 1, 180.00, 2, 'occupied', '/rooms/standard.jpg', 'Warm oak accents, quiet courtyard view, acoustic insulation, and king luxury linens.'),
('102', 1, 1, 185.00, 2, 'available', '/rooms/standard.jpg', 'Bright corner standard king with brass lighting fixtures and Italian marble bathroom.'),
('103', 1, 1, 180.00, 2, 'booked', '/rooms/standard.jpg', 'Classic king room overlooking the avenue with ergonomic workspace.'),
('104', 2, 1, 240.00, 2, 'available', '/rooms/deluxe.jpg', 'Elegant twin room with gold-trimmed mirrors, lounge chairs, and balcony.'),
('201', 2, 2, 250.00, 2, 'occupied', '/rooms/deluxe.jpg', 'High-ceilinged deluxe twin facing the promenade with plush velvet seating.'),
('202', 2, 2, 240.00, 2, 'cleaning', '/rooms/deluxe.jpg', 'Freshly styled twin room featuring marble vanity and rain shower.'),
('203', 1, 2, 190.00, 2, 'available', '/rooms/standard.jpg', 'Quiet second-floor king room ideal for business travelers.'),
('204', 3, 2, 390.00, 3, 'occupied', '/rooms/executive.jpg', 'Executive corner suite with living salon, panoramic glazing, and espresso bar.'),
('301', 3, 3, 410.00, 3, 'booked', '/rooms/executive.jpg', 'Signature suite with gold chandelier, freestanding tub, and executive lounge privileges.'),
('302', 3, 3, 395.00, 3, 'available', '/rooms/executive.jpg', 'Refined third-floor suite with walk-in wardrobe and private bar.'),
('303', 2, 3, 255.00, 2, 'maintenance', '/rooms/deluxe.jpg', 'Deluxe room currently scheduled for HVAC filter & lighting fixture upgrade.'),
('304', 1, 3, 195.00, 2, 'available', '/rooms/standard.jpg', 'Upper-floor standard king with skyline glimpse and blackout drapery.'),
('401', 4, 4, 850.00, 4, 'occupied', '/rooms/presidential.jpg', 'Grand penthouse suite featuring marble foyer, private terrace, and dining room.'),
('402', 4, 4, 890.00, 4, 'available', '/rooms/presidential.jpg', 'Crown jewel presidential suite with spa bathroom and skyline jacuzzi.'),
('403', 5, 4, 540.00, 4, 'booked', '/rooms/villa.jpg', 'Lush garden villa with heated plunge pool and private terrace lounge.'),
('404', 5, 4, 560.00, 4, 'available', '/rooms/villa.jpg', 'Tranquil courtyard villa tailored for family retreats and extended stays.');

-- Guests (12 guests)
INSERT INTO `guests` (`guest_code`, `first_name`, `last_name`, `email`, `phone`, `id_type`, `id_number`, `nationality`, `address`, `is_vip`, `loyalty_points`, `notes`) VALUES
('GST-1001', 'Eleanor', 'Vance', 'eleanor.vance@example.com', '+1 (555) 201-4411', 'passport', 'P8842109', 'United States', '128 Mercer St, New York, NY', 1, 4800, 'Prefers high floors and sparkling water.'),
('GST-1002', 'Marcus', 'Thorne', 'm.thorne@example.com', '+44 20 7946 0192', 'passport', 'GB5541928', 'United Kingdom', '42 Kensington Rd, London', 1, 3650, 'Allergic to feather pillows; request foam.'),
('GST-1003', 'Priya', 'Patel', 'priya.patel@example.com', '+1 (555) 318-9920', 'passport', 'IN7734120', 'India', '900 Wilshire Blvd, Los Angeles, CA', 0, 1200, 'Late check-in preference.'),
('GST-1004', 'Julian', 'Mercer', 'julian.mercer@example.com', '+1 (555) 442-1180', 'driver_license', 'DL-994021', 'Canada', '210 King St W, Toronto', 0, 840, 'Frequent business traveler.'),
('GST-1005', 'Amara', 'Okafor', 'amara.okafor@example.com', '+44 7700 900412', 'passport', 'NG4421088', 'Nigeria', '14 Victoria Island, Lagos', 1, 5200, 'VIP concierge welcome amenities requested.'),
('GST-1006', 'Liam', 'Kowalski', 'liam.k@example.com', '+1 (555) 607-3321', 'national_id', 'ID-330912', 'Poland', '75 Newbury St, Boston, MA', 0, 560, NULL),
('GST-1007', 'Camille', 'Laurent', 'camille.laurent@example.com', '+33 1 42 68 55 00', 'passport', 'FR6610942', 'France', '18 Rue du Faubourg, Paris', 1, 6100, 'Anniversary guest — champagne setup.'),
('GST-1008', 'Mateo', 'Silva', 'mateo.silva@example.com', '+1 (555) 780-1124', 'passport', 'BR9912400', 'Brazil', '550 Brickell Ave, Miami, FL', 0, 920, 'Airport transfer requested on arrival.'),
('GST-1009', 'Hana', 'Takahashi', 'hana.t@example.com', '+81 3 5550 1923', 'passport', 'JP3320184', 'Japan', '1-1 Marunouchi, Tokyo', 0, 2150, 'Quiet room away from elevator.'),
('GST-1010', 'Omar', 'Al-Mansoor', 'omar.m@example.com', '+971 4 555 0199', 'passport', 'AE7784012', 'UAE', 'Downtown Boulevard, Dubai', 1, 7400, 'Presidential suite regular.'),
('GST-1011', 'Nadia', 'Petrova', 'nadia.p@example.com', '+1 (555) 891-4502', 'driver_license', 'DL-671234', 'United States', '400 N Michigan Ave, Chicago, IL', 0, 410, NULL),
('GST-1012', 'Lucas', 'Bennett', 'lucas.bennett@example.com', '+1 (555) 945-7728', 'passport', 'AU2201948', 'Australia', '100 George St, Sydney', 0, 680, 'Early breakfast package.');

-- Services
INSERT INTO `services` (`name`, `category`, `price`, `description`, `is_active`) VALUES
('Gourmet Breakfast Buffet', 'dining', 35.00, 'Full continental & hot buffet served daily from 6:30 AM to 10:30 AM.', 1),
('Private Airport Shuttle', 'transport', 85.00, 'Luxury sedan pick-up or drop-off with meet-and-greet service.', 1),
('Gold Signature Spa (90m)', 'wellness', 165.00, 'Aromatherapy massage with sauna and thermal lounge access.', 1),
('Express Laundry & Pressing', 'housekeeping', 45.00, 'Same-day garment care returned before 6:00 PM.', 1),
('Artisanal Minibar Package', 'dining', 60.00, 'Curated selection of snacks, sparkling beverages, and fine chocolate.', 1),
('Late Check-out (until 4 PM)', 'stay', 75.00, 'Extended room access subject to availability.', 1),
('Private Terrace Dinner', 'dining', 220.00, 'Three-course chef tasting menu served in-suite.', 1),
('VIP Room Celebration Setup', 'events', 110.00, 'Floral arrangement, artisan cake, and celebratory welcome card.', 1);

-- Reservations (spanning past 6 months to upcoming weeks, dynamic relative to CURDATE())
INSERT INTO `reservations` (
  `booking_code`, `guest_id`, `room_id`, `created_by`, `check_in_date`, `check_out_date`,
  `actual_check_in`, `actual_check_out`, `adults`, `children`, `nights`, `room_rate`,
  `subtotal`, `services_total`, `tax_amount`, `service_charge_amount`, `discount_amount`,
  `total_amount`, `amount_paid`, `status`, `special_requests`, `source`, `created_at`
) VALUES
-- Historical checked_out (5 months ago)
('BK-2026-0001', 1, 8, 1, DATE_SUB(CURDATE(), INTERVAL 150 DAY), DATE_SUB(CURDATE(), INTERVAL 146 DAY),
 DATE_SUB(NOW(), INTERVAL 150 DAY), DATE_SUB(NOW(), INTERVAL 146 DAY), 2, 0, 4, 390.00,
 1560.00, 165.00, 172.50, 86.25, 0.00, 1983.75, 1983.75, 'checked_out', 'Extra pillows', 'direct', DATE_SUB(NOW(), INTERVAL 155 DAY)),
-- Historical checked_out (4 months ago)
('BK-2026-0002', 5, 13, 2, DATE_SUB(CURDATE(), INTERVAL 120 DAY), DATE_SUB(CURDATE(), INTERVAL 116 DAY),
 DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 116 DAY), 2, 1, 4, 850.00,
 3400.00, 220.00, 362.00, 181.00, 100.00, 4063.00, 4063.00, 'checked_out', 'Airport pick-up', 'website', DATE_SUB(NOW(), INTERVAL 125 DAY)),
-- Historical checked_out (3 months ago)
('BK-2026-0003', 2, 4, 3, DATE_SUB(CURDATE(), INTERVAL 90 DAY), DATE_SUB(CURDATE(), INTERVAL 87 DAY),
 DATE_SUB(NOW(), INTERVAL 90 DAY), DATE_SUB(NOW(), INTERVAL 87 DAY), 2, 0, 3, 240.00,
 720.00, 70.00, 79.00, 39.50, 0.00, 908.50, 908.50, 'checked_out', 'Quiet floor', 'ota', DATE_SUB(NOW(), INTERVAL 95 DAY)),
('BK-2026-0004', 7, 15, 2, DATE_SUB(CURDATE(), INTERVAL 82 DAY), DATE_SUB(CURDATE(), INTERVAL 77 DAY),
 DATE_SUB(NOW(), INTERVAL 82 DAY), DATE_SUB(NOW(), INTERVAL 77 DAY), 2, 0, 5, 540.00,
 2700.00, 110.00, 281.00, 140.50, 0.00, 3231.50, 3231.50, 'checked_out', 'Anniversary roses', 'direct', DATE_SUB(NOW(), INTERVAL 88 DAY)),
-- Historical checked_out (2 months ago)
('BK-2026-0005', 10, 14, 1, DATE_SUB(CURDATE(), INTERVAL 60 DAY), DATE_SUB(CURDATE(), INTERVAL 56 DAY),
 DATE_SUB(NOW(), INTERVAL 60 DAY), DATE_SUB(NOW(), INTERVAL 56 DAY), 3, 1, 4, 890.00,
 3560.00, 170.00, 373.00, 186.50, 150.00, 4139.50, 4139.50, 'checked_out', 'Early check-in', 'direct', DATE_SUB(NOW(), INTERVAL 66 DAY)),
('BK-2026-0006', 3, 2, 3, DATE_SUB(CURDATE(), INTERVAL 50 DAY), DATE_SUB(CURDATE(), INTERVAL 47 DAY),
 DATE_SUB(NOW(), INTERVAL 50 DAY), DATE_SUB(NOW(), INTERVAL 47 DAY), 1, 0, 3, 185.00,
 555.00, 0.00, 55.50, 27.75, 0.00, 638.25, 638.25, 'checked_out', NULL, 'walk_in', DATE_SUB(NOW(), INTERVAL 52 DAY)),
-- Historical checked_out (1 month ago)
('BK-2026-0007', 9, 10, 2, DATE_SUB(CURDATE(), INTERVAL 32 DAY), DATE_SUB(CURDATE(), INTERVAL 28 DAY),
 DATE_SUB(NOW(), INTERVAL 32 DAY), DATE_SUB(NOW(), INTERVAL 28 DAY), 2, 0, 4, 395.00,
 1580.00, 140.00, 172.00, 86.00, 0.00, 1978.00, 1978.00, 'checked_out', 'Tea kettle in room', 'website', DATE_SUB(NOW(), INTERVAL 36 DAY)),
('BK-2026-0008', 4, 7, 3, DATE_SUB(CURDATE(), INTERVAL 24 DAY), DATE_SUB(CURDATE(), INTERVAL 21 DAY),
 DATE_SUB(NOW(), INTERVAL 24 DAY), DATE_SUB(NOW(), INTERVAL 21 DAY), 1, 0, 3, 190.00,
 570.00, 45.00, 61.50, 30.75, 0.00, 707.25, 707.25, 'checked_out', 'Invoice to company', 'corporate', DATE_SUB(NOW(), INTERVAL 27 DAY)),
('BK-2026-0009', 8, 12, 3, DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_SUB(CURDATE(), INTERVAL 12 DAY),
 DATE_SUB(NOW(), INTERVAL 15 DAY), DATE_SUB(NOW(), INTERVAL 12 DAY), 2, 0, 3, 195.00,
 585.00, 85.00, 67.00, 33.50, 0.00, 770.50, 770.50, 'checked_out', 'Shuttle pickup', 'ota', DATE_SUB(NOW(), INTERVAL 18 DAY)),
-- Cancelled
('BK-2026-0010', 6, 6, 3, DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 8 DAY),
 NULL, NULL, 2, 0, 2, 240.00,
 480.00, 0.00, 48.00, 24.00, 0.00, 552.00, 0.00, 'cancelled', 'Flight rescheduled', 'website', DATE_SUB(NOW(), INTERVAL 14 DAY)),
-- Currently checked_in (matches occupied rooms 101, 201, 204, 401)
('BK-2026-0011', 1, 1, 3, DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY),
 DATE_SUB(NOW(), INTERVAL 2 DAY), NULL, 2, 0, 4, 180.00,
 720.00, 70.00, 79.00, 39.50, 0.00, 908.50, 500.00, 'checked_in', 'Sparkling water daily', 'direct', DATE_SUB(NOW(), INTERVAL 5 DAY)),
('BK-2026-0012', 4, 5, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 3 DAY),
 DATE_SUB(NOW(), INTERVAL 1 DAY), NULL, 2, 0, 4, 250.00,
 1000.00, 0.00, 100.00, 50.00, 0.00, 1150.00, 1150.00, 'checked_in', 'Late checkout requested', 'corporate', DATE_SUB(NOW(), INTERVAL 4 DAY)),
('BK-2026-0013', 7, 8, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 4 DAY),
 DATE_SUB(NOW(), INTERVAL 1 DAY), NULL, 2, 0, 5, 390.00,
 1950.00, 165.00, 211.50, 105.75, 0.00, 2432.25, 1200.00, 'checked_in', 'Spa appointment Friday', 'direct', DATE_SUB(NOW(), INTERVAL 7 DAY)),
('BK-2026-0014', 10, 13, 1, DATE_SUB(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY),
 DATE_SUB(NOW(), INTERVAL 3 DAY), NULL, 3, 1, 5, 850.00,
 4250.00, 220.00, 447.00, 223.50, 200.00, 4940.50, 3500.00, 'checked_in', 'Dedicated butler', 'direct', DATE_SUB(NOW(), INTERVAL 10 DAY)),
-- Upcoming confirmed / pending (matches booked rooms 103, 301, 403)
('BK-2026-0015', 11, 3, 3, DATE_ADD(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY),
 NULL, NULL, 1, 0, 3, 180.00,
 540.00, 0.00, 54.00, 27.00, 0.00, 621.00, 200.00, 'confirmed', 'Ground/lower floor', 'website', DATE_SUB(NOW(), INTERVAL 2 DAY)),
('BK-2026-0016', 2, 9, 2, DATE_ADD(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 7 DAY),
 NULL, NULL, 2, 0, 4, 410.00,
 1640.00, 85.00, 172.50, 86.25, 0.00, 1983.75, 0.00, 'pending', 'Airport sedan pickup', 'ota', DATE_SUB(NOW(), INTERVAL 1 DAY)),
('BK-2026-0017', 12, 15, 3, DATE_ADD(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 9 DAY),
 NULL, NULL, 2, 2, 4, 540.00,
 2160.00, 140.00, 230.00, 115.00, 0.00, 2645.00, 800.00, 'confirmed', 'Crib in second bedroom', 'direct', NOW());

-- Reservation Guests
INSERT INTO `reservation_guests` (`reservation_id`, `guest_id`, `is_primary`) VALUES
(1, 1, 1), (2, 5, 1), (3, 2, 1), (4, 7, 1), (5, 10, 1), (6, 3, 1),
(7, 9, 1), (8, 4, 1), (9, 8, 1), (10, 6, 1), (11, 1, 1), (12, 4, 1),
(13, 7, 1), (14, 10, 1), (15, 11, 1), (16, 2, 1), (17, 12, 1), (17, 3, 0);

-- Reservation Services
INSERT INTO `reservation_services` (`reservation_id`, `service_id`, `quantity`, `unit_price`, `total_price`, `notes`) VALUES
(1, 3, 1, 165.00, 165.00, 'Afternoon spa booking'),
(2, 7, 1, 220.00, 220.00, 'Private terrace dinner'),
(3, 1, 2, 35.00, 70.00, 'Two morning breakfasts'),
(4, 8, 1, 110.00, 110.00, 'Anniversary room setup'),
(5, 2, 2, 85.00, 170.00, 'Roundtrip airport transfer'),
(7, 1, 4, 35.00, 140.00, 'Daily breakfast'),
(8, 4, 1, 45.00, 45.00, 'Suit pressing'),
(9, 2, 1, 85.00, 85.00, 'Arrival shuttle'),
(11, 1, 2, 35.00, 70.00, 'Breakfast buffet'),
(13, 3, 1, 165.00, 165.00, 'Spa session'),
(14, 7, 1, 220.00, 220.00, 'In-suite dinner'),
(16, 2, 1, 85.00, 85.00, 'Arrival transfer'),
(17, 1, 4, 35.00, 140.00, 'Family breakfast package');

-- Payments
INSERT INTO `payments` (`receipt_number`, `reservation_id`, `guest_id`, `received_by`, `amount`, `payment_method`, `status`, `reference_number`, `payment_date`, `notes`) VALUES
('RCP-2026-0001', 1, 1, 1, 1983.75, 'credit_card', 'completed', 'TXN-88401', DATE_SUB(NOW(), INTERVAL 146 DAY), 'Full settlement on checkout'),
('RCP-2026-0002', 2, 5, 2, 4063.00, 'bank_transfer', 'completed', 'WIR-33219', DATE_SUB(NOW(), INTERVAL 116 DAY), 'Wire received in full'),
('RCP-2026-0003', 3, 2, 3, 908.50, 'credit_card', 'completed', 'TXN-77512', DATE_SUB(NOW(), INTERVAL 87 DAY), 'Visa ending 4421'),
('RCP-2026-0004', 4, 7, 2, 3231.50, 'credit_card', 'completed', 'TXN-79201', DATE_SUB(NOW(), INTERVAL 77 DAY), 'Full payment'),
('RCP-2026-0005', 5, 10, 1, 4139.50, 'bank_transfer', 'completed', 'WIR-55091', DATE_SUB(NOW(), INTERVAL 56 DAY), 'Corporate wire'),
('RCP-2026-0006', 6, 3, 3, 638.25, 'cash', 'completed', 'CSH-10023', DATE_SUB(NOW(), INTERVAL 47 DAY), 'Paid in USD cash'),
('RCP-2026-0007', 7, 9, 2, 1978.00, 'debit_card', 'completed', 'TXN-90122', DATE_SUB(NOW(), INTERVAL 28 DAY), 'Debit settlement'),
('RCP-2026-0008', 8, 4, 4, 707.25, 'online', 'completed', 'STR-44820', DATE_SUB(NOW(), INTERVAL 21 DAY), 'Online corporate link'),
('RCP-2026-0009', 9, 8, 3, 770.50, 'credit_card', 'completed', 'TXN-92105', DATE_SUB(NOW(), INTERVAL 12 DAY), 'Mastercard ending 9081'),
('RCP-2026-0010', 11, 1, 3, 500.00, 'credit_card', 'partial', 'TXN-94011', DATE_SUB(NOW(), INTERVAL 2 DAY), 'Check-in deposit'),
('RCP-2026-0011', 12, 4, 2, 1150.00, 'online', 'completed', 'STR-55109', DATE_SUB(NOW(), INTERVAL 1 DAY), 'Prepaid corporate booking'),
('RCP-2026-0012', 13, 7, 3, 1200.00, 'credit_card', 'partial', 'TXN-94218', DATE_SUB(NOW(), INTERVAL 1 DAY), '50% stay deposit'),
('RCP-2026-0013', 14, 10, 1, 3500.00, 'bank_transfer', 'partial', 'WIR-66120', DATE_SUB(NOW(), INTERVAL 3 DAY), 'Initial penthouse deposit'),
('RCP-2026-0014', 15, 11, 3, 200.00, 'mobile_money', 'partial', 'MOB-11902', DATE_SUB(NOW(), INTERVAL 2 DAY), 'Advance reservation deposit'),
('RCP-2026-0015', 17, 12, 4, 800.00, 'credit_card', 'partial', 'TXN-95012', NOW(), 'Booking confirmation deposit');

-- Invoices
INSERT INTO `invoices` (
  `invoice_number`, `reservation_id`, `guest_id`, `issue_date`, `due_date`,
  `subtotal`, `tax_amount`, `service_charge_amount`, `discount_amount`,
  `total_amount`, `amount_paid`, `balance_due`, `status`, `notes`
) VALUES
('INV-2026-0001', 1, 1, DATE_SUB(CURDATE(), INTERVAL 150 DAY), DATE_SUB(CURDATE(), INTERVAL 146 DAY), 1725.00, 172.50, 86.25, 0.00, 1983.75, 1983.75, 0.00, 'paid', NULL),
('INV-2026-0002', 2, 5, DATE_SUB(CURDATE(), INTERVAL 120 DAY), DATE_SUB(CURDATE(), INTERVAL 116 DAY), 3620.00, 362.00, 181.00, 100.00, 4063.00, 4063.00, 0.00, 'paid', NULL),
('INV-2026-0003', 3, 2, DATE_SUB(CURDATE(), INTERVAL 90 DAY), DATE_SUB(CURDATE(), INTERVAL 87 DAY), 790.00, 79.00, 39.50, 0.00, 908.50, 908.50, 0.00, 'paid', NULL),
('INV-2026-0004', 4, 7, DATE_SUB(CURDATE(), INTERVAL 82 DAY), DATE_SUB(CURDATE(), INTERVAL 77 DAY), 2810.00, 281.00, 140.50, 0.00, 3231.50, 3231.50, 0.00, 'paid', NULL),
('INV-2026-0005', 5, 10, DATE_SUB(CURDATE(), INTERVAL 60 DAY), DATE_SUB(CURDATE(), INTERVAL 56 DAY), 3730.00, 373.00, 186.50, 150.00, 4139.50, 4139.50, 0.00, 'paid', NULL),
('INV-2026-0006', 6, 3, DATE_SUB(CURDATE(), INTERVAL 50 DAY), DATE_SUB(CURDATE(), INTERVAL 47 DAY), 555.00, 55.50, 27.75, 0.00, 638.25, 638.25, 0.00, 'paid', NULL),
('INV-2026-0007', 7, 9, DATE_SUB(CURDATE(), INTERVAL 32 DAY), DATE_SUB(CURDATE(), INTERVAL 28 DAY), 1720.00, 172.00, 86.00, 0.00, 1978.00, 1978.00, 0.00, 'paid', NULL),
('INV-2026-0008', 8, 4, DATE_SUB(CURDATE(), INTERVAL 24 DAY), DATE_SUB(CURDATE(), INTERVAL 21 DAY), 615.00, 61.50, 30.75, 0.00, 707.25, 707.25, 0.00, 'paid', NULL),
('INV-2026-0009', 9, 8, DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_SUB(CURDATE(), INTERVAL 12 DAY), 670.00, 67.00, 33.50, 0.00, 770.50, 770.50, 0.00, 'paid', NULL),
('INV-2026-0010', 10, 6, DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 8 DAY), 480.00, 48.00, 24.00, 0.00, 552.00, 0.00, 0.00, 'void', 'Reservation cancelled'),
('INV-2026-0011', 11, 1, DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY), 790.00, 79.00, 39.50, 0.00, 908.50, 500.00, 408.50, 'partially_paid', NULL),
('INV-2026-0012', 12, 4, DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 3 DAY), 1000.00, 100.00, 50.00, 0.00, 1150.00, 1150.00, 0.00, 'paid', NULL),
('INV-2026-0013', 13, 7, DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 4 DAY), 2115.00, 211.50, 105.75, 0.00, 2432.25, 1200.00, 1232.25, 'partially_paid', NULL),
('INV-2026-0014', 14, 10, DATE_SUB(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY), 4470.00, 447.00, 223.50, 200.00, 4940.50, 3500.00, 1440.50, 'partially_paid', NULL),
('INV-2026-0015', 15, 11, DATE_ADD(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), 540.00, 54.00, 27.00, 0.00, 621.00, 200.00, 421.00, 'partially_paid', NULL),
('INV-2026-0016', 16, 2, DATE_ADD(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 7 DAY), 1725.00, 172.50, 86.25, 0.00, 1983.75, 0.00, 1983.75, 'unpaid', NULL),
('INV-2026-0017', 17, 12, DATE_ADD(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 9 DAY), 2300.00, 230.00, 115.00, 0.00, 2645.00, 800.00, 1845.00, 'partially_paid', NULL);

-- Audit Logs
INSERT INTO `audit_logs` (`user_id`, `action`, `entity_type`, `entity_id`, `details`, `ip_address`) VALUES
(1, 'SYSTEM_SEED', 'system', 'init', JSON_OBJECT('message', 'Initial hotel database seeded'), '127.0.0.1'),
(1, 'UPDATE_SETTINGS', 'hotel_settings', '1', JSON_OBJECT('hotel_name', 'Aurelia Grand Hotel'), '127.0.0.1'),
(2, 'CHECK_IN', 'reservation', '12', JSON_OBJECT('booking_code', 'BK-2026-0012', 'room', '201'), '127.0.0.1'),
(3, 'RECORD_PAYMENT', 'payment', '15', JSON_OBJECT('receipt_number', 'RCP-2026-0015', 'amount', 800.00), '127.0.0.1');
