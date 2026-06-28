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
    
    // Check if suppliers table has records
    const [rows] = await conn.query('SELECT COUNT(*) AS cnt FROM suppliers');
    if (rows[0].cnt === 0) {
      await conn.query("INSERT INTO suppliers (id_supplier, nama_supplier, is_active) VALUES (1, 'PT. PLI (Petronas)', 1)");
      await conn.query("INSERT INTO suppliers (id_supplier, nama_supplier, is_active) VALUES (2, 'PT. ABM (Kixx)', 1)");
      console.log('Inserted default suppliers');
    } else {
      console.log('Suppliers table already has data');
    }
    
    await conn.end();
  } catch (err) {
    console.error(err);
  }
}

main();
