const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Configuration
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'backend-erp',
  port: parseInt(process.env.DB_PORT || '3306')
};

// Data Pools
const categories = [
  'Pelumas Motor',
  'Pelumas Mobil Bensin',
  'Pelumas Mobil Diesel',
  'Grease & Gemuk'
];

const productsToSeed = [
  { brand: 'Kixx', name: 'Kixx G1 SP 5W-30', sae: '5W-30', kemasan: '4L', grade: 'API SP', vehicle: 'Mobil Bensin', price: 420000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Kixx', name: 'Kixx G1 SN 10W-40', sae: '10W-40', kemasan: '4L', grade: 'API SN', vehicle: 'Mobil Bensin', price: 380000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Kixx', name: 'Kixx PAO 1 0W-30', sae: '0W-30', kemasan: '1L', grade: 'API SP', vehicle: 'Mobil Bensin', price: 180000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Kixx', name: 'Kixx HD1 CI-4 15W-40', sae: '15W-40', kemasan: '5L', grade: 'API CI-4', vehicle: 'Mobil Diesel', price: 490000, category: 'Pelumas Mobil Diesel' },
  { brand: 'Kixx', name: 'Kixx Ultra 4T SN 10W-40', sae: '10W-40', kemasan: '0.8L', grade: 'API SN', vehicle: 'Motor', price: 65000, category: 'Pelumas Motor' },
  { brand: 'Kixx', name: 'Kixx Neo 0W-20', sae: '0W-20', kemasan: '4L', grade: 'API SP', vehicle: 'Mobil Bensin', price: 440000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Petronas', name: 'Petronas Syntium 3000 5W-40', sae: '5W-40', kemasan: '4L', grade: 'API SN', vehicle: 'Mobil Bensin', price: 520000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Petronas', name: 'Petronas Syntium 800 10W-40', sae: '10W-40', kemasan: '4L', grade: 'API SN', vehicle: 'Mobil Bensin', price: 410000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Petronas', name: 'Petronas Syntium 7000 0W-20', sae: '0W-20', kemasan: '4L', grade: 'API SP', vehicle: 'Mobil Bensin', price: 680000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Petronas', name: 'Petronas Urania 5000 10W-40', sae: '10W-40', kemasan: '5L', grade: 'API CJ-4', vehicle: 'Mobil Diesel', price: 580000, category: 'Pelumas Mobil Diesel' },
  { brand: 'Petronas', name: 'Petronas Urania 3000 15W-40', sae: '15W-40', kemasan: '5L', grade: 'API CI-4', vehicle: 'Mobil Diesel', price: 460000, category: 'Pelumas Mobil Diesel' },
  { brand: 'Petronas', name: 'Petronas Sprinta F300 20W-50', sae: '20W-50', kemasan: '1L', grade: 'API SG', vehicle: 'Motor', price: 48000, category: 'Pelumas Motor' },
  { brand: 'Petronas', name: 'Petronas Sprinta F900 10W-40', sae: '10W-40', kemasan: '1L', grade: 'API SN', vehicle: 'Motor', price: 95000, category: 'Pelumas Motor' },
  { brand: 'Kixx', name: 'Kixx Grease Liplex 20kg', sae: 'N/A', kemasan: '20kg', grade: 'NLGI 2', vehicle: 'Alat Berat', price: 1200000, category: 'Grease & Gemuk' },
  { brand: 'Petronas', name: 'Petronas Grease Li-S 18kg', sae: 'N/A', kemasan: '18kg', grade: 'NLGI 2', vehicle: 'Alat Berat', price: 1100000, category: 'Grease & Gemuk' },
  { brand: 'Kixx', name: 'Kixx DX Dexron III', sae: 'ATF', kemasan: '1L', grade: 'Dexron III', vehicle: 'Mobil Bensin', price: 85000, category: 'Pelumas Mobil Bensin' },
  { brand: 'Petronas', name: 'Petronas Tutela Transmission', sae: '75W-90', kemasan: '1L', grade: 'API GL-5', vehicle: 'Mobil', price: 130000, category: 'Pelumas Mobil Bensin' }
];

const customerNames = [
  'Bengkel Maju Motor', 'Bengkel Sentosa Abadi', 'Bengkel Perkasa Jaya', 
  'Bengkel Sinar Harapan', 'Bengkel Lancar Jaya', 'Bengkel Cahaya Baru', 
  'Bengkel Bintang Motor', 'Bengkel Nusantara Speed', 'Bengkel Mandiri Auto', 
  'Bengkel Garuda Jaya', 'Bengkel Sahabat Motor', 'Bengkel Delta Auto', 
  'Bengkel Golden Engine', 'Bengkel Metro Service', 'Bengkel Mega Motor', 
  'Bengkel Sukses Makmur', 'Bengkel Karya Utama', 'Bengkel Sumber Rejeki', 
  'Bengkel Jaya Abadi', 'Bengkel Mulia Motor', 'Bengkel Tunas Baru', 
  'Bengkel Bintang Service', 'Bengkel Mitra Sejati', 'Bengkel Dynamic Auto', 
  'Bengkel Elite Motor', 'Bengkel Speed Shop', 'Bengkel Prima Auto', 
  'Bengkel Nusantara Motor', 'Bengkel Berkah Abadi', 'Bengkel Central Motor'
];

const cities = ['Banjarmasin', 'Banjarbaru', 'Martapura', 'Pelaihari', 'Amuntai', 'Tanjung'];

const streets = [
  'Jl. A. Yani KM', 'Jl. Hasan Basri No.', 'Jl. Gatot Subroto No.', 
  'Jl. Sutoyo S No.', 'Jl. Pramuka No.', 'Jl. S. Parman No.'
];

const visitNotes = [
  'Menawarkan produk baru Petronas Syntium, respon pelanggan cukup baik.',
  'Melakukan penagihan piutang tempo yang sudah jatuh tempo.',
  'Pelanggan meminta katalog harga terbaru untuk produk Kixx.',
  'Bengkel tutup/pemilik tidak di tempat, kunjungan dijadwalkan ulang.',
  'Membahas rencana kerja sama bundling promo pelumas mobil.',
  'Pelanggan mengeluhkan keterlambatan pengiriman barang minggu lalu.',
  'Mengirimkan pesanan barang secara langsung karena mendesak.',
  'Melakukan pengecekan stok pelumas di rak bengkel.',
  'Menawarkan program loyalitas pelanggan untuk kuartal ini.',
  'Pelanggan memesan produk secara langsung.',
  'Diskusi mengenai diskon volume untuk pembelian grosir.',
  'Silaturahmi berkala untuk menjaga hubungan baik dengan pelanggan.',
  'Membagikan merchandise kaos dan kalender promosi.',
  'Mengevaluasi target penjualan bulanan bersama pemilik bengkel.',
  'Pelanggan ingin mencoba produk Petronas Sprinta untuk motor matic.'
];

function getRandomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRandomRange(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate random date within the last 12 months
function getRandomDate() {
  const now = new Date();
  const start = new Date();
  start.setFullYear(now.getFullYear() - 1);
  
  const time = start.getTime() + Math.random() * (now.getTime() - start.getTime());
  return new Date(time);
}

async function main() {
  console.log('Connecting to database:', dbConfig.database);
  const conn = await mysql.createConnection(dbConfig);
  console.log('Connected!');

  try {
    // ----------------------------------------------------
    // 1. SEED CATEGORIES
    // ----------------------------------------------------
    console.log('Seeding categories...');
    const categoryIds = {};
    for (const cat of categories) {
      const [rows] = await conn.query('SELECT id_kategori FROM kategori WHERE nama_kategori = ?', [cat]);
      if (rows.length > 0) {
        categoryIds[cat] = rows[0].id_kategori;
      } else {
        const [result] = await conn.query('INSERT INTO kategori (nama_kategori) VALUES (?)', [cat]);
        categoryIds[cat] = result.insertId;
      }
    }
    console.log('Categories seeded:', Object.keys(categoryIds).length);

    // ----------------------------------------------------
    // 2. SEED PRODUCTS
    // ----------------------------------------------------
    console.log('Seeding products...');
    for (const prod of productsToSeed) {
      const [rows] = await conn.query('SELECT id_produk FROM produk WHERE nama_produk = ?', [prod.name]);
      if (rows.length === 0) {
        const categoryId = categoryIds[prod.category] || null;
        const initialStock = getRandomRange(50, 150);
        await conn.query(`
          INSERT INTO produk (id_kategori, brand, nama_produk, sae, kemasan, grade, tipe_kendaraan, stok_total_karton, harga_het, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `, [
          categoryId,
          prod.brand,
          prod.name,
          prod.sae,
          prod.kemasan,
          prod.grade,
          prod.vehicle,
          initialStock,
          prod.price
        ]);
      }
    }
    const [allProducts] = await conn.query('SELECT id_produk, nama_produk, harga_het, kemasan FROM produk WHERE is_active = 1');
    console.log(`Total active products in database: ${allProducts.length}`);

    // ----------------------------------------------------
    // 3. SEED CUSTOMERS & ADDRESSES
    // ----------------------------------------------------
    console.log('Seeding customers and addresses...');
    const hashedPwd = await bcrypt.hash('bengkel123', 10);
    const limitedCustomerNames = customerNames.slice(0, 8);
    for (const name of limitedCustomerNames) {
      const [rows] = await conn.query('SELECT id_pelanggan FROM pelanggan WHERE nama_bengkel = ?', [name]);
      if (rows.length === 0) {
        const username = name.toLowerCase().replace(/[^a-z0-9]/g, '') + getRandomRange(10, 99);
        const [custResult] = await conn.query(
          'INSERT INTO pelanggan (nama_bengkel, username, password, is_active) VALUES (?, ?, ?, 1)',
          [name, username, hashedPwd]
        );
        const customerId = custResult.insertId;

        // Address
        const city = getRandomElement(cities);
        const street = getRandomElement(streets) + ' ' + getRandomRange(1, 150);
        const phone = '0812' + getRandomRange(10000000, 99999999);
        await conn.query(
          'INSERT INTO alamat_bengkel (id_pelanggan, label_alamat, detail_alamat, telp_bengkel) VALUES (?, ?, ?, ?)',
          [customerId, city, `${street}, ${city}`, phone]
        );
      }
    }
    const [allCustomers] = await conn.query('SELECT id_pelanggan, nama_bengkel FROM pelanggan WHERE is_active = 1');
    console.log(`Total active customers in database: ${allCustomers.length}`);

    // Fetch existing sales and staff
    const [salesRows] = await conn.query('SELECT id_sales FROM sales WHERE is_active = 1');
    const [staffRows] = await conn.query('SELECT id_staff FROM staff_gudang WHERE is_active = 1');
    
    const salesIds = salesRows.map(s => s.id_sales);
    const staffIds = staffRows.map(s => s.id_staff);

    if (salesIds.length === 0 || staffIds.length === 0) {
      throw new Error('Database must have at least one active Sales and one active Staff Gudang to seed sales!');
    }

    // ----------------------------------------------------
    // 4. SEED SALES ORDERS (PENJUALAN)
    // ----------------------------------------------------
    console.log('Seeding 15 dummy sales orders...');
    let seededOrdersCount = 0;
    
    // Clear out some existing dummy orders if necessary, but here we just append new unique ones
    for (let i = 1; i <= 15; i++) {
      const customer = getRandomElement(allCustomers);
      const salesId = getRandomElement(salesIds);
      const staffId = getRandomElement(staffIds);
      
      // Ensure the first 8 sales orders are within the current month (July 2026)
      let invoiceDate;
      if (i <= 8) {
        invoiceDate = new Date();
        invoiceDate.setDate(getRandomRange(1, new Date().getDate()));
        invoiceDate.setHours(getRandomRange(8, 17), getRandomRange(0, 59), getRandomRange(0, 59));
      } else {
        invoiceDate = getRandomDate();
      }
      const invoiceDateStr = invoiceDate.toISOString().slice(0, 19).replace('T', ' ');
      
      // Payment terms
      const paymentMethod = getRandomElement(['Cash', 'Tempo']);
      const statusBayar = paymentMethod === 'Cash' ? 'Lunas' : getRandomElement(['Lunas', 'Belum Lunas']);
      
      let dueDateStr = null;
      if (paymentMethod === 'Tempo') {
        const dueDate = new Date(invoiceDate);
        dueDate.setDate(dueDate.getDate() + 14);
        dueDateStr = dueDate.toISOString().slice(0, 10);
      }

      const shippingStatus = getRandomElement(['Diproses', 'Dikirim', 'Diterima']);
      const sjNum = `SJ-${invoiceDate.getTime().toString().slice(-6)}-${i.toString().padStart(3, '0')}`;

      // Pick 1-4 random products for this transaction
      const numProducts = getRandomRange(1, 4);
      const orderProducts = [];
      const usedProductIds = new Set();
      
      while (orderProducts.length < numProducts) {
        const prod = getRandomElement(allProducts);
        if (!usedProductIds.has(prod.id_produk)) {
          usedProductIds.add(prod.id_produk);
          orderProducts.push(prod);
        }
      }

      // Calculate totals
      let totalNetto = 0;
      const details = [];

      for (const prod of orderProducts) {
        const qtyBeli = getRandomRange(5, 30); // number of units bought
        const volumeMatch = prod.kemasan ? prod.kemasan.match(/(\d+(\.\d+)?)/) : null;
        let volume = volumeMatch ? parseFloat(volumeMatch[1]) : 4;
        if (isNaN(volume) || volume <= 0.1) volume = 1;
        const qtyDus = Math.ceil(qtyBeli / volume);
        const subtotal = qtyBeli * Number(prod.harga_het);
        
        totalNetto += subtotal;
        details.push({
          productId: prod.id_produk,
          qtyBeli,
          qtyDus,
          subtotal
        });
      }

      // Insert Sales order
      const [orderResult] = await conn.query(`
        INSERT INTO penjualan (id_pelanggan, id_sales, id_staff_pengirim, no_sj_customer, tgl_invoice, metode_bayar, tgl_jatuh_tempo, status_bayar, status_pengiriman, total_netto, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        customer.id_pelanggan,
        salesId,
        shippingStatus !== 'Diproses' ? staffId : null,
        sjNum,
        invoiceDateStr,
        paymentMethod,
        dueDateStr,
        statusBayar,
        shippingStatus,
        totalNetto,
        invoiceDateStr,
        invoiceDateStr
      ]);

      const orderId = orderResult.insertId;

      // Insert details, adjust stock, and log stock history
      for (const det of details) {
        await conn.query(`
          INSERT INTO detail_penjualan (id_penjualan, id_produk, qty_beli, qty_dus, subtotal)
          VALUES (?, ?, ?, ?, ?)
        `, [orderId, det.productId, det.qtyBeli, det.qtyDus, det.subtotal]);

        // Deduct stock in carton
        await conn.query(`
          UPDATE produk 
          SET stok_total_karton = GREATEST(0, CAST(stok_total_karton AS SIGNED) - ?)
          WHERE id_produk = ?
        `, [det.qtyDus, det.productId]);

        // Log to stock history
        await conn.query(`
          INSERT INTO riwayat_stok (id_produk, tipe_perubahan, jumlah, keterangan, tgl_perubahan)
          VALUES (?, 'Keluar', ?, ?, ?)
        `, [
          det.productId, 
          det.qtyDus, 
          `DO-${orderId} (Penjualan)`,
          invoiceDateStr
        ]);
      }

      seededOrdersCount++;
    }
    console.log(`Successfully seeded ${seededOrdersCount} Sales orders.`);

    // ----------------------------------------------------
    // 5. SEED VISIT LOGS (LAPORAN_KUNJUNGAN)
    // ----------------------------------------------------
    console.log('Seeding 15 dummy visit logs...');
    let seededVisitsCount = 0;
    
    for (let i = 1; i <= 15; i++) {
      const customer = getRandomElement(allCustomers);
      const salesId = getRandomElement(salesIds);
      const visitDate = getRandomDate();
      const visitDateStr = visitDate.toISOString().slice(0, 10);
      const note = getRandomElement(visitNotes);

      await conn.query(`
        INSERT INTO laporan_kunjungan (id_sales, id_pelanggan, tgl_kunjungan, foto_visit, catatan, created_at)
        VALUES (?, ?, ?, NULL, ?, ?)
      `, [
        salesId,
        customer.id_pelanggan,
        visitDateStr,
        note,
        visitDate.toISOString().slice(0, 19).replace('T', ' ')
      ]);

      seededVisitsCount++;
    }
    console.log(`Successfully seeded ${seededVisitsCount} visit logs.`);

    // ----------------------------------------------------
    // 6. SEED INCOMING STOCK / PURCHASES (PEMBELIAN)
    // ----------------------------------------------------
    console.log('Seeding dummy incoming stock (pembelian)...');
    
    // Ensure suppliers exist
    const [supCountRows] = await conn.query('SELECT COUNT(*) AS cnt FROM suppliers');
    if (supCountRows[0].cnt === 0) {
      await conn.query("INSERT INTO suppliers (id_supplier, nama_supplier, is_active) VALUES (1, 'PT. PLI (Petronas)', 1)");
      await conn.query("INSERT INTO suppliers (id_supplier, nama_supplier, is_active) VALUES (2, 'PT. ABM (Kixx)', 1)");
      console.log('Default suppliers seeded.');
    }
    
    const [allSuppliers] = await conn.query('SELECT id_supplier FROM suppliers WHERE is_active = 1');
    const supplierIdsList = allSuppliers.map(s => s.id_supplier);

    // Seed 10 purchases
    const purchaseStatuses = [
      { qc: 'Menunggu', dateOffsetDays: 0 },
      { qc: 'Menunggu', dateOffsetDays: 0 },
      { qc: 'Sesuai', dateOffsetDays: 0 },
      { qc: 'Sesuai', dateOffsetDays: 0 },
      { qc: 'Sesuai', dateOffsetDays: 1 },
      { qc: 'Sesuai', dateOffsetDays: 1 },
      { qc: 'Sesuai', dateOffsetDays: 2 },
      { qc: 'Cacat/Retur', dateOffsetDays: 0 },
      { qc: 'Cacat/Retur', dateOffsetDays: 1 },
      { qc: 'Cacat/Retur', dateOffsetDays: 2 }
    ];

    let seededPurchasesCount = 0;
    for (let i = 0; i < purchaseStatuses.length; i++) {
      const itemStatus = purchaseStatuses[i];
      const supplierId = getRandomElement(supplierIdsList);
      
      const purchaseDate = new Date();
      purchaseDate.setDate(purchaseDate.getDate() - itemStatus.dateOffsetDays);
      const purchaseDateStr = purchaseDate.toISOString().slice(0, 19).replace('T', ' ');
      
      const sjNum = `SJ-SUP-${purchaseDate.getTime().toString().slice(-6)}-${i.toString().padStart(2, '0')}`;
      
      // Select 1 to 3 random products
      const numProducts = getRandomRange(1, 3);
      const purchaseProducts = [];
      const usedProductIds = new Set();
      
      while (purchaseProducts.length < numProducts) {
        const prod = getRandomElement(allProducts);
        if (!usedProductIds.has(prod.id_produk)) {
          usedProductIds.add(prod.id_produk);
          purchaseProducts.push(prod);
        }
      }
      
      let totalBayar = 0;
      const details = [];
      for (const prod of purchaseProducts) {
        const qtyBeli = getRandomRange(20, 80);
        const subtotal = qtyBeli * Number(prod.harga_het) * 0.8; // Wholesale price discount
        totalBayar += subtotal;
        details.push({
          productId: prod.id_produk,
          qtyBeli,
          subtotal
        });
      }
      
      // Insert pembelian
      const [purResult] = await conn.query(`
        INSERT INTO pembelian (id_supplier, no_sj_supplier, tgl_beli, status_qc, total_bayar, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        supplierId,
        sjNum,
        purchaseDateStr,
        itemStatus.qc,
        totalBayar,
        purchaseDateStr,
        purchaseDateStr
      ]);
      
      const purchaseId = purResult.insertId;
      
      // Insert detail_pembelian
      for (const det of details) {
        await conn.query(`
          INSERT INTO detail_pembelian (id_pembelian, id_produk, qty_beli, subtotal)
          VALUES (?, ?, ?, ?)
        `, [purchaseId, det.productId, det.qtyBeli, det.subtotal]);
      }
      
      seededPurchasesCount++;
    }
    
    console.log(`Successfully seeded ${seededPurchasesCount} incoming stock (pembelian) records.`);
    console.log('All dummy seeding completed successfully!');

  } catch (err) {
    console.error('Seeding failed:', err);
  } finally {
    await conn.end();
  }
}

main();
