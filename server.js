const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'database', 'hausku_db.json');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
}

// Optional GitHub Sync config (set env vars if hosting on a server and syncing DB commits back to GitHub)
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
const GITHUB_REPO = process.env.GITHUB_REPO || 'websprodigital/Hausku';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';

const VALID_STATUSES = ['Menunggu', 'Diproses', 'Dikirim', 'Selesai', 'Dibatalkan'];

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Protect internal database directory from direct unintended mutations while still allowing read-only inspection via API
app.use(express.static(__dirname, {
  index: 'index.html',
  dotfiles: 'ignore',
}));

function readDb() {
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw);
}

function writeDb(data) {
  data.meta = data.meta || {};
  data.meta.updatedAt = new Date().toISOString();
  const tempPath = `${DB_PATH}.tmp`;
  const serialized = JSON.stringify(data, null, 2) + '\n';
  fs.writeFileSync(tempPath, serialized, 'utf8');
  fs.renameSync(tempPath, DB_PATH);
  if (GITHUB_TOKEN) {
    syncDbToGitHub(serialized).catch((err) => {
      console.error('[GitHub Sync Error]', err.message);
    });
  }
}

async function syncDbToGitHub(serializedContent) {
  const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/contents/database/hausku_db.json`;
  const headers = {
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'hausku-db-sync',
    'Content-Type': 'application/json',
  };

  let sha;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, { headers });
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing.sha;
  }

  const body = {
    message: `chore(db): update hausku_db.json (${new Date().toISOString()})`,
    content: Buffer.from(serializedContent, 'utf8').toString('base64'),
    branch: GITHUB_BRANCH,
  };
  if (sha) body.sha = sha;

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });

  if (!putRes.ok) {
    const text = await putRes.text();
    throw new Error(`HTTP ${putRes.status}: ${text}`);
  }
}

function computeStats(db) {
  const activeOrders = db.orders.filter((o) => o.status !== 'Dibatalkan');
  const totalOrders = db.orders.length;
  const totalBottles = activeOrders.reduce((sum, o) => sum + (o.totalBottles || 0), 0);
  const totalRevenue = activeOrders.reduce((sum, o) => sum + (o.total || 0), 0);
  const pendingOrders = db.orders.filter((o) => o.status === 'Menunggu').length;
  return { totalOrders, pendingOrders, totalBottles, totalRevenue };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'HAUSKU Database API', timestamp: new Date().toISOString() });
});

// Get products & store metadata
app.get('/api/products', (_req, res) => {
  try {
    const db = readDb();
    res.json({
      meta: db.meta,
      products: db.products.filter((p) => p.active !== false),
    });
  } catch (err) {
    res.status(500).json({ error: 'Gagal membaca database produk.', details: err.message });
  }
});

// Get all orders + statistics
app.get('/api/orders', (_req, res) => {
  try {
    const db = readDb();
    res.json({
      stats: computeStats(db),
      products: db.products,
      orders: db.orders,
    });
  } catch (err) {
    res.status(500).json({ error: 'Gagal membaca database pesanan.', details: err.message });
  }
});

// Create new order and persist to database/hausku_db.json
app.post('/api/orders', (req, res) => {
  try {
    const { customerName, customerPhone, customerAddress, paymentMethod, notes, items } = req.body || {};

    if (!customerName || !customerPhone || !customerAddress) {
      return res.status(400).json({ error: 'Nama, Nomor WhatsApp, dan Alamat Pengiriman wajib diisi.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Keranjang pesanan tidak boleh kosong.' });
    }

    const db = readDb();
    const validatedItems = [];

    for (const item of items) {
      const product = db.products.find((p) => p.id === item.productId);
      const qty = Number(item.qty);
      if (!product || !Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({ error: `Produk atau jumlah tidak valid: ${item.productId}` });
      }
      validatedItems.push({
        productId: product.id,
        name: product.name,
        volume: product.volume,
        unitPrice: product.price,
        qty,
        lineTotal: product.price * qty,
      });
    }

    // Decrement stock safely
    for (const vi of validatedItems) {
      const prod = db.products.find((p) => p.id === vi.productId);
      if (prod && typeof prod.stock === 'number') {
        prod.stock = Math.max(0, prod.stock - vi.qty);
      }
    }

    const totalBottles = validatedItems.reduce((sum, i) => sum + i.qty, 0);
    const subtotal = validatedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const freeShippingMin = db.meta?.freeShippingMin ?? 50000;
    const shippingFee = db.meta?.shippingFee ?? 8000;
    const shipping = subtotal >= freeShippingMin ? 0 : shippingFee;
    const total = subtotal + shipping;

    db.orderSeq = (db.orderSeq || 0) + 1;
    const orderId = `HSK-${String(db.orderSeq).padStart(4, '0')}`;

    const newOrder = {
      orderId,
      createdAt: new Date().toISOString(),
      customerName: String(customerName).trim(),
      customerPhone: String(customerPhone).trim(),
      customerAddress: String(customerAddress).trim(),
      paymentMethod: String(paymentMethod || 'QRIS').trim(),
      notes: notes ? String(notes).trim() : '',
      items: validatedItems,
      totalBottles,
      subtotal,
      shipping,
      total,
      status: 'Menunggu',
    };

    db.orders.unshift(newOrder);
    writeDb(db);

    res.status(201).json({ ok: true, order: newOrder });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menyimpan pesanan ke database.', details: err.message });
  }
});

// Update order status
app.patch('/api/orders/:orderId/status', (req, res) => {
  try {
    const { status } = req.body || {};
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Status tidak valid. Pilih salah satu: ${VALID_STATUSES.join(', ')}` });
    }
    const db = readDb();
    const order = db.orders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    writeDb(db);
    res.json({ ok: true, order });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui status pesanan.', details: err.message });
  }
});

// Delete order
app.delete('/api/orders/:orderId', (req, res) => {
  try {
    const db = readDb();
    const idx = db.orders.findIndex((o) => o.orderId === req.params.orderId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    db.orders.splice(idx, 1);
    writeDb(db);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus pesanan.', details: err.message });
  }
});

// Export orders to CSV
app.get('/api/export/orders.csv', (_req, res) => {
  try {
    const db = readDb();
    const header = ['Order ID', 'Waktu', 'Nama Pemesan', 'WhatsApp', 'Alamat', 'Pembayaran', 'Detail Botol', 'Total Botol', 'Subtotal', 'Ongkir', 'Total Bayar', 'Status', 'Catatan'];
    const escapeCsv = (val) => `"${String(val ?? '').replaceAll('"', '""')}"`;

    const rows = db.orders.map((o) => [
      o.orderId,
      o.createdAt,
      o.customerName,
      o.customerPhone,
      o.customerAddress,
      o.paymentMethod,
      (o.items || []).map((i) => `${i.qty}x ${i.name}`).join('; '),
      o.totalBottles,
      o.subtotal,
      o.shipping,
      o.total,
      o.status,
      o.notes || '',
    ].map(escapeCsv).join(','));

    const csv = [header.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hausku_orders.csv"');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: 'Gagal mengekspor CSV.', details: err.message });
  }
});

// Register customer account into database/hausku_db.json
app.post('/api/auth/register', (req, res) => {
  try {
    const { name, identifier, phone, address, password } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanId = String(identifier || '').trim().toLowerCase();
    const rawPass = String(password || '');

    if (!cleanName || !cleanId || rawPass.length < 6) {
      return res.status(400).json({ error: 'Nama, Email/WhatsApp, dan Kata Sandi (min. 6 karakter) wajib diisi.' });
    }

    const db = readDb();
    db.users = Array.isArray(db.users) ? db.users : [];
    const exists = db.users.find((u) => u.identifier === cleanId);
    if (exists) {
      return res.status(409).json({ error: 'Akun dengan Email/WhatsApp tersebut sudah terdaftar. Silakan Sign In.' });
    }

    const inferredPhone = String(phone || '').trim() || (/^[0-9+\-\s]{8,}$/.test(cleanId) ? cleanId : '');
    const newUser = {
      id: 'USR-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
      name: cleanName,
      identifier: cleanId,
      phone: inferredPhone,
      address: String(address || '').trim(),
      passwordHash: hashPassword(rawPass),
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    writeDb(db);

    const { passwordHash, ...safeUser } = newUser;
    res.status(201).json({ ok: true, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: 'Gagal mendaftarkan akun.', details: err.message });
  }
});

// Sign In customer account against database/hausku_db.json
app.post('/api/auth/login', (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    const cleanId = String(identifier || '').trim().toLowerCase();
    const rawPass = String(password || '');

    if (!cleanId || !rawPass) {
      return res.status(400).json({ error: 'Email/WhatsApp dan Kata Sandi wajib diisi.' });
    }

    const db = readDb();
    const users = Array.isArray(db.users) ? db.users : [];
    const user = users.find((u) => u.identifier === cleanId);
    if (!user || !verifyPassword(rawPass, user.passwordHash)) {
      return res.status(401).json({ error: 'Email/WhatsApp atau Kata Sandi tidak sesuai.' });
    }

    const { passwordHash, ...safeUser } = user;
    res.json({ ok: true, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memproses Sign In.', details: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`HAUSKU server & database berjalan di http://localhost:${PORT}`);
});
