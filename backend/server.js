const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const db = require('./db');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());


const SECRET = process.env.JWT_SECRET || 'ucu_secret_2026';

// Auth middleware
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ message: 'No token' });
  const token = header.split(' ')[1];
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch (e) { return res.status(401).json({ message: 'Invalid token' }); }
}
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  next();
}

// REGISTER
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: 'All fields required' });
  const hash = await bcrypt.hash(password, 10);
  try {
    await db.query('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)', [name, email, hash, 'student']);
    res.json({ message: 'Registered. Please login.' });
  } catch (e) { res.status(400).json({ message: 'Email already exists' }); }
});

// LOGIN
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const [rows] = await db.query('SELECT * FROM users WHERE email=?', [email]);
  if (!rows.length) return res.status(400).json({ message: 'Invalid login' });
  const user = rows[0];
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(400).json({ message: 'Invalid login' });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, SECRET, { expiresIn: '2d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

// LIST ITEMS - public, NEVER send private_details
app.get('/api/items', async (req, res) => {
  const { q, type, category, location, date } = req.query;
  let sql = 'SELECT id, reporter_id, type, title, category, description, location, date_lost_found, photo_url, status, created_at FROM items WHERE 1=1';
  let params = [];
  if (q) { sql += ' AND (title LIKE ? OR description LIKE ? OR location LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (type) { sql += ' AND type=?'; params.push(type); }
  if (category) { sql += ' AND category=?'; params.push(category); }
  if (location) { sql += ' AND location LIKE ?'; params.push(`%${location}%`); }
  if (date) { sql += ' AND DATE(date_lost_found)=?'; params.push(date); }
  sql += ' ORDER BY created_at DESC';
  const [rows] = await db.query(sql, params);
  res.json(rows);
});

// GET ONE ITEM - hide private_details unless reporter or admin
app.get('/api/items/:id', auth, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM items WHERE id=?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: 'Not found' });
  const item = rows[0];
  if (req.user.role !== 'admin' && req.user.id !== item.reporter_id) delete item.private_details;
  res.json(item);
});

// CREATE ITEM
app.post('/api/items', auth, async (req, res) => {
  const { type, title, category, description, private_details, location, date_lost_found, photo_url } = req.body;
  if (!type || !title || !category || !location || !date_lost_found) return res.status(400).json({ message: 'Missing fields' });
  await db.query('INSERT INTO items (reporter_id, type, title, category, description, private_details, location, date_lost_found, photo_url, status) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [req.user.id, type, title, category, description || '', private_details || '', location, date_lost_found, photo_url || '', 'open']);
  res.json({ message: 'Item reported' });
});

// EDIT ITEM - only owner can edit, cannot edit RETURNED
app.put('/api/items/:id', auth, async (req, res) => {
  const { title, category, description, private_details, location, date_lost_found, photo_url } = req.body;
  const [rows] = await db.query('SELECT * FROM items WHERE id=?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: 'Not found' });
  const item = rows[0];
  if (item.reporter_id !== req.user.id) return res.status(403).json({ message: 'You can only edit your own report' });
  if (item.status === 'returned') return res.status(400).json({ message: 'Cannot edit a returned item' });
  await db.query('UPDATE items SET title=?, category=?, description=?, private_details=?, location=?, date_lost_found=?, photo_url=? WHERE id=?',
    [title, category, description, private_details, location, date_lost_found, photo_url, req.params.id]);
  res.json({ message: 'Item updated' });
});

// MY ITEMS
app.get('/api/my-items', auth, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM items WHERE reporter_id=? ORDER BY created_at DESC', [req.user.id]);
  res.json(rows);
});

// CLAIM - cannot claim own item, cannot claim RETURNED
app.post('/api/claims', auth, async (req, res) => {
  const { item_id, evidence } = req.body;
  const [items] = await db.query('SELECT * FROM items WHERE id=?', [item_id]);
  if (!items.length) return res.status(404).json({ message: 'Item not found' });
  const item = items[0];
  if (item.status === 'returned') return res.status(400).json({ message: 'Item already returned' });
  if (item.reporter_id === req.user.id) return res.status(400).json({ message: 'Cannot claim your own item' });
  if (item.type !== 'found') return res.status(400).json({ message: 'You can only claim FOUND items' });
  if (!evidence || !evidence.trim()) return res.status(400).json({ message: 'Please explain why you believe this item is yours' });
  const [dup] = await db.query('SELECT * FROM claims WHERE item_id=? AND claimant_id=? AND status=?', [item_id, req.user.id, 'pending']);
  if (dup.length) return res.status(400).json({ message: 'You already have a pending claim for this item' });
  await db.query('INSERT INTO claims (item_id, claimant_id, evidence, status) VALUES (?,?,?,?)', [item_id, req.user.id, evidence, 'pending']);
  res.json({ message: 'Claim submitted' });
});

// MY CLAIMS
app.get('/api/my-claims', auth, async (req, res) => {
  const [rows] = await db.query('SELECT c.*, i.title FROM claims c JOIN items i ON c.item_id=i.id WHERE c.claimant_id=? ORDER BY c.created_at DESC', [req.user.id]);
  res.json(rows);
});

// ADMIN - all claims
app.get('/api/admin/claims', auth, adminOnly, async (req, res) => {
  const [rows] = await db.query('SELECT c.*, i.title, i.private_details, u.name as claimant_name FROM claims c JOIN items i ON c.item_id=i.id JOIN users u ON c.claimant_id=u.id ORDER BY c.created_at DESC');
  res.json(rows);
});

// ADMIN - approve / reject
app.put('/api/admin/claims/:id', auth, adminOnly, async (req, res) => {
  const { status, admin_reason } = req.body;
  if (!['approved','rejected'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
  if (status === 'approved') {
    const [c] = await db.query('SELECT * FROM claims WHERE id=?', [req.params.id]);
    if (!c.length) return res.status(404).json({ message: 'Not found' });
    const [other] = await db.query('SELECT * FROM claims WHERE item_id=? AND status=? AND id!=?', [c[0].item_id, 'approved', req.params.id]);
    if (other.length) return res.status(400).json({ message: 'Another claim already approved for this item' });
  }
  await db.query('UPDATE claims SET status=?, admin_reason=? WHERE id=?', [status, admin_reason || '', req.params.id]);
  res.json({ message: 'Claim updated' });
});

// ADMIN - confirm return
app.put('/api/admin/items/:id/return', auth, adminOnly, async (req, res) => {
  await db.query("UPDATE items SET status='returned' WHERE id=?", [req.params.id]);
  res.json({ message: 'Item marked as RETURNED' });
});
app.use(express.static(path.join(__dirname, '../frontend/dist')));
app.get('/{*splat}', (req, res) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log('Server running on port ' + PORT));