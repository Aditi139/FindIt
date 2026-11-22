// FindIt - Authentication, Navigation State & Mobile Menu Handler

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    setupMobileNav();
    setupAuthForms();
});

// 1. Render Navigation Bar Based on Auth State
function initNavigation() {
    const navLinksContainer = document.getElementById('navLinks');
    if (!navLinksContainer) return;

    const user = API.getUser();
    const path = window.location.pathname;
    const isActive = (page) => {
        if (page === 'index.html') {
            return path.endsWith('/') || path.endsWith('/index.html');
        }
        return path.endsWith('/' + page);
    };

    const linkClass = (page, extra = '') => {
        return [extra, isActive(page) ? 'active' : ''].filter(Boolean).join(' ');
    };

    if (user) {
        const firstName = API.escapeHtml((user.name || 'User').split(' ')[0]);
        const roleLabel = API.escapeHtml(user.role || 'student');
        const adminNav = user.role === 'admin'
            ? `<li><a href="admin.html" class="${linkClass('admin.html', 'nav-admin-link')}">Admin Panel</a></li>`
            : '';

        navLinksContainer.innerHTML = `
            <li><a href="index.html" class="${linkClass('index.html')}">Explore Items</a></li>
            <li><a href="report-lost.html" class="${linkClass('report-lost.html', 'nav-pill nav-pill-lost')}">Report Lost</a></li>
            <li><a href="report-found.html" class="${linkClass('report-found.html', 'nav-pill nav-pill-found')}">Report Found</a></li>
            <li><a href="my-claims.html" class="${linkClass('my-claims.html')}">My Claims</a></li>
            ${adminNav}
            <li class="nav-user-item">
                <span class="user-tag" title="${API.escapeHtml(user.email || '')}">
                    <span class="user-dot"></span>
                    <span>${firstName} (${roleLabel})</span>
                </span>
            </li>
            <li><button id="logoutBtn" type="button" class="btn btn-nav-logout btn-sm">Logout</button></li>
        `;

        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                API.clearAuth();
                window.location.href = 'index.html';
            });
        }
    } else {
        navLinksContainer.innerHTML = `
            <li><a href="index.html" class="${linkClass('index.html')}">Explore Items</a></li>
            <li><a href="login.html" class="${linkClass('login.html', 'btn btn-nav-outline btn-sm')}">Log In</a></li>
            <li><a href="register.html" class="${linkClass('register.html', 'btn btn-amber btn-sm')}">Register</a></li>
        `;
    }
}

// 2. Mobile Navigation Drawer Toggle
function setupMobileNav() {
    const toggleBtn = document.getElementById('navToggle');
    const navLinks = document.getElementById('navLinks');
    if (!toggleBtn || !navLinks) return;

    toggleBtn.addEventListener('click', () => {
        const isOpen = navLinks.classList.toggle('open');
        toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    navLinks.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) {
            navLinks.classList.remove('open');
            toggleBtn.setAttribute('aria-expanded', 'false');
        }
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.navbar')) {
            navLinks.classList.remove('open');
            toggleBtn.setAttribute('aria-expanded', 'false');
        }
    });
}

// 3. Setup Login and Registration Form Listeners
function setupAuthForms() {
    const showAuthError = (alertBox, msg) => {
        if (!alertBox) return;
        alertBox.className = 'alert alert-danger';
        alertBox.textContent = msg;
        alertBox.style.display = 'block';
    };

    // Login Form Handler
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const alertBox = document.getElementById('authAlert');
            const submitBtn = loginForm.querySelector('button[type="submit"]');
            if (alertBox) alertBox.style.display = 'none';

            const email = document.getElementById('loginEmail').value.trim();
            const password = document.getElementById('loginPassword').value;

            if (!email || !password) {
                showAuthError(alertBox, 'Please enter both your campus email and password.');
                return;
            }

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Signing in...';
                }
                const res = await API.post('/auth/login', { email, password });
                API.setAuth(res.token, res.user);

                if (res.user.role === 'admin') {
                    window.location.href = 'admin.html';
                } else {
                    window.location.href = 'index.html';
                }
            } catch (err) {
                showAuthError(alertBox, err.message);
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Log In';
                }
            }
        });
    }

    // Register Form Handler
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const alertBox = document.getElementById('authAlert');
            const submitBtn = registerForm.querySelector('button[type="submit"]');
            if (alertBox) alertBox.style.display = 'none';

            const name = document.getElementById('regName').value.trim();
            const email = document.getElementById('regEmail').value.trim();
            const phone = document.getElementById('regPhone').value.trim();
            const password = document.getElementById('regPassword').value;
            const confirmPassword = document.getElementById('regConfirmPassword').value;

            if (name.length < 2) {
                showAuthError(alertBox, 'Please enter your full name.');
                return;
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                showAuthError(alertBox, 'Please enter a valid campus email address.');
                return;
            }

            if (password.length < 6) {
                showAuthError(alertBox, 'Password must be at least 6 characters long.');
                return;
            }

            if (password !== confirmPassword) {
                showAuthError(alertBox, 'Passwords do not match.');
                return;
            }

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Creating Account...';
                }
                const res = await API.post('/auth/register', { name, email, phone, password });
                API.setAuth(res.token, res.user);
                window.location.href = 'index.html';
            } catch (err) {
                showAuthError(alertBox, err.message);
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Create Account';
                }
            }
        });
    }
}
