// src/DanhMucHang.jsx
// Duyệt và tìm kiếm danh mục hàng hóa (catalog.tsv.gz — 150k mã vạch)
// Bấm chọn mặt hàng để thêm vào giỏ hoặc xem giá

import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Tải và parse catalog.tsv.gz
 * Format mỗi dòng: barcode\tsku\tname\tprice
 */
async function loadCatalog() {
  const cached = sessionStorage.getItem('catalog_rows');
  if (cached) return JSON.parse(cached);

  const res = await fetch('/catalog.tsv.gz');
  if (!res.ok) throw new Error('Không tải được catalog');

  const buf = await res.arrayBuffer();
  const ds  = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  writer.write(new Uint8Array(buf));
  writer.close();

  const out = await new Response(ds.readable).text();
  const rows = out.trim().split('\n').map(line => {
    const [barcode, sku, name, price] = line.split('\t');
    return { barcode, sku, name: name || '', price: price ? Number(price) : 0 };
  });
  sessionStorage.setItem('catalog_rows', JSON.stringify(rows));
  return rows;
}

/** Tìm kiếm: bỏ dấu, tìm tên hoặc barcode */
function normalize(s) {
  return (s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export default function DanhMucHang({ onSelect, onClose }) {
  const [allRows, setAllRows]   = useState([]);
  const [results, setResults]   = useState([]);
  const [query, setQuery]       = useState('');
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const inputRef = useRef(null);

  // Load catalog một lần
  useEffect(() => {
    loadCatalog()
      .then(rows => { setAllRows(rows); setResults(rows.slice(0, 100)); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
    setTimeout(() => inputRef.current?.focus(), 200);
  }, []);

  // Tìm kiếm debounce
  const search = useCallback((q) => {
    if (!q.trim()) { setResults(allRows.slice(0, 100)); return; }
    const nq = normalize(q);
    const found = allRows.filter(r =>
      normalize(r.name).includes(nq) || r.barcode?.includes(q)
    ).slice(0, 200);
    setResults(found);
  }, [allRows]);

  useEffect(() => {
    const t = setTimeout(() => search(query), 200);
    return () => clearTimeout(t);
  }, [query, search]);

  return (
    <div style={styles.overlay}>
      <div style={styles.card}>
        {/* Header */}
        <div style={styles.header}>
          <span style={{ fontSize: 17, fontWeight: 700 }}>📦 Danh mục hàng hóa</span>
          <button onClick={onClose} style={styles.closeBtn}>✕</button>
        </div>

        {/* Search */}
        <input
          ref={inputRef}
          placeholder="🔍 Tên hàng hoặc mã vạch..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          style={styles.input}
        />

        {loading && <p style={styles.center}>Đang tải danh mục…</p>}
        {error   && <p style={{ ...styles.center, color:'red' }}>{error}</p>}
        {!loading && !error && (
          <div style={{ fontSize:12, color:'#999', marginBottom:6 }}>
            {results.length < allRows.length
              ? `${results.length.toLocaleString('vi')} kết quả`
              : `Hiển thị 100 / ${allRows.length.toLocaleString('vi')} mã`}
          </div>
        )}

        {/* Kết quả */}
        <div style={styles.list}>
          {results.map((r, i) => (
            <div key={r.barcode || i} style={styles.row}
              onClick={() => onSelect && onSelect(r)}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 500 }}>{r.name || '(chưa có tên)'}</div>
                <div style={{ fontSize: 12, color:'#999' }}>
                  📊 {r.barcode || '—'}
                  {r.sku ? `  |  SKU: ${r.sku}` : ''}
                </div>
              </div>
              {r.price > 0 && (
                <div style={styles.price}>
                  {r.price.toLocaleString('vi')}đ
                </div>
              )}
            </div>
          ))}
          {!loading && !results.length && (
            <p style={styles.center}>Không tìm thấy mặt hàng nào</p>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  overlay: { position:'fixed', inset:0, background:'rgba(0,0,0,.45)', zIndex:1000,
    display:'flex', alignItems:'center', justifyContent:'center', padding:12 },
  card: { background:'#fff', borderRadius:16, width:'100%', maxWidth:480,
    maxHeight:'92vh', display:'flex', flexDirection:'column', padding:16,
    boxSizing:'border-box', boxShadow:'0 8px 32px rgba(0,0,0,.2)' },
  header: { display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 },
  closeBtn: { background:'none', border:'none', fontSize:20, cursor:'pointer', color:'#888' },
  input: { width:'100%', padding:'10px 12px', border:'1px solid #ddd', borderRadius:8,
    marginBottom:8, fontSize:15, boxSizing:'border-box' },
  list: { overflowY:'auto', flex:1 },
  row: { display:'flex', alignItems:'center', gap:10, padding:'9px 6px',
    borderBottom:'1px solid #f0f0f0', cursor:'pointer', borderRadius:8 },
  price: { fontWeight:700, color:'#e67e22', whiteSpace:'nowrap', fontSize:14 },
  center: { textAlign:'center', color:'#888', padding:20 },
};
