// FindIt - Item Details, Exact Smart Matching & Student Claims Logic

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const itemId = urlParams.get('id');

    if (document.getElementById('itemDetailsContainer')) {
        if (!itemId) {
            window.location.href = 'index.html';
            return;
        }
        loadItemDetails(itemId);
        loadItemMatches(itemId);
        setupClaimModal(itemId);
    }

    if (document.getElementById('myClaimsContainer')) {
        loadMyClaims();
    }
});

const DETAIL_CATEGORY_SVGS = {
    'Electronics': '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    'ID Cards': '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><line x1="15" y1="8" x2="17" y2="8"/><line x1="15" y1="12" x2="17" y2="12"/><line x1="7" y1="16" x2="17" y2="16"/></svg>',
    'Bags': '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    'Books': '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    'Keys': '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>',
    'Accessories': '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><polyline points="12 9 12 12 13.5 13.5"/><path d="M16.51 17.35l-.35 3.83a2 2 0 0 1-2 1.82H9.83a2 2 0 0 1-2-1.82l-.35-3.83m.01-10.7l.35-3.83A2 2 0 0 1 9.83 1h4.35a2 2 0 0 1 2 1.82l.35 3.83"/></svg>',
    'Others': '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'
};

// 1. Load Item Details on item-details.html
async function loadItemDetails(itemId) {
    const container = document.getElementById('itemDetailsContainer');
    try {
        const res = await API.get(`/items/${itemId}`);
        const item = res.item;

        const isLost = item.type === 'lost';
        const typeBadge = isLost
            ? '<span class="badge badge-lost badge-inline">LOST ITEM</span>'
            : '<span class="badge badge-found badge-inline">FOUND ITEM</span>';

        const statusLabels = {
            'open': 'Open for Inquiries',
            'pending_claim': 'Verification in Progress',
            'claimed': 'Claimed',
            'returned': 'Returned to Owner'
        };

        const safeTitle = API.escapeHtml(item.title);
        const safeCategory = API.escapeHtml(item.category);
        const safeBrandModel = API.escapeHtml(item.brand_model || 'Not specified');
        const safeColor = API.escapeHtml(item.color);
        const safeLocation = API.escapeHtml(item.location);
        const safeDate = API.escapeHtml(item.date_lost_or_found);
        const safeDesc = API.escapeHtml(item.description || 'No additional description provided.');
        const safeReporter = API.escapeHtml(item.reporter_name || 'Campus Member');
        const iconSvg = DETAIL_CATEGORY_SVGS[item.category] || DETAIL_CATEGORY_SVGS['Others'];

        const mediaHtml = item.image_url
            ? `<img src="${API.escapeHtml(item.image_url)}" alt="${safeTitle}" class="detail-photo" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
               <div class="detail-photo-placeholder" style="display:none;">${iconSvg}</div>`
            : `<div class="detail-photo-placeholder">${iconSvg}</div>`;

        const user = API.getUser();
        let claimButtonHtml = '';

        if (item.status === 'returned') {
            claimButtonHtml = `<div class="alert alert-success">This item has been verified and returned to its rightful owner.</div>`;
        } else if (item.status === 'claimed' || item.has_approved_claim) {
            claimButtonHtml = `<div class="alert alert-info">A claim for this item has already been approved. No new claims can be submitted.</div>`;
        } else if (user && user.id === item.user_id) {
            claimButtonHtml = `<div class="alert alert-info">You reported this item on ${safeDate}. Reporters cannot claim their own items.</div>`;
        } else if (item.type === 'found') {
            claimButtonHtml = `
                <button id="openClaimBtn" type="button" class="btn btn-primary btn-block">
                    Submit Ownership Claim
                </button>
            `;
        } else {
            claimButtonHtml = `<div class="alert alert-info">This is a Lost Item report. If you found this item, please <a href="report-found.html">report a Found Item</a> so matching can connect the owner.</div>`;
        }

        container.innerHTML = `
            <div class="detail-card">
                <div class="detail-card-header">
                    <div>
                        <div class="detail-badges">
                            ${typeBadge}
                            <span class="badge badge-status badge-inline ${API.escapeHtml(item.status)}">${API.escapeHtml(statusLabels[item.status] || item.status)}</span>
                        </div>
                        <h1>${safeTitle}</h1>
                    </div>
                    <a href="index.html" class="btn btn-secondary btn-sm">&larr; Back to Directory</a>
                </div>

                <div class="detail-card-body">
                    <div class="detail-media-col">${mediaHtml}</div>
                    <div class="detail-info-col">
                        <div>
                            <h3 class="detail-section-label">Item Specifications</h3>
                            <div class="spec-grid">
                                <div class="spec-item">
                                    <span>Category</span>
                                    <strong>${safeCategory}</strong>
                                </div>
                                <div class="spec-item">
                                    <span>Brand / Model</span>
                                    <strong>${safeBrandModel}</strong>
                                </div>
                                <div class="spec-item">
                                    <span>Primary Colour</span>
                                    <strong>${safeColor}</strong>
                                </div>
                                <div class="spec-item">
                                    <span>Campus Location</span>
                                    <strong>${safeLocation}</strong>
                                </div>
                                <div class="spec-item">
                                    <span>Date Reported</span>
                                    <strong>${safeDate}</strong>
                                </div>
                                <div class="spec-item">
                                    <span>Reported By</span>
                                    <strong>${safeReporter}</strong>
                                </div>
                            </div>

                            <h3 class="detail-section-label">Item Description</h3>
                            <p class="detail-description">${safeDesc}</p>
                        </div>

                        <div class="detail-action-area">
                            ${claimButtonHtml}
                        </div>
                    </div>
                </div>
            </div>
        `;

        const openClaimBtn = document.getElementById('openClaimBtn');
        if (openClaimBtn) {
            openClaimBtn.addEventListener('click', () => {
                const currentUser = API.getUser();
                if (!currentUser) {
                    window.location.href = 'login.html';
                    return;
                }
                const modal = document.getElementById('claimModal');
                if (modal) modal.classList.add('active');
            });
        }
    } catch (err) {
        console.error('Error loading item:', err);
        container.innerHTML = `<div class="alert alert-danger">Error loading item details: ${API.escapeHtml(err.message)}</div>`;
    }
}

// 2. Load Exact 100/100 Smart Matches on item-details.html
async function loadItemMatches(itemId) {
    const matchesContainer = document.getElementById('smartMatchesContainer');
    if (!matchesContainer) return;

    try {
        const res = await API.get(`/items/${itemId}/matches`);
        const baseItem = res.baseItem;
        const rawMatches = res.matches || [];
        const seenMatchIds = new Set();
        const matches = rawMatches.filter((m) => {
            if (!m || !m.item || !m.item.id) return false;
            if (baseItem && m.item.type === baseItem.type) return false;
            if (m.score !== 100) return false;
            if (seenMatchIds.has(m.item.id)) return false;
            seenMatchIds.add(m.item.id);
            return true;
        });

        if (matches.length === 0) {
            matchesContainer.innerHTML = `
                <div class="empty-state-box">
                    <div class="empty-state-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <h3>No exact match found yet. We will notify you when a matching found item is reported.</h3>
                    <p>Only verified 100/100 matches across opposite report types (Lost vs Found) are displayed.</p>
                </div>
            `;
            return;
        }

        const matchCardsHtml = matches.map((m) => {
            const item = m.item;
            const b = m.breakdown;
            const badgeClass = item.type === 'lost' ? 'badge-lost' : 'badge-found';

            return `
                <article class="match-card">
                    <div>
                        <div class="match-card-top">
                            <span class="badge ${badgeClass} badge-inline">
                                ${API.escapeHtml(item.type.toUpperCase())} MATCH
                            </span>
                            <span class="match-score-badge">
                                Exact Match: ${m.score}/100
                            </span>
                        </div>

                        <h3 class="match-card-title">${API.escapeHtml(item.title)}</h3>
                        <div class="match-card-meta">
                            <span>${API.escapeHtml(item.location)}</span> &bull;
                            <span>${API.escapeHtml(item.color)}</span> &bull;
                            <span>${API.escapeHtml(item.date_lost_or_found)}</span>
                        </div>

                        <div class="match-breakdown-box">
                            <div class="match-breakdown-title">100-Point Rule Breakdown</div>
                            <div class="match-breakdown-grid">
                                <div>Category: <strong>${b.categoryScore}/30</strong></div>
                                <div>Colour: <strong>${b.colorScore}/25</strong></div>
                                <div>Location: <strong>${b.locationScore}/25</strong></div>
                                <div>Title &amp; Desc: <strong>${b.descriptionScore}/20</strong></div>
                            </div>
                        </div>

                        <div class="score-bar-container">
                            <div class="score-bar-fill" style="width: ${m.score}%;"></div>
                        </div>
                    </div>

                    <div class="match-card-footer">
                        <span class="reporter-meta">Reported by ${API.escapeHtml((item.reporter_name || 'Student').split(' ')[0])}</span>
                        <a href="item-details.html?id=${item.id}" class="btn btn-secondary btn-sm">Inspect Match &rarr;</a>
                    </div>
                </article>
            `;
        }).join('');

        matchesContainer.innerHTML = `
            <div class="alert alert-warning">
                <strong>Ownership Notice:</strong> Match scores are rule-based suggestions only and do not establish ownership. Claims require manual verification by the campus administrator.
            </div>
            <div class="matches-grid">
                ${matchCardsHtml}
            </div>
        `;
    } catch (err) {
        console.error('Error loading matches:', err);
        matchesContainer.innerHTML = `<div class="alert alert-danger">Unable to compute exact matches right now.</div>`;
    }
}

// 3. Setup Claim Modal Submit & Close Listeners
function setupClaimModal(itemId) {
    const modal = document.getElementById('claimModal');
    const closeBtn = document.getElementById('closeModalBtn');
    const cancelBtn = document.getElementById('cancelClaimBtn');
    const form = document.getElementById('claimForm');
    const alertBox = document.getElementById('claimModalAlert');
    const submitBtn = document.getElementById('submitClaimBtn');

    const closeModal = () => {
        if (modal) modal.classList.remove('active');
        if (alertBox) alertBox.style.display = 'none';
    };

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (alertBox) alertBox.style.display = 'none';

            const proof_description = document.getElementById('proofDescription').value.trim();
            const contact_info = document.getElementById('claimantContact').value.trim();

            if (!proof_description || !contact_info) {
                if (alertBox) {
                    alertBox.className = 'alert alert-danger';
                    alertBox.textContent = 'Please provide both ownership proof and contact details.';
                    alertBox.style.display = 'block';
                }
                return;
            }

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Submitting...';
                }
                const res = await API.post('/claims', {
                    item_id: parseInt(itemId, 10),
                    proof_description,
                    contact_info
                });

                if (alertBox) {
                    alertBox.className = 'alert alert-success';
                    alertBox.textContent = res.message || 'Claim submitted successfully!';
                    alertBox.style.display = 'block';
                }

                setTimeout(() => {
                    closeModal();
                    window.location.reload();
                }, 1200);
            } catch (err) {
                if (alertBox) {
                    alertBox.className = 'alert alert-danger';
                    alertBox.textContent = err.message || 'Failed to submit claim.';
                    alertBox.style.display = 'block';
                }
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Submit for Admin Review';
                }
            }
        });
    }
}

// 4. Load Student's Claims on my-claims.html (Card Layout + Additional Proof Submission)
async function loadMyClaims() {
    const container = document.getElementById('myClaimsContainer');
    const pageAlert = document.getElementById('myClaimsAlert');
    if (!container) return;

    const showPageAlert = (type, message) => {
        if (!pageAlert) return;
        pageAlert.className = `alert alert-${type}`;
        pageAlert.textContent = message;
        pageAlert.style.display = 'block';
    };

    const user = API.getUser();
    if (!user) {
        container.innerHTML = `
            <div class="alert alert-warning">
                Please <a href="login.html">log in</a> to view your submitted claim requests.
            </div>
        `;
        return;
    }

    try {
        const res = await API.get('/claims/my');
        const claims = res.claims || [];

        if (claims.length === 0) {
            container.innerHTML = `
                <div class="empty-state-box">
                    <div class="empty-state-icon">
                        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                    </div>
                    <h3>You haven’t submitted any claim requests yet</h3>
                    <p>When you locate your misplaced belonging in the Found Items directory, submit an ownership claim from its detail page.</p>
                    <a href="index.html" class="btn btn-primary btn-sm">Explore Found Items</a>
                </div>
            `;
            return;
        }

        const statusMeta = {
            'pending': {
                label: 'Pending Admin Review',
                badgeClass: 'claim-badge-pending',
                cardClass: 'claim-card-pending'
            },
            'additional_proof_requested': {
                label: 'Additional Proof Requested',
                badgeClass: 'claim-badge-proof',
                cardClass: 'claim-card-proof'
            },
            'approved': {
                label: 'Approved & Verified',
                badgeClass: 'claim-badge-approved',
                cardClass: 'claim-card-approved'
            },
            'rejected': {
                label: 'Rejected',
                badgeClass: 'claim-badge-rejected',
                cardClass: 'claim-card-rejected'
            }
        };

        const cardsHtml = claims.map((c) => {
            const meta = statusMeta[c.claim_status] || {
                label: c.claim_status,
                badgeClass: 'claim-badge-pending',
                cardClass: ''
            };

            const needsProof = c.claim_status === 'additional_proof_requested';
            const adminNotesHtml = c.admin_notes
                ? `<div class="claim-admin-msg ${needsProof ? 'is-action-needed' : ''}">
                       <div class="claim-admin-msg-title">
                           ${needsProof ? 'Administrator Request for Additional Proof' : 'Administrator Verification Note'}
                       </div>
                       <p>${API.escapeHtml(c.admin_notes)}</p>
                   </div>`
                : `<div class="claim-admin-msg is-waiting">
                       <div class="claim-admin-msg-title">Administrator Notes</div>
                       <p>Your proof is queued for manual verification by campus administration.</p>
                   </div>`;

            const additionalProofFormHtml = needsProof
                ? `<form class="additional-proof-form" data-claim-id="${c.id}">
                       <label for="additionalProofInput-${c.id}">Submit Additional Proof <span class="req">*</span></label>
                       <textarea id="additionalProofInput-${c.id}" class="form-control" rows="3" placeholder="Provide the requested serial number, receipt details, unique markings, or additional verification proof..." required></textarea>
                       <div class="additional-proof-actions">
                           <span class="field-hint">Submitting returns your claim to Pending Review.</span>
                           <button type="submit" class="btn btn-amber btn-sm">Submit Additional Proof</button>
                       </div>
                   </form>`
                : '';

            return `
                <article class="claim-card ${meta.cardClass}">
                    <div class="claim-card-header">
                        <div>
                            <div class="claim-card-id">Claim #${c.id} &bull; Submitted ${API.escapeHtml(API.formatDate(c.created_at))}</div>
                            <h3>${API.escapeHtml(c.item_title)}</h3>
                            <div class="claim-card-item-meta">
                                <span>${API.escapeHtml(c.item_category)}</span> &bull;
                                <span>${API.escapeHtml(c.item_color || '')}</span> &bull;
                                <span>${API.escapeHtml(c.item_location)}</span>
                            </div>
                        </div>
                        <div class="claim-card-header-right">
                            <span class="claim-status-badge ${meta.badgeClass}">${API.escapeHtml(meta.label)}</span>
                            <a href="item-details.html?id=${c.item_id}" class="btn btn-secondary btn-sm">View Item</a>
                        </div>
                    </div>

                    <div class="claim-card-body">
                        <div class="claim-proof-block">
                            <div class="claim-section-label">Your Submitted Ownership Proof</div>
                            <pre class="claim-proof-text">${API.escapeHtml(c.proof_description)}</pre>
                        </div>

                        ${adminNotesHtml}
                        ${additionalProofFormHtml}
                    </div>
                </article>
            `;
        }).join('');

        container.innerHTML = `<div class="my-claims-grid">${cardsHtml}</div>`;

        // Attach submit listeners for additional proof forms
        container.querySelectorAll('.additional-proof-form').forEach((form) => {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (pageAlert) pageAlert.style.display = 'none';

                const claimId = form.getAttribute('data-claim-id');
                const textarea = form.querySelector('textarea');
                const btn = form.querySelector('button[type="submit"]');
                const additional_proof = textarea ? textarea.value.trim() : '';

                if (!additional_proof) {
                    showPageAlert('danger', 'Please enter additional ownership proof details before submitting.');
                    return;
                }

                try {
                    if (btn) {
                        btn.disabled = true;
                        btn.textContent = 'Submitting...';
                    }
                    const submitRes = await API.put(`/claims/${claimId}/additional-proof`, { additional_proof });
                    showPageAlert('success', submitRes.message || 'Additional proof submitted successfully.');
                    await loadMyClaims();
                } catch (err) {
                    showPageAlert('danger', err.message || 'Failed to submit additional proof.');
                    if (btn) {
                        btn.disabled = false;
                        btn.textContent = 'Submit Additional Proof';
                    }
                }
            });
        });
    } catch (err) {
        console.error('Error fetching claims:', err);
        container.innerHTML = `<div class="alert alert-danger">Failed to load claims: ${API.escapeHtml(err.message)}</div>`;
    }
}
