-- FindIt: Sample Seed Data for Campus Demonstration
-- Default Admin: admin@campus.edu / admin123
-- Default Student: rahul@campus.edu / student123

-- Insert Admin User (password: admin123 hashed with bcrypt)
INSERT OR IGNORE INTO users (id, name, email, password, role, phone)
VALUES (
    1,
    'Campus Administrator',
    'admin@campus.edu',
    '$2a$10$2hF7H8TRrdug4G6vieJqa.WQAtaw//QwvUEQELcGw7GBz6dwmiHbK', -- bcrypt hash of 'admin123'
    'admin',
    '+91 98765 00001'
);

-- Insert Demo Student 1
INSERT OR IGNORE INTO users (id, name, email, password, role, phone)
VALUES (
    2,
    'Rahul Sharma',
    'rahul@campus.edu',
    '$2a$10$2hF7H8TRrdug4G6vieJqa.WQAtaw//QwvUEQELcGw7GBz6dwmiHbK', -- bcrypt hash of 'admin123' (used as default demo pass)
    'student',
    '+91 98765 11112'
);

-- Insert Demo Student 2
INSERT OR IGNORE INTO users (id, name, email, password, role, phone)
VALUES (
    3,
    'Priya Patel',
    'priya@campus.edu',
    '$2a$10$2hF7H8TRrdug4G6vieJqa.WQAtaw//QwvUEQELcGw7GBz6dwmiHbK',
    'student',
    '+91 98765 22223'
);

-- Sample Reported Items (Lost & Found across campus)
-- 1. Lost HP Laptop in Central Library
INSERT OR IGNORE INTO items (id, user_id, type, title, category, color, location, description, image_url, date_lost_or_found, status)
VALUES (
    1,
    2,
    'lost',
    'HP Pavilion 15-inch Laptop',
    'Electronics',
    'Silver',
    'Central Library 2nd Floor',
    'Silver HP laptop with a blue Linux penguin sticker on the lid. Left near table 14.',
    '/assets/items/hp_laptop_lost.jpg',
    '2026-10-28',
    'open'
);

-- 2. Found HP Laptop in Central Library (Will match #1 with high score!)
INSERT OR IGNORE INTO items (id, user_id, type, title, category, color, location, description, image_url, date_lost_or_found, status)
VALUES (
    2,
    3,
    'found',
    'Silver HP Laptop with Sticker',
    'Electronics',
    'Silver',
    'Central Library',
    'Found a silver HP laptop near the quiet study section table on 2nd floor with sticker.',
    '/assets/items/hp_laptop_found.jpg',
    '2026-10-28',
    'open'
);

-- 3. Lost Student ID Card
INSERT OR IGNORE INTO items (id, user_id, type, title, category, color, location, description, image_url, date_lost_or_found, status)
VALUES (
    3,
    2,
    'lost',
    'Campus ID Card - Roll 121045',
    'ID Cards',
    'Blue',
    'Cafeteria / Canteen',
    'Blue lanyard with student ID card for Rahul Sharma, Department of CSE.',
    '/assets/items/student_id_card.jpg',
    '2026-10-29',
    'open'
);

-- 4. Found Blue Bottle in Sports Complex
INSERT OR IGNORE INTO items (id, user_id, type, title, category, color, location, description, image_url, date_lost_or_found, status)
VALUES (
    4,
    3,
    'found',
    'Milton Stainless Steel Water Bottle',
    'Accessories',
    'Blue',
    'Sports Complex Badminton Court',
    'Dark blue 1L insulated water bottle left near bench 3.',
    '/assets/items/water_bottle.jpg',
    '2026-10-30',
    'open'
);

-- 5. Returned Item Example (Scientific Calculator)
INSERT OR IGNORE INTO items (id, user_id, type, title, category, color, location, description, image_url, date_lost_or_found, status)
VALUES (
    5,
    3,
    'found',
    'Casio FX-991EX Calculator',
    'Electronics',
    'Black',
    'Block A Room 302',
    'Black scientific calculator found under desk row 4.',
    '/assets/items/casio_calculator.jpg',
    '2026-10-25',
    'returned'
);
