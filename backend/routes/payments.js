const express = require('express');
const { getDb } = require('../../database/database');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Process demo payment (Senior only)
router.post('/', requireRole('senior'), (req, res) => {
  try {
    const db = getDb();
    const { request_id, method } = req.body;
    const allowedMethods = ['UPI', 'Card', 'Cash'];

    if (!request_id || !method || !allowedMethods.includes(method)) {
      return res.status(400).json({ error: 'Valid request_id and payment method required' });
    }

    const request = db.prepare(`
      SELECT r.*, s.price, s.name as service_name
      FROM requests r JOIN services s ON r.service_id = s.id
      WHERE r.id = ?
    `).get(request_id);

    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.senior_id !== req.session.profileId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (request.status !== 'Service completed') {
      return res.status(400).json({ error: 'Payment only after service is completed' });
    }

    const existing = db.prepare('SELECT id FROM payments WHERE request_id = ?').get(request_id);
    if (existing) {
      return res.status(400).json({ error: 'Payment already completed for this request' });
    }

    const txnId = 'DEMO-' + Date.now() + '-' + Math.floor(Math.random() * 1000);

    db.prepare(
      `INSERT INTO payments (request_id, senior_id, amount, method, status, transaction_id)
       VALUES (?, ?, ?, ?, 'Completed', ?)`
    ).run(request_id, req.session.profileId, request.price, method, txnId);

    db.prepare(
      `UPDATE requests SET status = 'Paid', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(request_id);

    const payment = db.prepare('SELECT * FROM payments WHERE request_id = ?').get(request_id);

    res.json({
      success: true,
      message: 'DEMO PAYMENT successful',
      payment: {
        ...payment,
        service_name: request.service_name,
        is_demo: true
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Payment failed' });
  }
});

// Payment history for senior
router.get('/history', requireRole('senior'), (req, res) => {
  try {
    const db = getDb();
    const payments = db.prepare(`
      SELECT p.*, s.name as service_name, r.service_date
      FROM payments p
      JOIN requests r ON p.request_id = r.id
      JOIN services s ON r.service_id = s.id
      WHERE p.senior_id = ?
      ORDER BY p.created_at DESC
    `).all(req.session.profileId);
    res.json(payments);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load payment history' });
  }
});

module.exports = router;
