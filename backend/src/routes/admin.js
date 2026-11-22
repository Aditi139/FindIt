const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware');
const { calculateMatchScore, findExactMatches, extractBrandModel } = require('../matcher');

class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

// Apply Admin Protection to all admin routes
router.use(authenticateToken, requireAdmin);

// 1. Get All Claims for Manual Admin Verification (with side-by-side Lost vs Found comparison)
router.get('/claims', async (req, res) => {
    try {
        const { status } = req.query;

        let sql = `
            SELECT
                c.id AS claim_id,
                c.proof_description,
                c.contact_info,
                c.claim_status,
                c.admin_notes,
                c.created_at AS claim_date,
                u.id AS claimant_id,
                u.name AS claimant_name,
                u.email AS claimant_email,
                u.phone AS claimant_phone,
                i.id AS item_id,
                i.user_id AS item_reporter_id,
                i.title AS item_title,
                i.type AS item_type,
                i.category AS item_category,
                i.color AS item_color,
                i.location AS item_location,
                i.description AS item_description,
                i.date_lost_or_found AS item_date,
                i.status AS item_status,
                i.image_url AS item_image_url,
                rep.name AS item_reporter_name,
                rep.email AS item_reporter_email
            FROM claims c
            JOIN users u ON c.claimant_id = u.id
            JOIN items i ON c.item_id = i.id
            JOIN users rep ON i.user_id = rep.id
        `;
        const params = [];

        if (status && status.trim()) {
            const st = status.trim().toLowerCase();
            if (st === 'active') {
                sql += ` WHERE c.claim_status IN ('pending', 'additional_proof_requested')`;
            } else {
                sql += ' WHERE c.claim_status = ?';
                params.push(st);
            }
        }

        sql += ' ORDER BY c.created_at DESC, c.id DESC';

        const claims = await query.all(sql, params);
        const allItems = await query.all(
            `SELECT i.*, u.name AS reporter_name, u.email AS reporter_email
             FROM items i
             JOIN users u ON i.user_id = u.id
             ORDER BY i.created_at DESC, i.id DESC`
        );

        const formatItemForComparison = (itemObj, sourceLabel) => {
            if (!itemObj) return null;
            return {
                id: itemObj.id,
                user_id: itemObj.user_id,
                type: itemObj.type,
                title: itemObj.title,
                category: itemObj.category,
                brand_model: extractBrandModel(itemObj),
                color: itemObj.color,
                location: itemObj.location,
                date_lost_or_found: itemObj.date_lost_or_found,
                description: itemObj.description || '',
                image_url: itemObj.image_url || '',
                status: itemObj.status,
                reporter_name: itemObj.reporter_name || '',
                reporter_email: itemObj.reporter_email || '',
                source_label: sourceLabel
            };
        };

        const enrichedClaims = claims.map((c) => {
            const claimedRaw = {
                id: c.item_id,
                user_id: c.item_reporter_id,
                type: c.item_type,
                title: c.item_title,
                category: c.item_category,
                color: c.item_color,
                location: c.item_location,
                date_lost_or_found: c.item_date,
                description: c.item_description,
                image_url: c.item_image_url,
                status: c.item_status,
                reporter_name: c.item_reporter_name,
                reporter_email: c.item_reporter_email
            };

            const claimedSide = String(c.item_type || '').toLowerCase();
            const oppositeType = claimedSide === 'lost' ? 'found' : 'lost';

            // 1. Check opposite-type items submitted by this claimant
            const claimantOppositeScored = allItems
                .filter((it) => it.user_id === c.claimant_id && String(it.type || '').toLowerCase() === oppositeType)
                .map((it) => ({
                    item: it,
                    match: calculateMatchScore(claimedRaw, it)
                }))
                .sort((a, b) => b.match.totalScore - a.match.totalScore);

            let comparisonOpposite = null;
            let comparisonSource = 'none';
            let matchResult = null;

            if (claimantOppositeScored.length > 0) {
                comparisonOpposite = claimantOppositeScored[0].item;
                matchResult = claimantOppositeScored[0].match;
                comparisonSource = 'claimant_report';
            } else {
                // 2. Fallback: check if any exact 100/100 match exists in the system for reference
                const exactCandidates = findExactMatches(
                    claimedRaw,
                    allItems.filter((it) => String(it.type || '').toLowerCase() === oppositeType && it.id !== claimedRaw.id)
                );
                if (exactCandidates.length > 0) {
                    comparisonOpposite = exactCandidates[0].item;
                    matchResult = calculateMatchScore(claimedRaw, comparisonOpposite);
                    comparisonSource = 'system_exact_match';
                }
            }

            const claimedFormatted = formatItemForComparison(claimedRaw, 'Claimed Item');
            const oppositeFormatted = formatItemForComparison(
                comparisonOpposite,
                comparisonSource === 'claimant_report'
                    ? 'Claimant Report'
                    : comparisonSource === 'system_exact_match'
                        ? 'System Exact Match'
                        : ''
            );

            const lostItem = claimedSide === 'lost' ? claimedFormatted : oppositeFormatted;
            const foundItem = claimedSide === 'found' ? claimedFormatted : oppositeFormatted;

            return {
                ...c,
                item_brand_model: claimedFormatted.brand_model,
                is_pending: c.claim_status === 'pending' || c.claim_status === 'additional_proof_requested',
                comparison: {
                    claimedSide,
                    comparisonSource,
                    lostItem,
                    foundItem,
                    matchScore: matchResult ? matchResult.totalScore : null,
                    isExactMatch: matchResult ? matchResult.isExactMatch : false,
                    matchBreakdown: matchResult ? matchResult.breakdown : null,
                    claimantOppositeOptions: claimantOppositeScored.map((entry) => ({
                        ...formatItemForComparison(entry.item, 'Claimant Report'),
                        matchScore: entry.match.totalScore,
                        isExactMatch: entry.match.isExactMatch
                    }))
                }
            };
        });

        return res.json({ success: true, count: enrichedClaims.length, claims: enrichedClaims });
    } catch (err) {
        console.error('Error fetching admin claims:', err);
        return res.status(500).json({ success: false, message: 'Failed to retrieve claims for review.' });
    }
});

// 2. Admin Manual Verification (Approve, Reject, or Request Additional Proof)
router.put('/claims/:id/verify', async (req, res) => {
    try {
        const claimId = req.params.id;
        const { action, admin_notes } = req.body;
        const rawAction = typeof action === 'string' ? action.trim().toLowerCase() : '';
        const normalizedAction = rawAction === 'request_additional_proof' ? 'request_proof' : rawAction;

        if (!['approve', 'reject', 'request_proof'].includes(normalizedAction)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid action. Must be "approve", "reject", or "request_proof".'
            });
        }

        const notes = typeof admin_notes === 'string' ? admin_notes.trim() : '';

        if (normalizedAction === 'request_proof' && !notes) {
            return res.status(400).json({
                success: false,
                message: 'Please enter Admin Notes explaining what additional proof is requested from the student.'
            });
        }

        const result = await withTransaction(async (tx) => {
            const claim = await tx.get('SELECT * FROM claims WHERE id = ?', [claimId]);
            if (!claim) {
                throw new HttpError(404, 'Claim request not found.');
            }

            const item = await tx.get('SELECT * FROM items WHERE id = ?', [claim.item_id]);
            if (!item) {
                throw new HttpError(404, 'Associated item not found.');
            }

            if (!['pending', 'additional_proof_requested'].includes(claim.claim_status)) {
                throw new HttpError(409, `This claim has already been ${claim.claim_status} and cannot be modified.`);
            }

            if (normalizedAction === 'approve') {
                if (item.status === 'returned' || item.status === 'claimed') {
                    throw new HttpError(409, 'This item has already been returned or claimed.');
                }

                const existingApproved = await tx.get(
                    `SELECT id FROM claims WHERE item_id = ? AND claim_status = 'approved' LIMIT 1`,
                    [claim.item_id]
                );
                if (existingApproved) {
                    throw new HttpError(409, 'Another claim has already been approved for this item.');
                }

                const savedNotes = notes || 'Verified and approved by campus administrator.';

                // 1. Approve this claim
                const approveResult = await tx.run(
                    `UPDATE claims
                     SET claim_status = 'approved', admin_notes = ?
                     WHERE id = ? AND claim_status IN ('pending', 'additional_proof_requested')`,
                    [savedNotes, claimId]
                );
                if (approveResult.changes !== 1) {
                    throw new HttpError(409, 'Claim could not be approved because its status changed.');
                }

                // 2. Mark item as 'returned' to its verified owner
                const itemUpdateResult = await tx.run(
                    `UPDATE items SET status = 'returned' WHERE id = ?`,
                    [claim.item_id]
                );
                if (itemUpdateResult.changes !== 1) {
                    throw new Error('Failed to update item status to returned.');
                }

                // 3. Automatically reject all other active pending/proof-requested claims for this same item
                const rejectCompetingResult = await tx.run(
                    `UPDATE claims
                     SET claim_status = 'rejected',
                         admin_notes = 'Another claim was verified and approved by admin.'
                     WHERE item_id = ? AND id != ? AND claim_status IN ('pending', 'additional_proof_requested')`,
                    [claim.item_id, claimId]
                );

                return {
                    action: 'approve',
                    claimId: claim.id,
                    itemId: claim.item_id,
                    claimStatus: 'approved',
                    itemStatus: 'returned',
                    adminNotes: savedNotes,
                    rejectedCompetingClaimsCount: rejectCompetingResult.changes
                };
            }

            if (normalizedAction === 'request_proof') {
                if (item.status === 'returned' || item.status === 'claimed') {
                    throw new HttpError(409, 'This item has already been returned or claimed.');
                }

                const existingApproved = await tx.get(
                    `SELECT id FROM claims WHERE item_id = ? AND claim_status = 'approved' LIMIT 1`,
                    [claim.item_id]
                );
                if (existingApproved) {
                    throw new HttpError(409, 'Another claim has already been approved for this item.');
                }

                const reqResult = await tx.run(
                    `UPDATE claims
                     SET claim_status = 'additional_proof_requested', admin_notes = ?
                     WHERE id = ? AND claim_status IN ('pending', 'additional_proof_requested')`,
                    [notes, claimId]
                );
                if (reqResult.changes !== 1) {
                    throw new HttpError(409, 'Could not save proof request because claim status changed.');
                }

                if (item.status === 'open') {
                    await tx.run(`UPDATE items SET status = 'pending_claim' WHERE id = ?`, [claim.item_id]);
                }

                return {
                    action: 'request_proof',
                    claimId: claim.id,
                    itemId: claim.item_id,
                    claimStatus: 'additional_proof_requested',
                    itemStatus: item.status === 'open' ? 'pending_claim' : item.status,
                    adminNotes: notes
                };
            }

            // Reject action
            const savedNotes = notes || 'Claim rejected by campus administrator after review.';

            const rejectResult = await tx.run(
                `UPDATE claims
                 SET claim_status = 'rejected', admin_notes = ?
                 WHERE id = ? AND claim_status IN ('pending', 'additional_proof_requested')`,
                [savedNotes, claimId]
            );
            if (rejectResult.changes !== 1) {
                throw new HttpError(409, 'Claim could not be rejected because its status changed.');
            }

            // Check if any other active pending/proof-requested claims remain for this item
            const remainingPending = await tx.get(
                `SELECT id FROM claims WHERE item_id = ? AND claim_status IN ('pending', 'additional_proof_requested') LIMIT 1`,
                [claim.item_id]
            );

            // If no other pending claims, reset item status back to 'open'
            if (!remainingPending) {
                await tx.run(
                    `UPDATE items SET status = 'open' WHERE id = ? AND status = 'pending_claim'`,
                    [claim.item_id]
                );
            }

            return {
                action: 'reject',
                claimId: claim.id,
                itemId: claim.item_id,
                claimStatus: 'rejected',
                itemStatus: remainingPending ? item.status : (item.status === 'pending_claim' ? 'open' : item.status),
                adminNotes: savedNotes
            };
        });

        if (result.action === 'approve') {
            return res.json({
                success: true,
                message: 'Claim approved! Item has been marked as Returned.',
                claimId: result.claimId,
                itemId: result.itemId,
                claimStatus: result.claimStatus,
                itemStatus: result.itemStatus,
                adminNotes: result.adminNotes,
                rejectedCompetingClaimsCount: result.rejectedCompetingClaimsCount
            });
        }

        if (result.action === 'request_proof') {
            return res.json({
                success: true,
                message: 'Additional proof request saved and sent to the student on My Claims.',
                claimId: result.claimId,
                itemId: result.itemId,
                claimStatus: result.claimStatus,
                itemStatus: result.itemStatus,
                adminNotes: result.adminNotes
            });
        }

        return res.json({
            success: true,
            message: 'Claim rejected. Item status updated accordingly.',
            claimId: result.claimId,
            itemId: result.itemId,
            claimStatus: result.claimStatus,
            itemStatus: result.itemStatus,
            adminNotes: result.adminNotes
        });
    } catch (err) {
        if (err instanceof HttpError) {
            return res.status(err.statusCode).json({ success: false, message: err.message });
        }
        console.error('Error verifying claim:', err);
        return res.status(500).json({ success: false, message: 'Failed to process claim verification.' });
    }
});

// 3. Update Item Status Directly (e.g. Return, Open)
router.put('/items/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        const validStatuses = ['open', 'pending_claim', 'claimed', 'returned'];

        if (!status || !validStatuses.includes(status.toLowerCase())) {
            return res.status(400).json({
                success: false,
                message: `Status must be one of: ${validStatuses.join(', ')}`
            });
        }

        const updateResult = await query.run('UPDATE items SET status = ? WHERE id = ?', [status.toLowerCase(), req.params.id]);
        if (updateResult.changes === 0) {
            return res.status(404).json({ success: false, message: 'Item not found.' });
        }

        return res.json({
            success: true,
            message: `Item status updated to "${status}".`
        });
    } catch (err) {
        console.error('Error updating item status:', err);
        return res.status(500).json({ success: false, message: 'Failed to update item status.' });
    }
});

// 4. Get All Reported Items for Admin Review (with reporter details & claims count)
router.get('/items', async (req, res) => {
    try {
        const { type, status, category, search } = req.query;

        let sql = `
            SELECT
                i.*,
                u.name AS reporter_name,
                u.email AS reporter_email,
                u.phone AS reporter_phone,
                (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id) AS total_claims_count,
                (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id AND c.claim_status IN ('pending', 'additional_proof_requested')) AS pending_claims_count
            FROM items i
            JOIN users u ON i.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (type && (type === 'lost' || type === 'found')) {
            sql += ' AND i.type = ?';
            params.push(type);
        }

        if (status && status.trim()) {
            sql += ' AND i.status = ?';
            params.push(status.trim());
        }

        if (category && category.trim()) {
            sql += ' AND LOWER(i.category) = LOWER(?)';
            params.push(category.trim());
        }

        if (search && search.trim()) {
            const term = `%${search.trim().toLowerCase()}%`;
            sql += ` AND (
                LOWER(i.title) LIKE ? OR
                LOWER(i.location) LIKE ? OR
                LOWER(i.description) LIKE ? OR
                LOWER(i.color) LIKE ? OR
                LOWER(u.name) LIKE ? OR
                LOWER(u.email) LIKE ?
            )`;
            params.push(term, term, term, term, term, term);
        }

        sql += ' ORDER BY i.created_at DESC, i.id DESC';

        const items = await query.all(sql, params);
        const enrichedItems = items.map((it) => ({
            ...it,
            brand_model: extractBrandModel(it)
        }));

        return res.json({ success: true, count: enrichedItems.length, items: enrichedItems });
    } catch (err) {
        console.error('Error fetching admin items:', err);
        return res.status(500).json({ success: false, message: 'Failed to retrieve reported items.' });
    }
});

// 4. Admin Dashboard Metrics
router.get('/stats', async (req, res) => {
    try {
        const userStats = await query.get(`
            SELECT
                COUNT(*) AS totalUsers,
                SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS totalStudents,
                SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS totalAdmins
            FROM users
        `);

        const itemStats = await query.get(`
            SELECT
                COUNT(*) AS totalItems,
                SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS totalLost,
                SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS totalFound,
                SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS totalReturned,
                SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS totalOpen,
                SUM(CASE WHEN status = 'pending_claim' THEN 1 ELSE 0 END) AS totalPendingClaims
            FROM items
        `);

        const claimStats = await query.get(`
            SELECT
                COUNT(*) AS totalClaims,
                SUM(CASE WHEN claim_status IN ('pending', 'additional_proof_requested') THEN 1 ELSE 0 END) AS pendingClaims,
                SUM(CASE WHEN claim_status = 'additional_proof_requested' THEN 1 ELSE 0 END) AS proofRequestedClaims,
                SUM(CASE WHEN claim_status = 'approved' THEN 1 ELSE 0 END) AS approvedClaims,
                SUM(CASE WHEN claim_status = 'rejected' THEN 1 ELSE 0 END) AS rejectedClaims
            FROM claims
        `);

        return res.json({
            success: true,
            users: userStats,
            items: itemStats,
            claims: claimStats
        });
    } catch (err) {
        console.error('Error loading admin stats:', err);
        return res.status(500).json({ success: false, message: 'Failed to retrieve admin stats.' });
    }
});

module.exports = router;
