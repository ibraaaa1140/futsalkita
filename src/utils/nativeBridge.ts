/**
 * Bridge ke Android Native (MainActivity @JavascriptInterface "AndroidBridge")
 * dengan fallback mulus saat dijalankan di browser biasa.
 */

export interface AndroidBridgeInterface {
  shareText: (text: string, phoneNumber: string, preferWhatsApp: boolean) => void;
  shareImageBase64: (base64Png: string, fileName: string, caption: string, preferWhatsApp: boolean) => void;
  saveAndShareFileBase64: (base64Data: string, fileName: string, mimeType: string) => string;
  setKeepScreenOn: (enabled: boolean) => void;
  vibrate: (durationMs: number) => void;
  getAppVersion: () => string;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridgeInterface;
  }
}

export function isAndroidNative(): boolean {
  return typeof window !== 'undefined' && typeof window.AndroidBridge !== 'undefined';
}

export function setKeepScreenOn(enabled: boolean): void {
  if (isAndroidNative()) {
    try {
      window.AndroidBridge!.setKeepScreenOn(enabled);
    } catch {
      // ignore
    }
  }
}

export function vibrateDevice(durationMs = 50): void {
  if (isAndroidNative()) {
    try {
      window.AndroidBridge!.vibrate(durationMs);
      return;
    } catch {
      // fallback
    }
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // ignore
    }
  }
}

export async function shareTextToWhatsApp(
  text: string,
  phoneNumber = '',
  preferWhatsApp = true
): Promise<'native' | 'whatsapp-url' | 'web-share' | 'clipboard'> {
  if (isAndroidNative()) {
    window.AndroidBridge!.shareText(text, phoneNumber, preferWhatsApp);
    return 'native';
  }

  if (preferWhatsApp && phoneNumber) {
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    return 'whatsapp-url';
  }

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ text });
      return 'web-share';
    } catch {
      // fall through to clipboard
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return 'clipboard';
  }

  return 'clipboard';
}

export async function shareImageDataUrl(
  dataUrl: string,
  fileName: string,
  caption = '',
  preferWhatsApp = true
): Promise<'native' | 'web-share' | 'download'> {
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

  if (isAndroidNative()) {
    window.AndroidBridge!.shareImageBase64(base64, fileName, caption, preferWhatsApp);
    return 'native';
  }

  // Try Web Share API with files if available
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: fileName, text: caption });
      return 'web-share';
    }
  } catch {
    // fallback download
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return 'download';
}

export async function saveAndShareFile(
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<{ mode: 'native' | 'download'; message: string }> {
  if (isAndroidNative()) {
    const base64 = await blobToBase64(blob);
    const savedInfo = window.AndroidBridge!.saveAndShareFileBase64(base64, fileName, mimeType);
    return {
      mode: 'native',
      message: savedInfo || `File ${fileName} berhasil disimpan & siap dibagikan.`,
    };
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return {
    mode: 'download',
    message: `File ${fileName} berhasil diunduh.`,
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
