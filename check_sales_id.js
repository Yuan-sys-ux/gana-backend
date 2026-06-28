const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'backend-erp',
    port: parseInt(process.env.DB_PORT || '3306')
  });
  
  const [sales] = await conn.query('SELECT * FROM sales');
  console.log('Sales list:', sales);
  
  const [pelanggan] = await conn.query('SELECT * FROM pelanggan');
  console.log('Pelanggan list:', pelanggan);

  const [produk] = await conn.query('SELECT * FROM produk');
  console.log('Produk list:', produk);
  
  await conn.end();
}
main();
