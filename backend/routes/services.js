const express = require('express');
const { getDb } = require('../../database/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// List all services
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const services = db.prepare('SELECT * FROM services ORDER BY id').all();
    res.json(services);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load services' });
  }
});

// Get single service
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const service = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
    if (!service) return res.status(404).json({ error: 'Service not found' });
    res.json(service);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load service' });
  }
});

module.exports = router;
