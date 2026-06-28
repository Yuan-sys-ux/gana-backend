const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
  const dbConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'backend-erp',
    port: parseInt(process.env.DB_PORT || '3306')
  };
  
  try {
    const conn = await mysql.createConnection(dbConfig);
    console.log('Connected to DB:', dbConfig.database);
    
    const [sales] = await conn.query('SELECT id_penjualan, total_netto, tgl_invoice, status_bayar FROM penjualan');
    console.log('Penjualan rows count:', sales.length);
    console.log('Penjualan rows:', sales);
    
    const [riwayat] = await conn.query('SELECT * FROM riwayat_stok');
    console.log('Riwayat Stok rows count:', riwayat.length);
    console.log('Riwayat Stok (first 5):', riwayat.slice(0, 5));
    
    await conn.end();
  } catch (err) {
    console.error('Error:', err);
  }
}

main();
