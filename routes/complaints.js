const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get complaints
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let query, params;

    if (['admin', 'superadmin'].includes(userRole)) {
      // Admins see all complaints
      query = 'SELECT * FROM complaints ORDER BY createdAt DESC';
      params = [];
    } else {
      // Users see complaints they created or that target them
      query = 'SELECT * FROM complaints WHERE userId = ? OR targetId = ? ORDER BY createdAt DESC';
      params = [userId, userId];
    }

    const complaints = await db.all(query, params);
    res.json(complaints);
  } catch (error) {
    console.error('Get complaints error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get complaint by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const complaintId = req.params.id;
    const complaint = await db.get('SELECT * FROM complaints WHERE id = ?', [complaintId]);

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    // Check permissions
    if (complaint.userId !== req.user.id && complaint.targetId !== req.user.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(complaint);
  } catch (error) {
    console.error('Get complaint error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new complaint
router.post('/', authenticateToken, [
  body('orderId').optional(),
  body('targetId').exists().withMessage('Target ID is required'),
  body('subject').trim().isLength({ min: 1 }).withMessage('Subject is required'),
  body('description').trim().isLength({ min: 1 }).withMessage('Description is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { orderId, targetId, subject, description } = req.body;
    const userId = req.user.id;
    const userName = req.user.name;

    // Check if target exists
    const target = await db.get('SELECT id, name FROM users WHERE id = ?', [targetId]);
    if (!target) {
      return res.status(404).json({ error: 'Target user not found' });
    }

    // If orderId provided, verify it exists and user is involved
    if (orderId) {
      const order = await db.get('SELECT id FROM orders WHERE id = ? AND (buyerId = ? OR farmerId = ?)', [orderId, userId, userId]);
      if (!order) {
        return res.status(400).json({ error: 'Order not found or access denied' });
      }
    }

    const complaintId = `CMP_${Date.now()}`;

    await db.run(
      'INSERT INTO complaints (id, orderId, userId, userName, targetId, targetName, subject, description, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [complaintId, orderId || null, userId, userName, targetId, target.name, subject, description, 'pending', new Date().toISOString()]
    );

    const complaint = await db.get('SELECT * FROM complaints WHERE id = ?', [complaintId]);

    res.status(201).json({
      message: 'Complaint submitted successfully',
      complaint
    });
  } catch (error) {
    console.error('Create complaint error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update complaint status (admin only)
router.put('/:id/status', authenticateToken, requireRole(['admin', 'superadmin']), [
  body('status').isIn(['pending', 'investigating', 'resolved', 'dismissed']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const complaintId = req.params.id;
    const { status } = req.body;

    const complaint = await db.get('SELECT * FROM complaints WHERE id = ?', [complaintId]);
    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    await db.run('UPDATE complaints SET status = ? WHERE id = ?', [status, complaintId]);

    const updatedComplaint = await db.get('SELECT * FROM complaints WHERE id = ?', [complaintId]);

    res.json({
      message: 'Complaint status updated',
      complaint: updatedComplaint
    });
  } catch (error) {
    console.error('Update complaint status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete complaint (admin only)
router.delete('/:id', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const complaintId = req.params.id;
    const complaint = await db.get('SELECT * FROM complaints WHERE id = ?', [complaintId]);

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    await db.run('DELETE FROM complaints WHERE id = ?', [complaintId]);

    res.json({ message: 'Complaint deleted successfully' });
  } catch (error) {
    console.error('Delete complaint error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;