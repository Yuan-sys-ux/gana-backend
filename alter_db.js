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
    
    // Check if columns exist
    const [columns] = await conn.query('DESCRIBE laporan_kunjungan');
    const hasOrderExists = columns.some(col => col.Field === 'has_order');
    const nilaiOrderExists = columns.some(col => col.Field === 'nilai_order');
    
    if (!hasOrderExists) {
      await conn.query('ALTER TABLE laporan_kunjungan ADD COLUMN has_order TINYINT DEFAULT 0');
      console.log('Added column has_order');
    } else {
      console.log('Column has_order already exists');
    }
    
    if (!nilaiOrderExists) {
      await conn.query('ALTER TABLE laporan_kunjungan ADD COLUMN nilai_order INT DEFAULT 0');
      console.log('Added column nilai_order');
    } else {
      console.log('Column nilai_order already exists');
    }
    
    await conn.end();
  } catch (err) {
    console.error(err);
  }
}

main();
