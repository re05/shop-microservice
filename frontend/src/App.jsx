import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Link, useNavigate, useParams } from "react-router-dom";

const API = process.env.REACT_APP_API_BASE || "http://localhost:3010";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/item/:id" element={<ItemDetail />} />
      </Routes>
    </BrowserRouter>
  );
}

function Home() {
  const [items, setItems] = useState([]);
  const [f, setF] = useState({ title: "", description: "", price: "", file: null });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [showLogin, setShowLogin] = useState(false);

  const navigate = useNavigate();

  const load = async () => {
    setErr("");
    try {
      const r = await fetch(`${API}/listings`);
      if (!r.ok) throw new Error(`GET /listings ${r.status}`);
      setItems(await r.json());
    } catch (e) {
      console.error(e);
      setErr("一覧の取得に失敗しました。APIが起動しているか確認してください。");
    }
  };
  useEffect(() => { load(); }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr(""); setMsg(""); setBusy(true);
    try {
      const fd = new FormData();
      fd.append("title", f.title);
      fd.append("description", f.description);
      fd.append("price", String(Number(f.price || 0)));
      if (f.file) fd.append("image", f.file);

      const r = await fetch(`${API}/listings`, { method: "POST", body: fd });
      if (!r.ok) {
        const t = await r.text();
        throw new Error(t || `POST /listings ${r.status}`);
      }
      setF({ title: "", description: "", price: "", file: null });
      setMsg("登録しました。");
      await load();
    } catch (e) {
      console.error(e);
      setErr("登録に失敗しました。画像サイズ(≤5MB)・形式(jpg/png/webp/gif)・価格の数値を確認してください。");
    } finally {
      setBusy(false);
    }
  };

  const yen = (n) => new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" }).format(Number(n || 0));

  return (
    <div style={{ maxWidth: 960, margin: "24px auto", padding: 16, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h1 style={{ margin: 0 }}>
          <Link to="/" style={{ color: "inherit", textDecoration: "none" }}>出品テスト</Link>
        </h1>
        <small style={{ opacity: 0.7 }}>API: {API}</small>
      </header>

      {/* 出品フォーム */}
      <form onSubmit={onSubmit} style={{ display: "grid", gap: 10, marginTop: 16, marginBottom: 24 }}>
        <input placeholder="タイトル" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
        <textarea placeholder="説明" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={3} />
        <input type="number" inputMode="numeric" placeholder="価格（円）" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required />
        <input type="file" accept="image/*" onChange={(e) => setF({ ...f, file: e.target.files?.[0] ?? null })} />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button type="submit" disabled={busy} style={{ padding: "8px 14px" }}>{busy ? "登録中..." : "出品する"}</button>
          {msg && <span style={{ color: "seagreen" }}>{msg}</span>}
          {err && <span style={{ color: "crimson" }}>{err}</span>}
        </div>
      </form>

      {/* 一覧（画像＋♡のみ。価格は画像の下に固定） */}
      <h2 style={{ margin: "16px 0" }}>最新の出品</h2>
      {items.length === 0 && <div style={{ opacity: 0.7 }}>まだ出品がありません。</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
        {items.map((x) => (
          <div key={x.id} style={{ border: "1px solid #eee", borderRadius: 12, overflow: "hidden", background: "#fafafa" }}>
            {/* 画像（クリックで詳細ページへ） */}
            <div
              onClick={() => navigate(`/item/${x.id}`)}
              style={{ position: "relative", width: "100%", aspectRatio: "1/1", background: "#f0f0f0", cursor: "pointer" }}
            >
              {x.image_url ? (
                <img
                  src={`${API}${x.image_url}`} alt={x.title || ""}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  loading="lazy"
                />
              ) : (
                <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#999", fontSize: 12 }}>
                  画像なし
                </div>
              )}

              {/* 右下♡（ログイン促し） */}
              <button
                aria-label="いいね"
                onClick={(e) => { e.stopPropagation(); setShowLogin(true); }}
                style={{
                  position: "absolute", right: 8, bottom: 8,
                  border: "1px solid #ddd", background: "rgba(255,255,255,.9)",
                  borderRadius: 9999, padding: "2px 8px"
                }}
              >♡</button>
            </div>

            {/* 画像の下に価格バッジ（常時表示） */}
            <div style={{ padding: "6px 10px", fontWeight: 700 }}>{yen(x.price)}</div>
          </div>
        ))}
      </div>

      {/* いいね → ログイン促し */}
      {showLogin && (
        <Modal onClose={() => setShowLogin(false)} title="ログインしてください">
          いいね機能を使うにはログインが必要です。
        </Modal>
      )}
    </div>
  );
}

function ItemDetail() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [err, setErr] = useState("");
  const [showLogin, setShowLogin] = useState(false); // ★ 追加：購入ボタン用モーダル

  useEffect(() => {
    (async () => {
      try {
        setErr("");
        const r = await fetch(`${API}/listings/${id}`);
        if (r.status === 404) { setErr("商品が見つかりませんでした。"); return; }
        if (!r.ok) throw new Error(`GET /listings/${id} ${r.status}`);
        setItem(await r.json());
      } catch (e) {
        console.error(e);
        setErr("詳細の取得に失敗しました。");
      }
    })();
  }, [id]);

  const yen = (n) => new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" }).format(Number(n || 0));

  return (
    <div style={{ maxWidth: 960, margin: "24px auto", padding: 16, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h1 style={{ margin: 0 }}>
          <Link to="/" style={{ color: "inherit", textDecoration: "none" }}>出品テスト</Link>
        </h1>
        <Link to="/" style={{ fontSize: 14 }}>← 一覧に戻る</Link>
      </header>

      {err && <div style={{ color: "crimson", marginTop: 12 }}>{err}</div>}
      {!item && !err && <div style={{ opacity: 0.7, marginTop: 12 }}>読み込み中…</div>}

      {item && (
        <div style={{ display: "grid", gap: 16, marginTop: 16 }}>
          {item.image_url && (
            <img
              src={`${API}${item.image_url}`} alt={item.title || ""}
              style={{ width: "100%", maxHeight: 460, objectFit: "cover", borderRadius: 12 }}
            />
          )}
          <div style={{ fontSize: 22, fontWeight: 800 }}>{item.title || "（無題）"}</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>{yen(item.price)}</div>
          <div style={{ whiteSpace: "pre-wrap", color: "#333" }}>{item.description || "（説明なし）"}</div>

          {/* ★ 購入ボタン（押すとログイン促しモーダル） */}
          <div style={{ marginTop: 8 }}>
            <button
              onClick={() => setShowLogin(true)}
              style={{
                padding: "10px 14px",
                borderRadius: 10,
                border: "1px solid #ddd",
                background: "#111",
                color: "#fff",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              購入する
            </button>
          </div>
        </div>
      )}

      {/* ★ ログイン促しモーダル（購入ボタン用） */}
      {showLogin && (
        <Modal onClose={() => setShowLogin(false)} title="ログインしてください">
          購入するにはログインが必要です。
        </Modal>
      )}
    </div>
  );
}


/** 最小モーダル */
function Modal({ title = "お知らせ", children, onClose }) {
  return (
    <div
      role="dialog" aria-modal="true"
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,.4)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: 1000, padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#fff", borderRadius: 12, padding: 16,
          maxWidth: 520, width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,.15)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h3>
          <button
            onClick={onClose} aria-label="閉じる"
            style={{ marginLeft: "auto", border: "1px solid #eee", background: "#fff", borderRadius: 8, padding: "2px 8px" }}
          >
            ×
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
