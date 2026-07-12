const mysql = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'backend-erp',
  port: parseInt(process.env.DB_PORT || '3306')
};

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

const productsToSeed = [
  'Kixx G1 SP 5W-30', 'Kixx G1 SN 10W-40', 'Kixx PAO 1 0W-30',
  'Kixx HD1 CI-4 15W-40', 'Kixx Ultra 4T SN 10W-40', 'Kixx Neo 0W-20',
  'Petronas Syntium 3000 5W-40', 'Petronas Syntium 800 10W-40',
  'Petronas Syntium 7000 0W-20', 'Petronas Urania 5000 10W-40',
  'Petronas Urania 3000 15W-40', 'Petronas Sprinta F300 20W-50',
  'Petronas Sprinta F900 10W-40', 'Kixx Grease Liplex 20kg',
  'Petronas Grease Li-S 18kg', 'Kixx DX Dexron III', 'Petronas Tutela Transmission'
];

const categories = [
  'Pelumas Motor',
  'Pelumas Mobil Bensin',
  'Pelumas Mobil Diesel',
  'Grease & Gemuk'
];

async function main() {
  console.log('Connecting to database:', dbConfig.database);
  const conn = await mysql.createConnection(dbConfig);
  console.log('Connected!');

  try {
    await conn.beginTransaction();

    // 1. Get dummy customer IDs
    const [custRows] = await conn.query(
      'SELECT id_pelanggan FROM pelanggan WHERE nama_bengkel IN (?)',
      [customerNames]
    );
    const dummyCustIds = custRows.map(r => r.id_pelanggan);
    console.log(`Found ${dummyCustIds.length} dummy customers.`);

    if (dummyCustIds.length > 0) {
      // 2. Get dummy sales orders
      const [orderRows] = await conn.query(
        'SELECT id_penjualan FROM penjualan WHERE id_pelanggan IN (?) OR no_sj_customer LIKE "SJ-%"',
        [dummyCustIds]
      );
      const dummyOrderIds = orderRows.map(r => r.id_penjualan);
      console.log(`Found ${dummyOrderIds.length} dummy sales orders.`);

      if (dummyOrderIds.length > 0) {
        // 3. Delete detail_penjualan
        const [delDetails] = await conn.query(
          'DELETE FROM detail_penjualan WHERE id_penjualan IN (?)',
          [dummyOrderIds]
        );
        console.log(`Deleted ${delDetails.affectedRows} detail_penjualan records.`);

        // 4. Delete riwayat_stok related to dummy orders
        const descriptions = dummyOrderIds.map(id => `DO-${id} (Penjualan)`);
        const [delStockLogs] = await conn.query(
          'DELETE FROM riwayat_stok WHERE keterangan IN (?)',
          [descriptions]
        );
        console.log(`Deleted ${delStockLogs.affectedRows} riwayat_stok logs.`);

        // 5. Delete penjualan records
        const [delPenjualan] = await conn.query(
          'DELETE FROM penjualan WHERE id_penjualan IN (?)',
          [dummyOrderIds]
        );
        console.log(`Deleted ${delPenjualan.affectedRows} penjualan records.`);
      }

      // 6. Delete alamat_bengkel
      const [delAddresses] = await conn.query(
        'DELETE FROM alamat_bengkel WHERE id_pelanggan IN (?)',
        [dummyCustIds]
      );
      console.log(`Deleted ${delAddresses.affectedRows} alamat_bengkel records.`);

      // 7. Delete laporan_kunjungan
      const [delVisits] = await conn.query(
        'DELETE FROM laporan_kunjungan WHERE id_pelanggan IN (?)',
        [dummyCustIds]
      );
      console.log(`Deleted ${delVisits.affectedRows} laporan_kunjungan logs.`);

      // 8. Delete pelanggan
      const [delCustomers] = await conn.query(
        'DELETE FROM pelanggan WHERE id_pelanggan IN (?)',
        [dummyCustIds]
      );
      console.log(`Deleted ${delCustomers.affectedRows} pelanggan records.`);
    }

    // 8.5 Delete dummy pembelian (incoming stock)
    const [purRows] = await conn.query('SELECT id_pembelian FROM pembelian WHERE no_sj_supplier LIKE "SJ-SUP-%"');
    const dummyPurIds = purRows.map(r => r.id_pembelian);
    console.log(`Found ${dummyPurIds.length} dummy incoming stock purchases.`);
    if (dummyPurIds.length > 0) {
      await conn.query('DELETE FROM detail_pembelian WHERE id_pembelian IN (?)', [dummyPurIds]);
      await conn.query('DELETE FROM pembelian WHERE id_pembelian IN (?)', [dummyPurIds]);
      console.log(`Deleted ${dummyPurIds.length} dummy purchases and their details.`);
    }

    // 9. Delete dummy products (only those not referenced in detail_pembelian or other tables)
    const [refProdRows] = await conn.query('SELECT DISTINCT id_produk FROM detail_pembelian');
    const refProdIds = refProdRows.map(r => r.id_produk);

    let delProdQuery = 'DELETE FROM produk WHERE nama_produk IN (?)';
    let queryParams = [productsToSeed];
    if (refProdIds.length > 0) {
      delProdQuery += ' AND id_produk NOT IN (?)';
      queryParams.push(refProdIds);
    }
    
    const [delProducts] = await conn.query(delProdQuery, queryParams);
    console.log(`Deleted ${delProducts.affectedRows} unused dummy produk records.`);

    // 10. Delete dummy categories (only if they have no active products)
    for (const catName of categories) {
      const [catRows] = await conn.query('SELECT id_kategori FROM kategori WHERE nama_kategori = ?', [catName]);
      if (catRows.length > 0) {
        const catId = catRows[0].id_kategori;
        const [prodCountRows] = await conn.query('SELECT COUNT(*) AS count FROM produk WHERE id_kategori = ?', [catId]);
        if (prodCountRows[0].count === 0) {
          await conn.query('DELETE FROM kategori WHERE id_kategori = ?', [catId]);
          console.log(`Deleted empty category: ${catName}`);
        }
      }
    }

    await conn.commit();
    console.log('Cleanup completed successfully!');
  } catch (err) {
    await conn.rollback();
    console.error('Cleanup failed, rolled back:', err);
  } finally {
    await conn.end();
  }
}

main();
