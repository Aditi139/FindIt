// FindIt - Admin Verification Portal (Side-by-Side Comparison, Proof Requests & Atomic Approval)

let currentClaimsCache = [];
let currentAdminItemsCache = [];
let pendingConfirmAction = null;

document.addEventListener('DOMContentLoaded', () => {
    const user = API.getUser();
    if (!user || user.role !== 'admin') {
        window.location.href = 'login.html';
        return;
    }

    setupAdminTabs();
    setupConfirmModal();
    setupAdminFilters();
    setupAdminItemFilters();
    loadAdminStats();
    loadAdminClaims();
});

function showAdminAlert(type, message) {
    const alertEl = document.getElementById('adminAlert');
    if (!alertEl) return;
    alertEl.className = `alert alert-${type}`;
    alertEl.textContent = message;
    alertEl.style.display = 'block';
    alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideAdminAlert() {
    const alertEl = document.getElementById('adminAlert');
    if (alertEl) alertEl.style.display = 'none';
}

// 0. Setup Tab Navigation between Claims Queue and Items Registry
function setupAdminTabs() {
    const tabClaimsBtn = document.getElementById('tabClaimsBtn');
    const tabItemsBtn = document.getElementById('tabItemsBtn');
    const claimsSection = document.getElementById('adminClaimsSection');
    const itemsSection = document.getElementById('adminItemsSection');

    if (!tabClaimsBtn || !tabItemsBtn || !claimsSection || !itemsSection) return;

    tabClaimsBtn.addEventListener('click', () => {
        tabClaimsBtn.classList.add('active');
        tabClaimsBtn.setAttribute('aria-selected', 'true');
        tabItemsBtn.classList.remove('active');
        tabItemsBtn.setAttribute('aria-selected', 'false');

        claimsSection.style.display = 'block';
        itemsSection.style.display = 'none';
        hideAdminAlert();
    });

    tabItemsBtn.addEventListener('click', () => {
        tabItemsBtn.classList.add('active');
        tabItemsBtn.setAttribute('aria-selected', 'true');
        tabClaimsBtn.classList.remove('active');
        tabClaimsBtn.setAttribute('aria-selected', 'false');

        itemsSection.style.display = 'block';
        claimsSection.style.display = 'none';
        hideAdminAlert();

        loadAdminItems();
    });
}

// 1. Fetch and Display Admin Metrics
async function loadAdminStats() {
    try {
        const res = await API.get('/admin/stats');
        if (!res.success) return;

        const { users, items, claims } = res;
        const totalUsersEl = document.getElementById('statTotalUsers');
        const totalItemsEl = document.getElementById('statTotalItems');
        const pendingClaimsEl = document.getElementById('statPendingClaims');
        const returnedItemsEl = document.getElementById('statReturnedItems');
        const tabBadgeClaimsEl = document.getElementById('tabBadgeClaims');
        const tabBadgeItemsEl = document.getElementById('tabBadgeItems');

        if (totalUsersEl) totalUsersEl.textContent = users.totalUsers || 0;
        if (totalItemsEl) totalItemsEl.textContent = items.totalItems || 0;
        if (pendingClaimsEl) pendingClaimsEl.textContent = claims.pendingClaims || 0;
        if (returnedItemsEl) returnedItemsEl.textContent = items.totalReturned || 0;

        if (tabBadgeClaimsEl) tabBadgeClaimsEl.textContent = claims.pendingClaims || 0;
        if (tabBadgeItemsEl) tabBadgeItemsEl.textContent = items.totalItems || 0;
    } catch (err) {
        console.error('Error fetching admin stats:', err);
    }
}

// 2. Load Claims for Manual Verification
async function loadAdminClaims() {
    const listEl = document.getElementById('adminClaimsList');
    const countEl = document.getElementById('claimsQueueCount');
    const filterStatus = document.getElementById('claimFilterStatus')?.value ?? 'active';
    if (!listEl) return;

    listEl.innerHTML = '<div class="loading-box">Loading claims for verification...</div>';

    try {
        const url = filterStatus ? `/admin/claims?status=${encodeURIComponent(filterStatus)}` : '/admin/claims';
        const res = await API.get(url);
        const claims = res.claims || [];
        currentClaimsCache = claims;

        if (countEl) {
            countEl.textContent = `${claims.length} claim${claims.length === 1 ? '' : 's'}`;
        }

        if (claims.length === 0) {
            listEl.innerHTML = `
                <div class="empty-state-box">
                    <div class="empty-state-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    </div>
                    <h3>No claims in this queue</h3>
                    <p>Switch the status filter above to inspect approved, rejected, or all claims.</p>
                </div>
            `;
            return;
        }

        listEl.innerHTML = claims.map((claim) => renderAdminClaimCard(claim)).join('');
        attachClaimCardListeners();
    } catch (err) {
        console.error('Error loading claims:', err);
        listEl.innerHTML = `<div class="alert alert-danger">Error loading claims: ${API.escapeHtml(err.message)}</div>`;
    }
}

// 3. Render One Side of the Comparison Card (Lost Item or Found Item)
function renderCompareColumn(sideType, itemData, sourceNote) {
    const isLost = sideType === 'lost';
    const headerTitle = isLost ? 'Lost Item Report' : 'Found Item Report';
    const badgeClass = isLost ? 'badge-lost' : 'badge-found';

    if (!itemData) {
        return `
            <div class="compare-col compare-col-empty">
                <div class="compare-col-header">
                    <span class="badge ${badgeClass} badge-inline">${headerTitle.toUpperCase()}</span>
                    <span class="compare-source-tag">Not Filed</span>
                </div>
                <div class="compare-empty-body">
                    <p>No separate ${isLost ? 'Lost' : 'Found'} item report was filed by this claimant.</p>
                    <small>Compare the ${isLost ? 'Found' : 'Lost'} item details against the student’s submitted ownership proof below.</small>
                </div>
            </div>
        `;
    }

    const photoHtml = itemData.image_url
        ? `<a href="${API.escapeHtml(itemData.image_url)}" target="_blank" rel="noopener noreferrer" class="compare-photo-link">
               <img src="${API.escapeHtml(itemData.image_url)}" alt="${API.escapeHtml(itemData.title)}" class="compare-photo">
           </a>`
        : `<div class="compare-no-photo">No photograph uploaded</div>`;

    return `
        <div class="compare-col ${isLost ? 'compare-col-lost' : 'compare-col-found'}">
            <div class="compare-col-header">
                <span class="badge ${badgeClass} badge-inline">${headerTitle.toUpperCase()}</span>
                <span class="compare-source-tag">${API.escapeHtml(sourceNote || itemData.source_label || '')}</span>
            </div>

            <div class="compare-fields">
                <div class="compare-field compare-field-full">
                    <span class="compare-label">Item Title</span>
                    <strong class="compare-value">${API.escapeHtml(itemData.title)}</strong>
                </div>
                <div class="compare-field">
                    <span class="compare-label">Category</span>
                    <span class="compare-value">${API.escapeHtml(itemData.category)}</span>
                </div>
                <div class="compare-field">
                    <span class="compare-label">Brand / Model</span>
                    <span class="compare-value">${API.escapeHtml(itemData.brand_model || 'Not specified')}</span>
                </div>
                <div class="compare-field">
                    <span class="compare-label">Colour</span>
                    <span class="compare-value">${API.escapeHtml(itemData.color)}</span>
                </div>
                <div class="compare-field">
                    <span class="compare-label">Location</span>
                    <span class="compare-value">${API.escapeHtml(itemData.location)}</span>
                </div>
                <div class="compare-field">
                    <span class="compare-label">Date Reported</span>
                    <span class="compare-value">${API.escapeHtml(itemData.date_lost_or_found)}</span>
                </div>
                <div class="compare-field">
                    <span class="compare-label">Report Status</span>
                    <span class="compare-value">${API.escapeHtml(itemData.status || 'open')}</span>
                </div>
                <div class="compare-field compare-field-full">
                    <span class="compare-label">Full Item Description</span>
                    <p class="compare-desc">${API.escapeHtml(itemData.description || 'No description provided.')}</p>
                </div>
                <div class="compare-field compare-field-full">
                    <span class="compare-label">Uploaded Photograph</span>
                    ${photoHtml}
                </div>
            </div>
        </div>
    `;
}

// 4. Render Full Admin Claim Card
function renderAdminClaimCard(c) {
    const statusMap = {
        'pending': { label: 'Pending Review', cls: 'claim-badge-pending' },
        'additional_proof_requested': { label: 'Additional Proof Requested', cls: 'claim-badge-proof' },
        'approved': { label: 'Approved', cls: 'claim-badge-approved' },
        'rejected': { label: 'Rejected', cls: 'claim-badge-rejected' }
    };
    const st = statusMap[c.claim_status] || { label: c.claim_status, cls: 'claim-badge-pending' };
    const isActive = c.claim_status === 'pending' || c.claim_status === 'additional_proof_requested';

    const comp = c.comparison || {};
    const lostSide = comp.lostItem || null;
    const foundSide = comp.foundItem || null;
    const oppositeOptions = comp.claimantOppositeOptions || [];

    const switcherHtml = oppositeOptions.length > 1
        ? `<div class="compare-switcher">
               <label for="compareSelect-${c.claim_id}">Compare against claimant’s report:</label>
               <select id="compareSelect-${c.claim_id}" class="form-control compare-item-select" data-claim-id="${c.claim_id}">
                   ${oppositeOptions.map((opt, idx) => `
                       <option value="${opt.id}" ${idx === 0 ? 'selected' : ''}>
                           #${opt.id} ${API.escapeHtml(opt.title)} (${API.escapeHtml(opt.location)} &bull; Score ${opt.matchScore}/100)
                       </option>
                   `).join('')}
               </select>
           </div>`
        : '';

    const matchScorePill = comp.matchScore !== null && comp.matchScore !== undefined
        ? `<span class="compare-score-pill ${comp.isExactMatch ? 'is-exact' : ''}">
               System Reference Score: ${comp.matchScore}/100 (Advisory Only)
           </span>`
        : '';

    const compareInnerHtml = `
        <div class="compare-toolbar">
            <div class="compare-title-wrap">
                <h4>Compare Item Details</h4>
                ${matchScorePill}
            </div>
            ${switcherHtml}
        </div>
        <div class="compare-grid" id="compareGrid-${c.claim_id}">
            ${renderCompareColumn('lost', lostSide, comp.claimedSide === 'lost' ? 'Claimed Record' : lostSide?.source_label)}
            ${renderCompareColumn('found', foundSide, comp.claimedSide === 'found' ? 'Claimed Record' : foundSide?.source_label)}
        </div>
    `;

    const compareSectionHtml = isActive
        ? `<section class="admin-compare-section">${compareInnerHtml}</section>`
        : `<details class="admin-compare-details">
               <summary>Compare Item Details (Lost vs Found)</summary>
               <div class="admin-compare-section">${compareInnerHtml}</div>
           </details>`;

    const contactDisplay = c.claimant_phone && c.claimant_phone !== c.contact_info
        ? `${c.contact_info} (Account: ${c.claimant_phone})`
        : c.contact_info;

    const verificationSectionHtml = isActive
        ? `<section class="admin-verification-section">
               <div class="verification-header">
                   <h4>Ownership Verification</h4>
                   <span class="verification-hint">Manual verification required &mdash; matching scores never auto-approve claims.</span>
               </div>
               <div class="form-group">
                   <label for="adminNotes-${c.claim_id}">Admin Notes <span class="opt">(Required when requesting additional proof)</span></label>
                   <textarea id="adminNotes-${c.claim_id}" class="form-control admin-notes-input" rows="3" placeholder="Record verification observations, serial/invoice check results, or specify what additional proof is requested from the student...">${API.escapeHtml(c.admin_notes || '')}</textarea>
               </div>
               <div class="verification-actions">
                   <button type="button" class="btn btn-teal verify-action-btn" data-claim-id="${c.claim_id}" data-action="approve">
                       Approve Claim
                   </button>
                   <button type="button" class="btn btn-amber verify-action-btn" data-claim-id="${c.claim_id}" data-action="request_proof">
                       Request Additional Proof
                   </button>
                   <button type="button" class="btn btn-danger-outline verify-action-btn" data-claim-id="${c.claim_id}" data-action="reject">
                       Reject Claim
                   </button>
               </div>
           </section>`
        : `<section class="admin-verification-section is-resolved">
               <div class="verification-header">
                   <h4>Ownership Verification Summary</h4>
                   <span class="claim-status-badge ${st.cls}">${API.escapeHtml(st.label)}</span>
               </div>
               <div class="resolved-notes">
                   <strong>Saved Admin Notes:</strong>
                   <p>${API.escapeHtml(c.admin_notes || 'No notes recorded.')}</p>
               </div>
           </section>`;

    return `
        <article class="admin-claim-card" data-claim-id="${c.claim_id}">
            <div class="admin-claim-header">
                <div>
                    <div class="admin-claim-kicker">
                        <strong>Claim #${c.claim_id}</strong> &bull;
                        Submitted ${API.escapeHtml(API.formatDate(c.claim_date))} &bull;
                        Target Item Status: <strong>${API.escapeHtml(c.item_status)}</strong>
                    </div>
                    <h3>${API.escapeHtml(c.item_title)}</h3>
                </div>
                <div class="admin-claim-header-right">
                    <span class="claim-status-badge ${st.cls}">${API.escapeHtml(st.label)}</span>
                    <a href="item-details.html?id=${c.item_id}" class="btn btn-secondary btn-sm">Open Item Page</a>
                </div>
            </div>

            ${compareSectionHtml}

            <section class="admin-claimant-section">
                <h4>Claimant Information &amp; Submitted Proof</h4>
                <div class="claimant-info-grid">
                    <div class="claimant-info-item">
                        <span>Student Name</span>
                        <strong>${API.escapeHtml(c.claimant_name)}</strong>
                    </div>
                    <div class="claimant-info-item">
                        <span>Campus Email</span>
                        <strong>${API.escapeHtml(c.claimant_email)}</strong>
                    </div>
                    <div class="claimant-info-item">
                        <span>Contact Information</span>
                        <strong>${API.escapeHtml(contactDisplay)}</strong>
                    </div>
                </div>
                <div class="claimant-proof-box">
                    <div class="compare-label">Ownership Proof Submitted by Student</div>
                    <pre class="claim-proof-text">${API.escapeHtml(c.proof_description)}</pre>
                </div>
            </section>

            ${verificationSectionHtml}
        </article>
    `;
}

// 5. Attach Switcher & Verification Button Listeners
function attachClaimCardListeners() {
    document.querySelectorAll('.compare-item-select').forEach((select) => {
        select.addEventListener('change', (e) => {
            const claimId = Number(select.getAttribute('data-claim-id'));
            const selectedOppId = Number(e.target.value);
            const claim = currentClaimsCache.find((c) => c.claim_id === claimId);
            if (!claim || !claim.comparison) return;

            const chosen = (claim.comparison.claimantOppositeOptions || []).find((opt) => opt.id === selectedOppId);
            const grid = document.getElementById(`compareGrid-${claimId}`);
            if (!chosen || !grid) return;

            const claimedItem = claim.comparison.claimedSide === 'lost' ? claim.comparison.lostItem : claim.comparison.foundItem;
            const lostSide = claim.comparison.claimedSide === 'lost' ? claimedItem : chosen;
            const foundSide = claim.comparison.claimedSide === 'found' ? claimedItem : chosen;

            grid.innerHTML = `
                ${renderCompareColumn('lost', lostSide, claim.comparison.claimedSide === 'lost' ? 'Claimed Record' : 'Claimant Report')}
                ${renderCompareColumn('found', foundSide, claim.comparison.claimedSide === 'found' ? 'Claimed Record' : 'Claimant Report')}
            `;
        });
    });

    document.querySelectorAll('.verify-action-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            hideAdminAlert();
            const claimId = Number(btn.getAttribute('data-claim-id'));
            const action = btn.getAttribute('data-action');
            const notesEl = document.getElementById(`adminNotes-${claimId}`);
            const adminNotes = notesEl ? notesEl.value.trim() : '';
            const claim = currentClaimsCache.find((c) => c.claim_id === claimId);

            if (action === 'request_proof') {
                if (!adminNotes) {
                    showAdminAlert('danger', 'Please enter Admin Notes explaining what additional proof is needed from the student.');
                    if (notesEl) notesEl.focus();
                    return;
                }
                executeVerificationAction(claimId, 'request_proof', adminNotes, btn);
                return;
            }

            // Approve or Reject requires confirmation modal to prevent accidental clicks
            openConfirmModal(claim, action, adminNotes);
        });
    });
}

// 6. Confirmation Modal Setup
function setupConfirmModal() {
    const modal = document.getElementById('confirmActionModal');
    const closeBtn = document.getElementById('confirmActionCloseBtn');
    const cancelBtn = document.getElementById('confirmActionCancelBtn');
    const submitBtn = document.getElementById('confirmActionSubmitBtn');

    const closeModal = () => {
        if (modal) modal.classList.remove('active');
        pendingConfirmAction = null;
    };

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
    }

    if (submitBtn) {
        submitBtn.addEventListener('click', async () => {
            if (!pendingConfirmAction) return;
            const { claimId, action, adminNotes } = pendingConfirmAction;
            submitBtn.disabled = true;
            const origText = submitBtn.textContent;
            submitBtn.textContent = 'Processing...';
            try {
                await executeVerificationAction(claimId, action, adminNotes);
                closeModal();
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = origText;
            }
        });
    }
}

function openConfirmModal(claim, action, adminNotes) {
    const modal = document.getElementById('confirmActionModal');
    const titleEl = document.getElementById('confirmActionTitle');
    const msgEl = document.getElementById('confirmActionMessage');
    const metaEl = document.getElementById('confirmActionMeta');
    const notesPreviewEl = document.getElementById('confirmActionNotesPreview');
    const submitBtn = document.getElementById('confirmActionSubmitBtn');
    if (!modal || !claim) return;

    const isApprove = action === 'approve';
    const effectiveNotes = adminNotes || (isApprove
        ? 'Verified and approved by campus administrator.'
        : 'Claim rejected by campus administrator after review.');

    pendingConfirmAction = { claimId: claim.claim_id, action, adminNotes: effectiveNotes };

    titleEl.textContent = isApprove ? 'Confirm Claim Approval' : 'Confirm Claim Rejection';
    msgEl.textContent = isApprove
        ? 'Approving this claim will mark the item as RETURNED and automatically reject any other pending claims for this item.'
        : 'Rejecting this claim will record your notes and reopen the item if no other pending claims remain.';

    metaEl.innerHTML = `
        <div><strong>Claim:</strong> #${claim.claim_id}</div>
        <div><strong>Item:</strong> ${API.escapeHtml(claim.item_title)}</div>
        <div><strong>Claimant:</strong> ${API.escapeHtml(claim.claimant_name)} (${API.escapeHtml(claim.claimant_email)})</div>
    `;
    notesPreviewEl.textContent = effectiveNotes;

    submitBtn.className = isApprove ? 'btn btn-teal' : 'btn btn-danger';
    submitBtn.textContent = isApprove ? 'Confirm Approval' : 'Confirm Rejection';

    modal.classList.add('active');
}

async function executeVerificationAction(claimId, action, adminNotes, triggerBtn = null) {
    if (triggerBtn) triggerBtn.disabled = true;
    try {
        const res = await API.put(`/admin/claims/${claimId}/verify`, {
            action,
            admin_notes: adminNotes
        });

        showAdminAlert('success', res.message || 'Verification action completed.');
        await Promise.all([loadAdminStats(), loadAdminClaims()]);
    } catch (err) {
        showAdminAlert('danger', err.message || 'Action failed.');
    } finally {
        if (triggerBtn) triggerBtn.disabled = false;
    }
}

// 7. Setup Filter Dropdown Listener for Claims
function setupAdminFilters() {
    const filterSelect = document.getElementById('claimFilterStatus');
    if (filterSelect) {
        filterSelect.addEventListener('change', () => {
            hideAdminAlert();
            loadAdminClaims();
        });
    }
}

// 8. Load Reported Items for Admin Management
async function loadAdminItems() {
    const listEl = document.getElementById('adminItemsList');
    const countEl = document.getElementById('adminItemsCount');
    if (!listEl) return;

    listEl.innerHTML = '<div class="loading-box">Loading reported items...</div>';

    const search = document.getElementById('adminItemSearch')?.value?.trim() || '';
    const type = document.getElementById('adminItemType')?.value || '';
    const status = document.getElementById('adminItemStatus')?.value || '';
    const category = document.getElementById('adminItemCategory')?.value || '';

    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (type) params.append('type', type);
    if (status) params.append('status', status);
    if (category) params.append('category', category);

    try {
        const queryStr = params.toString() ? `?${params.toString()}` : '';
        const res = await API.get(`/admin/items${queryStr}`);
        const items = res.items || [];
        currentAdminItemsCache = items;

        if (countEl) {
            countEl.textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
        }

        if (items.length === 0) {
            listEl.innerHTML = `
                <div class="empty-state-box">
                    <div class="empty-state-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <h3>No items found matching the filter criteria</h3>
                    <p>Try clearing your search term or selecting "All" in the filters above.</p>
                </div>
            `;
            return;
        }

        listEl.innerHTML = items.map((item) => renderAdminItemCard(item)).join('');
        attachAdminItemListeners();
    } catch (err) {
        console.error('Error loading admin items:', err);
        listEl.innerHTML = `<div class="alert alert-danger">Error loading items: ${API.escapeHtml(err.message)}</div>`;
    }
}

// 9. Render Admin Item Card HTML
function renderAdminItemCard(item) {
    const isLost = item.type === 'lost';
    const badgeTypeClass = isLost ? 'badge-lost' : 'badge-found';
    const cardClass = isLost ? 'is-lost' : 'is-found';

    const statusOptions = ['open', 'pending_claim', 'claimed', 'returned'];
    const statusLabels = {
        'open': 'Open',
        'pending_claim': 'Pending Claim',
        'claimed': 'Claimed',
        'returned': 'Returned'
    };

    const thumbHtml = item.image_url
        ? `<a href="${API.escapeHtml(item.image_url)}" target="_blank" rel="noopener noreferrer">
               <img src="${API.escapeHtml(item.image_url)}" alt="${API.escapeHtml(item.title)}" class="admin-item-thumb">
           </a>`
        : `<div class="admin-item-thumb-placeholder">
               <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
           </div>`;

    const claimsBadge = item.total_claims_count > 0
        ? `<span class="badge badge-inline" style="background:#E2E8F0; color:#1E293B;">${item.total_claims_count} claim${item.total_claims_count === 1 ? '' : 's'} (${item.pending_claims_count} active)</span>`
        : `<span class="badge badge-inline" style="background:#F1F5F9; color:#64748B;">No claims</span>`;

    return `
        <article class="admin-item-card ${cardClass}" data-item-id="${item.id}">
            <div>${thumbHtml}</div>
            <div class="admin-item-content">
                <div class="admin-item-topline">
                    <span class="badge ${badgeTypeClass} badge-inline">${item.type.toUpperCase()} #${item.id}</span>
                    <span class="badge badge-status badge-inline ${API.escapeHtml(item.status)}">${API.escapeHtml(statusLabels[item.status] || item.status)}</span>
                    ${claimsBadge}
                </div>
                <h3 class="admin-item-title">${API.escapeHtml(item.title)}</h3>
                <div class="admin-item-details-row">
                    <span><strong>Category:</strong> ${API.escapeHtml(item.category)}</span>
                    <span><strong>Brand/Model:</strong> ${API.escapeHtml(item.brand_model || 'N/A')}</span>
                    <span><strong>Colour:</strong> ${API.escapeHtml(item.color)}</span>
                    <span><strong>Location:</strong> ${API.escapeHtml(item.location)}</span>
                    <span><strong>Date:</strong> ${API.escapeHtml(item.date_lost_or_found)}</span>
                </div>
                <div class="admin-item-reporter-info">
                    <strong>Reported by:</strong> ${API.escapeHtml(item.reporter_name)} &bull; ${API.escapeHtml(item.reporter_email)}${item.reporter_phone ? ` &bull; ${API.escapeHtml(item.reporter_phone)}` : ''}
                </div>
            </div>
            <div class="admin-item-actions">
                <div class="admin-status-control-group">
                    <label for="statusSelect-${item.id}" class="sr-only">Change Status for item #${item.id}</label>
                    <select id="statusSelect-${item.id}" class="form-control form-control-sm admin-item-status-select" data-item-id="${item.id}">
                        ${statusOptions.map((st) => `
                            <option value="${st}" ${st === item.status ? 'selected' : ''}>
                                ${statusLabels[st]}
                            </option>
                        `).join('')}
                    </select>
                    <button type="button" class="btn btn-primary btn-sm admin-update-status-btn" data-item-id="${item.id}">
                        Save
                    </button>
                </div>
                <a href="item-details.html?id=${item.id}" class="btn btn-secondary btn-sm" target="_blank" rel="noopener noreferrer">
                    Inspect &amp; Matches &rarr;
                </a>
            </div>
        </article>
    `;
}

// 10. Attach Listeners for Admin Item Status Updates
function attachAdminItemListeners() {
    document.querySelectorAll('.admin-update-status-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const itemId = btn.getAttribute('data-item-id');
            const select = document.getElementById(`statusSelect-${itemId}`);
            if (!select) return;

            const newStatus = select.value;
            btn.disabled = true;
            btn.textContent = 'Saving...';
            hideAdminAlert();

            try {
                const res = await API.put(`/admin/items/${itemId}/status`, { status: newStatus });
                showAdminAlert('success', res.message || `Item #${itemId} status updated to ${newStatus}.`);
                await Promise.all([loadAdminStats(), loadAdminItems(), loadAdminClaims()]);
            } catch (err) {
                showAdminAlert('danger', err.message || 'Failed to update item status.');
            } finally {
                btn.disabled = false;
                btn.textContent = 'Save';
            }
        });
    });
}

// 11. Setup Filter Listeners for Reported Items
function setupAdminItemFilters() {
    const searchInput = document.getElementById('adminItemSearch');
    const typeSelect = document.getElementById('adminItemType');
    const statusSelect = document.getElementById('adminItemStatus');
    const categorySelect = document.getElementById('adminItemCategory');
    const resetBtn = document.getElementById('adminItemResetBtn');

    if (searchInput) {
        let debounceTimer;
        searchInput.addEventListener('input', () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(loadAdminItems, 280);
        });
    }

    if (typeSelect) typeSelect.addEventListener('change', loadAdminItems);
    if (statusSelect) statusSelect.addEventListener('change', loadAdminItems);
    if (categorySelect) categorySelect.addEventListener('change', loadAdminItems);

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            if (typeSelect) typeSelect.value = '';
            if (statusSelect) statusSelect.value = '';
            if (categorySelect) categorySelect.value = '';
            loadAdminItems();
        });
    }
}
