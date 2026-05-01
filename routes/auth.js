const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { generateToken } = require('../middleware/auth');

const router = express.Router();

// Register new user
router.post('/register', [
  body('role').isIn(['farmer', 'buyer']).withMessage('Role must be farmer or buyer'),
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').optional().isMobilePhone(),
  body('address').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const role = req.body.role;
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const phone = req.body.phone;
    const address = req.body.address;

    // Check if user already exists
    const existingUser = await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const userId = `user_${role}_${Date.now()}`;
    const result = await db.run(
      'INSERT INTO users (id, role, name, email, password, verified, createdAt, phone, address) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)',
      [userId, role, name, email, hashedPassword, new Date().toISOString(), phone || null, address || null]
    );

    // Get created user
    const user = await db.get('SELECT id, role, name, email, verified, createdAt, phone, address FROM users WHERE id = ?', [userId]);

    // Generate token
    const token = generateToken(user);

    res.status(201).json({
      message: 'User registered successfully',
      user,
      token
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').exists()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    // Find user
    const user = await db.get('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    let isValidPassword = await bcrypt.compare(password, user.password);

    // Support legacy plaintext passwords by upgrading them to bcrypt on first successful login
    if (!isValidPassword && user.password === password) {
      isValidPassword = true;
      const hashedPassword = await bcrypt.hash(password, 10);
      await db.run('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, user.id]);
    }

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if verified (except for admin/superadmin)
    if (user.role !== 'admin' && user.role !== 'superadmin' && !user.verified) {
      return res.status(401).json({ error: 'Account pending verification' });
    }

    // Generate token
    const token = generateToken(user);

    // Remove password from response
    delete user.password;

    // Parse JSON fields
    if (user.farmerDetails) {
      try {
        user.farmerDetails = JSON.parse(user.farmerDetails);
      } catch (e) {
        console.log('Could not parse farmerDetails');
      }
    }
    if (user.buyerDetails) {
      try {
        user.buyerDetails = JSON.parse(user.buyerDetails);
      } catch (e) {
        console.log('Could not parse buyerDetails');
      }
    }

    res.json({
      message: 'Login successful',
      user,
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user (alias for /profile)
router.get('/me', require('../middleware/auth').authenticateToken, async (req, res) => {
  try {
    const user = await db.get('SELECT id, role, name, email, verified, createdAt, phone, address, farmerDetails, buyerDetails FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Parse JSON fields
    if (user.farmerDetails) user.farmerDetails = JSON.parse(user.farmerDetails);
    if (user.buyerDetails) user.buyerDetails = JSON.parse(user.buyerDetails);

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user profile
router.get('/profile', require('../middleware/auth').authenticateToken, async (req, res) => {
  try {
    const user = await db.get('SELECT id, role, name, email, verified, createdAt, phone, address, farmerDetails, buyerDetails FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user profile
router.put('/profile', require('../middleware/auth').authenticateToken, async (req, res) => {
  try {
    const { name, phone, address, farmerDetails, buyerDetails } = req.body;
    const userId = req.user.id;

    await db.run(
      'UPDATE users SET name = ?, phone = ?, address = ?, farmerDetails = ?, buyerDetails = ? WHERE id = ?',
      [name, phone, address, JSON.stringify(farmerDetails), JSON.stringify(buyerDetails), userId]
    );

    const updatedUser = await db.get('SELECT id, role, name, email, verified, createdAt, phone, address, farmerDetails, buyerDetails FROM users WHERE id = ?', [userId]);

    // Parse JSON fields
    if (updatedUser.farmerDetails) {
      try {
        updatedUser.farmerDetails = JSON.parse(updatedUser.farmerDetails);
      } catch (e) {
        console.log('Could not parse farmerDetails');
      }
    }
    if (updatedUser.buyerDetails) {
      try {
        updatedUser.buyerDetails = JSON.parse(updatedUser.buyerDetails);
      } catch (e) {
        console.log('Could not parse buyerDetails');
      }
    }

    res.json({
      message: 'Profile updated successfully',
      success: true,
      user: updatedUser
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Google OAuth - Register or Login with Google
router.post('/google', [
  body('googleToken').notEmpty().withMessage('Google token is required'),
  body('role').optional().isIn(['farmer', 'buyer']).withMessage('Role must be farmer or buyer')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { OAuth2Client } = require('google-auth-library');
    
    const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '409841415503-chlfcijfc2phvrmprchm7tuhu8nentj9.apps.googleusercontent.com';
    const client = new OAuth2Client(GOOGLE_CLIENT_ID);

    const googleToken = req.body.googleToken;
    const requestedRole = req.body.role || 'buyer'; // Default to buyer if not specified

    try {
      const ticket = await client.verifyIdToken({
        idToken: googleToken,
        audience: GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      const googleId = payload['sub'];
      const email = payload['email'];
      const name = payload['name'];
      const avatar = payload['picture'];

      // Check if user exists by email
      let user = await db.get('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [email]);

      if (user) {
        // Existing user - update Google ID if not set
        if (!user.googleId) {
          await db.run('UPDATE users SET googleId = ? WHERE id = ?', [googleId, user.id]);
        }
      } else {
        // New user - create account
        const userId = `user_${requestedRole}_${Date.now()}`;
        await db.run(
          'INSERT INTO users (id, role, name, email, password, googleId, avatar, verified, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)',
          [userId, requestedRole, name, email, 'GOOGLE_AUTH', googleId, avatar, new Date().toISOString()]
        );

        user = await db.get('SELECT id, role, name, email, verified, createdAt, phone, address, avatar FROM users WHERE id = ?', [userId]);
      }

      // Generate token
      const token = generateToken(user);

      // Remove sensitive data
      delete user.password;
      delete user.googleId;

      res.json({
        message: user.id ? 'Login successful with Google' : 'Registration successful with Google',
        user,
        token,
        isNewUser: !user.verified
      });
    } catch (error) {
      console.error('Google token verification error:', error.message);
      console.error('Token:', req.body.googleToken?.substring(0, 50) + '...');
      return res.status(401).json({ error: 'Invalid Google token: ' + error.message });
    }
  } catch (error) {
    console.error('Google auth error:', error.message);
    res.status(500).json({ error: 'Internal server error: ' + error.message });
  }
});

// Logout (client-side token removal)
router.post('/logout', require('../middleware/auth').authenticateToken, (req, res) => {
  // Logout is handled on the client by removing the token
  res.json({ message: 'Logout successful' });
});

module.exports = router;