const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get all announcements
router.get('/', async (req, res) => {
  try {
    const { audience } = req.query;

    let query = 'SELECT * FROM announcements WHERE 1=1';
    const params = [];

    if (audience && audience !== 'all') {
      query += ' AND audience = ?';
      params.push(audience);
    }

    query += ' ORDER BY createdAt DESC';

    const announcements = await db.all(query, params);
    res.json(announcements);
  } catch (error) {
    console.error('Get announcements error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get announcement by ID
router.get('/:id', async (req, res) => {
  try {
    const announcement = await db.get('SELECT * FROM announcements WHERE id = ?', [req.params.id]);

    if (!announcement) {
      return res.status(404).json({ error: 'Announcement not found' });
    }

    res.json(announcement);
  } catch (error) {
    console.error('Get announcement error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new announcement (admin only)
router.post('/', authenticateToken, requireRole(['admin', 'superadmin']), [
  body('title').trim().isLength({ min: 1 }).withMessage('Title is required'),
  body('content').trim().isLength({ min: 1 }).withMessage('Content is required'),
  body('audience').isIn(['all', 'farmers', 'buyers']).withMessage('Invalid audience'),
  body('type').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, content, audience, type } = req.body;
    const createdBy = req.user.name;

    const announcementId = `announce_${Date.now()}`;

    await db.run(
      'INSERT INTO announcements (id, title, type, content, audience, createdAt, createdBy) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [announcementId, title, type || null, content, audience, new Date().toISOString(), createdBy]
    );

    const announcement = await db.get('SELECT * FROM announcements WHERE id = ?', [announcementId]);

    res.status(201).json({
      message: 'Announcement created successfully',
      announcement
    });
  } catch (error) {
    console.error('Create announcement error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update announcement (admin only)
router.put('/:id', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const announcementId = req.params.id;
    const announcement = await db.get('SELECT * FROM announcements WHERE id = ?', [announcementId]);

    if (!announcement) {
      return res.status(404).json({ error: 'Announcement not found' });
    }

    const { title, content, audience, type } = req.body;

    await db.run(
      'UPDATE announcements SET title = ?, type = ?, content = ?, audience = ? WHERE id = ?',
      [title || announcement.title, type || announcement.type, content || announcement.content, audience || announcement.audience, announcementId]
    );

    const updatedAnnouncement = await db.get('SELECT * FROM announcements WHERE id = ?', [announcementId]);

    res.json({
      message: 'Announcement updated successfully',
      announcement: updatedAnnouncement
    });
  } catch (error) {
    console.error('Update announcement error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete announcement (admin only)
router.delete('/:id', authenticateToken, requireRole(['admin', 'superadmin']), async (req, res) => {
  try {
    const announcementId = req.params.id;
    const announcement = await db.get('SELECT * FROM announcements WHERE id = ?', [announcementId]);

    if (!announcement) {
      return res.status(404).json({ error: 'Announcement not found' });
    }

    await db.run('DELETE FROM announcements WHERE id = ?', [announcementId]);

    res.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    console.error('Delete announcement error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;