// =========================================================
// SERVER TOKO ONLINE
// Node.js + Express + MySQL (XAMPP)
// =========================================================
const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

// Koneksi ke MySQL. Default sesuai XAMPP (user root, password kosong).
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'toko_online',
  waitForConnections: true,
  connectionLimit: 10,
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Helper ----------

// Error yang membawa status HTTP (400 = input salah, 404 = tidak ada, dst)
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Membungkus route async supaya error otomatis masuk ke error handler
const bungkus = (fn) => (req, res, next) => fn(req, res).catch(next);

// Validasi input produk (dipakai untuk POST dan PUT)
function validasiProduk(body) {
  const nama = String(body.nama || '').trim();
  const kategori = String(body.kategori || '').trim();
  const harga = Number(body.harga);
  const stok = Number(body.stok);
  const gambar = String(body.gambar || '').trim();
  const deskripsi = String(body.deskripsi || '').trim();

  if (!nama) throw new HttpError(400, 'Nama produk wajib diisi.');
  if (!kategori) throw new HttpError(400, 'Kategori wajib diisi.');
  if (!Number.isInteger(harga) || harga < 0) throw new HttpError(400, 'Harga harus bilangan bulat 0 atau lebih.');
  if (!Number.isInteger(stok) || stok < 0) throw new HttpError(400, 'Stok harus bilangan bulat 0 atau lebih.');

  return { nama, kategori, harga, stok, gambar, deskripsi };
}

// ---------- API PRODUK (CRUD) ----------

// READ: daftar produk, bisa dicari (?cari=kaos) dan difilter (?kategori=Pakaian)
app.get('/api/produk', bungkus(async (req, res) => {
  const { cari, kategori } = req.query;
  let sql = 'SELECT * FROM produk WHERE 1=1';
  const params = [];

  if (cari) {
    sql += ' AND nama LIKE ?';
    params.push(`%${cari}%`);
  }
  if (kategori) {
    sql += ' AND kategori = ?';
    params.push(kategori);
  }
  sql += ' ORDER BY id DESC';

  const [rows] = await pool.query(sql, params);
  res.json(rows);
}));

// READ: daftar kategori (untuk dropdown filter)
app.get('/api/kategori', bungkus(async (req, res) => {
  const [rows] = await pool.query('SELECT DISTINCT kategori FROM produk ORDER BY kategori');
  res.json(rows.map((r) => r.kategori));
}));

// READ: satu produk
app.get('/api/produk/:id', bungkus(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM produk WHERE id = ?', [req.params.id]);
  if (rows.length === 0) throw new HttpError(404, 'Produk tidak ditemukan.');
  res.json(rows[0]);
}));

// CREATE: tambah produk
app.post('/api/produk', bungkus(async (req, res) => {
  const p = validasiProduk(req.body);
  const [hasil] = await pool.query(
    'INSERT INTO produk (nama, kategori, harga, stok, gambar, deskripsi) VALUES (?, ?, ?, ?, ?, ?)',
    [p.nama, p.kategori, p.harga, p.stok, p.gambar, p.deskripsi]
  );
  const [rows] = await pool.query('SELECT * FROM produk WHERE id = ?', [hasil.insertId]);
  res.status(201).json(rows[0]);
}));

// UPDATE: ubah produk
app.put('/api/produk/:id', bungkus(async (req, res) => {
  const p = validasiProduk(req.body);
  const [ada] = await pool.query('SELECT id FROM produk WHERE id = ?', [req.params.id]);
  if (ada.length === 0) throw new HttpError(404, 'Produk tidak ditemukan.');

  await pool.query(
    'UPDATE produk SET nama = ?, kategori = ?, harga = ?, stok = ?, gambar = ?, deskripsi = ? WHERE id = ?',
    [p.nama, p.kategori, p.harga, p.stok, p.gambar, p.deskripsi, req.params.id]
  );
  const [rows] = await pool.query('SELECT * FROM produk WHERE id = ?', [req.params.id]);
  res.json(rows[0]);
}));

// DELETE: hapus produk
app.delete('/api/produk/:id', bungkus(async (req, res) => {
  const [ada] = await pool.query('SELECT id FROM produk WHERE id = ?', [req.params.id]);
  if (ada.length === 0) throw new HttpError(404, 'Produk tidak ditemukan.');

  try {
    await pool.query('DELETE FROM produk WHERE id = ?', [req.params.id]);
  } catch (err) {
    // Produk yang sudah pernah dipesan tidak boleh dihapus (aturan FOREIGN KEY)
    if (err.errno === 1451) {
      throw new HttpError(409, 'Produk ini sudah pernah dipesan, jadi tidak bisa dihapus.');
    }
    throw err;
  }
  res.json({ pesan: 'Produk berhasil dihapus.' });
}));

// ---------- API PESANAN ----------

// CREATE: checkout. Harga dihitung ulang di server (jangan percaya harga dari browser).
app.post('/api/pesanan', bungkus(async (req, res) => {
  const nama = String(req.body.nama || '').trim();
  const alamat = String(req.body.alamat || '').trim();
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  if (!nama) throw new HttpError(400, 'Nama pembeli wajib diisi.');
  if (!alamat) throw new HttpError(400, 'Alamat wajib diisi.');
  if (items.length === 0) throw new HttpError(400, 'Keranjang masih kosong.');

  // Gabungkan item dengan id produk yang sama
  const gabungan = new Map();
  for (const item of items) {
    const id = Number(item.id_produk);
    const jumlah = Number(item.jumlah);
    if (!Number.isInteger(id) || !Number.isInteger(jumlah) || jumlah < 1) {
      throw new HttpError(400, 'Data keranjang tidak valid.');
    }
    gabungan.set(id, (gabungan.get(id) || 0) + jumlah);
  }

  const conn = await pool.getConnection();
  try {
    // Transaksi: semua langkah berhasil, atau semuanya dibatalkan
    await conn.beginTransaction();

    let total = 0;
    const baris = [];

    for (const [id, jumlah] of gabungan) {
      // FOR UPDATE: kunci baris supaya stok tidak balapan dengan pembeli lain
      const [rows] = await conn.query('SELECT id, nama, harga, stok FROM produk WHERE id = ? FOR UPDATE', [id]);
      if (rows.length === 0) throw new HttpError(400, `Produk dengan id ${id} tidak ditemukan.`);

      const produk = rows[0];
      if (produk.stok < jumlah) {
        throw new HttpError(400, `Stok "${produk.nama}" tidak cukup (sisa ${produk.stok}).`);
      }
      total += produk.harga * jumlah;
      baris.push({ id, jumlah, harga: produk.harga });
    }

    const [pesanan] = await conn.query(
      'INSERT INTO pesanan (nama_pembeli, alamat, total) VALUES (?, ?, ?)',
      [nama, alamat, total]
    );

    for (const b of baris) {
      await conn.query(
        'INSERT INTO detail_pesanan (id_pesanan, id_produk, jumlah, harga_satuan) VALUES (?, ?, ?, ?)',
        [pesanan.insertId, b.id, b.jumlah, b.harga]
      );
      await conn.query('UPDATE produk SET stok = stok - ? WHERE id = ?', [b.jumlah, b.id]);
    }

    await conn.commit();
    res.status(201).json({ id: pesanan.insertId, total });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// READ: daftar pesanan (untuk halaman admin)
app.get('/api/pesanan', bungkus(async (req, res) => {
  const [rows] = await pool.query(`
    SELECT p.id, p.nama_pembeli, p.alamat, p.total, p.created_at,
           SUM(d.jumlah) AS jumlah_barang
    FROM pesanan p
    JOIN detail_pesanan d ON d.id_pesanan = p.id
    GROUP BY p.id
    ORDER BY p.id DESC
  `);
  res.json(rows);
}));

// ---------- Error handler ----------
app.use((err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ pesan: err.message });
  }
  console.error(err);
  if (err.code === 'ECONNREFUSED' || err.code === 'ER_BAD_DB_ERROR' || err.code === 'ER_ACCESS_DENIED_ERROR') {
    return res.status(500).json({ pesan: 'Tidak bisa terhubung ke database. Pastikan MySQL di XAMPP sudah Start dan database.sql sudah dijalankan.' });
  }
  res.status(500).json({ pesan: 'Terjadi kesalahan di server.' });
});

app.listen(PORT, () => {
  console.log(`Toko online jalan di http://localhost:${PORT}`);
  console.log(`Halaman admin: http://localhost:${PORT}/admin.html`);
});
