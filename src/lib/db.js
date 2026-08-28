// src/lib/db.js
// Supabase client — ưu tiên env (nhúng lúc build), fallback sang localStorage (nhập tay trong app)

import { createClient } from '@supabase/supabase-js';

// --- Lấy config ---
function getConfig() {
  // 1. Ưu tiên biến môi trường được nhúng lúc build (từ GitHub Secrets)
  const envUrl  = import.meta.env.VITE_SUPABASE_URL;
  const envKey  = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (envUrl && envKey && !envUrl.includes('xxxxxxxx')) {
    return { url: envUrl, key: envKey };
  }
  // 2. Fallback: người dùng nhập tay trong màn Cài đặt
  const url = localStorage.getItem('sb_url') || '';
  const key = localStorage.getItem('sb_key') || '';
  return { url, key };
}

let _client = null;

export function getSupabase() {
  if (_client) return _client;
  const { url, key } = getConfig();
  if (!url || !key) return null;
  _client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  return _client;
}

/** Lưu config do người dùng nhập rồi reload */
export function saveConfig(url, key) {
  localStorage.setItem('sb_url', url.trim());
  localStorage.setItem('sb_key', key.trim());
  _client = null; // reset client
}

/** Kiểm tra đã có config chưa */
export function hasConfig() {
  const { url, key } = getConfig();
  return !!(url && key);
}

// ─── Hàng đợi offline ─────────────────────────────────────────────────────────
const QUEUE_KEY = 'offline_queue';

export function enqueue(op) {
  const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  q.push({ ...op, _ts: Date.now() });
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
}

export async function flushQueue() {
  const sb = getSupabase();
  if (!sb) return;
  const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  if (!q.length) return;
  const remaining = [];
  for (const op of q) {
    try {
      if (op.type === 'insert') await sb.from(op.table).insert(op.data);
      else if (op.type === 'update') await sb.from(op.table).update(op.data).eq('id', op.id);
      else if (op.type === 'delete') await sb.from(op.table).delete().eq('id', op.id);
    } catch {
      remaining.push(op);
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
}

window.addEventListener('online', flushQueue);
