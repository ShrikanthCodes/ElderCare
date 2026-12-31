const express = require('express');
const { getDb } = require('../../database/database');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Assistant updates location for an active request
router.post('/update', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const { request_id, latitude, longitude, is_demo } = req.body;

    if (!request_id || latitude == null || longitude == null) {
      return res.status(400).json({ error: 'request_id, latitude and longitude required' });
    }

    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(request_id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.assistant_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Not your request' });
    }

    const activeStatuses = ['Accepted', 'On the way', 'Arrived', 'Service started'];
    if (!activeStatuses.includes(request.status)) {
      return res.status(400).json({ error: 'Location sharing only for active bookings' });
    }

    // Upsert: delete old then insert new (keep latest)
    db.prepare('DELETE FROM locations WHERE request_id = ?').run(request_id);
    db.prepare(
      `INSERT INTO locations (request_id, assistant_id, latitude, longitude, is_demo)
       VALUES (?, ?, ?, ?, ?)`
    ).run(request_id, req.session.profileId, latitude, longitude, is_demo ? 1 : 0);

    res.json({ success: true, message: 'Location updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update location' });
  }
});

// Get latest location for a request (Senior or assigned Assistant)
router.get('/:requestId', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.requestId);
    if (!request) return res.status(404).json({ error: 'Request not found' });

    // Access control
    if (req.session.role === 'senior' && request.senior_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (req.session.role === 'assistant' && request.assistant_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const loc = db.prepare(
      'SELECT * FROM locations WHERE request_id = ? ORDER BY updated_at DESC LIMIT 1'
    ).get(req.params.requestId);

    if (!loc) {
      return res.json({ location: null, message: 'No location shared yet' });
    }

    res.json({
      location: {
        latitude: loc.latitude,
        longitude: loc.longitude,
        is_demo: !!loc.is_demo,
        updated_at: loc.updated_at
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to get location' });
  }
});

// Stop sharing (optional explicit)
router.post('/stop/:requestId', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.requestId);
    if (!request || request.assistant_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    db.prepare('DELETE FROM locations WHERE request_id = ?').run(req.params.requestId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to stop sharing' });
  }
});

module.exports = router;
