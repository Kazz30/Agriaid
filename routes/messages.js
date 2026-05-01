const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get messages for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const messages = await db.all(
      'SELECT * FROM messages WHERE senderId = ? OR receiverId = ? ORDER BY timestamp DESC',
      [userId, userId]
    );

    res.json(messages);
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get conversation with specific user
router.get('/conversation/:userId', authenticateToken, async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const otherUserId = req.params.userId;

    const messages = await db.all(
      'SELECT * FROM messages WHERE (senderId = ? AND receiverId = ?) OR (senderId = ? AND receiverId = ?) ORDER BY timestamp ASC',
      [currentUserId, otherUserId, otherUserId, currentUserId]
    );

    res.json(messages);
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send message
router.post('/', authenticateToken, [
  body('receiverId').exists().withMessage('Receiver ID is required'),
  body('content').trim().isLength({ min: 1 }).withMessage('Message content is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { receiverId, content } = req.body;
    const senderId = req.user.id;

    // Check if receiver exists
    const receiver = await db.get('SELECT id FROM users WHERE id = ?', [receiverId]);
    if (!receiver) {
      return res.status(404).json({ error: 'Receiver not found' });
    }

    // Get sender's name
    const sender = await db.get('SELECT name FROM users WHERE id = ?', [senderId]);
    const senderName = sender ? sender.name : 'Unknown';

    // Get receiver's name
    const receiverData = await db.get('SELECT name FROM users WHERE id = ?', [receiverId]);
    const receiverName = receiverData ? receiverData.name : 'Unknown';

    const messageId = `msg_${Date.now()}`;

    await db.run(
      'INSERT INTO messages (id, senderId, receiverId, senderName, receiverName, content, timestamp, read) VALUES (?, ?, ?, ?, ?, ?, ?, 0)',
      [messageId, senderId, receiverId, senderName, receiverName, content, new Date().toISOString()]
    );

    const message = await db.get('SELECT * FROM messages WHERE id = ?', [messageId]);

    res.status(201).json({
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark message as read
router.put('/:id/read', authenticateToken, async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.id;

    const message = await db.get('SELECT * FROM messages WHERE id = ? AND receiverId = ?', [messageId, userId]);
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }

    await db.run('UPDATE messages SET read = 1 WHERE id = ?', [messageId]);

    res.json({ message: 'Message marked as read' });
  } catch (error) {
    console.error('Mark message read error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete message (only sender can delete)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.id;

    const message = await db.get('SELECT * FROM messages WHERE id = ? AND senderId = ?', [messageId, userId]);
    if (!message) {
      return res.status(404).json({ error: 'Message not found or access denied' });
    }

    await db.run('DELETE FROM messages WHERE id = ?', [messageId]);

    res.json({ message: 'Message deleted successfully' });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;