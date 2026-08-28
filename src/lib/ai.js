// src/lib/ai.js
// Gọi Gemini qua Cloudflare Worker proxy
// URL proxy nhúng lúc build từ VITE_GEMINI_PROXY_URL (GitHub Secret)
// Fallback: người dùng nhập API key trực tiếp trong Cài đặt

const PROXY_URL =
  import.meta.env.VITE_GEMINI_PROXY_URL ||
  'https://so-ban-hang-gemini.buivanut991.workers.dev';

/**
 * Gọi Gemini với nội dung văn bản
 * @param {string} prompt
 * @param {string} [apiKey] - dùng nếu không có proxy
 */
export async function callGemini(prompt, apiKey) {
  // Luôn thử proxy trước
  try {
    const res = await fetch(`${PROXY_URL}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (res.ok) {
      const data = await res.json();
      return data.text || data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }
  } catch { /* proxy lỗi, thử trực tiếp */ }

  // Fallback: dùng API key người dùng nhập
  const key = apiKey || localStorage.getItem('gemini_key');
  if (!key) throw new Error('Chưa có Gemini API key');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini lỗi ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
 * Gọi Gemini với ảnh (base64)
 */
export async function callGeminiVision(base64, mimeType, prompt, apiKey) {
  try {
    const res = await fetch(`${PROXY_URL}/vision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64, mimeType, prompt }),
    });
    if (res.ok) {
      const data = await res.json();
      return data.text || data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }
  } catch { /* proxy lỗi */ }

  const key = apiKey || localStorage.getItem('gemini_key');
  if (!key) throw new Error('Chưa có Gemini API key');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: mimeType, data: base64 } },
            { text: prompt },
          ],
        }],
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini Vision lỗi ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}
