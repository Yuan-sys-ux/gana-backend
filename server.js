const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const jwtSecret = process.env.JWT_SECRET || 'gana_erp_secret_key_2026';

// Middleware to authenticate JWT token
const authenticateToken = (req, res, next) => {
  // Bypass login route
  if (req.originalUrl === '/api/auth/login') {
    return next();
  }

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ success: false, message: 'Akses ditolak, token tidak ditemukan' });
  }

  jwt.verify(token, jwtSecret, (err, decoded) => {
    if (err) {
      return res.status(403).json({ success: false, message: 'Token tidak valid atau kedaluwarsa' });
    }
    req.user = decoded;
    next();
  });
};

app.use('/api', authenticateToken);

// Database connection pool configuration
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'gana_erp',
  port: parseInt(process.env.DB_PORT || '3306')
};

let pool;
try {
  pool = mysql.createPool(dbConfig);
  console.log('Connected to MySQL pool database successfully');

  // Auto-migration for pembelian updated_at column
  (async () => {
    try {
      const conn = await pool.getConnection();
      const [columns] = await conn.query('DESCRIBE pembelian');
      const hasUpdatedAt = columns.some(col => col.Field === 'updated_at');
      if (!hasUpdatedAt) {
        await conn.query('ALTER TABLE pembelian ADD COLUMN updated_at timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
        console.log('Successfully added updated_at column to pembelian table');
      }
      conn.release();
    } catch (e) {
      console.error('Error running auto-migration for pembelian:', e);
    }
  })();
} catch (err) {
  console.error('Failed to create MySQL pool:', err);
}

// ----------------------------------------------------
// AUTHENTICATION
// ----------------------------------------------------
app.post('/api/auth/login', async (req, res) => {
  const { username, password, role } = req.body;
  
  if (!username || !password || !role) {
    return res.status(400).json({ success: false, message: 'Harap isi semua kolom' });
  }

  let tableName = '';
  let idCol = '';
  let nameCol = '';

  switch (role) {
    case 'admin':
      tableName = 'admins';
      idCol = 'id_admin';
      nameCol = 'nama_admin';
      break;
    case 'owner':
      tableName = 'owners';
      idCol = 'id_owner';
      nameCol = 'nama_owner';
      break;
    case 'sales':
      tableName = 'sales';
      idCol = 'id_sales';
      nameCol = 'nama_sales';
      break;
    case 'staff_gudang':
      tableName = 'staff_gudang';
      idCol = 'id_staff';
      nameCol = 'nama_staff';
      break;
    case 'kepala_gudang':
      tableName = 'kepala_gudang';
      idCol = 'id_kepala';
      nameCol = 'nama_kepala';
      break;
    default:
      return res.status(400).json({ success: false, message: 'Role tidak valid' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT * FROM ${tableName} WHERE username = ? AND is_active = 1`,
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Username tidak ditemukan atau tidak aktif' });
    }

    const user = rows[0];
    // Verify password using bcrypt hash comparison
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Password salah' });
    }

    // Generate a real JWT token
    const token = jwt.sign(
      { id: user[idCol], role, name: user[nameCol] },
      jwtSecret,
      { expiresIn: '24h' }
    );

    return res.json({
      success: true,
      token,
      data: {
        id: user[idCol],
        role,
        nama: user[nameCol]
      }
    });
  } catch (err) {
    console.error('Auth Login Error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
});

// ----------------------------------------------------
// USERS CRUD (admins, sales, owners, staff, kepala)
// ----------------------------------------------------

// GET all users (aggregated for admin panel)
app.get('/api/users', async (req, res) => {
  try {
    const [admins] = await pool.query('SELECT id_admin as id, username, nama_admin as nama, "Admin" as role, is_active FROM admins');
    const [sales] = await pool.query('SELECT id_sales as id, username, nama_sales as nama, "Sales" as role, is_active FROM sales');
    const [owners] = await pool.query('SELECT id_owner as id, username, nama_owner as nama, "Owner" as role, is_active FROM owners');
    const [staff] = await pool.query('SELECT id_staff as id, username, nama_staff as nama, "Staff Gudang" as role, is_active FROM staff_gudang');
    const [kepala] = await pool.query('SELECT id_kepala as id, username, nama_kepala as nama, "Kepala Gudang" as role, is_active FROM kepala_gudang');

    const allUsers = [...admins, ...sales, ...owners, ...staff, ...kepala];
    res.json(allUsers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal mengambil data user' });
  }
});

// Admins
app.get('/api/admins', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id_admin as id, username, nama_admin as name, is_active FROM admins');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.post('/api/admins', async (req, res) => {
  const { username, password, nama_admin, is_active } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password || 'admin123', 10);
    const [result] = await pool.query(
      'INSERT INTO admins (username, password, nama_admin, is_active) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, nama_admin, is_active !== undefined ? is_active : 1]
    );
    res.status(201).json({ id: result.insertId, username, nama_admin, is_active });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.put('/api/admins/:id', async (req, res) => {
  const { username, password, nama_admin, is_active } = req.body;
  const { id } = req.params;
  try {
    let query = 'UPDATE admins SET username = ?, nama_admin = ?, is_active = ?';
    let params = [username, nama_admin, is_active];
    if (password) {
      query += ', password = ?';
      const hashedPassword = await bcrypt.hash(password, 10);
      params.push(hashedPassword);
    }
    query += ' WHERE id_admin = ?';
    params.push(id);
    await pool.query(query, params);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.delete('/api/admins/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM admins WHERE id_admin = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Sales
app.get('/api/sales', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id_sales as id, username, nama_sales as name, no_hp, is_active FROM sales');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.post('/api/sales', async (req, res) => {
  const { username, password, nama_sales, no_hp, is_active } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password || 'sales123', 10);
    const [result] = await pool.query(
      'INSERT INTO sales (username, password, nama_sales, no_hp, is_active) VALUES (?, ?, ?, ?, ?)',
      [username, hashedPassword, nama_sales, no_hp || null, is_active !== undefined ? is_active : 1]
    );
    res.status(201).json({ id: result.insertId, username, nama_sales, is_active });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.put('/api/sales/:id', async (req, res) => {
  const { username, password, nama_sales, no_hp, is_active } = req.body;
  const { id } = req.params;
  try {
    let query = 'UPDATE sales SET username = ?, nama_sales = ?, no_hp = ?, is_active = ?';
    let params = [username, nama_sales, no_hp, is_active];
    if (password) {
      query += ', password = ?';
      const hashedPassword = await bcrypt.hash(password, 10);
      params.push(hashedPassword);
    }
    query += ' WHERE id_sales = ?';
    params.push(id);
    await pool.query(query, params);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.delete('/api/sales/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM sales WHERE id_sales = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Owners
app.get('/api/owners', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id_owner as id, username, nama_owner as name, is_active FROM owners');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.post('/api/owners', async (req, res) => {
  const { username, password, nama_owner, is_active } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password || 'owner123', 10);
    const [result] = await pool.query(
      'INSERT INTO owners (username, password, nama_owner, is_active) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, nama_owner, is_active !== undefined ? is_active : 1]
    );
    res.status(201).json({ id: result.insertId, username, nama_owner, is_active });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.put('/api/owners/:id', async (req, res) => {
  const { username, password, nama_owner, is_active } = req.body;
  const { id } = req.params;
  try {
    let query = 'UPDATE owners SET username = ?, nama_owner = ?, is_active = ?';
    let params = [username, nama_owner, is_active];
    if (password) {
      query += ', password = ?';
      const hashedPassword = await bcrypt.hash(password, 10);
      params.push(hashedPassword);
    }
    query += ' WHERE id_owner = ?';
    params.push(id);
    await pool.query(query, params);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.delete('/api/owners/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM owners WHERE id_owner = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Staff Gudang
app.get('/api/staff', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id_staff as id, username, nama_staff as name, is_active FROM staff_gudang');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.post('/api/staff', async (req, res) => {
  const { username, password, nama_staff, is_active } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password || 'staff123', 10);
    const [result] = await pool.query(
      'INSERT INTO staff_gudang (username, password, nama_staff, is_active) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, nama_staff, is_active !== undefined ? is_active : 1]
    );
    res.status(201).json({ id: result.insertId, username, nama_staff, is_active });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.put('/api/staff/:id', async (req, res) => {
  const { username, password, nama_staff, is_active } = req.body;
  const { id } = req.params;
  try {
    let query = 'UPDATE staff_gudang SET username = ?, nama_staff = ?, is_active = ?';
    let params = [username, nama_staff, is_active];
    if (password) {
      query += ', password = ?';
      const hashedPassword = await bcrypt.hash(password, 10);
      params.push(hashedPassword);
    }
    query += ' WHERE id_staff = ?';
    params.push(id);
    await pool.query(query, params);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.delete('/api/staff/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM staff_gudang WHERE id_staff = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Kepala Gudang
app.get('/api/kepala', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id_kepala as id, username, nama_kepala as name, is_active FROM kepala_gudang');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.post('/api/kepala', async (req, res) => {
  const { username, password, nama_kepala, is_active } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password || 'gudang123', 10);
    const [result] = await pool.query(
      'INSERT INTO kepala_gudang (username, password, nama_kepala, is_active) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, nama_kepala, is_active !== undefined ? is_active : 1]
    );
    res.status(201).json({ id: result.insertId, username, nama_kepala, is_active });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.put('/api/kepala/:id', async (req, res) => {
  const { username, password, nama_kepala, is_active } = req.body;
  const { id } = req.params;
  try {
    let query = 'UPDATE kepala_gudang SET username = ?, nama_kepala = ?, is_active = ?';
    let params = [username, nama_kepala, is_active];
    if (password) {
      query += ', password = ?';
      const hashedPassword = await bcrypt.hash(password, 10);
      params.push(hashedPassword);
    }
    query += ' WHERE id_kepala = ?';
    params.push(id);
    await pool.query(query, params);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.delete('/api/kepala/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM kepala_gudang WHERE id_kepala = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ----------------------------------------------------
// PRODUCTS CRUD
// ----------------------------------------------------
app.get('/api/produk', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.id_produk AS id, p.id_kategori, p.brand, p.nama_produk AS name, p.nama_produk AS nama, p.sae, p.kemasan, p.grade, p.tipe_kendaraan, p.stok_total_karton AS stokKarton, p.harga_het AS harga, p.is_active, k.nama_kategori AS kategori 
      FROM produk p
      LEFT JOIN kategori k ON p.id_kategori = k.id_kategori
      WHERE p.is_active = 1
      ORDER BY p.id_produk DESC
    `);
    
    // Map stokLiter based on kemasan volume
    const mapped = rows.map(p => {
      const volumeMatch = p.kemasan ? p.kemasan.match(/(\d+)/) : null;
      const volume = volumeMatch ? parseInt(volumeMatch[1]) : 4;
      return {
        ...p,
        stokLiter: (p.stokKarton || 0) * volume
      };
    });

    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/produk', async (req, res) => {
  const { brand, nama, sae, kemasan, kategori, harga, stokKarton, grade, tipe_kendaraan } = req.body;
  try {
    // 1. Get or create category
    let categoryId = null;
    if (kategori) {
      const [catRows] = await pool.query('SELECT id_kategori FROM kategori WHERE nama_kategori = ?', [kategori]);
      if (catRows.length > 0) {
        categoryId = catRows[0].id_kategori;
      } else {
        const [catInsert] = await pool.query('INSERT INTO kategori (nama_kategori) VALUES (?)', [kategori]);
        categoryId = catInsert.insertId;
      }
    }

    // 2. Insert product
    const [result] = await pool.query(`
      INSERT INTO produk (id_kategori, brand, nama_produk, sae, kemasan, grade, tipe_kendaraan, stok_total_karton, harga_het, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `, [categoryId, brand, nama, sae || null, kemasan || null, grade || null, tipe_kendaraan || null, Number(stokKarton) || 0, Number(harga) || 0]);

    res.status(201).json({
      id: result.insertId,
      id_kategori: categoryId,
      brand,
      nama,
      name: nama,
      sae,
      kemasan,
      kategori,
      harga,
      stokKarton
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/produk/:id', async (req, res) => {
  const { brand, nama, sae, kemasan, kategori, harga, stokKarton, grade, tipe_kendaraan } = req.body;
  const { id } = req.params;
  try {
    // 1. Get or create category
    let categoryId = null;
    if (kategori) {
      const [catRows] = await pool.query('SELECT id_kategori FROM kategori WHERE nama_kategori = ?', [kategori]);
      if (catRows.length > 0) {
        categoryId = catRows[0].id_kategori;
      } else {
        const [catInsert] = await pool.query('INSERT INTO kategori (nama_kategori) VALUES (?)', [kategori]);
        categoryId = catInsert.insertId;
      }
    }

    // 2. Update product
    await pool.query(`
      UPDATE produk 
      SET id_kategori = ?, brand = ?, nama_produk = ?, sae = ?, kemasan = ?, grade = ?, tipe_kendaraan = ?, stok_total_karton = ?, harga_het = ?
      WHERE id_produk = ?
    `, [categoryId, brand, nama, sae, kemasan, grade, tipe_kendaraan, Number(stokKarton), Number(harga), id]);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/produk/:id', async (req, res) => {
  try {
    await pool.query('UPDATE produk SET is_active = 0 WHERE id_produk = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ----------------------------------------------------
// CUSTOMERS (PELANGGAN) CRUD
// ----------------------------------------------------
app.get('/api/pelanggan', async (req, res) => {
  try {
    const query = `
      SELECT p.id_pelanggan AS id, p.nama_bengkel AS name, p.nama_bengkel AS nama, p.username, p.password, p.is_active,
             a.detail_alamat AS address, a.telp_bengkel AS phone, a.label_alamat AS city, a.label_alamat AS kota
      FROM pelanggan p
      LEFT JOIN alamat_bengkel a ON p.id_pelanggan = a.id_pelanggan
      WHERE p.is_active = 1
    `;
    const [rows] = await pool.query(query);

    // Calculate outstanding dynamically from sales invoices that are not paid yet
    const mapped = await Promise.all(rows.map(async (p) => {
      // Sum outstanding
      const [outRows] = await pool.query(
        `SELECT SUM(total_netto) as outstanding FROM penjualan WHERE id_pelanggan = ? AND status_bayar = 'Belum Lunas'`,
        [p.id]
      );
      const outstandingVal = Number(outRows[0]?.outstanding) || 0;

      // Get last order date
      const [lastOrderRows] = await pool.query(
        `SELECT tgl_invoice FROM penjualan WHERE id_pelanggan = ? ORDER BY tgl_invoice DESC LIMIT 1`,
        [p.id]
      );
      
      let lastOrderDate = '-';
      if (lastOrderRows.length > 0) {
        const d = new Date(lastOrderRows[0].tgl_invoice);
        const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
        lastOrderDate = `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
      }

      return {
        ...p,
        outstanding: outstandingVal,
        lastOrder: lastOrderDate,
        status: p.is_active === 1 ? 'Active' : 'Inactive'
      };
    }));

    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/pelanggan', async (req, res) => {
  const { nama, alamat, telepon, kota, password } = req.body;
  try {
    // Generate username automatically if not provided
    const username = nama.toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(Math.random() * 100);
    const pwd = password || 'bengkel123';
    const hashedPassword = await bcrypt.hash(pwd, 10);

    // 1. Insert into pelanggan
    const [result] = await pool.query(
      'INSERT INTO pelanggan (nama_bengkel, username, password, is_active) VALUES (?, ?, ?, 1)',
      [nama, username, hashedPassword]
    );
    const id = result.insertId;

    // 2. Insert into alamat_bengkel
    await pool.query(
      'INSERT INTO alamat_bengkel (id_pelanggan, label_alamat, detail_alamat, telp_bengkel) VALUES (?, ?, ?, ?)',
      [id, kota || 'Banjarmasin', alamat || '-', telepon || '-']
    );

    res.status(201).json({
      success: true,
      data: {
        id,
        name: nama,
        nama,
        username,
        address: alamat,
        phone: telepon,
        city: kota,
        status: 'Active',
        outstanding: 0,
        lastOrder: '-'
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/pelanggan/:id', async (req, res) => {
  const { nama, alamat, telepon, kota, status, password } = req.body;
  const { id } = req.params;
  const is_active = status === 'Active' ? 1 : 0;
  try {
    // 1. Update pelanggan
    let query = 'UPDATE pelanggan SET nama_bengkel = ?, is_active = ?';
    let params = [nama, is_active];
    if (password) {
      query += ', password = ?';
      const hashedPassword = await bcrypt.hash(password, 10);
      params.push(hashedPassword);
    }
    query += ' WHERE id_pelanggan = ?';
    params.push(id);
    await pool.query(query, params);

    // 2. Check if address exists
    const [addrRows] = await pool.query('SELECT * FROM alamat_bengkel WHERE id_pelanggan = ?', [id]);
    if (addrRows.length > 0) {
      await pool.query(
        'UPDATE alamat_bengkel SET label_alamat = ?, detail_alamat = ?, telp_bengkel = ? WHERE id_pelanggan = ?',
        [kota || 'Banjarmasin', alamat || '-', telepon || '-', id]
      );
    } else {
      await pool.query(
        'INSERT INTO alamat_bengkel (id_pelanggan, label_alamat, detail_alamat, telp_bengkel) VALUES (?, ?, ?, ?)',
        [id, kota || 'Banjarmasin', alamat || '-', telepon || '-']
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/pelanggan/:id', async (req, res) => {
  try {
    await pool.query('UPDATE pelanggan SET is_active = 0 WHERE id_pelanggan = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ----------------------------------------------------
// ORDER/PENJUALAN CRUD
// ----------------------------------------------------
app.get('/api/penjualan', async (req, res) => {
  try {
    const query = `
      SELECT p.id_penjualan AS id, p.no_sj_customer AS id_transaksi, p.tgl_invoice AS date, p.updated_at,
             p.metode_bayar AS paymentMethod, p.status_bayar AS statusBayar, p.status_pengiriman AS status,
             p.total_netto AS total, c.nama_bengkel AS customer, s.nama_sales AS sales,
             a.detail_alamat AS address
      FROM penjualan p
      LEFT JOIN pelanggan c ON p.id_pelanggan = c.id_pelanggan
      LEFT JOIN sales s ON p.id_sales = s.id_sales
      LEFT JOIN alamat_bengkel a ON c.id_pelanggan = a.id_pelanggan
      ORDER BY p.tgl_invoice DESC
    `;
    const [rows] = await pool.query(query);

    // Fetch details for sales orders
    const detailsQuery = `
      SELECT dp.id_penjualan, dp.qty_beli AS qty_beli, dp.qty_dus AS qty_dus, dp.subtotal, 
             pr.id_produk AS id, pr.nama_produk AS name, pr.brand, pr.kemasan, pr.harga_het AS price
      FROM detail_penjualan dp
      JOIN produk pr ON dp.id_produk = pr.id_produk
    `;
    const [detailsRows] = await pool.query(detailsQuery);

    const detailsMap = {};
    detailsRows.forEach(d => {
      const orderId = d.id_penjualan;
      if (!detailsMap[orderId]) {
        detailsMap[orderId] = [];
      }
      detailsMap[orderId].push({
        id: d.id,
        name: d.name,
        brand: d.brand,
        kemasan: d.kemasan,
        qty: d.qty_dus || d.qty_beli, // Dus / Karton unit quantity
        qty_beli: d.qty_beli,
        qty_dus: d.qty_dus,
        price: d.price,
        subtotal: d.subtotal
      });
    });

    // Map rows to match frontend formatting
    const formatted = rows.map(r => {
      const d = new Date(r.date);
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const formattedDate = `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;

      // Status mapping: Diproses -> Approved, Dikirim -> Shipped, Diterima -> Delivered
      let statusStr = 'Approved';
      if (r.status === 'Dikirim') statusStr = 'Shipped';
      if (r.status === 'Diterima') statusStr = 'Delivered';

      const items = detailsMap[r.id] || [];
      const totalQty = items.reduce((acc, curr) => acc + (curr.qty_dus || 0), 0);

      return {
        ...r,
        id: r.id.toString(), // Keep ID as string or number
        invoiceId: r.id_transaksi || `INV-${r.id}`,
        date: formattedDate,
        status: statusStr,
        statusBayar: r.statusBayar === 'Lunas' ? 'Lunas' : 'Belum Lunas',
        updated_at: r.updated_at,
        dataDetail: items,
        qty: totalQty
      };
    });

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/penjualan', async (req, res) => {
  const { pelanggan_id, metode_bayar, total_netto, dataDetail } = req.body;
  
  if (!pelanggan_id || !metode_bayar || !total_netto || !dataDetail || dataDetail.length === 0) {
    return res.status(400).json({ success: false, message: 'Data pesanan tidak lengkap' });
  }

  // Generate a mock SJ number
  const sjNum = `SJ-${Date.now().toString().slice(-8)}`;
  
  // Map payment method
  const payMethod = metode_bayar.toLowerCase() === 'tempo' ? 'Tempo' : 'Cash';
  const payStatus = payMethod === 'Cash' ? 'Lunas' : 'Belum Lunas';

  // Calculate due date if tempo (default 14 days)
  let dueDate = null;
  if (payMethod === 'Tempo') {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    dueDate = d;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Find a valid sales_id (from req.body or fallback to first active sales)
    let salesId = req.body.sales_id || req.body.id_sales;
    if (!salesId) {
      const [salesRows] = await conn.query("SELECT id_sales FROM sales WHERE is_active = 1 LIMIT 1");
      if (salesRows.length > 0) {
        salesId = salesRows[0].id_sales;
      } else {
        salesId = 3; // default sales1 fallback
      }
    }

    // 1. Insert into penjualan
    const [result] = await conn.query(`
      INSERT INTO penjualan (id_pelanggan, id_sales, no_sj_customer, metode_bayar, tgl_jatuh_tempo, status_bayar, status_pengiriman, total_netto)
      VALUES (?, ?, ?, ?, ?, ?, 'Diproses', ?)
    `, [pelanggan_id, salesId, sjNum, payMethod, dueDate, payStatus, total_netto]);

    const orderId = result.insertId;

    // 2. Insert details
    for (const item of dataDetail) {
      // Calculate packaging quantity
      // Lookup product kemasan to determine volume per carton
      const [prodRows] = await conn.query('SELECT kemasan FROM produk WHERE id_produk = ?', [item.produk_id]);
      let volume = 4;
      if (prodRows.length > 0 && prodRows[0].kemasan) {
        const volMatch = prodRows[0].kemasan.match(/(\d+)/);
        volume = volMatch ? parseInt(volMatch[1]) : 4;
      }

      const qtyDus = Math.ceil(item.qty / volume);

      await conn.query(`
        INSERT INTO detail_penjualan (id_penjualan, id_produk, qty_beli, qty_dus, subtotal)
        VALUES (?, ?, ?, ?, ?)
      `, [orderId, item.produk_id, item.qty, qtyDus, item.qty * item.harga]);

      // Deduct product stock in carton
      await conn.query(`
        UPDATE produk 
        SET stok_total_karton = GREATEST(0, CAST(stok_total_karton AS SIGNED) - ?)
        WHERE id_produk = ?
      `, [qtyDus, item.produk_id]);

      // Log to stock history
      await conn.query(`
        INSERT INTO riwayat_stok (id_produk, tipe_perubahan, jumlah, keterangan)
        VALUES (?, 'Keluar', ?, ?)
      `, [item.produk_id, qtyDus, `DO-${orderId} (Penjualan)`]);
    }

    await conn.commit();
    res.status(201).json({ success: true, orderId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// Update order status/shipping
app.put('/api/penjualan/:id', async (req, res) => {
  const { status, statusBayar } = req.body;
  const { id } = req.params;

  try {
    let updates = [];
    let params = [];

    if (status) {
      // Map frontend status (Delivered, Shipped, Pending) to DB enum (Diproses, Dikirim, Diterima)
      let dbStatus = 'Diproses';
      if (status === 'Shipped') dbStatus = 'Dikirim';
      if (status === 'Delivered') dbStatus = 'Diterima';
      
      updates.push('status_pengiriman = ?');
      params.push(dbStatus);
    }

    if (statusBayar) {
      const dbPayStatus = statusBayar === 'Lunas' ? 'Lunas' : 'Belum Lunas';
      updates.push('status_bayar = ?');
      params.push(dbPayStatus);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'Tidak ada data untuk diupdate' });
    }

    params.push(id);
    await pool.query(`UPDATE penjualan SET ${updates.join(', ')} WHERE id_penjualan = ?`, params);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/penjualan/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM detail_penjualan WHERE id_penjualan = ?', [req.params.id]);
    await pool.query('DELETE FROM penjualan WHERE id_penjualan = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ----------------------------------------------------
// ----------------------------------------------------
// STOCK / RIWAYAT STOK
// ----------------------------------------------------
app.get('/api/stok', async (req, res) => {
  try {
    const query = `
      SELECT r.id_log AS id, r.id_produk, r.tipe_perubahan AS type, r.jumlah AS qty, r.keterangan AS ref, r.tgl_perubahan AS date, p.nama_produk AS product
      FROM riwayat_stok r
      LEFT JOIN produk p ON r.id_produk = p.id_produk
      ORDER BY r.tgl_perubahan DESC, r.id_log DESC
    `;
    const [rows] = await pool.query(query);

    // Get current stock levels to compute running balances backwards
    const [products] = await pool.query('SELECT id_produk, stok_total_karton FROM produk');
    const runningBalances = {};
    products.forEach(p => {
      runningBalances[p.id_produk] = p.stok_total_karton;
    });

    const formatted = rows.map(r => {
      const d = new Date(r.date);
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const formattedDate = `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()} ${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WITA`;

      const id_produk = r.id_produk;
      const currentVal = runningBalances[id_produk] || 0;

      // Calculate backwards
      if (r.type === 'Masuk' || r.type === 'Retur') {
        runningBalances[id_produk] = currentVal - r.qty;
      } else {
        runningBalances[id_produk] = currentVal + r.qty;
      }

      return {
        ...r,
        id: r.id.toString(),
        type: r.type === 'Masuk' ? 'in' : 'out',
        date: formattedDate,
        rawDate: r.date,
        balance: currentVal
      };
    });

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ----------------------------------------------------
// LAPORAN PENJUALAN
// ----------------------------------------------------
app.get('/api/laporan-penjualan', async (req, res) => {
  const { bulan } = req.query; // 'YYYY-MM'

  try {
    // 1. Get all available months from database
    const [monthRows] = await pool.query(`
      SELECT DISTINCT DATE_FORMAT(tgl_invoice, '%Y-%m') AS month 
      FROM penjualan 
      ORDER BY month DESC
    `);
    const availableMonths = monthRows.map(m => m.month);

    // Default to the latest month with sales data, or current month if empty
    const selectedMonth = bulan || availableMonths[0] || new Date().toISOString().slice(0, 7);

    // Future month check (> June 2026)
    if (selectedMonth > '2026-06') {
      return res.json({
        success: true,
        selectedMonth,
        availableMonths,
        data: {
          totalRevenue: 0,
          totalDus: 0,
          avgOrder: 0,
          topCustomers: [],
          brandBreakdown: []
        }
      });
    }

    // 2. Total Revenue and Average Order
    const [revRows] = await pool.query(`
      SELECT COALESCE(SUM(total_netto), 0) AS totalRevenue,
             COALESCE(AVG(total_netto), 0) AS avgOrder
      FROM penjualan
      WHERE DATE_FORMAT(tgl_invoice, '%Y-%m') = ?
    `, [selectedMonth]);

    const totalRevenue = Number(revRows[0].totalRevenue);
    const avgOrder = Number(revRows[0].avgOrder);

    // 3. Total Dus
    const [dusRows] = await pool.query(`
      SELECT COALESCE(SUM(dp.qty_dus), 0) AS totalDus
      FROM detail_penjualan dp
      JOIN penjualan p ON dp.id_penjualan = p.id_penjualan
      WHERE DATE_FORMAT(p.tgl_invoice, '%Y-%m') = ?
    `, [selectedMonth]);
    const totalDus = Number(dusRows[0].totalDus);

    // 4. Top 5 Customers
    const [custRows] = await pool.query(`
      SELECT c.nama_bengkel AS name, 
             COALESCE(ab.label_alamat, 'Banjarmasin') AS city, 
             SUM(p.total_netto) AS total
      FROM penjualan p
      JOIN pelanggan c ON p.id_pelanggan = c.id_pelanggan
      LEFT JOIN alamat_bengkel ab ON c.id_pelanggan = ab.id_pelanggan
      WHERE DATE_FORMAT(p.tgl_invoice, '%Y-%m') = ?
      GROUP BY c.id_pelanggan, c.nama_bengkel, ab.label_alamat
      ORDER BY total DESC
      LIMIT 5
    `, [selectedMonth]);

    const topCustomers = custRows.map(row => ({
      name: row.name,
      city: row.city,
      total: Number(row.total),
      percentage: totalRevenue > 0 ? Math.round((Number(row.total) / totalRevenue) * 100) : 0
    }));

    // 5. Brand Breakdown
    const [brandRows] = await pool.query(`
      SELECT p.brand, SUM(dp.subtotal) AS total
      FROM detail_penjualan dp
      JOIN produk p ON dp.id_produk = p.id_produk
      JOIN penjualan pj ON dp.id_penjualan = pj.id_penjualan
      WHERE DATE_FORMAT(pj.tgl_invoice, '%Y-%m') = ?
      GROUP BY p.brand
    `, [selectedMonth]);

    let totalBrandSum = brandRows.reduce((sum, b) => sum + Number(b.total), 0);
    const brandBreakdown = brandRows.map(row => ({
      brand: row.brand,
      total: Number(row.total),
      percentage: totalBrandSum > 0 ? Math.round((Number(row.total) / totalBrandSum) * 100) : 0
    }));

    res.json({
      success: true,
      selectedMonth,
      availableMonths,
      data: {
        totalRevenue,
        totalDus,
        avgOrder,
        topCustomers,
        brandBreakdown
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// ----------------------------------------------------
// VISITS (KUNJUNGAN)
// ----------------------------------------------------
app.get('/api/kunjungan', async (req, res) => {
  try {
    const query = `
      SELECT l.id_laporan AS id, l.tgl_kunjungan AS date, l.foto_visit AS image, l.catatan AS note,
             l.has_order AS hasOrder, l.nilai_order AS orderValue,
             s.nama_sales AS salesName, p.nama_bengkel AS bengkelName
      FROM laporan_kunjungan l
      LEFT JOIN sales s ON l.id_sales = s.id_sales
      LEFT JOIN pelanggan p ON l.id_pelanggan = p.id_pelanggan
      ORDER BY l.tgl_kunjungan DESC
    `;
    const [rows] = await pool.query(query);

    const formatted = rows.map(r => {
      const d = new Date(r.date);
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const formattedDate = `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;

      return {
        ...r,
        id: r.id.toString(),
        date: formattedDate
      };
    });

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/kunjungan', async (req, res) => {
  const { sales_id, pelanggan_id, tgl_kunjungan, foto_visit, catatan, has_order, nilai_order } = req.body;
  try {
    const [result] = await pool.query(`
      INSERT INTO laporan_kunjungan (id_sales, id_pelanggan, tgl_kunjungan, foto_visit, catatan, has_order, nilai_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      sales_id || 1, 
      pelanggan_id || 1, 
      tgl_kunjungan || new Date(), 
      foto_visit || null, 
      catatan || '',
      has_order !== undefined ? has_order : 0,
      nilai_order !== undefined ? nilai_order : 0
    ]);
    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ----------------------------------------------------
// TARGET PENJUALAN
// ----------------------------------------------------
app.get('/api/target-penjualan', async (req, res) => {
  const { bulan, sales_id } = req.query;
  const currentMonth = bulan || new Date().toISOString().slice(0, 7); // 'YYYY-MM'

  try {
    // 1. Fetch sales targets
    let query = 'SELECT * FROM target_penjualan WHERE bulan = ?';
    let params = [currentMonth];

    if (sales_id) {
      query += ' AND sales_id = ?';
      params.push(sales_id);
    } else {
      query += ' AND sales_id = 1'; // Default fallback
    }

    const [rows] = await pool.query(query, params);

    if (rows.length === 0) {
      // Return empty targets
      return res.json({
        success: true,
        data: {
          bulan: currentMonth,
          daysRemaining: 15,
          targetRevenue: 0,
          achievedRevenue: 0,
          targetDus: 0,
          achievedDus: 0,
          focalProducts: []
        }
      });
    }

    const target = rows[0];

    // 2. Fetch Achieved Revenue
    const [revRows] = await pool.query(`
      SELECT SUM(total_netto) AS achieved 
      FROM penjualan 
      WHERE id_sales = ? 
        AND DATE_FORMAT(tgl_invoice, '%Y-%m') = ?
    `, [target.sales_id, currentMonth]);
    const achievedRevenue = Number(revRows[0]?.achieved) || 0;

    // 3. Fetch Achieved Dus
    const [dusRows] = await pool.query(`
      SELECT SUM(d.qty_dus) AS achieved 
      FROM detail_penjualan d
      JOIN penjualan p ON d.id_penjualan = p.id_penjualan
      WHERE p.id_sales = ? 
        AND DATE_FORMAT(p.tgl_invoice, '%Y-%m') = ?
    `, [target.sales_id, currentMonth]);
    const achievedDus = Number(dusRows[0]?.achieved) || 0;

    // 4. Fetch focal products
    const [focalRows] = await pool.query(`
      SELECT tf.produk_id, tf.target_qty AS target, p.nama_produk AS name, p.brand,
             COALESCE(SUM(dp.qty_dus), 0) AS achieved
      FROM target_produk_fokus tf
      JOIN produk p ON tf.produk_id = p.id_produk
      LEFT JOIN detail_penjualan dp ON p.id_produk = dp.id_produk
      LEFT JOIN penjualan pj ON dp.id_penjualan = pj.id_penjualan AND DATE_FORMAT(pj.tgl_invoice, '%Y-%m') = ?
      WHERE tf.target_id = ?
      GROUP BY tf.produk_id, tf.target_qty, p.nama_produk, p.brand
    `, [currentMonth, target.id]);

    // Calculate days remaining
    const today = new Date();
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const daysRemaining = Math.max(0, endOfMonth.getDate() - today.getDate());

    res.json({
      success: true,
      data: {
        bulan: currentMonth,
        daysRemaining,
        targetRevenue: Number(target.target_omset),
        achievedRevenue,
        targetDus: Number(target.target_volume),
        achievedDus,
        focalProducts: focalRows
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/target-penjualan', async (req, res) => {
  const { sales_id, bulan, target_omset, target_volume, focal_products } = req.body;
  
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Insert or Update target_penjualan
    const [existing] = await conn.query('SELECT id FROM target_penjualan WHERE sales_id = ? AND bulan = ?', [sales_id, bulan]);
    
    let targetId;
    if (existing.length > 0) {
      targetId = existing[0].id;
      await conn.query(`
        UPDATE target_penjualan 
        SET target_omset = ?, target_volume = ?
        WHERE id = ?
      `, [target_omset, target_volume, targetId]);
    } else {
      const [result] = await conn.query(`
        INSERT INTO target_penjualan (sales_id, bulan, target_omset, target_volume)
        VALUES (?, ?, ?, ?)
      `, [sales_id, bulan, target_omset, target_volume]);
      targetId = result.insertId;
    }

    // 2. Clear & Insert focal products
    await conn.query('DELETE FROM target_produk_fokus WHERE target_id = ?', [targetId]);
    
    if (focal_products && Array.isArray(focal_products)) {
      for (const item of focal_products) {
        await conn.query(`
          INSERT INTO target_produk_fokus (target_id, produk_id, target_qty)
          VALUES (?, ?, ?)
        `, [targetId, item.produk_id, item.target_qty]);
      }
    }

    await conn.commit();
    res.json({ success: true, targetId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// ----------------------------------------------------
// ADMIN MODULE ENDPOINTS
// ----------------------------------------------------
app.get('/api/admin/dashboard', async (req, res) => {
  const { bulan } = req.query; // 'YYYY-MM'
  const selectedMonth = bulan || new Date().toISOString().slice(0, 7);

  try {
    // 1. Total Penjualan Bulan Ini
    const [salesRows] = await pool.query(`
      SELECT COALESCE(SUM(total_netto), 0) AS totalSales
      FROM penjualan
      WHERE DATE_FORMAT(tgl_invoice, '%Y-%m') = ?
    `, [selectedMonth]);
    const totalSales = Number(salesRows[0].totalSales);

    // 2. Tim Sales Aktif
    const [salesCountRows] = await pool.query(`
      SELECT COUNT(*) AS activeSalesCount
      FROM sales
      WHERE is_active = 1
    `);
    const activeSalesCount = Number(salesCountRows[0].activeSalesCount);

    // 3. Bengkel Terdaftar
    const [customerCountRows] = await pool.query(`
      SELECT COUNT(*) AS registeredCustomersCount
      FROM pelanggan
      WHERE is_active = 1
    `);
    const registeredCustomersCount = Number(customerCountRows[0].registeredCustomersCount);

    // 4. Produk Aktif
    const [productCountRows] = await pool.query(`
      SELECT COUNT(*) AS activeProductsCount
      FROM produk
      WHERE is_active = 1
    `);
    const activeProductsCount = Number(productCountRows[0].activeProductsCount);

    // 5. Transaksi Terbaru
    const [recentRows] = await pool.query(`
      SELECT p.id_penjualan AS id, p.no_sj_customer AS invoiceId, p.tgl_invoice AS date,
             p.status_bayar AS statusBayar, p.total_netto AS total, c.nama_bengkel AS customer
      FROM penjualan p
      LEFT JOIN pelanggan c ON p.id_pelanggan = c.id_pelanggan
      WHERE DATE_FORMAT(p.tgl_invoice, '%Y-%m') = ?
      ORDER BY p.tgl_invoice DESC, p.id_penjualan DESC
      LIMIT 5
    `, [selectedMonth]);

    const recentTransactions = recentRows.map(r => {
      const d = new Date(r.date);
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const formattedDate = `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
      
      return {
        invoiceId: r.invoiceId || `INV-${r.id}`,
        customer: r.customer || 'Bengkel',
        total: Number(r.total) || 0,
        statusBayar: r.statusBayar === 'Lunas' ? 'Lunas' : 'Tempo',
        date: formattedDate
      };
    });

    const [monthRows] = await pool.query(`
      SELECT DISTINCT DATE_FORMAT(tgl_invoice, '%Y-%m') AS month 
      FROM penjualan 
      ORDER BY month DESC
    `);
    const availableMonths = monthRows.map(m => m.month);
    if (availableMonths.length === 0) {
      availableMonths.push(new Date().toISOString().slice(0, 7));
    }

    res.json({
      success: true,
      selectedMonth,
      stats: {
        totalSales,
        activeSalesCount,
        registeredCustomersCount,
        activeProductsCount
      },
      recentTransactions,
      availableMonths
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ----------------------------------------------------
// OWNER MODULE ENDPOINTS
// ----------------------------------------------------
app.get('/api/owner/dashboard', async (req, res) => {
  const { bulan } = req.query; // 'YYYY-MM'
  const selectedMonth = bulan || new Date().toISOString().slice(0, 7);

  try {
    if (selectedMonth > '2026-06') {
      return res.json({
        success: true,
        selectedMonth,
        stats: {
          totalPiutang: 0,
          piutangJatuhTempo: 0,
          countBengkelJatuhTempo: 0,
          salesMTD: 0,
          purchaseMTD: 0
        },
        chartData: [],
        topReceivables: []
      });
    }

    // 1. Total outstanding piutang (all-time unpaid up to selectedMonth)
    const [piutangRows] = await pool.query(`
      SELECT COALESCE(SUM(total_netto), 0) AS totalPiutang
      FROM penjualan
      WHERE status_bayar = 'Belum Lunas' AND DATE_FORMAT(tgl_invoice, '%Y-%m') <= ?
    `, [selectedMonth]);
    const totalPiutang = Number(piutangRows[0].totalPiutang);

    // 2. Piutang jatuh tempo (all-time unpaid and overdue)
    const [overdueRows] = await pool.query(`
      SELECT COALESCE(SUM(total_netto), 0) AS piutangJatuhTempo,
             COUNT(DISTINCT id_pelanggan) AS countBengkelJatuhTempo
      FROM penjualan
      WHERE status_bayar = 'Belum Lunas' AND tgl_jatuh_tempo < CURRENT_DATE() AND DATE_FORMAT(tgl_invoice, '%Y-%m') <= ?
    `, [selectedMonth]);
    const piutangJatuhTempo = Number(overdueRows[0].piutangJatuhTempo);
    const countBengkelJatuhTempo = Number(overdueRows[0].countBengkelJatuhTempo);

    // 3. Sales MTD
    const [salesMtdRows] = await pool.query(`
      SELECT COALESCE(SUM(total_netto), 0) AS salesMTD
      FROM penjualan
      WHERE DATE_FORMAT(tgl_invoice, '%Y-%m') = ?
    `, [selectedMonth]);
    const salesMTD = Number(salesMtdRows[0].salesMTD);

    // 4. Purchase MTD
    const [purchaseMtdRows] = await pool.query(`
      SELECT COALESCE(SUM(rs.jumlah * p.harga_het * 0.7), 0) AS purchaseMTD
      FROM riwayat_stok rs
      JOIN produk p ON rs.id_produk = p.id_produk
      WHERE rs.tipe_perubahan = 'Masuk' AND DATE_FORMAT(rs.tgl_perubahan, '%Y-%m') = ?
    `, [selectedMonth]);
    const purchaseMTD = Number(purchaseMtdRows[0].purchaseMTD);

    // 5. Chart Data (last 4 months up to selectedMonth)
    const chartData = [];
    const [year, month] = selectedMonth.split('-').map(Number);
    for (let i = 3; i >= 0; i--) {
      const d = new Date(year, month - 1 - i, 1);
      const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      
      const [sRows] = await pool.query(`
        SELECT COALESCE(SUM(total_netto), 0) AS val FROM penjualan WHERE DATE_FORMAT(tgl_invoice, '%Y-%m') = ?
      `, [mStr]);
      const [pRows] = await pool.query(`
        SELECT COALESCE(SUM(rs.jumlah * p.harga_het * 0.7), 0) AS val
        FROM riwayat_stok rs
        JOIN produk p ON rs.id_produk = p.id_produk
        WHERE rs.tipe_perubahan = 'Masuk' AND DATE_FORMAT(rs.tgl_perubahan, '%Y-%m') = ?
      `, [mStr]);

      const monthsIdShort = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const label = `${monthsIdShort[d.getMonth()]} ${d.getFullYear()}`;

      chartData.push({
        month: mStr,
        label,
        sales: Number(sRows[0].val),
        purchase: Number(pRows[0].val)
      });
    }

    // 6. Top 5 Receivables
    const [topReceivablesRows] = await pool.query(`
      SELECT c.nama_bengkel AS customer,
             SUM(p.total_netto) AS outstanding,
             MAX(DATEDIFF(CURRENT_DATE(), p.tgl_jatuh_tempo)) AS overdueDays
      FROM penjualan p
      JOIN pelanggan c ON p.id_pelanggan = c.id_pelanggan
      WHERE p.status_bayar = 'Belum Lunas'
      GROUP BY c.id_pelanggan, c.nama_bengkel
      ORDER BY outstanding DESC
      LIMIT 5
    `);

    const topReceivables = topReceivablesRows.map(r => {
      const days = Number(r.overdueDays) || 0;
      let color = 'bg-[#22C55E]';
      if (days > 30) color = 'bg-[#F59E0B]';
      if (days > 60) color = 'bg-[#EF4444]';
      return {
        customer: r.customer,
        outstanding: Number(r.outstanding),
        overdueText: days > 0 ? `${days} hari` : '0 hari',
        color
      };
    });

    res.json({
      success: true,
      selectedMonth,
      stats: {
        totalPiutang,
        piutangJatuhTempo,
        countBengkelJatuhTempo,
        salesMTD,
        purchaseMTD
      },
      chartData,
      topReceivables
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/owner/aging-schedule', async (req, res) => {
  try {
    const [customers] = await pool.query(`
      SELECT p.id_pelanggan AS id, p.nama_bengkel AS name, ab.label_alamat AS city
      FROM pelanggan p
      LEFT JOIN alamat_bengkel ab ON p.id_pelanggan = ab.id_pelanggan
    `);

    const [invoices] = await pool.query(`
      SELECT id_pelanggan, total_netto, tgl_jatuh_tempo
      FROM penjualan
      WHERE status_bayar = 'Belum Lunas'
    `);

    const now = new Date();

    const tableData = customers.map(c => {
      const custInvs = invoices.filter(inv => inv.id_pelanggan === c.id);
      
      let current = 0;
      let d1_30 = 0;
      let d31_60 = 0;
      let d61_90 = 0;
      let d91_180 = 0;
      let d180_plus = 0;

      custInvs.forEach(inv => {
        const dueDate = new Date(inv.tgl_jatuh_tempo || now);
        const diffTime = now.getTime() - dueDate.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays <= 0) {
          current += Number(inv.total_netto);
        } else if (diffDays <= 30) {
          d1_30 += Number(inv.total_netto);
        } else if (diffDays <= 60) {
          d31_60 += Number(inv.total_netto);
        } else if (diffDays <= 90) {
          d61_90 += Number(inv.total_netto);
        } else if (diffDays <= 180) {
          d91_180 += Number(inv.total_netto);
        } else {
          d180_plus += Number(inv.total_netto);
        }
      });

      const total = current + d1_30 + d31_60 + d61_90 + d91_180 + d180_plus;

      return {
        name: c.name,
        city: c.city || 'Banjarmasin',
        current,
        d1_30,
        d31_60,
        d61_90,
        d91_180,
        d180_plus,
        total
      };
    }).filter(c => c.total > 0);

    let totalPiutang = 0;
    let current30 = 0;
    let d60_90 = 0;
    let d180_plus = 0;

    tableData.forEach(c => {
      totalPiutang += c.total;
      current30 += c.current + c.d1_30;
      d60_90 += c.d31_60 + c.d61_90;
      d180_plus += c.d91_180 + c.d180_plus;
    });

    res.json({
      success: true,
      cards: {
        totalPiutang,
        current30,
        d60_90,
        d180_plus
      },
      table: tableData
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/owner/monitoring-piutang', async (req, res) => {
  try {
    const query = `
      SELECT p.id_penjualan AS id, p.no_sj_customer AS invoiceId, p.tgl_jatuh_tempo AS dueDate, p.total_netto AS amount,
             c.nama_bengkel AS customer, ab.label_alamat AS city
      FROM penjualan p
      JOIN pelanggan c ON p.id_pelanggan = c.id_pelanggan
      LEFT JOIN alamat_bengkel ab ON c.id_pelanggan = ab.id_pelanggan
      WHERE p.status_bayar = 'Belum Lunas'
      ORDER BY p.tgl_jatuh_tempo ASC
    `;
    const [rows] = await pool.query(query);

    const now = new Date();

    const list = rows.map(r => {
      const dueDateObj = new Date(r.dueDate || now);
      const diffTime = dueDateObj.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      let status = 'safe';
      let days = diffDays;

      if (diffDays < 0) {
        status = 'overdue';
        days = Math.abs(diffDays);
      } else if (diffDays <= 7) {
        status = 'warning';
        days = diffDays;
      } else {
        status = 'safe';
        days = diffDays;
      }

      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const formattedDueDate = `${dueDateObj.getDate().toString().padStart(2, '0')} ${months[dueDateObj.getMonth()]} ${dueDateObj.getFullYear()}`;

      return {
        id: r.invoiceId || `INV-${r.id}`,
        dbId: r.id,
        customer: r.customer,
        city: r.city || 'Banjarmasin',
        amount: Number(r.amount),
        dueDate: formattedDueDate,
        rawDueDate: r.dueDate,
        status,
        days
      };
    });

    const totalPiutang = list.reduce((sum, item) => sum + item.amount, 0);
    const overduePiutang = list.filter(item => item.status === 'overdue').reduce((sum, item) => sum + item.amount, 0);
    const countOverdue = list.filter(item => item.status === 'overdue').length;
    const warningPiutang = list.filter(item => item.status === 'warning').reduce((sum, item) => sum + item.amount, 0);

    res.json({
      success: true,
      stats: {
        totalPiutang,
        overduePiutang,
        countOverdue,
        warningPiutang
      },
      list
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});
// ----------------------------------------------------
// PEMBELIAN / INCOMING STOCK CRUD
// ----------------------------------------------------
app.get('/api/pembelian', async (req, res) => {
  try {
    const [pembelians] = await pool.query(`
      SELECT p.id_pembelian AS id, p.no_sj_supplier AS sj, p.tgl_beli AS date, p.status_qc, p.total_bayar, p.created_at, p.updated_at,
             s.nama_supplier AS supplier
      FROM pembelian p
      LEFT JOIN suppliers s ON p.id_supplier = s.id_supplier
      ORDER BY p.id_pembelian DESC
    `);

    const formatted = [];
    for (const p of pembelians) {
      const [details] = await pool.query(`
        SELECT dp.id_produk AS id, dp.qty_beli AS qty, pr.nama_produk AS name, pr.brand
        FROM detail_pembelian dp
        JOIN produk pr ON dp.id_produk = pr.id_produk
        WHERE dp.id_pembelian = ?
      `, [p.id]);

      const draftList = details.map(d => ({
        id: d.id,
        brand: d.brand,
        name: d.name,
        qty: d.qty,
        uom: 'Karton'
      }));

      const d = new Date(p.date);
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const formattedDate = `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;

      formatted.push({
        id: `RCV-${p.id}`,
        dbId: p.id,
        sj: p.sj,
        supplier: p.supplier || 'PT. PLI (Petronas)',
        date: formattedDate,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
        items: draftList.length,
        totalQty: draftList.reduce((sum, item) => sum + item.qty, 0),
        status: p.status_qc === 'Sesuai' ? 'approved' : (p.status_qc === 'Cacat/Retur' ? 'rejected' : 'pending'),
        draftList
      });
    }

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/pembelian', async (req, res) => {
  const { sj, supplier, draftList } = req.body;
  if (!sj || !supplier || !draftList || draftList.length === 0) {
    return res.status(400).json({ success: false, message: 'Data tidak lengkap' });
  }

  // Resolve supplier id: PT. PLI (Petronas) -> 1, PT. ABM (Kixx) -> 2
  let supplierId = 1;
  if (supplier.includes('Kixx') || supplier.includes('ABM')) {
    supplierId = 2;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Insert into pembelian
    const [result] = await conn.query(`
      INSERT INTO pembelian (id_supplier, no_sj_supplier, tgl_beli, status_qc, total_bayar)
      VALUES (?, ?, ?, 'Menunggu', 0)
    `, [supplierId, sj, new Date()]);

    const purchaseId = result.insertId;

    // 2. Insert detail_pembelian
    for (const item of draftList) {
      // Find id_produk from product name
      const [prodRows] = await conn.query('SELECT id_produk FROM produk WHERE nama_produk = ?', [item.name]);
      if (prodRows.length > 0) {
        const prodId = prodRows[0].id_produk;
        await conn.query(`
          INSERT INTO detail_pembelian (id_pembelian, id_produk, qty_beli, subtotal)
          VALUES (?, ?, ?, 0)
        `, [purchaseId, prodId, item.qty]);
      }
    }

    await conn.commit();
    res.status(201).json({ success: true, id: purchaseId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

app.put('/api/pembelian/:id', async (req, res) => {
  const { status } = req.body;
  const dbId = req.params.id.replace('RCV-', '');

  if (!status) {
    return res.status(400).json({ message: 'Status tidak boleh kosong' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch current status and details
    const [pRows] = await conn.query(`
      SELECT p.status_qc, p.no_sj_supplier, s.nama_supplier
      FROM pembelian p
      LEFT JOIN suppliers s ON p.id_supplier = s.id_supplier
      WHERE p.id_pembelian = ?
    `, [dbId]);

    if (pRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Data tidak ditemukan' });
    }

    const currentStatus = pRows[0].status_qc;
    const supplier = pRows[0].nama_supplier || 'PT. PLI (Petronas)';

    if (status === 'approved' && currentStatus !== 'Sesuai') {
      // 1. Update status to Sesuai
      await conn.query(`UPDATE pembelian SET status_qc = 'Sesuai', updated_at = NOW() WHERE id_pembelian = ?`, [dbId]);

      // 2. Fetch detail items
      const [details] = await conn.query(`SELECT id_produk, qty_beli FROM detail_pembelian WHERE id_pembelian = ?`, [dbId]);

      for (const item of details) {
        // 3. Update product stock
        await conn.query(`
          UPDATE produk
          SET stok_total_karton = stok_total_karton + ?
          WHERE id_produk = ?
        `, [item.qty_beli, item.id_produk]);

        // 4. Log to riwayat_stok
        await conn.query(`
          INSERT INTO riwayat_stok (id_produk, tipe_perubahan, jumlah, keterangan)
          VALUES (?, 'Masuk', ?, ?)
        `, [item.id_produk, item.qty_beli, `RCV-${dbId} (${supplier})`]);
      }
    } else if (status === 'rejected' && currentStatus !== 'Cacat/Retur') {
      await conn.query(`UPDATE pembelian SET status_qc = 'Cacat/Retur', updated_at = NOW() WHERE id_pembelian = ?`, [dbId]);
    }

    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

// Start server
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`GANA ERP Backend listening on port ${PORT}`);
});
