import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { formatRupiah } from './formatters';

export interface EmvTag {
  tag: string;
  value: string;
}

export interface QrisParsedInfo {
  valid: boolean;
  error?: string;
  raw: string;
  merchantName: string;
  merchantCity: string;
  countryCode: string;
  isDynamic: boolean;
  existingAmount?: number;
  crcValid: boolean;
}

/**
 * Standar CRC16-CCITT (FALSE): Polynomial 0x1021, Init 0xFFFF
 * Dipakai resmi oleh spesifikasi EMVCo / QRIS Bank Indonesia (Tag 63).
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function encodeEmvTag(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

export function parseEmvTlv(raw: string): EmvTag[] | null {
  const str = raw.trim();
  const tags: EmvTag[] = [];
  let idx = 0;
  while (idx < str.length) {
    if (idx + 4 > str.length) return null;
    const tag = str.slice(idx, idx + 2);
    const lenStr = str.slice(idx + 2, idx + 4);
    if (!/^\d{2}$/.test(lenStr)) return null;
    const len = Number(lenStr);
    const start = idx + 4;
    const end = start + len;
    if (end > str.length) return null;
    tags.push({ tag, value: str.slice(start, end) });
    idx = end;
  }
  return tags;
}

export function parseQrisInfo(rawInput: string): QrisParsedInfo {
  const raw = rawInput.trim();
  if (!raw.startsWith('000201')) {
    return {
      valid: false,
      error: 'String bukan format QRIS / EMVCo yang valid (harus diawali 000201).',
      raw,
      merchantName: '',
      merchantCity: '',
      countryCode: '',
      isDynamic: false,
      crcValid: false,
    };
  }

  const tags = parseEmvTlv(raw);
  if (!tags || tags.length < 4) {
    return {
      valid: false,
      error: 'Struktur TLV QRIS rusak atau terpotong.',
      raw,
      merchantName: '',
      merchantCity: '',
      countryCode: '',
      isDynamic: false,
      crcValid: false,
    };
  }

  const findVal = (t: string) => tags.find((x) => x.tag === t)?.value || '';
  const merchantName = findVal('59') || 'MERCHANT FUTSAL';
  const merchantCity = findVal('60') || 'INDONESIA';
  const countryCode = findVal('58') || 'ID';
  const poi = findVal('01');
  const amtStr = findVal('54');
  const crcTag = findVal('63');

  // Verify CRC if Tag 63 is at the end
  let crcValid = false;
  if (crcTag && raw.endsWith(`6304${crcTag}`)) {
    const withoutCrc = raw.slice(0, raw.length - 4);
    crcValid = computeCrc16Ccitt(withoutCrc) === crcTag.toUpperCase();
  }

  return {
    valid: true,
    raw,
    merchantName,
    merchantCity,
    countryCode,
    isDynamic: poi === '12',
    existingAmount: amtStr ? Number(amtStr) : undefined,
    crcValid,
  };
}

/**
 * Mengonversi payload QRIS Statis toko menjadi QRIS Dinamis dengan nominal persis (Tag 54)
 * + Tag 01=12 + hitung ulang CRC16-CCITT (Tag 63).
 */
export function generateDynamicQris(staticPayload: string, amount: number): string {
  const cleanAmount = Math.max(0, Math.round(amount));
  const tags = parseEmvTlv(staticPayload.trim());
  if (!tags) {
    throw new Error('Payload QRIS tidak valid.');
  }

  // Hapus Tag 63 (CRC lama) & Tag 54 (nominal lama bila ada)
  const filtered = tags.filter((t) => t.tag !== '63' && t.tag !== '54');

  // Ubah Tag 01 (Point of Initiation) menjadi "12" (Dynamic) jika ada nominal > 0, atau "11" jika 0
  const targetPoi = cleanAmount > 0 ? '12' : '11';
  const poiIdx = filtered.findIndex((t) => t.tag === '01');
  if (poiIdx >= 0) {
    filtered[poiIdx] = { tag: '01', value: targetPoi };
  } else {
    filtered.splice(1, 0, { tag: '01', value: targetPoi });
  }

  // Sisipkan Tag 54 tepat sebelum Tag 58 (Country Code) agar sesuai urutan standar BI / EMVCo
  if (cleanAmount > 0) {
    const amountTag: EmvTag = { tag: '54', value: String(cleanAmount) };
    const countryIdx = filtered.findIndex((t) => t.tag === '58');
    if (countryIdx >= 0) {
      filtered.splice(countryIdx, 0, amountTag);
    } else {
      filtered.push(amountTag);
    }
  }

  const bodyWithoutCrc = filtered.map((t) => encodeEmvTag(t.tag, t.value)).join('') + '6304';
  const crc = computeCrc16Ccitt(bodyWithoutCrc);
  return bodyWithoutCrc + crc;
}

/**
 * Helper pembentuk payload QRIS statis EMVCo valid untuk pengujian unit.
 */
export function createSampleDemoQris(merchantName = 'FUTSALKITA', city = 'JAKARTA'): string {
  const safeMerchant = merchantName.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 25) || 'FUTSALKITA';
  const safeCity = city.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 15) || 'INDONESIA';

  const merchantAccountInfo =
    encodeEmvTag('00', 'ID.CO.QRIS.WWW') +
    encodeEmvTag('02', 'ID1026000000001') +
    encodeEmvTag('03', 'UMI');

  const body =
    encodeEmvTag('00', '01') +
    encodeEmvTag('01', '11') +
    encodeEmvTag('51', merchantAccountInfo) +
    encodeEmvTag('52', '7941') + // MCC 7941: Sports & Recreation Clubs
    encodeEmvTag('53', '360') + // IDR
    encodeEmvTag('58', 'ID') +
    encodeEmvTag('59', safeMerchant) +
    encodeEmvTag('60', safeCity) +
    encodeEmvTag('61', '12345') +
    '6304';

  return body + computeCrc16Ccitt(body);
}

/**
 * Membaca & mengekstrak string QRIS dari gambar QRIS toko yang diupload (PNG/JPG/WebP)
 * menggunakan multi-scale scan agar tetap terbaca walau foto berbingkai poster/standee QRIS.
 */
export async function decodeQrisFromImageFile(file: File): Promise<string> {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar QRIS.'));
      el.src = imgUrl;
    });

    const attempts: Array<{ sx: number; sy: number; sw: number; sh: number; targetMax: number }> = [
      { sx: 0, sy: 0, sw: img.width, sh: img.height, targetMax: 1200 },
      { sx: 0, sy: 0, sw: img.width, sh: img.height, targetMax: 720 },
      { sx: 0, sy: 0, sw: img.width, sh: img.height, targetMax: 1800 },
      // Center 72% crop (sering dipakai di poster standee QRIS yang banyak margin atas/bawah)
      {
        sx: Math.round(img.width * 0.14),
        sy: Math.round(img.height * 0.14),
        sw: Math.round(img.width * 0.72),
        sh: Math.round(img.height * 0.72),
        targetMax: 900,
      },
      // Lower-middle crop (standee QRIS standar BI memiliki header merah di 25% atas)
      {
        sx: Math.round(img.width * 0.1),
        sy: Math.round(img.height * 0.22),
        sw: Math.round(img.width * 0.8),
        sh: Math.round(img.height * 0.62),
        targetMax: 900,
      },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas tidak tersedia di perangkat ini.');

    for (const a of attempts) {
      const scale = Math.min(1, a.targetMax / Math.max(a.sw, a.sh));
      const w = Math.max(120, Math.round(a.sw * scale));
      const h = Math.max(120, Math.round(a.sh * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, a.sx, a.sy, a.sw, a.sh, 0, 0, w, h);

      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
      if (decoded?.data) {
        return decoded.data.trim();
      }
    }

    throw new Error(
      'Kode QR tidak terdeteksi di gambar tersebut. Pastikan gambar QRIS jelas, tajam, dan tidak terpotong.'
    );
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export async function renderQrisCodeDataUrl(qrisString: string): Promise<string> {
  return QRCode.toDataURL(qrisString, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 520,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

/**
 * Menghasilkan Kartu Gambar Pembayaran QRIS Dinamis HD (PNG) siap bagikan ke WA / simpan.
 */
export async function renderQrisPaymentCardPng(params: {
  venueName: string;
  merchantName: string;
  merchantCity: string;
  amount: number;
  title: string;
  reference: string;
  dynamicQrisString: string;
}): Promise<string> {
  const qrDataUrl = await renderQrisCodeDataUrl(params.dynamicQrisString);
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  const width = 820;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Background emerald dark
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#064e3b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // White card
  const pad = 42;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, 30);
  ctx.fill();

  // Top Header Strip
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, width - pad * 2, 170, [30, 30, 0, 0]);
  ctx.clip();
  const hg = ctx.createLinearGradient(pad, pad, width - pad, pad + 170);
  hg.addColorStop(0, '#059669');
  hg.addColorStop(1, '#047857');
  ctx.fillStyle = hg;
  ctx.fillRect(pad, pad, width - pad * 2, 170);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#d1fae5';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PEMBAYARAN QRIS DINAMIS', width / 2, pad + 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(params.venueName.toUpperCase(), width / 2, pad + 96);

  ctx.fillStyle = '#ecfdf5';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`${params.merchantName} • ${params.merchantCity}`, width / 2, pad + 136);

  // Amount Box
  ctx.fillStyle = '#f0fdf4';
  ctx.strokeStyle = '#a7f3d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pad + 44, pad + 200, width - (pad + 44) * 2, 118, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('NOMINAL BAYAR (OTOMATIS TERISI)', width / 2, pad + 240);

  ctx.fillStyle = '#064e3b';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(formatRupiah(params.amount), width / 2, pad + 296);

  // QR Image
  const qrSize = 440;
  const qrX = (width - qrSize) / 2;
  const qrY = pad + 344;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32, 24);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Ref info & instructions
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(params.title, width / 2, qrY + qrSize + 56);

  ctx.fillStyle = '#64748b';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`Ref: ${params.reference}`, width / 2, qrY + qrSize + 88);
  ctx.fillText(
    'Scan via GoPay, OVO, DANA, ShopeePay, BCA, BRImo, Livin’, dll.',
    width / 2,
    qrY + qrSize + 122
  );

  // Copyright footer
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('© 2026 by IbraDev', width / 2, height - pad - 20);

  return canvas.toDataURL('image/png');
}
