// src/SoDiem.jsx — Sổ điểm tích lũy khách hàng
// Dùng đúng sb() từ db.js gốc
import { useState, useEffect, useCallback } from 'react';
import { sb } from './lib/db.js';
import { money } from './lib/util.js';

const RATE   = 1000;   // 1.000đ = 1 điểm
const BLOCK  = 100;    // bội số khi đổi
const REDEEM = 10000;  // 100 điểm = 10.000đ

export default function SoDiem({ shopId, seller, onClose }) {
  const [tab, setTab]       = useState('list');
  const [customers, setCus] = useState([]);
  const [sel, setSel]       = useState(null);
  const [hist, setHist]     = useState([]);
  const [search, setSearch] = useState('');
  const [name, setName]     = useState('');
  const [phone, setPhone]   = useState('');
  const [amount, setAmount] = useState('');
  const [redeem, setRedeem] = useState('');
  const [msg, setMsg]       = useState('');
  const [busy, setBusy]     = useState(false);

  const toast = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const loadCus = useCallback(async () => {
    try {
      let q = sb().from('loyalty_customers').select('*').eq('shop_id', shopId).order('name');
      if (search.trim()) q = q.ilike('name', `%${search.trim()}%`);
      const { data, error } = await q;
      if (error) throw error;
      setCus(data || []);
    } catch (e) { toast('Lỗi tải danh sách: ' + e.message); }
  }, [shopId, search]);

  useEffect(() => { loadCus(); }, [loadCus]);

  const loadHist = async (cid) => {
    const { data } = await sb().from('loyalty_transactions')
      .select('*').eq('customer_id', cid)
      .order('created_at', { ascending: false }).limit(50);
    setHist(data || []);
  };

  const pickCus = async (c) => { setSel(c); setTab('hist'); await loadHist(c.id); };

  const addCus = async () => {
    if (!name.trim() || !phone.trim()) { toast('Nhập đủ tên và số điện thoại'); return; }
    setBusy(true);
    const { error } = await sb().from('loyalty_customers')
      .insert({ shop_id: shopId, name: name.trim(), phone: phone.trim(), points: 0 });
    setBusy(false);
    if (error) { toast('Lỗi: ' + error.message); return; }
    toast('✅ Đã thêm khách ' + name.trim());
    setName(''); setPhone(''); loadCus(); setTab('list');
  };

  const addPoints = async () => {
    const pts = Math.floor(Number(amount) / RATE);
    if (pts <= 0) { toast('Số tiền quá nhỏ'); return; }
    setBusy(true);
    const { error } = await sb().rpc('loyalty_add_points', {
      p_customer_id: sel.id, p_delta: pts,
      p_note: `Mua ${Number(amount).toLocaleString('vi')}đ`, p_seller: seller,
    });
    setBusy(false);
    if (error) { toast('Lỗi: ' + error.message); return; }
    toast(`✅ +${pts} điểm`);
    const upd = { ...sel, points: sel.points + pts };
    setSel(upd); setAmount('');
    await loadHist(sel.id); loadCus();
  };

  const redeemPoints = async () => {
    const pts = Number(redeem);
    if (pts > sel.points) { toast('Không đủ điểm'); return; }
    if (pts % BLOCK !== 0) { toast(`Phải là bội số ${BLOCK}`); return; }
    const disc = (pts / BLOCK) * REDEEM;
    setBusy(true);
    const { error } = await sb().rpc('loyalty_add_points', {
      p_customer_id: sel.id, p_delta: -pts,
      p_note: `Đổi ${pts} điểm → giảm ${money(disc)}đ`, p_seller: seller,
    });
    setBusy(false);
    if (error) { toast('Lỗi: ' + error.message); return; }
    toast(`✅ Đổi ${pts} điểm → giảm ${money(disc)}đ`);
    const upd = { ...sel, points: sel.points - pts };
    setSel(upd); setRedeem('');
    await loadHist(sel.id); loadCus();
  };

  const S = {
    ov: { position:'fixed',inset:0,background:'rgba(0,0,0,.5)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:12 },
    card: { background:'#fff',borderRadius:16,width:'100%',maxWidth:460,maxHeight:'92vh',overflowY:'auto',padding:16,boxSizing:'border-box' },
    hdr: { display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12 },
    tabs: { display:'flex',gap:6,marginBottom:12 },
    tab: (a) => ({ flex:1,padding:'8px 0',border:'1px solid #ddd',borderRadius:8,cursor:'pointer',fontSize:13,
      background: a ? '#2c3e50' : '#f5f5f5', color: a ? '#fff' : '#333' }),
    inp: { width:'100%',padding:'10px 12px',border:'1px solid #ddd',borderRadius:8,marginBottom:10,fontSize:15,boxSizing:'border-box' },
    btn: (col='#2c3e50') => ({ padding:'10px 16px',background:col,color:'#fff',border:'none',borderRadius:8,fontSize:14,cursor:'pointer' }),
    row: { display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 6px',borderBottom:'1px solid #f0f0f0',cursor:'pointer' },
    badge: { background:'#fff8e1',color:'#e67e22',fontWeight:700,padding:'4px 10px',borderRadius:20,fontSize:13 },
    box: { background:'#f9f9f9',border:'1px solid #eee',borderRadius:10,padding:10,marginBottom:10 },
    msg: { background:'#e8f5e9',color:'#2e7d32',borderRadius:8,padding:'8px 12px',marginBottom:10,fontSize:14 },
  };

  return (
    <div style={S.ov}>
      <div style={S.card}>
        <div style={S.hdr}>
          <span style={{fontSize:18,fontWeight:700}}>⭐ Sổ điểm tích lũy</span>
          <button onClick={onClose} style={{background:'none',border:'none',fontSize:20,cursor:'pointer'}}>✕</button>
        </div>
        <div style={S.tabs}>
          {[['list','📋 Danh sách'],['add','➕ Thêm khách']].map(([k,l]) => (
            <button key={k} style={S.tab(tab===k)} onClick={() => { setTab(k); setSel(null); }}>{l}</button>
          ))}
          {sel && <button style={S.tab(tab==='hist')} onClick={() => setTab('hist')}>📜 Lịch sử</button>}
        </div>
        {msg && <div style={S.msg}>{msg}</div>}

        {tab === 'list' && <>
          <input style={S.inp} placeholder="🔍 Tìm theo tên..." value={search} onChange={e => setSearch(e.target.value)} />
          <div style={{maxHeight:360,overflowY:'auto'}}>
            {customers.map(c => (
              <div key={c.id} style={S.row} onClick={() => pickCus(c)}>
                <div><div style={{fontWeight:600}}>{c.name}</div><div style={{fontSize:13,color:'#888'}}>📞 {c.phone}</div></div>
                <div style={S.badge}>⭐ {c.points.toLocaleString('vi')}</div>
              </div>
            ))}
            {!customers.length && <p style={{textAlign:'center',color:'#aaa',padding:20}}>Chưa có khách</p>}
          </div>
        </>}

        {tab === 'add' && <>
          <input style={S.inp} placeholder="Tên khách *" value={name} onChange={e => setName(e.target.value)} />
          <input style={S.inp} placeholder="Số điện thoại *" type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
          <button style={{...S.btn(),width:'100%'}} disabled={busy} onClick={addCus}>Lưu khách</button>
        </>}

        {tab === 'hist' && sel && <>
          <div style={{...S.box,textAlign:'center',marginBottom:12}}>
            <div style={{fontWeight:700}}>{sel.name} — {sel.phone}</div>
            <div style={{fontSize:22,fontWeight:700,color:'#e67e22',marginTop:4}}>⭐ {sel.points.toLocaleString('vi')} điểm</div>
            <div style={{fontSize:12,color:'#888'}}>Đổi {BLOCK} điểm = {money(REDEEM)}đ</div>
          </div>
          <div style={S.box}>
            <div style={{fontWeight:600,marginBottom:6}}>💰 Cộng điểm từ tiền mua</div>
            <div style={{display:'flex',gap:8}}>
              <input style={{...S.inp,flex:1,margin:0}} type="number" placeholder="Số tiền (đ)" value={amount} onChange={e=>setAmount(e.target.value)} />
              <button style={S.btn()} disabled={busy} onClick={addPoints}>
                +{amount ? Math.floor(Number(amount)/RATE) : 0} điểm
              </button>
            </div>
          </div>
          <div style={S.box}>
            <div style={{fontWeight:600,marginBottom:6}}>🎁 Đổi điểm giảm giá</div>
            <div style={{display:'flex',gap:8}}>
              <input style={{...S.inp,flex:1,margin:0}} type="number" placeholder={`Bội số ${BLOCK}`} value={redeem} onChange={e=>setRedeem(e.target.value)} />
              <button style={S.btn('#27ae60')} disabled={busy} onClick={redeemPoints}>
                -{redeem ? money((Number(redeem)/BLOCK)*REDEEM) : '0'}đ
              </button>
            </div>
          </div>
          <div style={{fontWeight:600,marginBottom:6}}>📜 Lịch sử</div>
          <div style={{maxHeight:250,overflowY:'auto'}}>
            {hist.map(h => (
              <div key={h.id} style={{padding:'8px 0',borderBottom:'1px solid #f5f5f5'}}>
                <span style={{color:h.delta>0?'#27ae60':'#e74c3c',fontWeight:700}}>{h.delta>0?'+':''}{h.delta} điểm</span>
                {' — '}{h.note}
                <div style={{fontSize:11,color:'#aaa'}}>{new Date(h.created_at).toLocaleString('vi')}</div>
              </div>
            ))}
            {!hist.length && <p style={{textAlign:'center',color:'#aaa'}}>Chưa có giao dịch</p>}
          </div>
        </>}
      </div>
    </div>
  );
}
