const mysql = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'backend-erp',
  port: parseInt(process.env.DB_PORT || '3306')
};

// Real products to seed from the provided images
const productsToSeed = [
  // --- Brand: Kixx ---
  // Category: Gasoline (Bensin Oil)
  {
    brand: 'Kixx',
    name: 'Kixx G1 0W-20 SN Fully Synthetic',
    sae: '0W-20',
    kemasan: '12x1L',
    grade: 'SN',
    tipe_kendaraan: 'Mobil Bensin',
    price: 137863,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Kixx',
    name: 'Kixx G1 5W-30 API SN+ / ILSAC GF-5 Fully Synthetic',
    sae: '5W-30',
    kemasan: '12x1L',
    grade: 'API SN+ / ILSAC GF-5',
    tipe_kendaraan: 'Mobil Bensin',
    price: 125926,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Kixx',
    name: 'Kixx G1 5W-30 API SN+ / ILSAC GF-5 Fully Synthetic',
    sae: '5W-30',
    kemasan: '4x4L',
    grade: 'API SN+ / ILSAC GF-5',
    tipe_kendaraan: 'Mobil Bensin',
    price: 503704,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Kixx',
    name: 'Kixx G1 10W-40 SN Semi Synthetic',
    sae: '10W-40',
    kemasan: '12x1L',
    grade: 'SN',
    tipe_kendaraan: 'Mobil Bensin',
    price: 92492,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Kixx',
    name: 'Kixx G1 10W-40 SN Semi Synthetic',
    sae: '10W-40',
    kemasan: '4x4L',
    grade: 'SN',
    tipe_kendaraan: 'Mobil Bensin',
    price: 369968,
    categoryName: 'Gasoline'
  },

  // Category: Diesel (Diesel Oil)
  {
    brand: 'Kixx',
    name: 'Kixx D1 15W-40 CI-4 / SL Semi Synthetic',
    sae: '15W-40',
    kemasan: '12x1L',
    grade: 'CI-4 / SL',
    tipe_kendaraan: 'Mobil Diesel',
    price: 86939,
    categoryName: 'Diesel'
  },
  {
    brand: 'Kixx',
    name: 'Kixx D1 15W-40 CI-4 / SL Semi Synthetic',
    sae: '15W-40',
    kemasan: '4x4L',
    grade: 'CI-4 / SL',
    tipe_kendaraan: 'Mobil Diesel',
    price: 347756,
    categoryName: 'Diesel'
  },
  {
    brand: 'Kixx',
    name: 'Kixx D1 RV 5W-30 ACEA C3-12 API CF Fully Synthetic',
    sae: '5W-30',
    kemasan: '3x5L',
    grade: 'ACEA C3-12 API CF',
    tipe_kendaraan: 'Mobil Diesel',
    price: 629630,
    categoryName: 'Diesel'
  },
  {
    brand: 'Kixx',
    name: 'Kixx D1 10W-40 CI-4 ACEA E7 Fully Synthetic',
    sae: '10W-40',
    kemasan: '12x1L',
    grade: 'CI-4 ACEA E7',
    tipe_kendaraan: 'Mobil Diesel',
    price: 131050,
    categoryName: 'Diesel'
  },
  {
    brand: 'Kixx',
    name: 'Kixx HD1 5W-40 PAO Fully Synthetic',
    sae: '5W-40',
    kemasan: '12x1L',
    grade: 'PAO',
    tipe_kendaraan: 'Mobil Diesel',
    price: 285500,
    categoryName: 'Diesel'
  },

  // Category: Transmission (Transmission Oil)
  {
    brand: 'Kixx',
    name: 'Kixx Geartec 80W-90 GL-5 Semi Synthetic',
    sae: '80W-90',
    kemasan: '12x1L',
    grade: 'GL-5',
    tipe_kendaraan: 'Mobil',
    price: 90248,
    categoryName: 'Transmission'
  },
  {
    brand: 'Kixx',
    name: 'Kixx ATF DX-III Dextron 3 Fully Synthetic',
    sae: 'ATF',
    kemasan: '12x1L',
    grade: 'Dextron 3',
    tipe_kendaraan: 'Mobil',
    price: 89131,
    categoryName: 'Transmission'
  },
  {
    brand: 'Kixx',
    name: 'Kixx ATF Multi Slip-Lock Up Fully Synthetic',
    sae: 'ATF',
    kemasan: '12x1L',
    grade: 'Slip-Lock Up',
    tipe_kendaraan: 'Mobil',
    price: 108254,
    categoryName: 'Transmission'
  },
  {
    brand: 'Kixx',
    name: 'Kixx ATF DX-VI JASO 1A-LV Fully Synthetic',
    sae: 'ATF',
    kemasan: '12x1L',
    grade: 'JASO 1A-LV',
    tipe_kendaraan: 'Mobil',
    price: 132134,
    categoryName: 'Transmission'
  },
  {
    brand: 'Kixx',
    name: 'Kixx CVTF Toyota/Nissan/Mitsubishi/Mazda/Suzuki Fully Synthetic',
    sae: 'CVTF',
    kemasan: '12x1L',
    grade: 'Multi CVTF',
    tipe_kendaraan: 'Mobil',
    price: 120006,
    categoryName: 'Transmission'
  },

  // Category: Hybrid (Hybrid Oil)
  {
    brand: 'Kixx',
    name: 'Kixx G1 Hybrid 0W-20 Fully Synthetic',
    sae: '0W-20',
    kemasan: '12x1L',
    grade: 'Hybrid',
    tipe_kendaraan: 'Mobil Bensin',
    price: 278000,
    categoryName: 'Hybrid'
  },


  // --- Brand: Petronas ---
  // Category: Gasoline (Gasoline Oil)
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 500 10W-30 API SN',
    sae: '10W-30',
    kemasan: '16x1L',
    grade: 'API SN',
    tipe_kendaraan: 'Mobil Bensin',
    price: 87351,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 500 10W-30 API SN',
    sae: '10W-30',
    kemasan: '4x3L',
    grade: 'API SN',
    tipe_kendaraan: 'Mobil Bensin',
    price: 86713,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 500 15W-40 API SN',
    sae: '15W-40',
    kemasan: '16x1L',
    grade: 'API SN',
    tipe_kendaraan: 'Mobil Bensin',
    price: 81734,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 500 15W-40 API SN',
    sae: '15W-40',
    kemasan: '4x4L',
    grade: 'API SN',
    tipe_kendaraan: 'Mobil Bensin',
    price: 79821,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 800 5W-30 API SP, ILSAC GF-6A',
    sae: '5W-30',
    kemasan: '16x1L',
    grade: 'API SP, ILSAC GF-6A',
    tipe_kendaraan: 'Mobil Bensin',
    price: 115325,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 800 5W-30 API SP, ILSAC GF-6A',
    sae: '5W-30',
    kemasan: '4x4L',
    grade: 'API SP, ILSAC GF-6A',
    tipe_kendaraan: 'Mobil Bensin',
    price: 110657,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 800 10W-40 API SP, ACEA A3/B3',
    sae: '10W-40',
    kemasan: '16x1L',
    grade: 'API SP, ACEA A3/B3',
    tipe_kendaraan: 'Mobil Bensin',
    price: 90253,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 800 10W-40 API SP, ACEA A3/B3',
    sae: '10W-40',
    kemasan: '4x4L',
    grade: 'API SP, ACEA A3/B3',
    tipe_kendaraan: 'Mobil Bensin',
    price: 85695,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 3000 E 0W-20 API SN Plus',
    sae: '0W-20',
    kemasan: '16x1L',
    grade: 'API SN Plus',
    tipe_kendaraan: 'Mobil Bensin',
    price: 115491,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 3000 XS 5W-30 API SP, ILSAC GF-6',
    sae: '5W-30',
    kemasan: '16x1L',
    grade: 'API SP, ILSAC GF-6',
    tipe_kendaraan: 'Mobil Bensin',
    price: 116765,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 3000 XS 5W-30 API SP, ILSAC GF-6',
    sae: '5W-30',
    kemasan: '4x4L',
    grade: 'API SP, ILSAC GF-6',
    tipe_kendaraan: 'Mobil Bensin',
    price: 113898,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 3000 E 5W-40 API SN, ACEA A3/B4',
    sae: '5W-40',
    kemasan: '16x1L',
    grade: 'API SN, ACEA A3/B4',
    tipe_kendaraan: 'Mobil Bensin',
    price: 134303,
    categoryName: 'Gasoline'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Syntium 3000 E 5W-40 API SN, ACEA A3/B4',
    sae: '5W-40',
    kemasan: '4x4L',
    grade: 'API SN, ACEA A3/B4',
    tipe_kendaraan: 'Mobil Bensin',
    price: 130239,
    categoryName: 'Gasoline'
  },

  // Category: Diesel (Diesel Oil)
  {
    brand: 'Petronas',
    name: 'Petronas Urania 500 40 API CF',
    sae: '40',
    kemasan: '4x5L',
    grade: 'API CF',
    tipe_kendaraan: 'Mobil Diesel',
    price: 57715,
    categoryName: 'Diesel'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Urania 3000 15W-40 API CI-4, ACEA E7',
    sae: '15W-40',
    kemasan: '16x1L',
    grade: 'API CI-4, ACEA E7',
    tipe_kendaraan: 'Mobil Diesel',
    price: 75870,
    categoryName: 'Diesel'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Urania 3000 15W-40 API CI-4, ACEA E7',
    sae: '15W-40',
    kemasan: '4x5L',
    grade: 'API CI-4, ACEA E7',
    tipe_kendaraan: 'Mobil Diesel',
    price: 73780,
    categoryName: 'Diesel'
  },

  // Category: Transmission (Transmission Oil)
  {
    brand: 'Petronas',
    name: 'Petronas Tutela ATF D3 Dexron III',
    sae: 'ATF',
    kemasan: '16x1L',
    grade: 'Dexron III',
    tipe_kendaraan: 'Mobil',
    price: 78848,
    categoryName: 'Transmission'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Tutela Multi ATF 500 Dexron VI',
    sae: 'ATF',
    kemasan: '16x1L',
    grade: 'Dexron VI',
    tipe_kendaraan: 'Mobil',
    price: 119304,
    categoryName: 'Transmission'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Tutela Axle 300 80W-90 API GL-5',
    sae: '80W-90',
    kemasan: '16x1L',
    grade: 'API GL-5',
    tipe_kendaraan: 'Mobil',
    price: 73083,
    categoryName: 'Transmission'
  },
  {
    brand: 'Petronas',
    name: 'Petronas Tutela Multi CVT 700',
    sae: 'CVT',
    kemasan: '16x1L',
    grade: 'CVT 700',
    tipe_kendaraan: 'Mobil',
    price: 106926,
    categoryName: 'Transmission'
  }
];

async function main() {
  console.log('Connecting to database:', dbConfig.database);
  const conn = await mysql.createConnection(dbConfig);
  console.log('Connected!');

  try {
    await conn.beginTransaction();

    // 1. Mark all existing products as inactive (is_active = 0)
    console.log('Marking existing products as inactive...');
    const [deactivateResult] = await conn.query('UPDATE produk SET is_active = 0');
    console.log(`Deactivated ${deactivateResult.affectedRows} existing products.`);

    // 2. Ensure categories exist
    console.log('Ensuring categories exist...');
    const categoryIds = {};
    const categoriesToEnsure = ['Gasoline', 'Diesel', 'Transmission', 'Hybrid'];

    for (const catName of categoriesToEnsure) {
      const [rows] = await conn.query('SELECT id_kategori FROM kategori WHERE nama_kategori = ?', [catName]);
      if (rows.length > 0) {
        categoryIds[catName] = rows[0].id_kategori;
      } else {
        const [result] = await conn.query('INSERT INTO kategori (nama_kategori) VALUES (?)', [catName]);
        categoryIds[catName] = result.insertId;
        console.log(`Created new category: ${catName} (ID: ${result.insertId})`);
      }
    }

    // 3. Seed new real products
    console.log('Seeding new real products...');
    let insertedCount = 0;
    
    for (const prod of productsToSeed) {
      const categoryId = categoryIds[prod.categoryName];
      const initialStock = Math.floor(Math.random() * (120 - 40 + 1)) + 40; // 40 to 120 cartons

      // Check if product with same brand, name, sae, and kemasan already exists
      const [existingRows] = await conn.query(
        'SELECT id_produk FROM produk WHERE brand = ? AND nama_produk = ? AND sae = ? AND kemasan = ?',
        [prod.brand, prod.name, prod.sae, prod.kemasan]
      );

      if (existingRows.length > 0) {
        // Reactivate and update instead of inserting new
        const id = existingRows[0].id_produk;
        await conn.query(
          `UPDATE produk 
           SET id_kategori = ?, grade = ?, tipe_kendaraan = ?, stok_total_karton = ?, harga_het = ?, is_active = 1
           WHERE id_produk = ?`,
          [categoryId, prod.grade, prod.tipe_kendaraan, initialStock, prod.price, id]
        );
        console.log(`Updated and reactivated: [${prod.brand}] ${prod.name} (${prod.kemasan})`);
      } else {
        // Insert new product
        await conn.query(
          `INSERT INTO produk (id_kategori, brand, nama_produk, sae, kemasan, grade, tipe_kendaraan, stok_total_karton, harga_het, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [categoryId, prod.brand, prod.name, prod.sae, prod.kemasan, prod.grade, prod.tipe_kendaraan, initialStock, prod.price]
        );
        console.log(`Inserted: [${prod.brand}] ${prod.name} (${prod.kemasan})`);
      }

      insertedCount++;
    }

    await conn.commit();
    console.log(`\nSuccessfully seeded ${insertedCount} real products with current pricing.`);
  } catch (err) {
    await conn.rollback();
    console.error('Seeding failed, transactions rolled back:', err);
  } finally {
    await conn.end();
  }
}

main();
