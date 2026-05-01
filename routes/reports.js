const express = require('express');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get system reports (admin only)
router.get('/', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const reports = await db.all('SELECT * FROM system_reports ORDER BY createdAt DESC');
    res.json(reports);
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create system report
router.post('/', [
  require('../middleware/auth').authenticateToken,
  require('express-validator').body('type').exists().withMessage('Type is required'),
  require('express-validator').body('message').trim().isLength({ min: 1 }).withMessage('Message is required')
], async (req, res) => {
  try {
    const errors = require('express-validator').validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type, message, page } = req.body;
    const reporterName = req.user ? req.user.name : 'Anonymous';

    const reportId = `rpt_${Date.now()}`;

    await db.run(
      'INSERT INTO system_reports (id, type, reporterName, message, page, read, createdAt) VALUES (?, ?, ?, ?, ?, 0, ?)',
      [reportId, type, reporterName, message, page || null, new Date().toISOString()]
    );

    const report = await db.get('SELECT * FROM system_reports WHERE id = ?', [reportId]);

    res.status(201).json({
      message: 'Report submitted successfully',
      report
    });
  } catch (error) {
    console.error('Create report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark report as read (admin only)
router.put('/:id/read', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const reportId = req.params.id;

    const report = await db.get('SELECT * FROM system_reports WHERE id = ?', [reportId]);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    await db.run('UPDATE system_reports SET read = 1 WHERE id = ?', [reportId]);

    res.json({ message: 'Report marked as read' });
  } catch (error) {
    console.error('Mark report read error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete report (admin only)
router.delete('/:id', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const reportId = req.params.id;

    const report = await db.get('SELECT * FROM system_reports WHERE id = ?', [reportId]);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    await db.run('DELETE FROM system_reports WHERE id = ?', [reportId]);

    res.json({ message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Delete report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dashboard statistics (admin only)
router.get('/stats', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const stats = {};

    // User counts
    const userStats = await db.all(`
      SELECT role, COUNT(*) as count
      FROM users
      GROUP BY role
    `);
    stats.users = userStats;

    // Listing stats
    const listingStats = await db.get(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN available = 1 THEN 1 ELSE 0 END) as available
      FROM listings
    `);
    stats.listings = listingStats;

    // Order stats
    const orderStats = await db.get(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(total) as totalRevenue
      FROM orders
    `);
    stats.orders = orderStats;

    // Recent activity
    const recentOrders = await db.all(`
      SELECT id, buyerName, farmerName, total, status, createdAt
      FROM orders
      ORDER BY createdAt DESC
      LIMIT 5
    `);
    stats.recentOrders = recentOrders;

    const recentUsers = await db.all(`
      SELECT id, name, role, createdAt
      FROM users
      ORDER BY createdAt DESC
      LIMIT 5
    `);
    stats.recentUsers = recentUsers;

    res.json(stats);
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;