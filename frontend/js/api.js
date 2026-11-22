// FindIt - API Fetch Helper Wrapper & Shared Utilities

const API = {
    baseUrl: '/api',

    // Safely escape user-generated text before inserting into HTML
    escapeHtml(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    // Format SQLite / ISO date or timestamp cleanly
    formatDate(value) {
        if (!value) return 'N/A';
        const str = String(value).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            return str;
        }
        const parsed = new Date(str.includes('T') ? str : str.replace(' ', 'T') + 'Z');
        if (Number.isNaN(parsed.getTime())) return str;
        return parsed.toLocaleString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    // Get stored JWT token
    getToken() {
        return localStorage.getItem('findit_token');
    },

    // Get current logged-in user object
    getUser() {
        const userStr = localStorage.getItem('findit_user');
        try {
            return userStr ? JSON.parse(userStr) : null;
        } catch (e) {
            return null;
        }
    },

    // Store auth credentials
    setAuth(token, user) {
        localStorage.setItem('findit_token', token);
        localStorage.setItem('findit_user', JSON.stringify(user));
    },

    // Clear auth credentials
    clearAuth() {
        localStorage.removeItem('findit_token');
        localStorage.removeItem('findit_user');
    },

    // HTTP GET request
    async get(endpoint) {
        const headers = { 'Content-Type': 'application/json' };
        const token = this.getToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${this.baseUrl}${endpoint}`, { credentials: 'same-origin', headers });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.message || 'Request failed.');
        }
        return data;
    },

    // HTTP POST JSON request
    async post(endpoint, bodyData) {
        const headers = { 'Content-Type': 'application/json' };
        const token = this.getToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${this.baseUrl}${endpoint}`, {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify(bodyData)
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.message || 'Request failed.');
        }
        return data;
    },

    // HTTP POST Multipart Form Data (For optional file uploads)
    async postForm(endpoint, formData) {
        const headers = {};
        const token = this.getToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${this.baseUrl}${endpoint}`, {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: formData
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.message || 'Upload failed.');
        }
        return data;
    },

    // HTTP PUT request
    async put(endpoint, bodyData) {
        const headers = { 'Content-Type': 'application/json' };
        const token = this.getToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${this.baseUrl}${endpoint}`, {
            method: 'PUT',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify(bodyData)
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.message || 'Request failed.');
        }
        return data;
    }
};
