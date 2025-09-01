const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();

// ===== ミドルウェア =====
app.use(cors());
app.options('*', cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===== uploads ディレクトリ & 静的配信 =====
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOAD_DIR));

// Multer（5MB, 画像のみ）
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const name = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, name);
  }
});
const fileFilter = (_req, file, cb) => {
  const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype);
  cb(ok ? null : new Error('invalid file type'), ok);
};
const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

// ===== DB接続 =====
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: +(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || 'example',
  database: process.env.DB_NAME || 'ctoc',
  waitForConnections: true,
  connectionLimit: 5,
  charset: 'utf8mb4'
});

// ===== 起動時スキーマ（image_url あり） =====
(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS listings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        price INT NOT NULL,
        description TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
        image_url VARCHAR(255) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    // 既存テーブルに image_url が無い場合に備えて保険をかける
    await pool.query(`ALTER TABLE listings ADD COLUMN IF NOT EXISTS image_url VARCHAR(255) NULL AFTER description;`);
    console.log('DB init ok');
  } catch (e) {
    console.error('DB init failed', e);
  }
})();

// ===== ルート =====
app.get('/health', (_req, res) => res.json({ ok: true }));

// 一覧
app.get('/listings', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM listings ORDER BY id DESC');
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'select failed' });
  }
});

// 単品取得
app.get('/listings/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: 'invalid id' });
  }
  try {
    const [rows] = await pool.query('SELECT * FROM listings WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'not found' });
    res.json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'select failed' });
  }
});

// 登録（seller_name は使わない）
app.post('/listings', upload.single('image'), async (req, res) => {
  try {
    const { title, price, description } = req.body;
    const p = Number(price);
    if (!title || Number.isNaN(p)) {
      return res.status(400).json({ message: 'title と price は必須＆priceは数値' });
    }
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const [r] = await pool.execute(
      'INSERT INTO listings (title, price, description, image_url) VALUES (?, ?, ?, ?)',
      [title, p, description ?? null, imageUrl]
    );

    res.status(201).json({ id: r.insertId, image_url: imageUrl });
  } catch (e) {
    console.error(e);
    const msg =
      e.message?.includes('file too large') ? '画像サイズは最大5MB' :
      e.message?.includes('invalid file type') ? '対応形式は jpg/png/webp/gif' :
      'insert failed';
    res.status(400).json({ message: msg });
  }
});

// ===== 起動 =====
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Listing service running on ${port}`));
