const express = require('express');
const router = express.Router();
const { query } = require('../db');
const { authenticateToken, upload } = require('../middleware');
const { findExactMatches, extractBrandModel } = require('../matcher');

// Shared helper: query active opposite-type candidates and return deduplicated 100/100 exact matches
async function findOppositeExactMatches(currentItem) {
    if (!currentItem || currentItem.status === 'returned') {
        return [];
    }

    const currentType = String(currentItem.type || '').trim().toLowerCase();
    if (currentType !== 'lost' && currentType !== 'found') {
        return [];
    }

    const oppositeType = currentType === 'lost' ? 'found' : 'lost';
    const candidateItems = await query.all(
        `SELECT i.*, u.name AS reporter_name
         FROM items i
         JOIN users u ON i.user_id = u.id
         WHERE LOWER(i.type) = ? AND i.status != 'returned' AND i.id != ?
         ORDER BY i.created_at DESC, i.id DESC`,
        [oppositeType, currentItem.id]
    );

    return findExactMatches(currentItem, candidateItems);
}

// 1. Dashboard Live Stats Summary (Total Lost, Found, Returned, Active Claims)
router.get('/stats/summary', async (req, res) => {
    try {
        const stats = await query.get(`
            SELECT
                SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS totalLost,
                SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS totalFound,
                SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS totalReturned,
                COUNT(*) AS totalItems
            FROM items
        `);

        const claimsCount = await query.get(`
            SELECT COUNT(*) AS activeClaims FROM claims WHERE claim_status IN ('pending', 'additional_proof_requested')
        `);

        return res.json({
            success: true,
            stats: {
                totalLost: stats.totalLost || 0,
                totalFound: stats.totalFound || 0,
                totalReturned: stats.totalReturned || 0,
                totalItems: stats.totalItems || 0,
                activeClaims: claimsCount.activeClaims || 0
            }
        });
    } catch (err) {
        console.error('Error fetching stats:', err);
        return res.status(500).json({ success: false, message: 'Failed to load summary stats.' });
    }
});

// 2. Browse & Search Items (Filters: type, category, status, search query, color, location)
router.get('/', async (req, res) => {
    try {
        const { type, category, status, search, color, location } = req.query;

        let sql = `
            SELECT i.*, u.name AS reporter_name
            FROM items i
            JOIN users u ON i.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (type && (type === 'lost' || type === 'found')) {
            sql += ' AND i.type = ?';
            params.push(type);
        }

        if (category && category.trim()) {
            sql += ' AND LOWER(i.category) = LOWER(?)';
            params.push(category.trim());
        }

        if (status && status.trim()) {
            sql += ' AND i.status = ?';
            params.push(status.trim());
        }

        if (color && color.trim()) {
            sql += ' AND LOWER(i.color) LIKE ?';
            params.push(`%${color.trim().toLowerCase()}%`);
        }

        if (location && location.trim()) {
            sql += ' AND LOWER(i.location) LIKE ?';
            params.push(`%${location.trim().toLowerCase()}%`);
        }

        if (search && search.trim()) {
            const searchTerm = `%${search.trim().toLowerCase()}%`;
            sql += ` AND (
                LOWER(i.title) LIKE ? OR
                LOWER(i.location) LIKE ? OR
                LOWER(i.description) LIKE ? OR
                LOWER(i.color) LIKE ?
            )`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm);
        }

        sql += ' ORDER BY i.created_at DESC';

        const items = await query.all(sql, params);
        return res.json({ success: true, count: items.length, items });
    } catch (err) {
        console.error('Error querying items:', err);
        return res.status(500).json({ success: false, message: 'Failed to retrieve items.' });
    }
});

// 3. Get Single Item Details
router.get('/:id', async (req, res) => {
    try {
        const item = await query.get(
            `SELECT i.*, u.name AS reporter_name
             FROM items i
             JOIN users u ON i.user_id = u.id
             WHERE i.id = ?`,
            [req.params.id]
        );

        if (!item) {
            return res.status(404).json({ success: false, message: 'Item not found.' });
        }

        const approvedClaim = await query.get(
            `SELECT id FROM claims WHERE item_id = ? AND claim_status = 'approved' LIMIT 1`,
            [item.id]
        );
        item.has_approved_claim = Boolean(approvedClaim);
        item.brand_model = extractBrandModel(item);

        return res.json({ success: true, item });
    } catch (err) {
        console.error('Error fetching item details:', err);
        return res.status(500).json({ success: false, message: 'Failed to load item details.' });
    }
});

// 4. Report New Item (Lost or Found)
// Supports optional image upload via Multer
router.post('/', authenticateToken, upload.single('image'), async (req, res) => {
    try {
        const { title, type, category, color, location, description, date_lost_or_found } = req.body;

        // Validation
        if (!title || !type || !category || !color || !location || !date_lost_or_found) {
            return res.status(400).json({
                success: false,
                message: 'Title, type (lost/found), category, color, location, and date are required.'
            });
        }

        const validTypes = ['lost', 'found'];
        const normalizedType = type.trim().toLowerCase();
        if (!validTypes.includes(normalizedType)) {
            return res.status(400).json({
                success: false,
                message: 'Type must be either "lost" or "found".'
            });
        }

        // Image is optional: if file uploaded, store path, else empty string
        const imageUrl = req.file ? `/uploads/${req.file.filename}` : '';

        const result = await query.run(
            `INSERT INTO items (user_id, type, title, category, color, location, description, image_url, date_lost_or_found, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
            [
                req.user.id,
                normalizedType,
                title.trim(),
                category.trim(),
                color.trim(),
                location.trim(),
                description ? description.trim() : '',
                imageUrl,
                date_lost_or_found
            ]
        );

        const createdItem = await query.get('SELECT * FROM items WHERE id = ?', [result.id]);
        const exactMatches = await findOppositeExactMatches(createdItem);

        return res.status(201).json({
            success: true,
            message: `${normalizedType === 'lost' ? 'Lost' : 'Found'} item reported successfully!`,
            itemId: result.id,
            exactMatchesCount: exactMatches.length,
            matches: exactMatches,
            matchMessage: exactMatches.length === 0
                ? 'No exact match found yet. We will notify you when a matching found item is reported.'
                : `${exactMatches.length} exact 100/100 match(es) found.`
        });
    } catch (err) {
        console.error('Error creating item:', err);
        return res.status(500).json({ success: false, message: 'Failed to report item.' });
    }
});

// 5. Smart Rule-Based Matching for an Item
// Compares a Lost item against active Found items, or vice versa (Exact 100/100 matches only)
router.get('/:id/matches', async (req, res) => {
    try {
        const currentItem = await query.get('SELECT * FROM items WHERE id = ?', [req.params.id]);
        if (!currentItem) {
            return res.status(404).json({ success: false, message: 'Item not found.' });
        }

        const exactMatches = await findOppositeExactMatches(currentItem);

        return res.json({
            success: true,
            baseItem: currentItem,
            potentialMatchesCount: exactMatches.length,
            exactMatchesCount: exactMatches.length,
            matches: exactMatches,
            message: exactMatches.length === 0
                ? 'No exact match found yet. We will notify you when a matching found item is reported.'
                : `${exactMatches.length} exact 100/100 match(es) found.`
        });
    } catch (err) {
        console.error('Error finding matches:', err);
        return res.status(500).json({ success: false, message: 'Failed to compute matches.' });
    }
});

module.exports = router;
