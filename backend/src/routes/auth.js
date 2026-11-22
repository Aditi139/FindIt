const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const { authenticateToken, JWT_SECRET } = require('../middleware');

// 1. Student Registration
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, phone } = req.body;

        // Basic validation
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required fields.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check if email already registered
        const existingUser = await query.get('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'An account with this campus email already exists.'
            });
        }

        // Hash password securely with bcrypt
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Insert new student user
        const result = await query.run(
            `INSERT INTO users (name, email, password, role, phone)
             VALUES (?, ?, ?, 'student', ?)`,
            [name.trim(), normalizedEmail, hashedPassword, phone ? phone.trim() : '']
        );

        const newUser = {
            id: result.id,
            name: name.trim(),
            email: normalizedEmail,
            role: 'student',
            phone: phone ? phone.trim() : ''
        };

        // Generate JWT token
        const token = jwt.sign(newUser, JWT_SECRET, { expiresIn: '7d' });

        return res.status(201).json({
            success: true,
            message: 'Registration successful! Welcome to FindIt.',
            token,
            user: newUser
        });
    } catch (err) {
        console.error('Registration error:', err);
        return res.status(500).json({
            success: false,
            message: 'Internal server error during registration.'
        });
    }
});

// 2. User Login (Student & Admin)
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide both email and password.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const user = await query.get('SELECT * FROM users WHERE email = ?', [normalizedEmail]);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        // Verify hashed password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const userPayload = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            phone: user.phone
        };

        const token = jwt.sign(userPayload, JWT_SECRET, { expiresIn: '7d' });

        return res.json({
            success: true,
            message: `Welcome back, ${user.name}!`,
            token,
            user: userPayload
        });
    } catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({
            success: false,
            message: 'Internal server error during login.'
        });
    }
});

// 3. Current User Profile
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const user = await query.get(
            'SELECT id, name, email, role, phone, created_at FROM users WHERE id = ?',
            [req.user.id]
        );
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        return res.json({ success: true, user });
    } catch (err) {
        return res.status(500).json({ success: false, message: 'Failed to fetch user profile.' });
    }
});

module.exports = router;
