// src/lib/scan.js
// Quét mã vạch bằng ML Kit (Android) hoặc BarcodeDetector (Chrome)
// Xử lý xin quyền camera trước khi mở scanner

import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';

const isNative = () => typeof window !== 'undefined' &&
  window.Capacitor?.isNativePlatform?.();

/**
 * Xin quyền camera. Trả về true nếu được cấp.
 */
export async function requestCameraPermission() {
  if (!isNative()) {
    // Web: thử mở getUserMedia
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(t => t.stop());
      return true;
    } catch {
      return false;
    }
  }

  // Android (Capacitor)
  try {
    const { camera } = await BarcodeScanner.requestPermissions();
    return camera === 'granted' || camera === 'limited';
  } catch (e) {
    console.warn('requestCameraPermission error', e);
    return false;
  }
}

/**
 * Kiểm tra quyền camera (không hỏi lại)
 */
export async function checkCameraPermission() {
  if (!isNative()) return true;
  try {
    const { camera } = await BarcodeScanner.checkPermissions();
    return camera === 'granted' || camera === 'limited';
  } catch {
    return false;
  }
}

/**
 * Quét mã vạch một lần. Trả về { barcode } hoặc null nếu huỷ.
 * Tự động xin quyền camera nếu chưa được cấp.
 */
export async function scanBarcode() {
  // --- Kiểm tra / xin quyền camera ---
  let granted = await checkCameraPermission();
  if (!granted) {
    granted = await requestCameraPermission();
    if (!granted) {
      throw new Error('Ứng dụng cần quyền truy cập camera để quét mã vạch.\nVui lòng vào Cài đặt → Ứng dụng → Cấp quyền Camera.');
    }
  }

  // --- Quét trên Android ---
  if (isNative()) {
    await BarcodeScanner.addListener('barcodeScanned', () => {});
    const { barcodes } = await BarcodeScanner.scan({
      formats: [
        'EAN_13', 'EAN_8', 'UPC_A', 'UPC_E',
        'CODE_128', 'CODE_39', 'QR_CODE', 'DATA_MATRIX',
      ],
    });
    if (barcodes?.length) return { barcode: barcodes[0].rawValue };
    return null;
  }

  // --- Web: dùng BarcodeDetector (Chrome) ---
  if ('BarcodeDetector' in window) {
    return scanWithBarcodeDetector();
  }

  throw new Error('Trình duyệt chưa hỗ trợ quét mã vạch. Hãy dùng Chrome hoặc cài APK trên Android.');
}

// Web fallback
async function scanWithBarcodeDetector() {
  const detector = new BarcodeDetector({
    formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'],
  });
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });

  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.setAttribute('playsinline', 'true');
    video.play();

    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;background:#000;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center';
    overlay.innerHTML = '<p style="color:#fff;font-size:16px;margin-bottom:16px">📷 Đưa mã vạch vào khung</p>';
    overlay.appendChild(video);
    video.style.cssText = 'width:100%;max-width:400px;border-radius:12px';

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'Huỷ';
    cancelBtn.style.cssText =
      'margin-top:16px;padding:10px 32px;font-size:16px;border-radius:8px;border:none;background:#e74c3c;color:#fff;cursor:pointer';
    overlay.appendChild(cancelBtn);
    document.body.appendChild(overlay);

    let done = false;
    const cleanup = () => { stream.getTracks().forEach(t => t.stop()); overlay.remove(); };

    cancelBtn.onclick = () => { if (!done) { done = true; cleanup(); resolve(null); } };

    const tick = async () => {
      if (done) return;
      if (video.readyState >= 2) {
        const codes = await detector.detect(video).catch(() => []);
        if (codes.length) {
          done = true;
          cleanup();
          resolve({ barcode: codes[0].rawValue });
          return;
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
