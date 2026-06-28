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
    
    const [admins] = await conn.query('SELECT username, password FROM admins');
    console.log('Admins:', admins);
    const [sales] = await conn.query('SELECT username, password FROM sales');
    console.log('Sales:', sales);
    const [staff] = await conn.query('SELECT username, password FROM staff_gudang');
    console.log('Staff:', staff);
    const [kepala] = await conn.query('SELECT username, password FROM kepala_gudang');
    console.log('Kepala:', kepala);
    const [owners] = await conn.query('SELECT username, password FROM owners');
    console.log('Owners:', owners);
    
    await conn.end();
  } catch (err) {
    console.error(err);
  }
}

main();
