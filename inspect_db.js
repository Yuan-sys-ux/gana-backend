const mysql = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'gana_erp',
  port: parseInt(process.env.DB_PORT || '3306')
};

async function main() {
  console.log('Connecting to database:', dbConfig.database);
  const conn = await mysql.createConnection(dbConfig);
  console.log('Connected!');

  try {
    const [categories] = await conn.query('SELECT * FROM kategori');
    console.log('\n--- Categories ---');
    console.log(categories);

    const [products] = await conn.query('SELECT * FROM produk');
    console.log('\n--- Products ---');
    console.log(products);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await conn.end();
  }
}

main();
