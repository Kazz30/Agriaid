const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get orders for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let query, params;

    if (userRole === 'farmer') {
      query = 'SELECT * FROM orders WHERE farmerId = ? ORDER BY createdAt DESC';
      params = [userId];
    } else if (userRole === 'buyer') {
      query = 'SELECT * FROM orders WHERE buyerId = ? ORDER BY createdAt DESC';
      params = [userId];
    } else {
      // Admin can see all orders
      query = 'SELECT * FROM orders ORDER BY createdAt DESC';
      params = [];
    }

    const orders = await db.all(query, params);

    // Get order items for each order
    for (const order of orders) {
      const items = await db.all('SELECT * FROM order_items WHERE orderId = ?', [order.id]);
      order.items = items;
    }

    res.json(orders);
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get order by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const orderId = req.params.id;
    const order = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Check permissions
    if (order.buyerId !== req.user.id && order.farmerId !== req.user.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const items = await db.all('SELECT * FROM order_items WHERE orderId = ?', [orderId]);
    order.items = items;

    res.json(order);
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new order (buyers only)
router.post('/', authenticateToken, requireRole(['buyer']), [
  body('items').isArray({ min: 1 }).withMessage('Order must have at least one item'),
  body('items.*.listingId').exists().withMessage('Listing ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('items.*.price').isFloat({ min: 0 }).withMessage('Price must be positive')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { items } = req.body;
    const buyerId = req.user.id;
    const buyerName = req.user.name;

    // Validate items and calculate total
    let total = 0;
    const validatedItems = [];

    for (const item of items) {
      const listing = await db.get('SELECT * FROM listings WHERE id = ? AND available = 1 AND status = ?', [item.listingId, 'active']);

      if (!listing) {
        return res.status(400).json({ error: `Listing ${item.listingId} not found or unavailable` });
      }

      if (item.quantity > listing.quantity) {
        return res.status(400).json({ error: `Insufficient stock for ${listing.name}` });
      }

      validatedItems.push({
        listingId: item.listingId,
        name: listing.name,
        quantity: item.quantity,
        price: item.price,
        unit: listing.unit,
        farmerId: listing.farmerId,
        farmerName: listing.farmerName
      });

      total += item.quantity * item.price;
    }

    // Create order
    const orderId = `order_${Date.now()}`;

    await db.run(
      'INSERT INTO orders (id, buyerId, buyerName, farmerId, farmerName, total, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [orderId, buyerId, buyerName, validatedItems[0].farmerId || 'unknown', validatedItems[0].farmerName || 'unknown', total, 'pending', new Date().toISOString(), new Date().toISOString()]
    );

    // Add order items
    for (const item of validatedItems) {
      await db.run(
        'INSERT INTO order_items (orderId, listingId, name, quantity, price, unit) VALUES (?, ?, ?, ?, ?, ?)',
        [orderId, item.listingId, item.name, item.quantity, item.price, item.unit]
      );

      // Update listing quantity
      await db.run('UPDATE listings SET quantity = quantity - ? WHERE id = ?', [item.quantity, item.listingId]);
    }

    const order = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);
    const orderItems = await db.all('SELECT * FROM order_items WHERE orderId = ?', [orderId]);
    order.items = orderItems;

    res.status(201).json({
      message: 'Order created successfully',
      order
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update order status
router.put('/:id/status', authenticateToken, [
  body('status').isIn(['pending', 'processing', 'completed', 'cancelled']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const orderId = req.params.id;
    const { status } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    const order = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Check permissions
    if (userRole === 'buyer' && order.buyerId !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (userRole === 'farmer' && order.farmerId !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await db.run('UPDATE orders SET status = ?, updatedAt = ? WHERE id = ?', [status, new Date().toISOString(), orderId]);

    const updatedOrder = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);

    res.json({
      message: 'Order status updated',
      order: updatedOrder
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;