# Sổ tay bán hàng — tạp hoá

App Android cho quầy tạp hoá: quét mã vạch, **nhớ giá một lần bán mãi**, chốt sổ ngày/tuần/tháng,
hai người bán cùng lúc không đè dữ liệu, sổ nợ khách, in bill máy nhiệt T82.

Dữ liệu nằm trên **Supabase của bạn**. Danh mục **153.685 mã hàng** đóng gói sẵn trong app,
tra được cả khi mất mạng.

---

## Cài trong 4 bước

### 1. Dựng kho dữ liệu Supabase (5 phút, miễn phí)

1. Vào [supabase.com](https://supabase.com) → **New project**. Đặt vùng **Southeast Asia (Singapore)** cho nhanh.
2. Mở **SQL Editor** → dán toàn bộ [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   Chạy lại nhiều lần vẫn an toàn.
3. Vào **Settings → API**, chép sẵn 2 thứ:
   - **Project URL** — dạng `https://xxxx.supabase.co`
   - **anon public key** — chuỗi dài bắt đầu `eyJ…`
4. Vào **Authentication → Providers → Email**, tắt **Confirm email** nếu bạn không muốn phải vào hộp thư xác nhận.

### 2. Đưa mã nguồn lên GitHub

```bash
bash push-len-github.sh <tên-github-của-bạn> sotay-banhang
```

Hoặc làm tay:

```bash
git init -b main && git add -A && git commit -m "bản đầu"
git remote add origin https://github.com/<tên-bạn>/sotay-banhang.git
git push -u origin main
```

### 3. Lấy file APK

GitHub tự dựng APK, bạn **không cần cài Android Studio**.

1. Vào repo → thẻ **Actions** → chọn lần chạy mới nhất → chờ ~5 phút.
2. Kéo xuống mục **Artifacts** → tải **SoTayBanHang-APK**.
3. Giải nén, chép `SoTayBanHang-debug.apk` sang điện thoại, mở ra cài
   (Android sẽ hỏi *cho phép cài từ nguồn này* — bấm đồng ý).

> Muốn Supabase nhúng sẵn khỏi nhập tay: vào **Settings → Secrets and variables → Actions**,
> thêm `SUPABASE_URL` và `SUPABASE_ANON_KEY`, rồi chạy lại Actions.

### 4. Mở app

Lần đầu app hỏi Project URL + anon key (bỏ qua nếu đã nhúng ở bước trên) → tạo tài khoản →
**Mở quầy mới** → xong.

**Máy thứ hai:** đăng nhập **cùng email + mật khẩu**, chọn **tên người bán khác**. Vậy là xong.
Muốn tài khoản riêng thì lấy *mã mời* trong Cài đặt, máy kia chọn **Vào quầy có sẵn** rồi nhập mã + PIN.

---

## Bật trợ lý AI (tuỳ chọn)

Vào [aistudio.google.com](https://aistudio.google.com) → **Get API key** → chép khoá →
dán vào app: **Cài đặt → Trợ lý AI**. Khoá chỉ nằm trên máy, không gửi lên Supabase.

AI dùng để: tra tên hàng khi quét trúng mã lạ (có tìm Google), đọc ảnh đơn viết tay,
giãn tên viết tắt thành tên đầy đủ, gợi ý giá bán.

Không nhập khoá thì app vẫn chạy đủ mọi chức năng khác.

---

## In bill máy T82

App có ba đường in, thử từ trên xuống:

| Đường | Cách dùng | Ghi chú |
|---|---|---|
| **RawBT** | Cài *RawBT Print Service* trên CH Play, ghép đôi máy in, bấm **Gửi RawBT** | Ổn định nhất, chạy với cả Bluetooth Classic lẫn USB |
| **Bluetooth thẳng** | Bấm **Máy in Bluetooth**, chọn máy in | Chỉ chạy với máy in loại BLE |
| **In qua hệ thống** | Bấm **In** | Cần driver máy in cài trên Android |

Khổ giấy đổi trong **Cài đặt → Máy in** (80mm cho T82, 58mm cho máy bỏ túi).
Nếu máy in ra chữ ô vuông thì bật **Bỏ dấu tiếng Việt khi in**.

---

## Thay danh mục hàng hoá

```bash
node scripts/make-catalog.mjs banggia-moi.tsv   # cột: mã vạch, mã nội bộ, tên hàng, giá
git add public/catalog.tsv.gz && git commit -m "cập nhật bảng giá" && git push
```

Actions tự dựng APK mới. Hoặc nạp thẳng file `.tsv.gz` trong **Cài đặt → Danh mục → Nạp tệp khác**
mà không cần build lại.

---

## Chức năng

**Bán hàng** — quét mã vạch bằng camera (ML Kit), máy quét cầm tay USB/Bluetooth, chụp ảnh mã khi
quét không ăn, tìm theo tên có bỏ dấu (gõ "mi hao hao" hay "mì hảo hảo" đều ra), giỏ hàng,
giảm giá, tiền thối, bàn phím số to.

**Nhớ giá** — hàng mới thì đặt giá một lần, lần sau quét là vào giỏ luôn. Có giá vốn để tính lãi thật.

**Hai người bán cùng lúc** — đơn hiện sang máy kia ngay qua realtime; thanh trên hiện *"Tí đang bán"*.
Mất mạng vẫn bán được, đơn xếp hàng và tự đẩy lên khi có sóng.

**Số liệu** — doanh thu ngày/tuần/tháng, lãi gộp, biểu đồ cột, hàng bán chạy, ai bán bao nhiêu, xuất CSV.

**Sổ nợ** — ghi nợ ngay lúc tính tiền hoặc ghi tay, theo dõi số dư từng khách, ghi nhận khách trả.

**Tồn kho** — nhập số lượng đang có, app tự trừ theo đơn bán của cả hai máy, cảnh báo sắp hết.

**Đọc ảnh đơn** — chụp tờ đơn viết tay hoặc in, AI tách từng dòng hàng, dò tên trong danh mục, bỏ vào giỏ.

---

## Đã kiểm thử

| Phần | Cách kiểm | Kết quả |
|---|---|---|
| Tra 150k mã vạch | 20.000 lượt ngẫu nhiên | 20.000/20.000 đúng, dựng chỉ mục 29ms, 30MB RAM |
| Lược đồ + RLS | PostgreSQL 16 thật, giả lập `auth.uid()` | Người lạ thấy 0 đơn / 0 hàng; chèn, sửa đều bị chặn |
| Luồng app | jsdom + React thật, Supabase giả lập | 20/20 mục đạt (`node test/e2e.cjs`) |
| Bill | So chiều rộng từng dòng | Khớp 48 ký tự khổ 80mm, 32 ký tự khổ 58mm |

**Chưa kiểm được:** in ra máy T82 thật và quét bằng camera thật — sandbox không có phần cứng.
Hai chỗ này bạn thử trước rồi báo lại.

---

## Chạy trên máy tính để xem trước

```bash
npm install
npm run dev        # mở http://localhost:5173
```

Trên trình duyệt thì camera dùng `BarcodeDetector` (Chrome), không có ML Kit.

## Tự dựng APK trên máy mình

Cần JDK 21 + Android SDK:

```bash
npm run apk        # ra android/app/build/outputs/apk/debug/app-debug.apk
```

## Cấu trúc

```
src/lib/util.js     tiện ích + bộ tra danh mục 150k mã (tìm nhị phân)
src/lib/db.js       kết nối Supabase, hàng đợi offline, bộ nhớ đệm
src/lib/store.js    kho dữ liệu quầy + realtime + làm mới dự phòng
src/lib/ai.js       Google Gemini
src/lib/scan.js     ML Kit / BarcodeDetector
src/lib/print.js    dựng bill, ESC/POS, RawBT
src/App.jsx         toàn bộ màn hình
supabase/schema.sql lược đồ + RLS + realtime
```
