const express = require('express');
const { getDb } = require('../../database/database');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Create new request (Senior only)
router.post('/', requireRole('senior'), (req, res) => {
  try {
    const db = getDb();
    const { service_id, service_date, service_time, address, instructions } = req.body;
    const seniorId = req.session.profileId;

    if (!service_id || !service_date || !service_time || !address) {
      return res.status(400).json({ error: 'Service, date, time and address are required' });
    }

    const service = db.prepare('SELECT id FROM services WHERE id = ?').get(service_id);
    if (!service) return res.status(400).json({ error: 'Invalid service' });

    const result = db.prepare(
      `INSERT INTO requests (senior_id, service_id, service_date, service_time, address, instructions, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
    ).run(seniorId, service_id, service_date, service_time, address.trim(), (instructions || '').trim());

    const request = db.prepare(`
      SELECT r.*, s.name as service_name, s.price, s.icon,
             se.name as senior_name, se.phone as senior_phone
      FROM requests r
      JOIN services s ON r.service_id = s.id
      JOIN seniors se ON r.senior_id = se.id
      WHERE r.id = ?
    `).get(result.lastInsertRowid);

    res.json({ success: true, request });
  } catch (err) {
    console.error('Create request error:', err);
    res.status(500).json({ error: 'Failed to create request' });
  }
});

// List requests for current user
router.get('/my', requireAuth, (req, res) => {
  try {
    const db = getDb();
    let requests;

    if (req.session.role === 'senior') {
      requests = db.prepare(`
        SELECT r.*, s.name as service_name, s.price, s.icon,
               a.name as assistant_name, a.phone as assistant_phone, a.id as assistant_profile_id
        FROM requests r
        JOIN services s ON r.service_id = s.id
        LEFT JOIN assistants a ON r.assistant_id = a.id
        WHERE r.senior_id = ?
        ORDER BY r.created_at DESC
      `).all(req.session.profileId);
    } else {
      // Assistants see pending (unassigned) + their own
      requests = db.prepare(`
        SELECT r.*, s.name as service_name, s.price, s.icon,
               se.name as senior_name, se.phone as senior_phone, se.age as senior_age, se.address as senior_address
        FROM requests r
        JOIN services s ON r.service_id = s.id
        JOIN seniors se ON r.senior_id = se.id
        WHERE r.status = 'Pending' OR r.assistant_id = ?
        ORDER BY 
          CASE r.status 
            WHEN 'Pending' THEN 1 
            WHEN 'Accepted' THEN 2
            WHEN 'On the way' THEN 3
            WHEN 'Arrived' THEN 4
            WHEN 'Service started' THEN 5
            ELSE 6 
          END,
          r.created_at DESC
      `).all(req.session.profileId);
    }

    res.json(requests);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load requests' });
  }
});

// Get single request with details
router.get('/:id', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const request = db.prepare(`
      SELECT r.*, s.name as service_name, s.price, s.icon, s.description as service_description,
             se.name as senior_name, se.phone as senior_phone, se.age as senior_age, se.address as senior_profile_address,
             a.name as assistant_name, a.phone as assistant_phone, a.age as assistant_age,
             a.experience, a.skills, a.completed_services, a.photo as assistant_photo
      FROM requests r
      JOIN services s ON r.service_id = s.id
      JOIN seniors se ON r.senior_id = se.id
      LEFT JOIN assistants a ON r.assistant_id = a.id
      WHERE r.id = ?
    `).get(req.params.id);

    if (!request) return res.status(404).json({ error: 'Request not found' });

    // Authorization check
    if (req.session.role === 'senior' && request.senior_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (req.session.role === 'assistant' && request.assistant_id && request.assistant_id !== req.session.profileId && request.status !== 'Pending') {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Average rating for assistant if present
    if (request.assistant_id) {
      const avg = db.prepare(
        'SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM ratings WHERE assistant_id = ?'
      ).get(request.assistant_id);
      request.avg_rating = avg.avg_rating ? Number(avg.avg_rating.toFixed(1)) : 0;
      request.rating_count = avg.count || 0;
    }

    // Check if already rated / paid
    const rating = db.prepare('SELECT * FROM ratings WHERE request_id = ?').get(request.id);
    const payment = db.prepare('SELECT * FROM payments WHERE request_id = ?').get(request.id);
    request.has_rating = !!rating;
    request.has_payment = !!payment;
    if (payment) request.payment = payment;
    if (rating) request.rating = rating;

    res.json(request);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load request' });
  }
});

// Accept request (Assistant)
router.post('/:id/accept', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'Pending') {
      return res.status(400).json({ error: 'Request is no longer pending' });
    }

    // Check availability
    const asst = db.prepare('SELECT availability FROM assistants WHERE id = ?').get(req.session.profileId);
    if (asst.availability !== 'Available') {
      return res.status(400).json({ error: 'You are currently marked Unavailable' });
    }

    db.prepare(
      `UPDATE requests SET assistant_id = ?, status = 'Accepted', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(req.session.profileId, req.params.id);

    res.json({ success: true, message: 'Request accepted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to accept request' });
  }
});

// Reject request (Assistant)
router.post('/:id/reject', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'Pending') {
      return res.status(400).json({ error: 'Request is no longer pending' });
    }

    db.prepare(
      `UPDATE requests SET status = 'Rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(req.params.id);

    res.json({ success: true, message: 'Request rejected' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reject request' });
  }
});

// Update status (Assistant - only own accepted requests)
router.post('/:id/status', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const { status } = req.body;
    const allowed = ['On the way', 'Arrived', 'Service started', 'Service completed'];

    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.assistant_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Not your request' });
    }

    const transitions = {
      'Accepted': ['On the way'],
      'On the way': ['Arrived'],
      'Arrived': ['Service started'],
      'Service started': ['Service completed']
    };

    if (!transitions[request.status] || !transitions[request.status].includes(status)) {
      return res.status(400).json({ error: `Cannot move from ${request.status} to ${status}` });
    }

    db.prepare(
      `UPDATE requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(status, req.params.id);

    // If completed, increment completed_services
    if (status === 'Service completed') {
      db.prepare(
        'UPDATE assistants SET completed_services = completed_services + 1 WHERE id = ?'
      ).run(req.session.profileId);
      // Stop location sharing by leaving last location
    }

    res.json({ success: true, message: `Status updated to ${status}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

module.exports = router;
