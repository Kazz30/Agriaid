const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get all listings
router.get('/', async (req, res) => {
  try {
    const { category, farmer, farmerId, search, status = 'active', available, sort, limit } = req.query;
    const farmerFilter = farmer || farmerId;

    let query = 'SELECT * FROM listings WHERE 1=1';
    const params = [];

    if (category && category !== 'all') {
      query += ' AND category = ?';
      params.push(category);
    }

    if (farmerFilter) {
      query += ' AND farmerId = ?';
      params.push(farmerFilter);
    }

    if (search) {
      query += ' AND (name LIKE ? OR description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (status !== 'all') {
      query += ' AND status = ?';
      params.push(status);
    }

    if (available !== undefined) {
      const isAvailable = available === 'true' || available === '1' || available === true;
      query += ' AND available = ?';
      params.push(isAvailable ? 1 : 0);
    }

    if (sort === 'newest') {
      query += ' ORDER BY createdAt DESC';
    } else if (sort === 'price_low') {
      query += ' ORDER BY price ASC';
    } else if (sort === 'price_high') {
      query += ' ORDER BY price DESC';
    } else {
      query += ' ORDER BY createdAt DESC';
    }

    const listings = await db.all(query, params);
    const parsedListings = listings.map(listing => {
      if (listing.images) {
        try {
          listing.images = JSON.parse(listing.images);
        } catch (_) {
          listing.images = [];
        }
      }
      return listing;
    });

    if (limit) {
      const limitValue = parseInt(limit, 10);
      return res.json(parsedListings.slice(0, Number.isNaN(limitValue) ? parsedListings.length : limitValue));
    }

    res.json(parsedListings);
  } catch (error) {
    console.error('Get listings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get listing by ID
router.get('/:id', async (req, res) => {
  try {
    const listing = await db.get('SELECT * FROM listings WHERE id = ?', [req.params.id]);

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    // Increment view count
    await db.run('UPDATE listings SET views = views + 1 WHERE id = ?', [req.params.id]);

    if (listing.images) {
      try {
        listing.images = JSON.parse(listing.images);
      } catch (_) {
        listing.images = [];
      }
    }

    res.json(listing);
  } catch (error) {
    console.error('Get listing error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new listing (farmers only)
router.post('/', authenticateToken, requireRole(['farmer']), [
  body('name').trim().isLength({ min: 1 }).withMessage('Name is required'),
  body('description').optional().trim(),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('unit').trim().isLength({ min: 1 }).withMessage('Unit is required'),
  body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer'),
  body('category').optional().trim(),
  body('location').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, description, price, unit, quantity, category, location, images } = req.body;
    const farmerId = req.user.id;
    const farmerName = req.user.name;

    const listingId = `listing_${Date.now()}`;

    await db.run(
      'INSERT INTO listings (id, farmerId, farmerName, category, name, description, price, unit, quantity, available, images, location, createdAt, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)',
      [listingId, farmerId, farmerName, category || null, name, description || null, price, unit, quantity, JSON.stringify(images || []), location || null, new Date().toISOString(), 'active']
    );

    let listing = await db.get('SELECT * FROM listings WHERE id = ?', [listingId]);
    if (listing && listing.images) {
      try {
        listing.images = JSON.parse(listing.images);
      } catch (_) {
        listing.images = [];
      }
    }

    res.status(201).json({
      message: 'Listing created successfully',
      listing
    });
  } catch (error) {
    console.error('Create listing error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update listing (owner or admin only)
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const listingId = req.params.id;
    const listing = await db.get('SELECT * FROM listings WHERE id = ?', [listingId]);

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    // Check permissions
    if (listing.farmerId !== req.user.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { name, description, price, unit, quantity, category, location, images, available, status } = req.body;

    await db.run(
      'UPDATE listings SET name = ?, description = ?, price = ?, unit = ?, quantity = ?, category = ?, location = ?, images = ?, available = ?, status = ?, updatedAt = ? WHERE id = ?',
      [name || listing.name, description || listing.description, price || listing.price, unit || listing.unit, quantity !== undefined ? quantity : listing.quantity, category || listing.category, location || listing.location, JSON.stringify(images || JSON.parse(listing.images)), available !== undefined ? available : listing.available, status || listing.status, new Date().toISOString(), listingId]
    );

    let updatedListing = await db.get('SELECT * FROM listings WHERE id = ?', [listingId]);
    if (updatedListing && updatedListing.images) {
      try {
        updatedListing.images = JSON.parse(updatedListing.images);
      } catch (_) {
        updatedListing.images = [];
      }
    }

    res.json({
      message: 'Listing updated successfully',
      listing: updatedListing
    });
  } catch (error) {
    console.error('Update listing error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete listing (owner or admin only)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const listingId = req.params.id;
    const listing = await db.get('SELECT * FROM listings WHERE id = ?', [listingId]);

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    // Check permissions
    if (listing.farmerId !== req.user.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await db.run('DELETE FROM listings WHERE id = ?', [listingId]);

    res.json({ message: 'Listing deleted successfully' });
  } catch (error) {
    console.error('Delete listing error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;