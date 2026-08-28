/* Quét mã vạch: ML Kit khi chạy trên Android, BarcodeDetector khi mở bằng trình duyệt. */
import { Capacitor } from '@capacitor/core';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';

export const isNative = () => Capacitor.isNativePlatform();
export const hasWebDetector = () => typeof window !== 'undefined' && 'BarcodeDetector' in window;
export const WEB_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'];
const NATIVE_FORMATS = [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA,
  BarcodeFormat.UpcE, BarcodeFormat.Code128, BarcodeFormat.Code39, BarcodeFormat.Itf, BarcodeFormat.QrCode];

/** Bảo đảm mô-đun quét của Google đã sẵn sàng (máy Android tải 1 lần, vài MB) */
export async function ensureScanner() {
  if (!isNative()) return { ok: hasWebDetector(), note: hasWebDetector() ? '' : 'Trình duyệt này không tự đọc được mã — dùng nút chụp ảnh.' };
  const { supported } = await BarcodeScanner.isSupported();
  if (!supported) return { ok: false, note: 'Máy không hỗ trợ quét trực tiếp — dùng nút chụp ảnh.' };
  const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
  if (!available) {
    await BarcodeScanner.installGoogleBarcodeScannerModule();
    return { ok: true, note: 'Đang tải mô-đun quét của Google, chờ chút rồi quét lại.' };
  }
  return { ok: true, note: '' };
}

export async function requestCam() {
  if (!isNative()) return true;
  const { camera } = await BarcodeScanner.requestPermissions();
  return camera === 'granted' || camera === 'limited';
}

/** Mở màn quét toàn màn hình, trả về chuỗi mã hoặc '' nếu người dùng thoát */
export async function scanOnce() {
  if (!isNative()) throw new Error('web');
  if (!(await requestCam())) throw new Error('Bạn chưa cho phép dùng camera.');
  const { barcodes } = await BarcodeScanner.scan({ formats: NATIVE_FORMATS });
  if (!barcodes || !barcodes.length) return '';
  return String(barcodes[0].rawValue || barcodes[0].displayValue || '').trim();
}

/** Đọc mã từ một tấm ảnh đã chụp (dự phòng, không cần camera trực tiếp) */
export async function readFromImage(file) {
  if (hasWebDetector()) {
    try {
      const bmp = await createImageBitmap(file);
      const det = new window.BarcodeDetector({ formats: WEB_FORMATS });
      const codes = await det.detect(bmp);
      if (codes && codes.length) return String(codes[0].rawValue || '').trim();
    } catch { /* rơi xuống AI */ }
  }
  return '';
}

export const fileToB64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res({ b64: String(r.result).split(',')[1], mime: file.type || 'image/jpeg' });
  r.onerror = () => rej(new Error('Không đọc được ảnh'));
  r.readAsDataURL(file);
});
