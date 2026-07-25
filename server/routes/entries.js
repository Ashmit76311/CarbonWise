import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(requireAuth);

// ─── GET /api/entries ────────────────────────────────────────────────────────
// Returns all footprint entries for the logged-in user, newest first
router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, date, total, categories, inputs, largest_category, created_at
       FROM footprint_entries
       WHERE user_id = $1
       ORDER BY date DESC
       LIMIT 90`,
      [req.userId]
    );

    // Transform to match the existing frontend shape
    const entries = result.rows.map((row) => ({
      id: String(row.id),
      date: row.date.toISOString().slice(0, 10),
      total: parseFloat(row.total),
      categories: row.categories,
      inputs: row.inputs,
      largestCategory: row.largest_category,
    }));

    return res.json({ entries });
  } catch (err) {
    console.error('Get entries error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch entries' });
  }
});

// ─── POST /api/entries ───────────────────────────────────────────────────────
// Save (or update) today's footprint entry — upsert on (user_id, date)
router.post('/', async (req, res) => {
  const { date, total, categories, inputs, largestCategory } = req.body;

  if (!date || total === undefined) {
    return res.status(400).json({ error: 'date and total are required' });
  }

  try {
    const result = await query(
      `INSERT INTO footprint_entries (user_id, date, total, categories, inputs, largest_category)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id, date)
       DO UPDATE SET
         total             = EXCLUDED.total,
         categories        = EXCLUDED.categories,
         inputs            = EXCLUDED.inputs,
         largest_category  = EXCLUDED.largest_category
       RETURNING id, date, total, categories, inputs, largest_category`,
      [
        req.userId,
        date,
        total,
        JSON.stringify(categories || {}),
        JSON.stringify(inputs || {}),
        largestCategory || 'transport',
      ]
    );

    const row = result.rows[0];
    return res.status(201).json({
      entry: {
        id: String(row.id),
        date: row.date.toISOString().slice(0, 10),
        total: parseFloat(row.total),
        categories: row.categories,
        inputs: row.inputs,
        largestCategory: row.largest_category,
      },
    });
  } catch (err) {
    console.error('Create entry error:', err.message);
    return res.status(500).json({ error: 'Failed to save entry' });
  }
});

// ─── DELETE /api/entries/:id ─────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  const entryId = parseInt(req.params.id, 10);

  if (isNaN(entryId)) {
    return res.status(400).json({ error: 'Invalid entry ID' });
  }

  try {
    const result = await query(
      'DELETE FROM footprint_entries WHERE id = $1 AND user_id = $2 RETURNING id',
      [entryId, req.userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Entry not found or not yours' });
    }

    return res.json({ message: 'Entry deleted' });
  } catch (err) {
    console.error('Delete entry error:', err.message);
    return res.status(500).json({ error: 'Failed to delete entry' });
  }
});

// ─── GET /api/actions ────────────────────────────────────────────────────────
router.get('/actions', async (req, res) => {
  try {
    const result = await query(
      'SELECT action_id FROM completed_actions WHERE user_id = $1',
      [req.userId]
    );
    const actionIds = result.rows.map((r) => r.action_id);
    return res.json({ completedActions: actionIds });
  } catch (err) {
    console.error('Get actions error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch actions' });
  }
});

// ─── POST /api/actions ───────────────────────────────────────────────────────
router.post('/actions', async (req, res) => {
  const { actionIds } = req.body;

  if (!Array.isArray(actionIds)) {
    return res.status(400).json({ error: 'actionIds must be an array' });
  }

  try {
    // Delete all existing and replace with new set
    await query('DELETE FROM completed_actions WHERE user_id = $1', [req.userId]);

    if (actionIds.length > 0) {
      const values = actionIds.map((id, i) => `($1, $${i + 2})`).join(', ');
      await query(
        `INSERT INTO completed_actions (user_id, action_id) VALUES ${values}`,
        [req.userId, ...actionIds]
      );
    }

    return res.json({ message: 'Actions updated', completedActions: actionIds });
  } catch (err) {
    console.error('Update actions error:', err.message);
    return res.status(500).json({ error: 'Failed to update actions' });
  }
});

export default router;
