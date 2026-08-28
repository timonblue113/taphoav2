/* Trợ lý AI — Google Gemini.
   Khoá API do người dùng tự nhập trong Cài đặt, lưu trên máy (Preferences), không gửi đi đâu khác. */
import { Preferences } from '@capacitor/preferences';

const HOST = 'https://generativelanguage.googleapis.com/v1beta/models';
let CFG = { key: '', model: 'gemini-2.5-flash' };

export async function loadAiCfg() {
  const { value } = await Preferences.get({ key: 'ai.cfg' });
  if (value) { try { CFG = { ...CFG, ...JSON.parse(value) }; } catch { /* bỏ qua */ } }
  return CFG;
}
export async function saveAiCfg(c) {
  CFG = { ...CFG, ...c };
  await Preferences.set({ key: 'ai.cfg', value: JSON.stringify(CFG) });
  return CFG;
}
export const aiReady = () => !!CFG.key;
export const aiCfg = () => ({ ...CFG });

async function gen({ parts, json = true, search = false, maxTokens = 1600 }) {
  if (!CFG.key) throw new Error('Chưa nhập khoá Gemini. Vào Cài đặt → Trợ lý AI.');
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: { maxOutputTokens: maxTokens, temperature: 0.2 },
  };
  if (json && !search) body.generationConfig.responseMimeType = 'application/json';
  if (search) body.tools = [{ google_search: {} }];
  const r = await fetch(`${HOST}/${CFG.model}:generateContent?key=${encodeURIComponent(CFG.key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!r.ok) {
    let msg = 'Gemini lỗi ' + r.status;
    try { const e = await r.json(); if (e.error && e.error.message) msg = e.error.message; } catch { /* bỏ qua */ }
    if (r.status === 400 && /API key/i.test(msg)) msg = 'Khoá Gemini không đúng. Kiểm tra lại trong Cài đặt.';
    if (r.status === 429) msg = 'Gemini báo quá lượt dùng. Chờ chút rồi thử lại.';
    throw new Error(msg);
  }
  const d = await r.json();
  const cand = (d.candidates || [])[0];
  return ((cand && cand.content && cand.content.parts) || []).map((p) => p.text || '').join('\n');
}

export function parseJSON(txt) {
  const clean = String(txt || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  const a = clean.indexOf('{'), b = clean.indexOf('[');
  const start = a < 0 ? b : b < 0 ? a : Math.min(a, b);
  if (start < 0) throw new Error('AI không trả về dữ liệu đọc được');
  const end = clean.lastIndexOf(clean[start] === '{' ? '}' : ']');
  return JSON.parse(clean.slice(start, end + 1));
}

/** Mã vạch không có trong danh mục → nhờ Gemini tra, có tìm Google */
export async function aiLookupBarcode(code) {
  const t = await gen({
    search: true, json: false, maxTokens: 1200,
    parts: [{ text: `Mã vạch hàng tiêu dùng bán ở Việt Nam: ${code}. Đây là sản phẩm gì?
Tiền tố 893 = sản xuất tại Việt Nam, 880 = Hàn Quốc, 49 = Nhật, 69 = Trung Quốc.
Chỉ trả về JSON thuần, không giải thích, không markdown:
{"found":true hoặc false,"name":"tên tiếng Việt ngắn gọn kèm khối lượng/dung tích","brand":"","unit":"gói/chai/lon/hộp/kg","priceHint":số VND ước tính hoặc 0,"confidence":"cao/vừa/thấp"}
Không chắc chắn thì để found=false.` }],
  });
  return parseJSON(t);
}

/** Ảnh mã vạch → dãy số (dự phòng cho máy không quét được) */
export async function aiReadBarcode(b64, mime) {
  const t = await gen({
    maxTokens: 600,
    parts: [{ inline_data: { mime_type: mime, data: b64 } },
            { text: 'Đọc dãy số in dưới mã vạch (EAN-13/EAN-8/UPC). Trả JSON: {"code":"chuỗi số hoặc rỗng","productText":"chữ đọc được trên bao bì"}' }],
  });
  return parseJSON(t);
}

/** Ảnh đơn hàng viết tay hoặc in → danh sách món */
export async function aiReadOrder(b64, mime) {
  const t = await gen({
    maxTokens: 3000,
    parts: [{ inline_data: { mime_type: mime, data: b64 } },
            { text: `Đọc đơn hàng tạp hoá Việt Nam trong ảnh (viết tay hoặc in). Tách từng dòng hàng.
Trả JSON: {"customer":"tên khách nếu có","lines":[{"name":"tên hàng","qty":số,"price":đơn giá VND nếu ghi rõ, không thì 0}]}
Quy ước giá viết tắt: "4k"=4000, "15" trong ngữ cảnh nghìn đồng = 15000. Số lượng không ghi thì để 1.` }],
  });
  return parseJSON(t);
}

/** Giãn tên viết tắt trong danh mục thành tên đầy đủ có dấu */
export async function aiCleanName(raw) {
  const t = await gen({
    maxTokens: 400,
    parts: [{ text: `Tên hàng viết tắt trong danh mục siêu thị Việt Nam: "${raw}".
Viết lại thành tên đầy đủ tiếng Việt có dấu, giữ nguyên khối lượng/dung tích/thương hiệu.
Trả JSON: {"name":"..."}` }],
  });
  return parseJSON(t).name;
}

/** Gợi ý giá bán dựa trên giá vốn và mặt bằng giá tạp hoá */
export async function aiSuggestPrice(name, cost) {
  const t = await gen({
    maxTokens: 400,
    parts: [{ text: `Hàng tạp hoá Việt Nam: "${name}"${cost ? `, giá nhập ${cost} đồng` : ''}.
Giá bán lẻ hợp lý ở quầy tạp hoá là bao nhiêu? Trả JSON: {"price":số VND làm tròn 500,"reason":"lý do ngắn"}` }],
  });
  return parseJSON(t);
}
