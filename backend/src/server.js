require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { db } = require('./db'); // Initializes SQLite connection & tables

// Import API routes
const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const claimRoutes = require('./routes/claims');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and body parsers
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded item images
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

// Serve Frontend static assets (HTML, CSS, JS, images)
app.use(express.static(path.resolve(__dirname, '../../frontend')));

// Nagios & Uptime Health Check Endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'UP',
        service: 'FindIt Lost & Found API',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// API Route Mounts
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/admin', adminRoutes);

// Fallback: Send index.html for unrecognized routes (SPA friendly)
app.get('*', (req, res, next) => {
    // If request looks like an API call, return JSON 404
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ success: false, message: 'API endpoint not found.' });
    }
    // Otherwise serve frontend index
    res.sendFile(path.resolve(__dirname, '../../frontend/index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error('Unhandled Application Error:', err);
    res.status(500).json({
        success: false,
        message: err.message || 'An unexpected internal server error occurred.'
    });
});

// Start Express Server
app.listen(PORT, () => {
    console.log('====================================================');
    console.log(`🚀 FindIt Server running at: http://localhost:${PORT}`);
    console.log(`📡 Health check URL:        http://localhost:${PORT}/api/health`);
    console.log(`📂 Serving frontend from:   ${path.resolve(__dirname, '../../frontend')}`);
    console.log('====================================================');
});
