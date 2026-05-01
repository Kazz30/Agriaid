const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get cart items for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const cartItems = await db.all('SELECT * FROM cart_items WHERE userId = ?', [userId]);

    res.json(cartItems);
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add item to cart
router.post('/', authenticateToken, requireRole(['buyer']), [
  body('productId').exists().withMessage('Product ID is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId, quantity } = req.body;
    const userId = req.user.id;

    // Get product details
    const product = await db.get('SELECT * FROM listings WHERE id = ? AND available = 1 AND status = ?', [productId, 'active']);
    if (!product) {
      return res.status(404).json({ error: 'Product not found or unavailable' });
    }

    if (quantity > product.quantity) {
      return res.status(400).json({ error: 'Requested quantity exceeds available stock' });
    }

    // Check if item already in cart
    const existingItem = await db.get('SELECT * FROM cart_items WHERE productId = ? AND userId = ?', [productId, userId]);

    if (existingItem) {
      // Update quantity
      const newQuantity = existingItem.quantity + quantity;
      if (newQuantity > product.quantity) {
        return res.status(400).json({ error: 'Total quantity exceeds available stock' });
      }

      await db.run('UPDATE cart_items SET quantity = ? WHERE id = ?', [newQuantity, existingItem.id]);

      const updatedItem = await db.get('SELECT * FROM cart_items WHERE id = ?', [existingItem.id]);
      res.json({ message: 'Cart updated', item: updatedItem });
    } else {
      // Add new item
      const cartItemId = `cart_${Date.now()}`;
      let itemImage = null;

      if (product.images) {
        try {
          const images = JSON.parse(product.images);
          itemImage = Array.isArray(images) ? images[0] : images;
        } catch (_) {
          itemImage = product.images;
        }
      }

      await db.run(
        'INSERT INTO cart_items (productId, name, price, unit, farmerId, farmerName, quantity, maxQuantity, image, userId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [productId, product.name, product.price, product.unit, product.farmerId, product.farmerName, quantity, product.quantity, itemImage || null, userId]
      );

      const newItem = await db.get('SELECT * FROM cart_items WHERE productId = ? AND userId = ?', [productId, userId]);
      res.status(201).json({ message: 'Item added to cart', item: newItem });
    }
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update cart item quantity
router.put('/:id', authenticateToken, [
  body('quantity').isInt({ min: 0 }).withMessage('Quantity must be non-negative')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const cartItemId = req.params.id;
    const { quantity } = req.body;
    const userId = req.user.id;

    const cartItem = await db.get('SELECT * FROM cart_items WHERE id = ? AND userId = ?', [cartItemId, userId]);
    if (!cartItem) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    if (quantity === 0) {
      // Remove item
      await db.run('DELETE FROM cart_items WHERE id = ?', [cartItemId]);
      res.json({ message: 'Item removed from cart' });
    } else {
      // Check stock
      const product = await db.get('SELECT quantity FROM listings WHERE id = ?', [cartItem.productId]);
      if (quantity > product.quantity) {
        return res.status(400).json({ error: 'Quantity exceeds available stock' });
      }

      await db.run('UPDATE cart_items SET quantity = ? WHERE id = ?', [quantity, cartItemId]);

      const updatedItem = await db.get('SELECT * FROM cart_items WHERE id = ?', [cartItemId]);
      res.json({ message: 'Cart updated', item: updatedItem });
    }
  } catch (error) {
    console.error('Update cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Remove item from cart
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const cartItemId = req.params.id;
    const userId = req.user.id;

    const cartItem = await db.get('SELECT * FROM cart_items WHERE id = ? AND userId = ?', [cartItemId, userId]);
    if (!cartItem) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    await db.run('DELETE FROM cart_items WHERE id = ?', [cartItemId]);

    res.json({ message: 'Item removed from cart' });
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Clear cart
router.delete('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    await db.run('DELETE FROM cart_items WHERE userId = ?', [userId]);

    res.json({ message: 'Cart cleared' });
  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;