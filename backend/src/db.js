const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Path to SQLite database file
const dbPath = process.env.FINDIT_DB_PATH
    ? path.resolve(process.env.FINDIT_DB_PATH)
    : path.resolve(__dirname, '../../database/findit.db');
const schemaPath = path.resolve(__dirname, '../../database/schema.sql');
const seedPath = path.resolve(__dirname, '../../database/seed.sql');

// Initialize database connection
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('[-] Error connecting to SQLite database:', err.message);
    } else {
        console.log('[+] Connected to SQLite database at:', dbPath);
        initDatabase();
    }
});

// Run Schema and Seed files automatically on startup
function initDatabase() {
    db.serialize(() => {
        // Enable Foreign Key support and busy timeout in SQLite
        db.run('PRAGMA foreign_keys = ON;');
        db.run('PRAGMA busy_timeout = 5000;');

        // Check and execute schema
        if (fs.existsSync(schemaPath)) {
            const schemaSql = fs.readFileSync(schemaPath, 'utf8');
            db.exec(schemaSql, (err) => {
                if (err) {
                    console.error('[-] Error applying schema.sql:', err.message);
                } else {
                    console.log('[+] Database tables verified (users, items, claims).');
                    checkAndSeed();
                }
            });
        }
    });
}

// Automatically seed default admin and sample items if database is empty
function checkAndSeed() {
    db.get('SELECT COUNT(*) AS count FROM users', (err, row) => {
        if (err) {
            console.error('[-] Error checking users count:', err.message);
            return;
        }

        if (row && row.count === 0) {
            console.log('[*] Database is empty. Seeding initial campus data...');
            if (fs.existsSync(seedPath)) {
                const seedSql = fs.readFileSync(seedPath, 'utf8');
                db.exec(seedSql, (seedErr) => {
                    if (seedErr) {
                        console.error('[-] Error applying seed.sql:', seedErr.message);
                    } else {
                        console.log('[+] Default campus accounts and sample items seeded successfully!');
                    }
                });
            }
        } else {
            console.log(`[+] Database ready. Found ${row.count} existing user(s).`);
        }
    });
}

// Promise-based query helpers for clean async/await in controllers
const query = {
    // Run an INSERT, UPDATE, or DELETE query
    run: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            db.run(sql, params, function (err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, changes: this.changes });
            });
        });
    },

    // Get a single row
    get: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    },

    // Get all matching rows
    all: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }
};

let txQueue = Promise.resolve();

/**
 * Executes an async callback inside a serialized SQLite IMMEDIATE transaction.
 * Guarantees atomic commit/rollback so partial updates cannot occur.
 */
function withTransaction(fn) {
    const runTx = async () => {
        await query.run('BEGIN IMMEDIATE TRANSACTION');
        try {
            const result = await fn(query);
            await query.run('COMMIT');
            return result;
        } catch (err) {
            try {
                await query.run('ROLLBACK');
            } catch (rollbackErr) {
                console.error('[-] Transaction rollback error:', rollbackErr.message);
            }
            throw err;
        }
    };

    const next = txQueue.then(runTx, runTx);
    txQueue = next.catch(() => {});
    return next;
}

module.exports = { db, query, withTransaction };
