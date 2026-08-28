// src/DanhMucHang.jsx — Duyệt/tìm danh mục hàng hóa
// Dùng Catalog từ util.js gốc (đã có sẵn, không cần load lại nếu đã load)
import { useState, useEffect, useRef } from 'react';
import { norm } from './lib/util.js';
import { gunzipSync, strFromU8 } from 'fflate';

export default function DanhMucHang({ catalog, onSelect, onClose }) {
  // catalog: instance Catalog đã load sẵn từ App (truyền qua props)
  // Nếu chưa có thì tự load
  const [rows, setRows]   = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 150);
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      if (catalog) {
        // Hiện 100 dòng đầu từ catalog
        const preview = [];
        for (let i = 0; i < Math.min(100, catalog.count); i++) {
          preview.push(catalog.constructor.parse(catalog.lineAt(i)));
        }
        setRows(preview);
      }
      return;
    }
    if (catalog) {
      const found = catalog.search(query, 200);
      setRows(found);
    }
  }, [query, catalog]);

  return (
    <div style={S.ov}>
      <div style={S.card}>
        <div style={S.hdr}>
          <span style={{fontSize:17,fontWeight:700}}>📦 Danh mục hàng hóa</span>
          <button onClick={onClose} style={{background:'none',border:'none',fontSize:20,cursor:'pointer',color:'#888'}}>✕</button>
        </div>
        <input ref={inputRef} style={S.inp}
          placeholder="🔍 Tên hàng hoặc mã vạch..."
          value={query} onChange={e => setQuery(e.target.value)} />
        {catalog && (
          <div style={{fontSize:12,color:'#999',marginBottom:6}}>
            {query.trim() ? `${rows.length} kết quả` : `Hiện 100 / ${catalog.count?.toLocaleString('vi') || '?'} mã`}
          </div>
        )}
        {!catalog && <p style={{textAlign:'center',color:'#e74c3c'}}>Danh mục chưa được tải. Vào Cài đặt → Danh mục → Mở lại.</p>}
        <div style={{overflowY:'auto',maxHeight:'60vh'}}>
          {rows.map((r, i) => (
            <div key={r.code||i} style={S.row} onClick={() => onSelect && onSelect(r)}>
              <div style={{flex:1}}>
                <div style={{fontWeight:500}}>{r.name||'(chưa có tên)'}</div>
                <div style={{fontSize:12,color:'#999'}}>📊 {r.code||'—'}</div>
              </div>
              {r.price > 0 && <div style={S.price}>{r.price.toLocaleString('vi')}đ</div>}
            </div>
          ))}
          {catalog && !rows.length && query.trim() && (
            <p style={{textAlign:'center',color:'#aaa',padding:20}}>Không tìm thấy</p>
          )}
        </div>
      </div>
    </div>
  );
}

const S = {
  ov: {position:'fixed',inset:0,background:'rgba(0,0,0,.5)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:12},
  card: {background:'#fff',borderRadius:16,width:'100%',maxWidth:480,maxHeight:'92vh',display:'flex',flexDirection:'column',padding:16,boxSizing:'border-box'},
  hdr: {display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10},
  inp: {width:'100%',padding:'10px 12px',border:'1px solid #ddd',borderRadius:8,marginBottom:8,fontSize:15,boxSizing:'border-box'},
  row: {display:'flex',alignItems:'center',gap:10,padding:'9px 6px',borderBottom:'1px solid #f0f0f0',cursor:'pointer'},
  price: {fontWeight:700,color:'#e67e22',whiteSpace:'nowrap',fontSize:14},
};
