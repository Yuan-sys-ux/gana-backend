const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'gana_erp',
  port: parseInt(process.env.DB_PORT || '3306')
};

const tables = [
  { name: 'admins', idCol: 'id_admin' },
  { name: 'sales', idCol: 'id_sales' },
  { name: 'owners', idCol: 'id_owner' },
  { name: 'staff_gudang', idCol: 'id_staff' },
  { name: 'kepala_gudang', idCol: 'id_kepala' },
  { name: 'pelanggan', idCol: 'id_pelanggan' }
];

async function migrate() {
  let conn;
  try {
    conn = await mysql.createConnection(dbConfig);
    console.log('Connected to MySQL database successfully for migration.');

    for (const table of tables) {
      console.log(`\nProcessing table: "${table.name}"`);

      // 1. Alter the password column to VARCHAR(255) to ensure it can fit the 60-character bcrypt hash
      try {
        await conn.query(`ALTER TABLE ${table.name} MODIFY COLUMN password VARCHAR(255)`);
        console.log(`- Altered column "password" in "${table.name}" to VARCHAR(255) successfully.`);
      } catch (alterErr) {
        console.error(`- Error altering column "password" in "${table.name}":`, alterErr.message);
      }

      // 2. Fetch all users from this table
      const [rows] = await conn.query(`SELECT ${table.idCol}, username, password FROM ${table.name}`);
      console.log(`- Found ${rows.length} records in "${table.name}".`);

      let hashCount = 0;
      for (const user of rows) {
        const id = user[table.idCol];
        const plainPassword = user.password;

        if (!plainPassword) {
          console.log(`  * User "${user.username}" (ID: ${id}) has no password. Skipping.`);
          continue;
        }

        // Check if already hashed
        const isHashed = plainPassword.startsWith('$2a$') || plainPassword.startsWith('$2b$') || plainPassword.startsWith('$2y$');
        if (isHashed) {
          console.log(`  * User "${user.username}" (ID: ${id}) password is already hashed. Skipping.`);
          continue;
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(plainPassword, 10);

        // Update database record
        await conn.query(
          `UPDATE ${table.name} SET password = ? WHERE ${table.idCol} = ?`,
          [hashedPassword, id]
        );
        console.log(`  * Hashed password for user "${user.username}" (ID: ${id}) successfully.`);
        hashCount++;
      }
      console.log(`- Successfully hashed ${hashCount} passwords in table "${table.name}".`);
    }

    console.log('\nMigration completed successfully!');
  } catch (err) {
    console.error('Migration failed with error:', err);
  } finally {
    if (conn) {
      await conn.end();
      console.log('Database connection closed.');
    }
  }
}

migrate();
