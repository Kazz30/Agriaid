const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();
const nodemailer = require('nodemailer');

// Get all users (admin only)
router.get('/', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const users = await db.all('SELECT id, role, name, email, verified, createdAt, phone, address FROM users ORDER BY createdAt DESC');
    res.json(users);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create user (superadmin only)
router.post('/', authenticateToken, requireRole(['superadmin']), async (req, res) => {
  try {
    const role = req.body.role;
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const phone = req.body.phone;
    const address = req.body.address;

    if (!role || !['admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid user role' });
    }

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const existingUser = await db.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = `user_${role}_${Date.now()}`;
    const createdAt = new Date().toISOString();

    await db.run(
      'INSERT INTO users (id, role, name, email, password, verified, createdAt, phone, address) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)',
      [userId, role, name, email, hashedPassword, createdAt, phone || null, address || null]
    );

    const user = await db.get('SELECT id, role, name, email, verified, createdAt, phone, address FROM users WHERE id = ?', [userId]);
    res.status(201).json({ message: 'User created successfully', user });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Invite MAO admin by email (superadmin only)
router.post('/invite-mao', authenticateToken, requireRole(['superadmin']), async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();

    if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });

    // Check existing user
    const existingUser = await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    if (existingUser) return res.status(400).json({ error: 'Email already registered' });

    // Create admin user. Allow superadmin to set an initial password.
    const userId = `user_admin_${Date.now()}`;
    const createdAt = new Date().toISOString();
    const providedPassword = req.body.password;
    const phone = req.body.phone || null;
    const address = req.body.address || null;
    let storedPassword = 'GOOGLE_AUTH';
    if (providedPassword && typeof providedPassword === 'string' && providedPassword.length > 0) {
      storedPassword = await bcrypt.hash(providedPassword, 10);
    }

    // Mark MAO admin as verified immediately by superadmin
    const verifiedFlag = 1;
    await db.run(
      'INSERT INTO users (id, role, name, email, password, verified, createdAt, phone, address) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, 'admin', name, email, storedPassword, verifiedFlag, createdAt, phone, address]
    );

    // Do not send invitation emails for MAO accounts in this flow.
    // The account is created and activated immediately by the superadmin.
    res.status(201).json({ message: 'MAO admin created successfully' });
  } catch (error) {
    console.error('Invite MAO error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Verify via GET (used by email button). Redirects to a frontend result page.
router.get('/verify-email', async (req, res) => {
  try {
    const email = (req.query.email || '').trim().toLowerCase();
    const code = (req.query.code || '').trim();
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    if (!email || !code) {
      return res.redirect(`${frontendUrl}/verify-result.html?status=failed&reason=missing`);
    }

    // Ensure table exists
    await db.run(`CREATE TABLE IF NOT EXISTS email_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId TEXT NOT NULL,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      expiresAt TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    )`);

    const record = await db.get('SELECT * FROM email_verifications WHERE LOWER(email) = LOWER(?) AND code = ? AND used = 0 ORDER BY id DESC LIMIT 1', [email, code]);
    if (!record) return res.redirect(`${frontendUrl}/verify-result.html?status=failed&reason=invalid`);

    if (new Date(record.expiresAt) < new Date()) return res.redirect(`${frontendUrl}/verify-result.html?status=failed&reason=expired`);

    // Mark as used and set verified
    await db.run('UPDATE email_verifications SET used = 1 WHERE id = ?', [record.id]);
    await db.run('UPDATE users SET verified = 1 WHERE id = ?', [record.userId]);

    return res.redirect(`${frontendUrl}/verify-result.html?status=success`);
  } catch (error) {
    console.error('Verify-email GET error:', error);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    return res.redirect(`${frontendUrl}/verify-result.html?status=failed&reason=error`);
  }
});

// Verify MAO admin code (public)
router.post('/verify-code', async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const code = (req.body.code || '').trim();

    if (!email || !code) return res.status(400).json({ error: 'Email and code are required' });

    // Ensure table exists (in case)
    await db.run(`CREATE TABLE IF NOT EXISTS email_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId TEXT NOT NULL,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      expiresAt TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    )`);

    const record = await db.get('SELECT * FROM email_verifications WHERE LOWER(email) = LOWER(?) AND code = ? AND used = 0 ORDER BY id DESC LIMIT 1', [email, code]);
    if (!record) return res.status(400).json({ error: 'Invalid code or email' });

    if (new Date(record.expiresAt) < new Date()) return res.status(400).json({ error: 'Code expired' });

    // Mark as used
    await db.run('UPDATE email_verifications SET used = 1 WHERE id = ?', [record.id]);

    // Set user verified
    await db.run('UPDATE users SET verified = 1 WHERE id = ?', [record.userId]);

    res.json({ message: 'Account verified successfully' });
  } catch (error) {
    console.error('Verify code error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const user = await db.get('SELECT id, role, name, email, verified, createdAt, phone, address, farmerDetails, buyerDetails FROM users WHERE id = ?', [req.params.id]);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Users can only view their own profile or admins can view any
    if (req.user.id !== req.params.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user verification status (admin only)
router.put('/:id/verify', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const { verified } = req.body;
    const userId = req.params.id;

    await db.run('UPDATE users SET verified = ? WHERE id = ?', [verified ? 1 : 0, userId]);

    const user = await db.get('SELECT id, role, name, email, verified FROM users WHERE id = ?', [userId]);

    res.json({
      message: 'User verification updated',
      user
    });
  } catch (error) {
    console.error('Verify user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user (admin only)
router.delete('/:id', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    console.log('DELETE /api/users/:id called by user:', req.user && req.user.id, 'role:', req.user && req.user.role);
    console.log('Target user id to delete:', req.params.id);
    const userId = req.params.id;

    // Check if user exists
    const user = await db.get('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent deleting superadmin
    if (userId === 'user_main_admin') {
      return res.status(403).json({ error: 'Cannot delete main admin' });
    }

    await db.run('DELETE FROM users WHERE id = ?', [userId]);

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Fallback deletion via POST to support clients that have issues with DELETE preflight
router.post('/:id/delete', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    console.log('POST /api/users/:id/delete called by user:', req.user && req.user.id, 'role:', req.user && req.user.role);
    console.log('Target user id to delete (POST):', req.params.id);

    const userId = req.params.id;

    // Check if user exists
    const user = await db.get('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent deleting superadmin
    if (userId === 'user_main_admin') {
      return res.status(403).json({ error: 'Cannot delete main admin' });
    }

    await db.run('DELETE FROM users WHERE id = ?', [userId]);

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete (POST) user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;