// FindIt - Items Explorer, Live Stats & Filtering Logic

document.addEventListener('DOMContentLoaded', () => {
    loadLiveStats();
    loadItems();
    setupFilters();
});

const CATEGORY_SVGS = {
    'Electronics': '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    'ID Cards': '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><line x1="15" y1="8" x2="17" y2="8"/><line x1="15" y1="12" x2="17" y2="12"/><line x1="7" y1="16" x2="17" y2="16"/></svg>',
    'Bags': '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    'Books': '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    'Keys': '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>',
    'Accessories': '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><polyline points="12 9 12 12 13.5 13.5"/><path d="M16.51 17.35l-.35 3.83a2 2 0 0 1-2 1.82H9.83a2 2 0 0 1-2-1.82l-.35-3.83m.01-10.7l.35-3.83A2 2 0 0 1 9.83 1h4.35a2 2 0 0 1 2 1.82l.35 3.83"/></svg>',
    'Others': '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'
};

// 1. Fetch & Display Live Dashboard Statistics
async function loadLiveStats() {
    try {
        const res = await API.get('/items/stats/summary');
        if (res.success && res.stats) {
            const lostEl = document.getElementById('statTotalLost');
            const foundEl = document.getElementById('statTotalFound');
            const returnedEl = document.getElementById('statTotalReturned');
            const claimsEl = document.getElementById('statActiveClaims');

            if (lostEl) lostEl.textContent = res.stats.totalLost;
            if (foundEl) foundEl.textContent = res.stats.totalFound;
            if (returnedEl) returnedEl.textContent = res.stats.totalReturned;
            if (claimsEl) claimsEl.textContent = res.stats.activeClaims;
        }
    } catch (err) {
        console.error('Failed to load stats:', err);
    }
}

// 2. Fetch & Render Filtered Items Grid
async function loadItems() {
    const grid = document.getElementById('itemsGrid');
    const countDisplay = document.getElementById('resultsCount');
    if (!grid) return;

    grid.innerHTML = '<div class="empty-state-box">Loading reported items...</div>';

    const search = document.getElementById('filterSearch')?.value || '';
    const type = document.getElementById('filterType')?.value || '';
    const category = document.getElementById('filterCategory')?.value || '';
    const status = document.getElementById('filterStatus')?.value || '';

    const params = new URLSearchParams();
    if (search.trim()) params.append('search', search.trim());
    if (type) params.append('type', type);
    if (category) params.append('category', category);
    if (status) params.append('status', status);

    try {
        const res = await API.get(`/items?${params.toString()}`);
        if (!res.success || !res.items || res.items.length === 0) {
            grid.innerHTML = `
                <div class="empty-state-box">
                    <div class="empty-state-icon">
                        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <h3>No items match your search criteria</h3>
                    <p>Try clearing your filters or searching with different keywords.</p>
                    <button type="button" class="btn btn-secondary btn-sm" id="emptyResetBtn">Clear All Filters</button>
                </div>
            `;
            const emptyResetBtn = document.getElementById('emptyResetBtn');
            if (emptyResetBtn) {
                emptyResetBtn.addEventListener('click', () => document.getElementById('filterReset')?.click());
            }
            if (countDisplay) countDisplay.textContent = 'Showing 0 items';
            return;
        }

        if (countDisplay) {
            countDisplay.textContent = `Showing ${res.items.length} item${res.items.length === 1 ? '' : 's'}`;
        }

        grid.innerHTML = res.items.map((item) => renderItemCard(item)).join('');
    } catch (err) {
        console.error('Error loading items:', err);
        grid.innerHTML = `<div class="empty-state-box alert-danger">Error loading items: ${API.escapeHtml(err.message)}</div>`;
    }
}

// 3. Render Individual Item Card HTML
function renderItemCard(item) {
    const iconSvg = CATEGORY_SVGS[item.category] || CATEGORY_SVGS['Others'];
    const isLost = item.type === 'lost';
    const badgeClass = isLost ? 'badge-lost' : 'badge-found';
    const typeLabel = isLost ? 'LOST' : 'FOUND';

    const statusLabels = {
        'open': 'Open',
        'pending_claim': 'Claim Pending',
        'claimed': 'Claimed',
        'returned': 'Returned'
    };
    const statusText = statusLabels[item.status] || item.status;
    const safeTitle = API.escapeHtml(item.title);
    const safeCategory = API.escapeHtml(item.category);
    const safeColor = API.escapeHtml(item.color);
    const safeLocation = API.escapeHtml(item.location);
    const safeDate = API.escapeHtml(item.date_lost_or_found);
    const safeDesc = API.escapeHtml(item.description || 'No additional description provided.');
    const safeReporter = API.escapeHtml((item.reporter_name || 'Student').split(' ')[0]);
    const safeImg = item.image_url ? API.escapeHtml(item.image_url) : '';

    const mediaContent = safeImg
        ? `<img src="${safeImg}" alt="${safeTitle}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
           <span class="placeholder-icon" style="display:none;">${iconSvg}</span>`
        : `<span class="placeholder-icon">${iconSvg}</span>`;

    return `
        <article class="item-card">
            <div class="item-media">
                <span class="badge ${badgeClass}">${typeLabel}</span>
                <span class="badge badge-status ${API.escapeHtml(item.status)}">${API.escapeHtml(statusText)}</span>
                ${mediaContent}
            </div>
            <div class="item-body">
                <h3 class="item-title" title="${safeTitle}">${safeTitle}</h3>
                <div class="item-meta">
                    <span><strong>Category:</strong> ${safeCategory}</span>
                    <span><strong>Colour:</strong> ${safeColor}</span>
                    <span><strong>Location:</strong> ${safeLocation}</span>
                    <span><strong>Date:</strong> ${safeDate}</span>
                </div>
                <p class="item-desc">${safeDesc}</p>
                <div class="item-footer">
                    <span class="reporter-meta">Reported by ${safeReporter}</span>
                    <a href="item-details.html?id=${item.id}" class="btn btn-primary btn-sm">Inspect &amp; Match</a>
                </div>
            </div>
        </article>
    `;
}

// 4. Attach Event Listeners to Filters
function setupFilters() {
    const searchInput = document.getElementById('filterSearch');
    const typeSelect = document.getElementById('filterType');
    const categorySelect = document.getElementById('filterCategory');
    const statusSelect = document.getElementById('filterStatus');
    const resetBtn = document.getElementById('filterReset');

    if (searchInput) {
        let debounceTimer;
        searchInput.addEventListener('input', () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(loadItems, 280);
        });
    }

    if (typeSelect) typeSelect.addEventListener('change', loadItems);
    if (categorySelect) categorySelect.addEventListener('change', loadItems);
    if (statusSelect) statusSelect.addEventListener('change', loadItems);

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            if (typeSelect) typeSelect.value = '';
            if (categorySelect) categorySelect.value = '';
            if (statusSelect) statusSelect.value = '';
            loadItems();
        });
    }
}
