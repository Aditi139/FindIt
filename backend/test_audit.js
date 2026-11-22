const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const BASE_URL = 'http://localhost:3000/api';
const dbPath = path.resolve(__dirname, '../database/findit.db');

const results = [];

function recordTest(id, name, pass, expected, actual, notes = '') {
    results.push({
        id,
        name,
        status: pass ? 'PASS' : 'FAIL',
        expected,
        actual,
        notes
    });
}

async function runAudit() {
    console.log('--- Starting FindIt Functionality & Security Audit ---');

    const db = new sqlite3.Database(dbPath);
    const dbGet = (sql, params = []) => new Promise((res, rej) => db.get(sql, params, (err, row) => err ? rej(err) : res(row)));
    const dbAll = (sql, params = []) => new Promise((res, rej) => db.all(sql, params, (err, rows) => err ? rej(err) : res(rows)));

    try {
        // -------------------------------------------------------------
        // Test 1: Register a new student account
        // -------------------------------------------------------------
        const uniqueEmail = `audit_student_${Date.now()}@campus.edu`;
        const studentPassword = 'SecureStudentPass123!';
        const regRes = await fetch(`${BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'Audit Test Student',
                email: uniqueEmail,
                password: studentPassword,
                phone: '+91 91234 56789'
            })
        });
        const regData = await regRes.json();
        const test1Pass = regRes.status === 201 && regData.success === true && regData.token && regData.user.role === 'student';
        recordTest(1, 'Register a new student account', test1Pass, 'Status 201, token issued, role=student', `Status ${regRes.status}, role=${regData.user?.role}`);

        const newStudentToken = regData.token;
        const newStudentId = regData.user?.id;

        // -------------------------------------------------------------
        // Test 2: Log in and log out successfully
        // -------------------------------------------------------------
        const loginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: uniqueEmail,
                password: studentPassword
            })
        });
        const loginData = await loginRes.json();
        const test2Pass = loginRes.status === 200 && loginData.success === true && loginData.token;
        recordTest(2, 'Log in successfully with student credentials', test2Pass, 'Status 200, JWT token returned', `Status ${loginRes.status}, token present=${!!loginData.token}`);

        // -------------------------------------------------------------
        // Test 3: Submit a Lost Item report
        // -------------------------------------------------------------
        const lostItemRes = await fetch(`${BASE_URL}/items`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${newStudentToken}`
            },
            body: JSON.stringify({
                title: 'Audit Lost Sony Headphones',
                type: 'lost',
                category: 'Electronics',
                color: 'Black',
                location: 'Reading Hall 3',
                date_lost_or_found: '2026-10-31',
                description: 'Black Sony WH-1000XM4 noise cancelling headphones in black zipper case.'
            })
        });
        const lostItemData = await lostItemRes.json();
        const test3Pass = lostItemRes.status === 201 && lostItemData.success === true && lostItemData.itemId;
        recordTest(3, 'Submit a Lost Item report', test3Pass, 'Status 201, itemId returned', `Status ${lostItemRes.status}, itemId=${lostItemData.itemId}`);
        const lostItemId = lostItemData.itemId;

        // -------------------------------------------------------------
        // Test 4: Submit a Found Item report
        // -------------------------------------------------------------
        // Create second student to report found item so claimant is distinct
        const finderEmail = `audit_finder_${Date.now()}@campus.edu`;
        const finderReg = await (await fetch(`${BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'Audit Finder Student',
                email: finderEmail,
                password: 'Password123!',
                phone: '+91 99999 88888'
            })
        })).json();
        const finderToken = finderReg.token;

        const foundItemRes = await fetch(`${BASE_URL}/items`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${finderToken}`
            },
            body: JSON.stringify({
                title: 'Found Sony Wireless Headphones',
                type: 'found',
                category: 'Electronics',
                color: 'Black',
                location: 'Reading Hall 3',
                date_lost_or_found: '2026-10-31',
                description: 'Found black wireless Sony headphones near table corner in Reading Hall.'
            })
        });
        const foundItemData = await foundItemRes.json();
        const test4Pass = foundItemRes.status === 201 && foundItemData.success === true && foundItemData.itemId;
        recordTest(4, 'Submit a Found Item report', test4Pass, 'Status 201, itemId returned', `Status ${foundItemRes.status}, itemId=${foundItemData.itemId}`);
        const foundItemId = foundItemData.itemId;

        // -------------------------------------------------------------
        // Test 5: Verify both reports are saved in SQLite database
        // -------------------------------------------------------------
        const sqliteLost = await dbGet('SELECT * FROM items WHERE id = ?', [lostItemId]);
        const sqliteFound = await dbGet('SELECT * FROM items WHERE id = ?', [foundItemId]);
        const test5Pass = sqliteLost && sqliteLost.title === 'Audit Lost Sony Headphones' &&
                          sqliteFound && sqliteFound.title === 'Found Sony Wireless Headphones';
        recordTest(5, 'Verify both reports in SQLite database', test5Pass, 'Both items present with correct fields in items table', `Lost found in DB=${!!sqliteLost}, Found found in DB=${!!sqliteFound}`);

        // -------------------------------------------------------------
        // Test 6: Browse and search items
        // -------------------------------------------------------------
        const searchRes = await fetch(`${BASE_URL}/items?search=Headphones&category=Electronics`);
        const searchData = await searchRes.json();
        const test6Pass = searchRes.status === 200 && searchData.success && searchData.items.some(i => i.id === lostItemId || i.id === foundItemId);
        recordTest(6, 'Browse and search items by keyword and category', test6Pass, 'Status 200 and returns matched items', `Items found count=${searchData.items?.length}`);

        // -------------------------------------------------------------
        // Test 7: Verify smart matching returns correct score breakdown
        // -------------------------------------------------------------
        const matchRes = await fetch(`${BASE_URL}/items/${lostItemId}/matches`);
        const matchData = await matchRes.json();
        const candidateFound = matchData.matches?.find(m => m.item.id === foundItemId);
        const b = candidateFound?.breakdown;
        // Expected: Category exact match (30), Color match (25), Location match (25), Description match (>0)
        const scoreCorrect = candidateFound && candidateFound.score >= 80 &&
                             b.categoryScore === 30 && b.colorScore === 25 && b.locationScore === 25 &&
                             candidateFound.disclaimer.includes('does not establish ownership');
        recordTest(7, 'Verify smart matching 100-pt formula & disclaimer', scoreCorrect, 'Score breakdown: Cat=30, Color=25, Loc=25, Desc>0 with disclaimer', `Total score=${candidateFound?.score}, Cat=${b?.categoryScore}, Color=${b?.colorScore}, Loc=${b?.locationScore}, Desc=${b?.descriptionScore}`);

        // -------------------------------------------------------------
        // Test 8: Submit a claim for a FOUND item
        // -------------------------------------------------------------
        const claimRes = await fetch(`${BASE_URL}/claims`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${newStudentToken}`
            },
            body: JSON.stringify({
                item_id: foundItemId,
                proof_description: 'Serial number on headband ends in 4921; small scratch on right ear cup.',
                contact_info: '+91 91234 56789'
            })
        });
        const claimData = await claimRes.json();
        const test8Pass = claimRes.status === 201 && claimData.success === true && claimData.claimId;
        recordTest(8, 'Submit a claim for a FOUND item', test8Pass, 'Status 201, claimId returned, pending status', `Status ${claimRes.status}, claimId=${claimData.claimId}`);
        const claimId = claimData.claimId;

        // Also verify item status transitioned to pending_claim
        const itemPending = await dbGet('SELECT status FROM items WHERE id = ?', [foundItemId]);
        const test8bPass = itemPending && itemPending.status === 'pending_claim';
        recordTest('8b', 'Item status transitions to pending_claim upon claim filing', test8bPass, 'status == "pending_claim"', `actual status="${itemPending?.status}"`);

        // -------------------------------------------------------------
        // Test 9: Log in as admin and approve the claim
        // -------------------------------------------------------------
        const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'admin@campus.edu',
                password: 'admin123'
            })
        });
        const adminLoginData = await adminLoginRes.json();
        const adminToken = adminLoginData.token;

        const approveRes = await fetch(`${BASE_URL}/admin/claims/${claimId}/verify`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                action: 'approve',
                admin_notes: 'Physical verification passed. Serial number matched campus registration.'
            })
        });
        const approveData = await approveRes.json();
        const test9Pass = approveRes.status === 200 && approveData.success === true;
        recordTest(9, 'Admin logs in and approves claim', test9Pass, 'Status 200, claim approved', `Status ${approveRes.status}, msg="${approveData.message}"`);

        // -------------------------------------------------------------
        // Test 10: Verify item status changes to "returned" after approval
        // -------------------------------------------------------------
        const approvedItemInDb = await dbGet('SELECT status FROM items WHERE id = ?', [foundItemId]);
        const approvedClaimInDb = await dbGet('SELECT claim_status, admin_notes FROM claims WHERE id = ?', [claimId]);
        const test10Pass = approvedItemInDb && approvedItemInDb.status === 'returned' &&
                           approvedClaimInDb && approvedClaimInDb.claim_status === 'approved';
        recordTest(10, 'Verify item status transitions to "returned" after approval', test10Pass, 'item.status == "returned", claim.claim_status == "approved"', `item.status="${approvedItemInDb?.status}", claim.status="${approvedClaimInDb?.claim_status}"`);

        // -------------------------------------------------------------
        // Test 11: Verify homepage statistics update using actual database records
        // -------------------------------------------------------------
        const statsRes = await fetch(`${BASE_URL}/items/stats/summary`);
        const statsData = await statsRes.json();

        const dbActualStats = await dbGet(`
            SELECT
                SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS totalLost,
                SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS totalFound,
                SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS totalReturned
            FROM items
        `);

        const test11Pass = statsRes.status === 200 &&
                           statsData.stats.totalLost === dbActualStats.totalLost &&
                           statsData.stats.totalFound === dbActualStats.totalFound &&
                           statsData.stats.totalReturned === dbActualStats.totalReturned;
        recordTest(11, 'Verify homepage stats match actual database counts', test11Pass, `API stats match DB exactly (Lost:${dbActualStats.totalLost}, Found:${dbActualStats.totalFound}, Returned:${dbActualStats.totalReturned})`, `API returns Lost:${statsData.stats?.totalLost}, Found:${statsData.stats?.totalFound}, Returned:${statsData.stats?.totalReturned}`);

        // -------------------------------------------------------------
        // Test 12: Security & Edge Case Validations
        // -------------------------------------------------------------
        // 12a: Password Hashing Verification in SQLite
        const dbUser = await dbGet('SELECT password FROM users WHERE email = ?', [uniqueEmail]);
        const isHashed = dbUser && dbUser.password.startsWith('$2a$') && dbUser.password !== studentPassword;
        recordTest('12a', 'Passwords hashed with bcrypt in SQLite (never plain text)', isHashed, 'Starts with $2a$ and not plain text', `Password in DB=${dbUser?.password.substring(0, 15)}...`);

        // 12b: Student cannot access admin endpoints
        const studentAccessAdmin = await fetch(`${BASE_URL}/admin/claims`, {
            headers: { 'Authorization': `Bearer ${newStudentToken}` }
        });
        const test12bPass = studentAccessAdmin.status === 403;
        recordTest('12b', 'Student accounts restricted from accessing admin endpoint (403 Forbidden)', test12bPass, 'HTTP 403 Forbidden', `HTTP ${studentAccessAdmin.status}`);

        // 12c: Student cannot verify/approve claims
        const studentVerifyClaim = await fetch(`${BASE_URL}/admin/claims/${claimId}/verify`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${newStudentToken}`
            },
            body: JSON.stringify({ action: 'approve' })
        });
        const test12cPass = studentVerifyClaim.status === 403;
        recordTest('12c', 'Student cannot approve claims', test12cPass, 'HTTP 403 Forbidden', `HTTP ${studentVerifyClaim.status}`);

        // 12d: Student cannot claim an item they reported
        const selfClaimRes = await fetch(`${BASE_URL}/claims`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${newStudentToken}`
            },
            body: JSON.stringify({
                item_id: lostItemId, // newStudent reported lostItemId
                proof_description: 'I am claiming my own reported item',
                contact_info: '123'
            })
        });
        const test12dPass = selfClaimRes.status === 400;
        recordTest('12d', 'Student cannot submit a claim on an item they reported', test12dPass, 'HTTP 400 Bad Request', `HTTP ${selfClaimRes.status}`);

        // 12e: Invalid login credentials test
        const badLoginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'admin@campus.edu',
                password: 'wrong_password_xyz'
            })
        });
        const test12ePass = badLoginRes.status === 401;
        recordTest('12e', 'Incorrect password rejected with HTTP 401', test12ePass, 'HTTP 401 Unauthorized', `HTTP ${badLoginRes.status}`);

        // 12f: Unauthenticated request to protected item creation
        const noAuthRes = await fetch(`${BASE_URL}/items`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Unauth Item' })
        });
        const test12fPass = noAuthRes.status === 401;
        recordTest('12f', 'Unauthenticated request to /api/items rejected with HTTP 401', test12fPass, 'HTTP 401 Unauthorized', `HTTP ${noAuthRes.status}`);

    } catch (err) {
        console.error('Audit execution error:', err);
        recordTest('FATAL', 'Audit Suite Execution', false, 'Clean run without unhandled errors', err.message);
    } finally {
        db.close();
    }

    console.log('\n=== AUDIT RESULTS SUMMARY ===');
    console.table(results.map(r => ({
        ID: r.id,
        Test: r.name,
        Status: r.status,
        Expected: r.expected,
        Actual: r.actual
    })));

    const allPassed = results.every(r => r.status === 'PASS');
    console.log(`\nOverall Result: ${allPassed ? 'ALL TESTS PASSED ✅' : 'FAILURES DETECTED ❌'}`);
    process.exit(allPassed ? 0 : 1);
}

runAudit();
