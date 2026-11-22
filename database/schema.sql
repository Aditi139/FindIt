-- FindIt: Smart Campus Lost and Found Management System
-- SQLite Database Schema (3 Normalized Tables)

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'student', -- 'student' or 'admin'
    phone TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. ITEMS TABLE
CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,          -- 'lost' or 'found'
    title TEXT NOT NULL,
    category TEXT NOT NULL,      -- Electronics, ID Cards, Bags, Books, Keys, Accessories, Others
    color TEXT NOT NULL,         -- Black, Blue, Silver, White, Red, Grey, etc.
    location TEXT NOT NULL,      -- Central Library, Canteen, Block A, Block B, Sports Complex, etc.
    description TEXT,
    image_url TEXT DEFAULT '',   -- Optional path or empty string
    date_lost_or_found DATE NOT NULL,
    status TEXT DEFAULT 'open',  -- 'open', 'pending_claim', 'claimed', 'returned'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. CLAIMS TABLE
CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    claimant_id INTEGER NOT NULL,
    proof_description TEXT NOT NULL, -- Answers to proof questions (unique marks, contents, serial, etc.)
    contact_info TEXT NOT NULL,
    claim_status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    admin_notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    FOREIGN KEY (claimant_id) REFERENCES users(id) ON DELETE CASCADE
);
