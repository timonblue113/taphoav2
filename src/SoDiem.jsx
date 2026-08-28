// src/SoDiem.jsx
// Sổ điểm tích lũy cho khách hàng
// Quy tắc: mỗi 1.000đ = 1 điểm. Đổi 100 điểm = 10.000đ giảm giá.

import { useState, useEffect, useCallback } from 'react';
import { getSupabase } from './lib/db.js';

const POINTS_PER_VND  = 1000;   // 1 điểm / 1.000đ
const POINTS_TO_REDEEM = 100;   // 100 điểm = 10.000đ
const REDEEM_VALUE     = 10000; // đồng

export default function SoDiem({ onClose }) {
  const [tab, setTab]         = useState('list'); // list | add | history
  const [customers, setCustomers] = useState([]);
  const [selected, setSelected]   = useState(null);
  const [history, setHistory]     = useState([]);
  const [loading, setLoading]     = useState(false);
  const [msg, setMsg]             = useState('');

  // Form thêm/tìm khách
  const [name, setName]   = useState('');
  const [phone, setPhone] = useState('');
  const [search, setSearch] = useState('');

  // Form cộng/trừ điểm
  const [amount, setAmount] = useState('');  // tiền mua để tính điểm
  const [redeemPts, setRedeemPts] = useState(''); // điểm muốn đổi

  const sb = getSupabase();

  // ── Load danh sách khách ──────────────────────────────────────────────────
  const loadCustomers = useCallback(async () => {
    if (!sb) return;
    setLoading(true);
    const q = sb.from('loyalty_customers').select('*').order('name');
    if (search.trim()) q.ilike('name', `%${search.trim()}%`);
    const { data } = await q;
    setCustomers(data || []);
    setLoading(false);
  }, [sb, search]);

  useEffect(() => { loadCustomers(); }, [loadCustomers]);

  // ── Lịch sử điểm của 1 khách ─────────────────────────────────────────────
  const loadHistory = async (customerId) => {
    if (!sb) return;
    const { data } = await sb
      .from('loyalty_transactions')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false })
      .limit(50);
    setHistory(data || []);
  };

  const selectCustomer = async (c) => {
    setSelected(c);
    setTab('history');
    await loadHistory(c.id);
  };

  // ── Thêm khách mới ────────────────────────────────────────────────────────
  const addCustomer = async () => {
    if (!name.trim() || !phone.trim()) { setMsg('Nhập đủ tên và số điện thoại'); return; }
    if (!sb) return;
    const { error } = await sb.from('loyalty_customers').insert({
      name: name.trim(), phone: phone.trim(), points: 0,
    });
    if (error) { setMsg('Lỗi: ' + error.message); return; }
    setMsg('✅ Đã thêm khách ' + name.trim());
    setName(''); setPhone('');
    loadCustomers();
    setTab('list');
  };

  // ── Cộng điểm từ tiền mua ────────────────────────────────────────────────
  const addPoints = async () => {
    if (!selected || !amount) return;
    const pts = Math.floor(Number(amount) / POINTS_PER_VND);
    if (pts <= 0) { setMsg('Số tiền quá nhỏ để tích điểm'); return; }
    const { error } = await sb.rpc('loyalty_add_points', {
      p_customer_id: selected.id,
      p_delta: pts,
      p_note: `Mua hàng ${Number(amount).toLocaleString('vi')}đ`,
    });
    if (error) { setMsg('Lỗi: ' + error.message); return; }
    setMsg(`✅ Cộng ${pts} điểm`);
    setAmount('');
    const updated = { ...selected, points: selected.points + pts };
    setSelected(updated);
    await loadHistory(selected.id);
    loadCustomers();
  };

  // ── Đổi điểm lấy giảm giá ────────────────────────────────────────────────
  const redeemPoints = async () => {
    if (!selected || !redeemPts) return;
    const pts = Number(redeemPts);
    if (pts > selected.points) { setMsg('Không đủ điểm'); return; }
    if (pts % POINTS_TO_REDEEM !== 0) {
      setMsg(`Điểm đổi phải là bội số của ${POINTS_TO_REDEEM}`); return;
    }
    const discount = (pts / POINTS_TO_REDEEM) * REDEEM_VALUE;
    const { error } = await sb.rpc('loyalty_add_points', {
      p_customer_id: selected.id,
      p_delta: -pts,
      p_note: `Đổi ${pts} điểm → giảm ${discount.toLocaleString('vi')}đ`,
    });
    if (error) { setMsg('Lỗi: ' + error.message); return; }
    setMsg(`✅ Đổi ${pts} điểm → giảm ${discount.toLocaleString('vi')}đ`);
    setRedeemPts('');
    const updated = { ...selected, points: selected.points - pts };
    setSelected(updated);
    await loadHistory(selected.id);
    loadCustomers();
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div style={styles.overlay}>
      <div style={styles.card}>
        {/* Header */}
        <div style={styles.header}>
          <span style={{ fontSize: 18, fontWeight: 700 }}>⭐ Sổ điểm tích lũy</span>
          <button onClick={onClose} style={styles.closeBtn}>✕</button>
        </div>

        {/* Tabs */}
        <div style={styles.tabs}>
          {['list','add'].map(t => (
            <button key={t} onClick={() => { setTab(t); setSelected(null); }}
              style={{ ...styles.tab, ...(tab === t ? styles.tabActive : {}) }}>
              {t === 'list' ? '📋 Danh sách' : '➕ Thêm khách'}
            </button>
          ))}
          {selected && (
            <button onClick={() => setTab('history')}
              style={{ ...styles.tab, ...(tab === 'history' ? styles.tabActive : {}) }}>
              📜 Lịch sử
            </button>
          )}
        </div>

        {msg && <div style={styles.msg}>{msg}</div>}

        {/* ── Tab: Danh sách ─────────────────────────────────────────── */}
        {tab === 'list' && (
          <div>
            <input placeholder="🔍 Tìm theo tên..." value={search}
              onChange={e => setSearch(e.target.value)}
              style={styles.input} />
            {loading && <p style={{ textAlign:'center', color:'#888' }}>Đang tải…</p>}
            <div style={styles.list}>
              {customers.map(c => (
                <div key={c.id} style={styles.row} onClick={() => selectCustomer(c)}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: 13, color: '#666' }}>📞 {c.phone}</div>
                  </div>
                  <div style={styles.badge}>
                    ⭐ {c.points.toLocaleString('vi')} điểm
                  </div>
                </div>
              ))}
              {!loading && !customers.length && (
                <p style={{ textAlign:'center', color:'#aaa', padding: 20 }}>Chưa có khách</p>
              )}
            </div>
          </div>
        )}

        {/* ── Tab: Thêm khách ────────────────────────────────────────── */}
        {tab === 'add' && (
          <div style={{ padding: '8px 0' }}>
            <input placeholder="Tên khách *" value={name}
              onChange={e => setName(e.target.value)} style={styles.input} />
            <input placeholder="Số điện thoại *" value={phone} type="tel"
              onChange={e => setPhone(e.target.value)} style={styles.input} />
            <button onClick={addCustomer} style={styles.btn}>Lưu khách</button>
          </div>
        )}

        {/* ── Tab: Lịch sử / cộng-đổi điểm ─────────────────────────── */}
        {tab === 'history' && selected && (
          <div>
            <div style={styles.selectedBox}>
              <span style={{ fontWeight: 700 }}>{selected.name}</span>
              <span style={{ color: '#555' }}> — {selected.phone}</span>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#e67e22', marginTop: 4 }}>
                ⭐ {selected.points.toLocaleString('vi')} điểm
              </div>
              <div style={{ fontSize: 12, color: '#888' }}>
                Đổi {POINTS_TO_REDEEM} điểm = {REDEEM_VALUE.toLocaleString('vi')}đ giảm giá
              </div>
            </div>

            {/* Cộng điểm */}
            <div style={styles.actionBox}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>💰 Cộng điểm từ tiền mua</div>
              <div style={{ display:'flex', gap: 8 }}>
                <input placeholder="Số tiền (đ)" type="number" value={amount}
                  onChange={e => setAmount(e.target.value)} style={{ ...styles.input, flex:1, margin:0 }} />
                <button onClick={addPoints} style={{ ...styles.btn, margin:0, padding:'10px 16px' }}>
                  +{amount ? Math.floor(Number(amount)/POINTS_PER_VND) : 0} điểm
                </button>
              </div>
            </div>

            {/* Đổi điểm */}
            <div style={styles.actionBox}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>🎁 Đổi điểm lấy giảm giá</div>
              <div style={{ display:'flex', gap: 8 }}>
                <input placeholder={`Bội số ${POINTS_TO_REDEEM} điểm`} type="number"
                  value={redeemPts} onChange={e => setRedeemPts(e.target.value)}
                  style={{ ...styles.input, flex:1, margin:0 }} />
                <button onClick={redeemPoints}
                  style={{ ...styles.btn, margin:0, padding:'10px 16px', background:'#27ae60' }}>
                  -{redeemPts ? ((Number(redeemPts)/POINTS_TO_REDEEM)*REDEEM_VALUE/1000).toFixed(0)+'k' : '0đ'}
                </button>
              </div>
            </div>

            {/* Lịch sử giao dịch */}
            <div style={{ fontWeight: 600, margin: '12px 0 6px' }}>📜 Lịch sử</div>
            <div style={styles.list}>
              {history.map(h => (
                <div key={h.id} style={styles.histRow}>
                  <div style={{ fontSize: 13 }}>
                    <span style={{ color: h.delta > 0 ? '#27ae60' : '#e74c3c', fontWeight: 700 }}>
                      {h.delta > 0 ? '+' : ''}{h.delta} điểm
                    </span>
                    {' — '}{h.note}
                  </div>
                  <div style={{ fontSize: 11, color: '#aaa' }}>
                    {new Date(h.created_at).toLocaleString('vi')}
                  </div>
                </div>
              ))}
              {!history.length && <p style={{ textAlign:'center', color:'#aaa' }}>Chưa có giao dịch</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  overlay: { position:'fixed', inset:0, background:'rgba(0,0,0,.45)', zIndex:1000,
    display:'flex', alignItems:'center', justifyContent:'center', padding: 12 },
  card: { background:'#fff', borderRadius: 16, width:'100%', maxWidth: 460,
    maxHeight:'92vh', overflowY:'auto', padding: 16, boxSizing:'border-box',
    boxShadow:'0 8px 32px rgba(0,0,0,.2)' },
  header: { display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom: 12 },
  closeBtn: { background:'none', border:'none', fontSize: 20, cursor:'pointer', color:'#888' },
  tabs: { display:'flex', gap: 6, marginBottom: 12 },
  tab: { flex:1, padding:'8px 0', border:'1px solid #ddd', borderRadius: 8,
    background:'#f5f5f5', cursor:'pointer', fontSize: 13 },
  tabActive: { background:'#2c3e50', color:'#fff', borderColor:'#2c3e50' },
  input: { width:'100%', padding:'10px 12px', border:'1px solid #ddd', borderRadius: 8,
    marginBottom: 10, fontSize: 15, boxSizing:'border-box' },
  btn: { width:'100%', padding: 12, background:'#2c3e50', color:'#fff',
    border:'none', borderRadius: 8, fontSize: 15, cursor:'pointer', marginTop: 4 },
  list: { maxHeight: 300, overflowY:'auto' },
  row: { display:'flex', justifyContent:'space-between', alignItems:'center',
    padding:'10px 8px', borderBottom:'1px solid #f0f0f0', cursor:'pointer',
    borderRadius: 8, transition:'background .15s' },
  badge: { background:'#fff8e1', color:'#e67e22', fontWeight:700,
    padding:'4px 10px', borderRadius:20, fontSize:13 },
  selectedBox: { background:'#fafafa', border:'1px solid #eee', borderRadius:10,
    padding:12, marginBottom:10, textAlign:'center' },
  actionBox: { background:'#f9f9f9', border:'1px solid #eee', borderRadius:10,
    padding:10, marginBottom:10 },
  histRow: { padding:'8px 0', borderBottom:'1px solid #f5f5f5' },
  msg: { background:'#e8f5e9', color:'#2e7d32', borderRadius:8,
    padding:'8px 12px', marginBottom:10, fontSize:14 },
};
