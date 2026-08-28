# Hướng dẫn cập nhật — Sổ tay bán hàng

## 1. Cài Supabase URL + Key vào GitHub Secrets (không nhập tay)

Vào repo GitHub → **Settings → Secrets and variables → Actions → New repository secret**

| Tên secret | Giá trị |
|---|---|
| `SUPABASE_URL` | `https://xxxx.supabase.co` của bạn |
| `SUPABASE_ANON_KEY` | `eyJhbGci...` (anon public key) |
| `GEMINI_PROXY_URL` | `https://so-ban-hang-gemini.buivanut991.workers.dev` |

Sau khi thêm xong → vào **Actions → chọn workflow → Run workflow** để build lại APK.
APK mới sẽ tự có sẵn URL + key, mở lên không cần nhập gì cả.

---

## 2. Tắt xác nhận email (đăng nhập thẳng không cần kích hoạt)

Vào **Supabase Dashboard → Authentication → Providers → Email**:
- Tắt **"Confirm email"** (Toggle OFF)
- Bấm **Save**

Từ giờ tạo tài khoản xong là vào thẳng app, không cần vào hộp thư xác nhận.

---

## 3. Quyền camera

### Sao chép file
Thay thế (hoặc merge) các file sau từ thư mục này vào repo của bạn:

```
capacitor.config.json          → capacitor.config.json
capacitor-android/AndroidManifest-patch.xml  → xem hướng dẫn bên dưới
src/lib/scan.js                → src/lib/scan.js
```

### Cập nhật AndroidManifest.xml
Mở `android/app/src/main/AndroidManifest.xml`, thêm các `<uses-permission>` từ file
`capacitor-android/AndroidManifest-patch.xml` vào **trước thẻ `<application>`**.

---

## 4. Sổ điểm tích lũy (tính năng mới)

### 4a. Chạy SQL trên Supabase
Vào **SQL Editor** → dán nội dung file `supabase/loyalty_schema.sql` → **Run**.

### 4b. Sao chép file vào src
```
src/SoDiem.jsx   → src/SoDiem.jsx
```

### 4c. Thêm nút mở Sổ điểm vào App.jsx
Tìm chỗ hiển thị các nút menu/tab trong `src/App.jsx`, thêm:

```jsx
import SoDiem from './SoDiem.jsx';

// Trong state:
const [showSoDiem, setShowSoDiem] = useState(false);

// Trong JSX (cùng chỗ với nút Sổ nợ, Tồn kho...):
<button onClick={() => setShowSoDiem(true)}>⭐ Sổ điểm</button>

{showSoDiem && <SoDiem onClose={() => setShowSoDiem(false)} />}
```

---

## 5. Danh mục hàng hóa (xem được trong app)

### 5a. Sao chép file
```
src/DanhMucHang.jsx   → src/DanhMucHang.jsx
```

### 5b. Thêm vào App.jsx
```jsx
import DanhMucHang from './DanhMucHang.jsx';

const [showDanhMuc, setShowDanhMuc] = useState(false);

// Nút mở:
<button onClick={() => setShowDanhMuc(true)}>📦 Danh mục</button>

// Khi chọn mặt hàng thì thêm vào giỏ:
{showDanhMuc && (
  <DanhMucHang
    onClose={() => setShowDanhMuc(false)}
    onSelect={(item) => {
      // addToCart(item);   ← gọi hàm thêm giỏ hàng của bạn
      setShowDanhMuc(false);
    }}
  />
)}
```

---

## 6. Gemini proxy URL

File `src/lib/ai.js` đã được cập nhật để tự đọc `VITE_GEMINI_PROXY_URL` từ env.
Chỉ cần thêm secret `GEMINI_PROXY_URL` vào GitHub (bước 1 ở trên) là xong.

---

## Tóm tắt các file thay đổi/bổ sung

| File | Thay đổi |
|---|---|
| `.github/workflows/build-apk.yml` | Đọc secrets → tự tạo `.env` khi build |
| `capacitor.config.json` | Thêm plugin Camera, BarcodeScanner |
| `capacitor-android/AndroidManifest-patch.xml` | Danh sách quyền cần thêm |
| `src/lib/db.js` | Ưu tiên env vars, fallback localStorage |
| `src/lib/ai.js` | Gemini proxy URL từ env, fallback API key |
| `src/lib/scan.js` | Xin quyền camera đúng cách trước khi quét |
| `src/SoDiem.jsx` | **MỚI** — Sổ điểm tích lũy khách hàng |
| `src/DanhMucHang.jsx` | **MỚI** — Duyệt/tìm kiếm danh mục 150k mã |
| `supabase/loyalty_schema.sql` | **MỚI** — Bảng loyalty_customers + transactions |
