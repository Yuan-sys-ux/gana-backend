const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
  const dbConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'gana_erp',
    port: parseInt(process.env.DB_PORT || '3306')
  };
  
  try {
    const conn = await mysql.createConnection(dbConfig);
    console.log('Connected to DB');
    const [columns] = await conn.query('DESCRIBE laporan_kunjungan');
    console.log(JSON.stringify(columns, null, 2));
    await conn.end();
  } catch (err) {
    console.error(err);
  }
}

main();
