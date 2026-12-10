import { useState, useEffect } from 'react';
import { api } from './api';
import './App.css';

export default function App() {
  const [view, setView] = useState('home');
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [items, setItems] = useState([]);
  const [myItems, setMyItems] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [adminClaims, setAdminClaims] = useState([]);
  const [currentItem, setCurrentItem] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ q: '', type: '', category: '', location: '', date: '' });

  const token = localStorage.getItem('token');

  const loadItems = async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams(filters);
      const data = await api(`/items?${p}`);
      setItems(Array.isArray(data) ? data : []);
    } catch (e) { setMsg(e.message); } finally { setLoading(false); }
  };

  useEffect(() => { loadItems(); }, [filters]);

  const login = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const d = await api('/login', 'POST', { email: fd.get('email'), password: fd.get('password') });
      localStorage.setItem('token', d.token);
      localStorage.setItem('user', JSON.stringify(d.user));
      setUser(d.user); setView('home');
    } catch (err) { setMsg(err.message); }
  };

  const register = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const d = await api('/register', 'POST', { name: fd.get('name'), email: fd.get('email'), password: fd.get('password') });
      setMsg(d.message || 'Registered! Now login.');
    } catch (err) { setMsg(err.message); }
  };

  const logout = () => { localStorage.clear(); setUser(null); setView('home'); };

  const reportItem = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/items', 'POST', {
        type: fd.get('type'), title: fd.get('title'), category: fd.get('category'),
        description: fd.get('description'), private_details: fd.get('private_details'),
        location: fd.get('location'), date_lost_found: fd.get('date'), photo_url: fd.get('photo_url')
      }, token);
      setMsg('Report submitted'); setView('home'); loadItems();
    } catch (err) { setMsg(err.message); }
  };

  const openItem = async (id) => {
    if (!token) { setView('auth'); alert('Login to view / claim'); return; }
    const d = await api(`/items/${id}`, 'GET', null, token);
    setCurrentItem(d); setView('detail');
  };

  const submitClaim = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const d = await api('/claims', 'POST', { item_id: currentItem.id, evidence: fd.get('evidence') }, token);
      setMsg(d.message);
    } catch (err) { setMsg(err.message); }
  };

  const loadMine = async () => {
    setMyItems(await api('/my-items', 'GET', null, token));
    setMyClaims(await api('/my-claims', 'GET', null, token));
  };

  const loadAdmin = async () => {
    if (user?.role !== 'admin') return;
    setAdminClaims(await api('/admin/claims', 'GET', null, token));
  };

  const decide = async (id, status, reason) => {
    await api(`/admin/claims/${id}`, 'PUT', { status, admin_reason: reason }, token);
    loadAdmin();
  };

  const editItem = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    await api(`/items/${editingItem.id}`, 'PUT', {
      title: fd.get('title'), category: fd.get('category'),
      description: fd.get('description'), private_details: fd.get('private_details'),
      location: fd.get('location'), date_lost_found: fd.get('date'), photo_url: fd.get('photo_url')
    }, token);
    setMsg('Item updated'); setEditingItem(null); loadMine(); loadItems();
  } catch (err) { setMsg(err.message); }
};
  const confirmReturn = async (itemId) => {
    await api(`/admin/items/${itemId}/return`, 'PUT', {}, token);
    loadAdmin(); loadItems();
  };

  return (
    <>
      <header>
        <b>UCU Campus Lost &amp; Found</b>
        <div>
          <span>{user ? `Hi, ${user.name} (${user.role}) ` : ''}</span>
          <button onClick={() => setView('home')}>Home</button>
          <button onClick={() => setView('report')}>Report</button>
          <button onClick={() => { setView('mine'); loadMine(); }}>My Items</button>
          <button onClick={() => { setView('admin'); loadAdmin(); }}>Admin</button>
          {!user && <button onClick={() => setView('auth')}>Login</button>}
          {user && <button onClick={logout}>Logout</button>}
        </div>
      </header>

      <div className="wrap">
        {msg && <p className="card">{msg} <button onClick={() => setMsg('')}>x</button></p>}

        {view === 'home' && <>
          <h2>Browse Items</h2>
          <div className="card">
            <label>Search <input placeholder="Search..." value={filters.q} onChange={e => setFilters({ ...filters, q: e.target.value })} /></label>
            <select value={filters.type} onChange={e => setFilters({ ...filters, type: e.target.value })}>
              <option value="">All Types</option><option value="lost">Lost</option><option value="found">Found</option>
            </select>
            <select value={filters.category} onChange={e => setFilters({ ...filters, category: e.target.value })}>
              <option value="">All Categories</option><option>Keys</option><option>ID</option><option>Phone</option><option>Bag</option><option>Other</option>
            </select>
            <input placeholder="Filter by location" value={filters.location} onChange={e => setFilters({ ...filters, location: e.target.value })} />
            <label>Date <input type="date" value={filters.date} onChange={e => setFilters({ ...filters, date: e.target.value })} /></label>
          </div>
          {loading ? <p>Loading...</p> : <div className="grid">
            {items.length === 0 ? <p>No items found</p> : items.map(i => (
              <div className="card" key={i.id}>
                <b>{i.title}</b><br />
                <span className={`badge ${i.type}`}>{i.type?.toUpperCase()}</span>{' '}
                <span className={`badge ${i.status}`}>{i.status?.toUpperCase()}</span><br />
                {i.category} - {i.location}<br />{i.date_lost_found}<br />{i.description}<br />
                {i.photo_url && <img src={i.photo_url} alt={i.title} style={{ width: '100%' }} />}
                <button className="primary" onClick={() => openItem(i.id)}>View / Claim</button>
              </div>
            ))}
          </div>}
        </>}

        {view === 'auth' && <>
          <form className="card" onSubmit={register}>
            <h3>Register</h3>
            <label>Full Name <input name="name" required /></label>
            <label>Email <input name="email" type="email" required /></label>
            <label>Password <input name="password" type="password" required minLength={6} /></label>
            <button className="primary">Register</button>
          </form>
          <form className="card" onSubmit={login}>
            <h3>Login</h3>
            <label>Email <input name="email" type="email" required /></label>
            <label>Password <input name="password" type="password" required /></label>
            <button className="primary">Login</button>
          </form>
        </>}

        {view === 'report' && <form className="card" onSubmit={reportItem}>
          <h3>Report Item</h3>
          <select name="type"><option value="lost">Lost</option><option value="found">Found</option></select>
          <input name="title" placeholder="Title e.g. Keys" required />
          <select name="category"><option>Keys</option><option>ID</option><option>Phone</option><option>Bag</option><option>Other</option></select>
          <textarea name="description" placeholder="Public description - DO NOT put secret details" required />
          <textarea name="private_details" placeholder="Private details (Found only)" />
          <input name="location" placeholder="Location e.g. N5B" required />
          <input name="date" type="date" required />
          <input name="photo_url" placeholder="Photo URL (optional)" />
          <button className="primary">Submit Report</button>
        </form>}

       {view === 'mine' && <>
  <h3>My Reports</h3>
  {myItems.map(i => <div className="card" key={i.id}>{i.title} - {i.status} - {i.type}{' '}
    {i.status !== 'returned' && <button onClick={() => setEditingItem(i)}>Edit</button>}
  </div>)}

  {editingItem && <form className="card" onSubmit={editItem}>
    <h3>Edit: {editingItem.title}</h3>
    <input name="title" defaultValue={editingItem.title} required />
    <select name="category" defaultValue={editingItem.category}><option>Keys</option><option>ID</option><option>Phone</option><option>Bag</option><option>Other</option></select>
    <textarea name="description" defaultValue={editingItem.description} required />
    <textarea name="private_details" defaultValue={editingItem.private_details || ''} placeholder="Private details" />
    <input name="location" defaultValue={editingItem.location} required />
    <input name="date" type="date" defaultValue={editingItem.date_lost_found?.slice(0,10)} required />
    <input name="photo_url" defaultValue={editingItem.photo_url || ''} placeholder="Photo URL" />
    <button className="primary">Save Changes</button>{' '}
    <button type="button" onClick={() => setEditingItem(null)}>Cancel</button>
  </form>}
</>}

        {view === 'detail' && currentItem && <>
          <div className="card">
            <h3>{currentItem.title}</h3>
            <span className={`badge ${currentItem.type}`}>{currentItem.type}</span>{' '}
            <span className={`badge ${currentItem.status}`}>{currentItem.status}</span>
            <p>{currentItem.category} - {currentItem.location} - {currentItem.date_lost_found}</p>
            <p>{currentItem.description}</p>
            {currentItem.private_details && <p><b>Private:</b> {currentItem.private_details}</p>}
          </div>
          {currentItem.type === 'found' && currentItem.status !== 'returned' && (
            <form className="card" onSubmit={submitClaim}>
              <h3>Claim This Item</h3>
              <textarea name="evidence" placeholder="Prove it is yours" required />
              <button className="primary">Submit Claim</button>
            </form>
          )}
        </>}

        {view === 'admin' && <>
          <h3>Admin Dashboard</h3>
          {user?.role !== 'admin' ? <p>Admin only. Login as admin.</p> :
            adminClaims.map(c => (
              <div className="card" key={c.id}>
                <b>{c.title}</b> - Claim by {c.claimant_name}<br />
                Evidence: {c.evidence}<br />Private: {c.private_details || ''}<br />Status: {c.status}<br />
                <input id={`reason-${c.id}`} placeholder="Admin reason if rejecting" />
                <button onClick={() => decide(c.id, 'approved', document.getElementById(`reason-${c.id}`).value)}>Approve</button>{' '}
                <button onClick={() => decide(c.id, 'rejected', document.getElementById(`reason-${c.id}`).value)}>Reject</button>{' '}
                <button onClick={() => confirmReturn(c.item_id)}>Confirm Return</button>
              </div>
            ))}
        </>}
      </div>
    </>
  );
}