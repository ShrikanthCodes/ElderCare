const express = require('express');
const { getDb } = require('../../database/database');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Submit rating (Senior only)
router.post('/', requireRole('senior'), (req, res) => {
  try {
    const db = getDb();
    const { request_id, rating, feedback } = req.body;

    if (!request_id || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Valid request_id and rating (1-5) required' });
    }

    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(request_id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.senior_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (!['Service completed', 'Paid'].includes(request.status)) {
      return res.status(400).json({ error: 'Can rate only after service completion' });
    }
    if (!request.assistant_id) {
      return res.status(400).json({ error: 'No assistant assigned' });
    }

    const existing = db.prepare('SELECT id FROM ratings WHERE request_id = ?').get(request_id);
    if (existing) {
      return res.status(400).json({ error: 'You have already rated this service' });
    }

    db.prepare(
      `INSERT INTO ratings (request_id, senior_id, assistant_id, rating, feedback)
       VALUES (?, ?, ?, ?, ?)`
    ).run(request_id, req.session.profileId, request.assistant_id, parseInt(rating), (feedback || '').trim());

    res.json({ success: true, message: 'Thank you for your feedback!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit rating' });
  }
});

// Ratings received by assistant
router.get('/my', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const ratings = db.prepare(`
      SELECT r.*, se.name as senior_name, s.name as service_name
      FROM ratings r
      JOIN seniors se ON r.senior_id = se.id
      JOIN requests req ON r.request_id = req.id
      JOIN services s ON req.service_id = s.id
      WHERE r.assistant_id = ?
      ORDER BY r.created_at DESC
    `).all(req.session.profileId);

    const avg = db.prepare(
      'SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM ratings WHERE assistant_id = ?'
    ).get(req.session.profileId);

    res.json({
      ratings,
      average: avg.avg_rating ? Number(avg.avg_rating.toFixed(1)) : 0,
      count: avg.count || 0
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load ratings' });
  }
});

module.exports = router;
