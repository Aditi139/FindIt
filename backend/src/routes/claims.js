const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../db');
const { authenticateToken } = require('../middleware');

class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

// 1. Submit a New Claim for an Item
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { item_id, proof_description, contact_info } = req.body;
        const trimmedProof = typeof proof_description === 'string' ? proof_description.trim() : '';
        const trimmedContact = typeof contact_info === 'string' ? contact_info.trim() : '';

        if (!item_id || !trimmedProof || !trimmedContact) {
            return res.status(400).json({
                success: false,
                message: 'Item ID, proof description, and contact info are required.'
            });
        }

        const claimId = await withTransaction(async (tx) => {
            // Check if item exists
            const item = await tx.get('SELECT * FROM items WHERE id = ?', [item_id]);
            if (!item) {
                throw new HttpError(404, 'Target item not found.');
            }

            // Cannot claim an item that is already returned
            if (item.status === 'returned') {
                throw new HttpError(400, 'This item has already been marked as returned to its owner.');
            }

            // Cannot claim an item that already has an approved claim (or claimed status)
            const approvedClaim = await tx.get(
                `SELECT id FROM claims WHERE item_id = ? AND claim_status = 'approved' LIMIT 1`,
                [item_id]
            );
            if (approvedClaim || item.status === 'claimed') {
                throw new HttpError(409, 'This item already has an approved claim and no new claims can be submitted.');
            }

            // Prevent user from claiming an item they reported themselves
            if (item.user_id === req.user.id) {
                throw new HttpError(400, 'You cannot submit an ownership claim on an item you reported.');
            }

            // Check for existing active pending claim by this user on this item
            const existingClaim = await tx.get(
                `SELECT id FROM claims WHERE item_id = ? AND claimant_id = ? AND claim_status IN ('pending', 'additional_proof_requested')`,
                [item_id, req.user.id]
            );
            if (existingClaim) {
                throw new HttpError(409, 'You already have an active pending claim for this item.');
            }

            // Insert new claim
            const result = await tx.run(
                `INSERT INTO claims (item_id, claimant_id, proof_description, contact_info, claim_status)
                 VALUES (?, ?, ?, ?, 'pending')`,
                [item_id, req.user.id, trimmedProof, trimmedContact]
            );

            // Update item status to 'pending_claim' if currently open
            if (item.status === 'open') {
                await tx.run(`UPDATE items SET status = 'pending_claim' WHERE id = ?`, [item_id]);
            }

            return result.id;
        });

        return res.status(201).json({
            success: true,
            message: 'Claim submitted successfully! It is now pending admin manual verification.',
            claimId
        });
    } catch (err) {
        if (err instanceof HttpError) {
            return res.status(err.statusCode).json({ success: false, message: err.message });
        }
        console.error('Error submitting claim:', err);
        return res.status(500).json({ success: false, message: 'Failed to submit claim.' });
    }
});

// 2. View Logged-in User's Claim Requests
router.get('/my', authenticateToken, async (req, res) => {
    try {
        const claims = await query.all(
            `SELECT c.*,
                    CASE WHEN c.claim_status IN ('pending', 'additional_proof_requested') THEN 1 ELSE 0 END AS is_pending,
                    i.title AS item_title, i.category AS item_category,
                    i.type AS item_type, i.color AS item_color,
                    i.location AS item_location, i.date_lost_or_found AS item_date,
                    i.description AS item_description,
                    i.image_url AS item_image_url, i.status AS item_status
             FROM claims c
             JOIN items i ON c.item_id = i.id
             WHERE c.claimant_id = ?
             ORDER BY c.created_at DESC, c.id DESC`,
            [req.user.id]
        );

        return res.json({ success: true, count: claims.length, claims });
    } catch (err) {
        console.error('Error fetching user claims:', err);
        return res.status(500).json({ success: false, message: 'Failed to load your claims.' });
    }
});

// 3. Submit Additional Proof for a Claim (Claimant Only, when requested by Admin)
router.put('/:id/additional-proof', authenticateToken, async (req, res) => {
    try {
        const claimId = req.params.id;
        const { additional_proof } = req.body;
        const trimmedProof = typeof additional_proof === 'string' ? additional_proof.trim() : '';

        if (!trimmedProof) {
            return res.status(400).json({
                success: false,
                message: 'Please provide additional ownership proof details before submitting.'
            });
        }

        const updated = await withTransaction(async (tx) => {
            const claim = await tx.get('SELECT * FROM claims WHERE id = ?', [claimId]);
            if (!claim) {
                throw new HttpError(404, 'Claim request not found.');
            }

            if (claim.claimant_id !== req.user.id) {
                throw new HttpError(403, 'Access denied. You can only submit proof for your own claims.');
            }

            const item = await tx.get('SELECT * FROM items WHERE id = ?', [claim.item_id]);
            if (!item) {
                throw new HttpError(404, 'Associated item not found.');
            }

            if (item.status === 'returned' || item.status === 'claimed') {
                throw new HttpError(409, 'This item has already been returned or claimed.');
            }

            if (claim.claim_status !== 'additional_proof_requested') {
                throw new HttpError(
                    409,
                    'Additional proof can only be submitted when requested by an administrator.'
                );
            }

            const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
            const updatedProof = `${claim.proof_description}\n\n[Additional Proof Submitted ${stamp} UTC]:\n${trimmedProof}`;

            const updateRes = await tx.run(
                `UPDATE claims
                 SET proof_description = ?, claim_status = 'pending'
                 WHERE id = ? AND claimant_id = ? AND claim_status = 'additional_proof_requested'`,
                [updatedProof, claim.id, req.user.id]
            );

            if (updateRes.changes !== 1) {
                throw new HttpError(409, 'Claim status changed before proof could be saved.');
            }

            if (item.status === 'open') {
                await tx.run(`UPDATE items SET status = 'pending_claim' WHERE id = ?`, [item.id]);
            }

            return {
                claimId: claim.id,
                claimStatus: 'pending',
                proofDescription: updatedProof
            };
        });

        return res.json({
            success: true,
            message: 'Additional proof submitted! Your claim has returned to the administrator for final verification.',
            ...updated
        });
    } catch (err) {
        if (err instanceof HttpError) {
            return res.status(err.statusCode).json({ success: false, message: err.message });
        }
        console.error('Error submitting additional proof:', err);
        return res.status(500).json({ success: false, message: 'Failed to submit additional proof.' });
    }
});

module.exports = router;
