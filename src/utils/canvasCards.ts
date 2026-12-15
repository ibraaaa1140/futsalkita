import type { Booking, Court, VenueProfile } from '../types';
import { formatRupiah, formatTanggalLengkap } from './formatters';
import { getAvailableHourlySlots } from './pricing';
import { getBookingPaymentSummary } from './payments';
import { getVenueLogo } from './courtVisuals';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y: number,
  x2: number,
  color = '#cbd5e1'
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

async function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedLogo(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  roundRect(ctx, x, y, size, size, Math.round(size * 0.24));
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    ctx.drawImage(logoImg, x, y, size, size);
  } else {
    ctx.fillStyle = '#10b981';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(size * 0.45)}px system-ui, sans-serif`;
    ctx.fillText('FK', x + size / 2, y + size * 0.66);
  }
  ctx.restore();
}

/**
 * Menghasilkan gambar PNG Struk Digital HD lengkap dengan Logo Lapangan
 * dan rincian multi-pembayaran (misal QRIS + Tunai).
 */
export async function renderReceiptCardPng(venue: VenueProfile, booking: Booking): Promise<string> {
  const logoImg = await loadImageSafe(getVenueLogo(venue.logoDataUrl));
  const pay = getBookingPaymentSummary(booking);

  const width = 820;
  const addonRows = booking.addons.length;
  const hasDiscount = booking.discount > 0;
  const mixedPaymentExtra = pay.isMixed ? pay.usedMethods.length * 38 + 18 : 0;
  const height =
    1020 +
    addonRows * 46 +
    (hasDiscount ? 46 : 0) +
    mixedPaymentExtra +
    (booking.notes ? 56 : 0);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#064e3b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const pad = 42;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.restore();

  // Top Emerald Header Banner with Venue Logo
  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, 200, 28);
  ctx.clip();
  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + 200);
  headerGrad.addColorStop(0, '#059669');
  headerGrad.addColorStop(1, '#047857');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, 200);
  ctx.restore();

  drawRoundedLogo(ctx, logoImg, width / 2 - 36, cardY + 18, 72);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(venue.name.toUpperCase(), width / 2, cardY + 126);

  ctx.fillStyle = '#d1fae5';
  ctx.font = '18px system-ui, -apple-system, sans-serif';
  ctx.fillText(venue.address || 'Arena Olahraga Futsal', width / 2, cardY + 154);

  ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(`STRUK BOOKING • ${booking.invoiceNo}`, width / 2, cardY + 184);

  let y = cardY + 246;
  const leftX = cardX + 44;
  const rightX = cardX + cardW - 44;

  const drawRow = (label: string, val: string, boldVal = false, valColor = '#0f172a') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = '21px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, leftX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = valColor;
    ctx.font = `${boldVal ? 'bold ' : ''}21px system-ui, -apple-system, sans-serif`;
    ctx.fillText(val, rightX, y);
    y += 42;
  };

  drawRow('Tanggal', formatTanggalLengkap(booking.date), true);
  drawRow('Lapangan', booking.courtName, true);
  drawRow('Jam Main', `${booking.startTime} - ${booking.endTime} (${booking.durationHours} jam)`, true);
  drawRow('Penyewa', `${booking.customerName}${booking.isMemberBooking ? ' ★' : ''}`, true);

  y += 6;
  drawDashedLine(ctx, leftX, y, rightX);
  y += 40;

  drawRow(`Sewa ${booking.courtName}`, formatRupiah(booking.courtTotal), true);

  booking.addons.forEach((item) => {
    drawRow(`${item.name} ×${item.qty}`, formatRupiah(item.price * item.qty), false);
  });

  if (booking.discount > 0) {
    drawRow('Diskon / Potongan', `-${formatRupiah(booking.discount)}`, true, '#dc2626');
  }

  y += 6;
  drawDashedLine(ctx, leftX, y, rightX);
  y += 44;

  ctx.fillStyle = '#f0fdf4';
  roundRect(ctx, leftX - 12, y - 34, cardW - 64, 62, 14);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#065f46';
  ctx.font = 'bold 25px system-ui, -apple-system, sans-serif';
  ctx.fillText('TOTAL TAGIHAN', leftX + 6, y + 6);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.font = 'bold 27px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatRupiah(booking.grandTotal), rightX - 6, y + 6);
  y += 68;

  // Rincian multi-pembayaran (akurat jika campuran QRIS + Tunai!)
  if (pay.isMixed) {
    drawRow(`Total Dibayar (${pay.methodSummaryLabel})`, formatRupiah(pay.totalPaid), true);
    pay.usedMethods.forEach((m) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '19px system-ui, -apple-system, sans-serif';
      ctx.fillText(`   • Pembayaran ${m}`, leftX, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
      ctx.fillText(formatRupiah(pay.totalsByMethod[m]), rightX, y);
      y += 36;
    });
    y += 8;
  } else {
    drawRow(`Dibayar (${pay.methodSummaryLabel})`, formatRupiah(pay.totalPaid), true);
  }

  drawRow('Sisa Tagihan', formatRupiah(pay.remaining), true, pay.remaining > 0 ? '#d97706' : '#059669');

  const isPaid = pay.remaining === 0 && booking.status !== 'cancelled';
  const badgeText =
    booking.status === 'cancelled' ? 'DIBATALKAN' : isPaid ? '✓ LUNAS' : 'BELUM LUNAS (DP)';
  const badgeBg =
    booking.status === 'cancelled' ? '#fee2e2' : isPaid ? '#dcfce7' : '#fef3c7';
  const badgeColor =
    booking.status === 'cancelled' ? '#b91c1c' : isPaid ? '#15803d' : '#b45309';

  y += 10;
  ctx.fillStyle = badgeBg;
  roundRect(ctx, width / 2 - 170, y - 8, 340, 56, 28);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = badgeColor;
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(badgeText, width / 2, y + 29);
  y += 74;

  if (booking.notes) {
    ctx.fillStyle = '#475569';
    ctx.font = 'italic 19px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Catatan: ${booking.notes}`, width / 2, y);
    y += 40;
  }

  const footerText = venue.receiptFooter || 'Terima kasih telah bermain bersama kami!';
  const maxFooterW = cardW - 96;
  ctx.font = '18px system-ui, -apple-system, sans-serif';
  const words = footerText.split(/\s+/);
  const footerLines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxFooterW && line) {
      footerLines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) footerLines.push(line);

  let footerY = Math.max(
    y + 14,
    cardY + cardH - 46 - footerLines.length * 24 - (venue.phone ? 28 : 0)
  );
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'center';
  footerLines.slice(0, 3).forEach((fl) => {
    ctx.fillText(fl, width / 2, footerY);
    footerY += 24;
  });

  if (venue.phone) {
    ctx.fillStyle = '#059669';
    ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
    ctx.fillText(`WA Admin: ${venue.phone}`, width / 2, footerY + 6);
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px system-ui, -apple-system, sans-serif';
  ctx.fillText('© 2026 by IbraDev', width / 2, cardY + cardH - 14);

  return canvas.toDataURL('image/png');
}

/**
 * Menghasilkan Gambar Jadwal Slot Kosong Hari Ini lengkap dengan LOGO LAPANGAN sebagai identitas resmi
 */
export async function renderAvailableSlotsCardPng(
  venue: VenueProfile,
  courts: Court[],
  bookings: Booking[],
  dateStr: string
): Promise<string> {
  const logoImg = await loadImageSafe(getVenueLogo(venue.logoDataUrl));
  const activeCourts = courts.filter((c) => c.active);
  const width = 920;
  const courtData = activeCourts.map((court) => ({
    court,
    free: getAvailableHourlySlots(
      bookings,
      court.id,
      dateStr,
      venue.openHour,
      venue.closeHour,
      true
    ),
  }));

  const rowsNeeded = courtData.reduce((acc, item) => acc + Math.max(1, Math.ceil(item.free.length / 4)), 0);
  const height = 410 + courtData.length * 116 + rowsNeeded * 54;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.max(680, height);
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, width, canvas.height);
  bg.addColorStop(0, '#022c22');
  bg.addColorStop(0.45, '#064e3b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, canvas.height);

  // Subtle top light glow
  const glow = ctx.createRadialGradient(width / 2, 100, 10, width / 2, 100, 380);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
  glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, 360);

  // Venue Logo Emblem in Header
  drawRoundedLogo(ctx, logoImg, width / 2 - 48, 36, 96);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('INFO SLOT KOSONG LAPANGAN', width / 2, 168);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  ctx.fillText(venue.name.toUpperCase(), width / 2, 218);

  ctx.fillStyle = '#d1fae5';
  ctx.font = '23px system-ui, -apple-system, sans-serif';
  ctx.fillText(`📅 ${formatTanggalLengkap(dateStr)}`, width / 2, 258);

  let y = 296;
  courtData.forEach(({ court, free }) => {
    const slotRows = Math.max(1, Math.ceil(free.length / 4));
    const boxH = 96 + slotRows * 52;

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeStyle = 'rgba(110,231,183,0.22)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 48, y, width - 96, boxH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${court.name} • ${court.surface}`, 74, y + 44);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${formatRupiah(court.regularPrice)} / ${formatRupiah(court.primePrice)}`,
      width - 74,
      y + 44
    );

    if (free.length === 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('FULL / TIDAK ADA SLOT TERSISA', 74, y + 96);
    } else {
      const chipW = (width - 96 - 52 - 36) / 4;
      free.forEach((slot, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const cx = 74 + col * (chipW + 12);
        const cy = y + 68 + row * 50;

        ctx.fillStyle = '#34d399';
        roundRect(ctx, cx, cy, chipW, 38, 10);
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#022c22';
        ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
        ctx.fillText(slot, cx + chipW / 2, cy + 26);
      });
    }

    y += boxH + 22;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Booking via WhatsApp: ${venue.phone || '-'}`, width / 2, canvas.height - 58);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(`© 2026 by IbraDev • ${venue.name}`, width / 2, canvas.height - 26);

  return canvas.toDataURL('image/png');
}
