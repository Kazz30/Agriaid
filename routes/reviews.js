const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get all reviews
router.get('/', async (req, res) => {
  try {
    const { farmerId, buyerId, productId } = req.query;

    let query = 'SELECT * FROM reviews WHERE 1=1';
    const params = [];

    if (farmerId) {
      query += ' AND farmerId = ?';
      params.push(farmerId);
    }

    if (buyerId) {
      query += ' AND buyerId = ?';
      params.push(buyerId);
    }

    if (productId) {
      query += ' AND productId = ?';
      params.push(productId);
    }

    query += ' ORDER BY createdAt DESC';

    const reviews = await db.all(query, params);
    res.json(reviews);
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get review by ID
router.get('/:id', async (req, res) => {
  try {
    const review = await db.get('SELECT * FROM reviews WHERE id = ?', [req.params.id]);

    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json(review);
  } catch (error) {
    console.error('Get review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new review (buyers only, after order completion)
router.post('/', authenticateToken, requireRole(['buyer']), [
  body('orderId').exists().withMessage('Order ID is required'),
  body('productId').exists().withMessage('Product ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { orderId, productId, rating, comment } = req.body;
    const buyerId = req.user.id;
    const buyerName = req.user.name;

    // Check if order exists and belongs to buyer
    const order = await db.get('SELECT * FROM orders WHERE id = ? AND buyerId = ? AND status = ?', [orderId, buyerId, 'completed']);
    if (!order) {
      return res.status(400).json({ error: 'Order not found or not completed' });
    }

    // Check if product is in the order
    const orderItem = await db.get('SELECT * FROM order_items WHERE orderId = ? AND listingId = ?', [orderId, productId]);
    if (!orderItem) {
      return res.status(400).json({ error: 'Product not found in order' });
    }

    // Check if review already exists
    const existingReview = await db.get('SELECT id FROM reviews WHERE orderId = ? AND productId = ?', [orderId, productId]);
    if (existingReview) {
      return res.status(400).json({ error: 'Review already exists for this product' });
    }

    // Get farmer info
    const listing = await db.get('SELECT farmerId, farmerName FROM listings WHERE id = ?', [productId]);

    const reviewId = `rev_${Date.now()}`;

    await db.run(
      'INSERT INTO reviews (id, orderId, buyerId, buyerName, farmerId, productId, productName, rating, comment, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [reviewId, orderId, buyerId, buyerName, listing.farmerId, productId, orderItem.name, rating, comment || null, new Date().toISOString()]
    );

    const review = await db.get('SELECT * FROM reviews WHERE id = ?', [reviewId]);

    res.status(201).json({
      message: 'Review created successfully',
      review
    });
  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update review (only the reviewer can update)
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const reviewId = req.params.id;
    const review = await db.get('SELECT * FROM reviews WHERE id = ?', [reviewId]);

    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    if (review.buyerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { rating, comment } = req.body;

    await db.run(
      'UPDATE reviews SET rating = ?, comment = ? WHERE id = ?',
      [rating || review.rating, comment || review.comment, reviewId]
    );

    const updatedReview = await db.get('SELECT * FROM reviews WHERE id = ?', [reviewId]);

    res.json({
      message: 'Review updated successfully',
      review: updatedReview
    });
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete review (reviewer or admin only)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const reviewId = req.params.id;
    const review = await db.get('SELECT * FROM reviews WHERE id = ?', [reviewId]);

    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    // Check permissions
    if (review.buyerId !== req.user.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await db.run('DELETE FROM reviews WHERE id = ?', [reviewId]);

    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;