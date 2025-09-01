const express = require('express');
const mysql = require('mysql2/promise');
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: +(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || 'example',
  database: process.env.DB_NAME || 'ctoc',
});

app.get('/health', (req, res) => res.json({ ok: true }));

app.post('/listings', async (req, res) => {
  try {
    const { title, price, description } = req.body;
    const p = Number(price);
    if (!title || Number.isNaN(p)) {
      return res.status(400).json({ message: 'title と price は必須＆priceは数値' });
    }
    const [r] = await pool.execute(
      'INSERT INTO listings (title, price, description) VALUES (?, ?, ?)',
      [title, p, description]
    );
    res.status(201).json({ id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'insert failed' });
  }
});

app.get('/listings', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM listings ORDER BY id DESC');
  res.json(rows);
});

// 簡易フォーム
app.get('/', (req, res) => {
  res.send(`<!doctype html><meta charset="utf-8">
  <h2>出品フォーム</h2>
  <form method=post action="/listings">
    <input name=title placeholder=タイトル required><br>
    <input name=price type=number placeholder=価格 required><br>
    <textarea name=description placeholder=説明></textarea><br>
    <button type=submit>登録</button>
  </form>
  <a href="/listings">一覧を見る</a>`);
});

const port = process.env.PORT || 3010;
app.listen(port, () => console.log(`http://localhost:${port}`));
