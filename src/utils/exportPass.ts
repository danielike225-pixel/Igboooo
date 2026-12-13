import { jsPDF } from 'jspdf';
import {
  BoardingPassData,
  CountryCode,
  DEFAULT_LOGO_POSITION,
  DEFAULT_LOGO_WIDTH,
  LogoPosition,
  generateBarcodeMatrix,
} from './boardingPass';

interface PdfIconAssets {
  aaLogo: HTMLImageElement | null;
  bagDrop: HTMLImageElement | null;
  security: HTMLImageElement | null;
  boarding: HTMLImageElement | null;
  handBaggage: HTMLImageElement | null;
  checkedBaggage: HTMLImageElement | null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadPdfIconAssets(): Promise<PdfIconAssets> {
  const [
    aaLogo,
    bagDrop,
    security,
    boarding,
    handBaggage,
    checkedBaggage,
  ] = await Promise.all([
    loadImage('/assets/pdf-icons/aa-logo.png'),
    loadImage('/assets/pdf-icons/bag-drop.png'),
    loadImage('/assets/pdf-icons/security.png'),
    loadImage('/assets/pdf-icons/boarding.png'),
    loadImage('/assets/pdf-icons/hand-baggage.png'),
    loadImage('/assets/pdf-icons/checked-baggage.png'),
  ]);
  return {
    aaLogo,
    bagDrop,
    security,
    boarding,
    handBaggage,
    checkedBaggage,
  };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function drawFlag(
  ctx: CanvasRenderingContext2D,
  code: CountryCode,
  x: number,
  y: number,
  w = 24,
  h = 16
) {
  if (code === 'NONE') return;
  ctx.save();
  if (code === 'US') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#B22234';
    for (let i = 0; i < 7; i += 1) {
      ctx.fillRect(x, y + (i * 2 * h) / 13, w, h / 13);
    }
    ctx.fillStyle = '#3C3B6E';
    ctx.fillRect(x, y, w * 0.44, (h * 7) / 13);
  } else if (code === 'IN') {
    ctx.fillStyle = '#FF9933';
    ctx.fillRect(x, y, w, h / 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y + h / 3, w, h / 3);
    ctx.fillStyle = '#138808';
    ctx.fillRect(x, y + (2 * h) / 3, w, h / 3);
    ctx.strokeStyle = '#000080';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, h * 0.14, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#012169';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + w * 0.4, y, w * 0.2, h);
    ctx.fillRect(x, y + h * 0.38, w, h * 0.24);
    ctx.fillStyle = '#C8102E';
    ctx.fillRect(x + w * 0.44, y, w * 0.12, h);
    ctx.fillRect(x, y + h * 0.43, w, h * 0.14);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 0.75;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawFastTrackArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w = 22,
  h = 15
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 26, h / 18);
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.lineTo(13, 5);
  ctx.lineTo(13, 0);
  ctx.lineTo(26, 9);
  ctx.lineTo(13, 18);
  ctx.lineTo(13, 13);
  ctx.lineTo(0, 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBadgeTile(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#F7F8FA';
  ctx.beginPath();
  ctx.roundRect(1, 1, 46, 46, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#8C96A0';
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

function drawBagDropIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);

  drawBadgeTile(ctx);

  // Top handle
  ctx.strokeStyle = '#838E9B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(19, 16);
  ctx.lineTo(19, 12.5);
  ctx.arcTo(19, 10, 21.5, 10, 2.5);
  ctx.lineTo(26.5, 10);
  ctx.arcTo(29, 10, 29, 12.5, 2.5);
  ctx.lineTo(29, 16);
  ctx.stroke();

  // Wide periwinkle-slate suitcase body
  ctx.fillStyle = '#7D91B8';
  ctx.beginPath();
  ctx.roundRect(8, 16, 32, 22, 2.5);
  ctx.fill();

  // Twin vertical straps
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(15.5, 16, 2.2, 22);
  ctx.fillRect(30.3, 16, 2.2, 22);
  ctx.restore();
}

function drawHandBaggageIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);

  drawBadgeTile(ctx);

  // Tall telescoping carry-on handle
  ctx.strokeStyle = '#838E9B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 14);
  ctx.lineTo(20, 8.2);
  ctx.arcTo(20, 6.8, 21.4, 6.8, 1.4);
  ctx.lineTo(26.6, 6.8);
  ctx.arcTo(28, 6.8, 28, 8.2, 1.4);
  ctx.lineTo(28, 14);
  ctx.stroke();

  // Upright carry-on body
  ctx.fillStyle = '#7D91B8';
  ctx.beginPath();
  ctx.roundRect(15.5, 14, 17, 24, 2.2);
  ctx.fill();

  // Subtle vertical seam lines
  ctx.save();
  ctx.strokeStyle = '#F7F8FA';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(18.5, 14);
  ctx.lineTo(18.5, 38);
  ctx.moveTo(29.5, 14);
  ctx.lineTo(29.5, 38);
  ctx.stroke();
  ctx.restore();

  // Twin bottom caster wheels
  ctx.fillStyle = '#7D91B8';
  ctx.beginPath();
  ctx.arc(19, 40.2, 2.1, 0, Math.PI * 2);
  ctx.arc(29, 40.2, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSecurityOfficerIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);

  drawBadgeTile(ctx);

  // Held Passport / ID Document on upper left
  ctx.fillStyle = '#7D8A9C';
  ctx.beginPath();
  ctx.roundRect(7, 11, 9.5, 13.5, 1.2);
  ctx.fill();
  ctx.fillStyle = '#F7F8FA';
  ctx.beginPath();
  ctx.roundRect(9.2, 13.5, 4.5, 4.5, 0.6);
  ctx.fill();
  ctx.strokeStyle = '#F7F8FA';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(9.2, 20.2);
  ctx.lineTo(14.5, 20.2);
  ctx.moveTo(9.2, 22.2);
  ctx.lineTo(13.5, 22.2);
  ctx.stroke();

  // Officer arm reaching left
  ctx.fillStyle = '#7D8A9C';
  ctx.beginPath();
  ctx.moveTo(15.5, 23.5);
  ctx.lineTo(24, 27);
  ctx.lineTo(24, 31);
  ctx.lineTo(14, 26.5);
  ctx.closePath();
  ctx.fill();

  // Peaked cap (facing left)
  ctx.beginPath();
  ctx.moveTo(21, 11.5);
  ctx.lineTo(30.5, 8);
  ctx.lineTo(38.5, 10.8);
  ctx.lineTo(36, 14.5);
  ctx.lineTo(22.5, 14.5);
  ctx.closePath();
  ctx.fill();

  // Visor brim pointing left
  ctx.fillStyle = '#687689';
  ctx.beginPath();
  ctx.moveTo(19.5, 14.5);
  ctx.lineTo(36.5, 14.5);
  ctx.lineTo(36.5, 16);
  ctx.lineTo(20, 16);
  ctx.closePath();
  ctx.fill();

  // Light face + back hair
  ctx.fillStyle = '#F7F8FA';
  ctx.strokeStyle = '#7D8A9C';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(28.5, 19.2, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#7D8A9C';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(31.5, 15.8);
  ctx.bezierCurveTo(34, 16.5, 34.5, 20.5, 32.5, 22.5);
  ctx.stroke();

  // Uniform torso
  ctx.fillStyle = '#7D8A9C';
  ctx.beginPath();
  ctx.moveTo(21, 40);
  ctx.lineTo(22.5, 24.5);
  ctx.lineTo(35.5, 24.5);
  ctx.lineTo(37.5, 40);
  ctx.closePath();
  ctx.fill();

  // White diagonal sash
  ctx.fillStyle = '#F7F8FA';
  ctx.beginPath();
  ctx.moveTo(33.8, 24.5);
  ctx.lineTo(22.5, 36.5);
  ctx.lineTo(24.5, 38.5);
  ctx.lineTo(35.5, 26.8);
  ctx.closePath();
  ctx.fill();

  // Bottom desk line
  ctx.fillStyle = '#687689';
  ctx.fillRect(19, 39, 20, 2.2);
  ctx.restore();
}

function drawBoardingEscalatorIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);

  drawBadgeTile(ctx);

  // Passenger head & torso standing above upper slope
  ctx.fillStyle = '#7D8A9C';
  ctx.beginPath();
  ctx.arc(22.5, 10.2, 2.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(19.8, 14.2);
  ctx.quadraticCurveTo(19.8, 13, 21.4, 13);
  ctx.lineTo(23.6, 13);
  ctx.quadraticCurveTo(25.2, 13, 25.2, 14.5);
  ctx.lineTo(24.5, 21.5);
  ctx.lineTo(20.2, 21.5);
  ctx.closePath();
  ctx.fill();

  // Upward escalator handrail & ramp (bottom-left to top-right)
  ctx.fillStyle = '#F7F8FA';
  ctx.strokeStyle = '#7D8A9C';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(9, 32.5);
  ctx.lineTo(14.5, 32.5);
  ctx.lineTo(28.5, 18.5);
  ctx.lineTo(36.5, 18.5);
  ctx.arc(36.5, 22.5, 4, -Math.PI / 2, Math.PI / 2, false);
  ctx.lineTo(31.2, 26.5);
  ctx.lineTo(17.2, 40.5);
  ctx.lineTo(9, 40.5);
  ctx.arc(9, 36.5, 4, Math.PI / 2, (Math.PI * 3) / 2, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner escalator track line
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9.5, 36.5);
  ctx.lineTo(15.5, 36.5);
  ctx.lineTo(29.5, 22.5);
  ctx.lineTo(36.2, 22.5);
  ctx.stroke();

  // Clock face in bottom-right corner
  ctx.fillStyle = '#F7F8FA';
  ctx.strokeStyle = '#7D8A9C';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(34, 34.5, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(34, 29.8);
  ctx.lineTo(34, 34.5);
  ctx.lineTo(37.6, 36.5);
  ctx.stroke();
  ctx.restore();
}

export async function renderBoardingPassCanvas(
  data: BoardingPassData,
  customLogoUrl?: string | null,
  logoPosition: LogoPosition = DEFAULT_LOGO_POSITION,
  logoWidth: number = DEFAULT_LOGO_WIDTH
): Promise<HTMLCanvasElement> {
  const scale = 3;
  const width = 780;
  const height = 844;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }

  const icons = await loadPdfIconAssets();

  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const px = 32;
  const contentW = width - px * 2;
  const fontStack = '"Public Sans", "DM Sans", sans-serif';

  // Header right: Barcode + FAST TRACK
  const matrix = generateBarcodeMatrix(data, 22, 118);
  const bcW = 260;
  const bcH = 68;
  const bcX = width - px - bcW;
  const bcY = 20;
  const modW = bcW / matrix[0].length;
  const modH = bcH / matrix.length;
  ctx.fillStyle = '#111111';
  matrix.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell) {
        ctx.fillRect(bcX + c * modW, bcY + r * modH, modW + 0.15, modH + 0.15);
      }
    });
  });

  if (data.fastTrackLabel.trim()) {
    const label = data.fastTrackLabel.toUpperCase();
    ctx.fillStyle = '#111111';
    ctx.font = `700 16px ${fontStack}`;
    ctx.textAlign = 'center';
    const textW = ctx.measureText(label).width;
    const centerX = bcX + bcW / 2;
    const labelY = bcY + bcH + 23;
    ctx.fillText(label, centerX, labelY);
    drawFastTrackArrow(ctx, centerX - textW / 2 - 32, labelY - 13, 22, 15);
    drawFastTrackArrow(ctx, centerX + textW / 2 + 10, labelY - 13, 22, 15);
  }

  // Divider 1 + Greeting
  let y = 128;
  ctx.strokeStyle = '#9CA3AF';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(width - px, y);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0D0F12';
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillText(data.passengerName, px + 56, y + 29);
  const nameWidth = ctx.measureText(data.passengerName).width;
  ctx.fillStyle = '#2D3136';
  ctx.font = `400 16px ${fontStack}`;
  ctx.fillText(data.greetingSuffix, px + 88 + nameWidth, y + 29);

  // Row 1
  y += 42;
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(width - px, y);
  ctx.stroke();

  ctx.fillStyle = '#555B64';
  ctx.font = `400 11px ${fontStack}`;
  ctx.fillText('Flight', px, y + 18);
  ctx.fillStyle = '#111315';
  ctx.font = `700 26px ${fontStack}`;
  ctx.fillText(data.flightNumber, px, y + 48);

  const fromX = px + 215;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#555B64';
  ctx.font = `400 11px ${fontStack}`;
  ctx.fillText('From', fromX, y + 18);
  ctx.fillStyle = '#22262B';
  ctx.font = `700 13.5px ${fontStack}`;
  const fromLines = wrapText(ctx, data.fromAirport, 175);
  fromLines.forEach((line, idx) => {
    ctx.fillText(line, fromX, y + 36 + idx * 17);
  });
  const fromLastW = ctx.measureText(fromLines[fromLines.length - 1] ?? '').width;
  drawFlag(ctx, data.fromFlag, fromX + fromLastW / 2 + 5, y + 36 + (fromLines.length - 1) * 17 - 10, 16, 11);

  const toX = px + 425;
  ctx.fillStyle = '#555B64';
  ctx.font = `400 11px ${fontStack}`;
  ctx.fillText('To', toX, y + 18);
  ctx.fillStyle = '#22262B';
  ctx.font = `700 13.5px ${fontStack}`;
  const toLines = wrapText(ctx, data.toAirport, 175);
  toLines.forEach((line, idx) => {
    ctx.fillText(line, toX, y + 36 + idx * 17);
  });
  const toLastW = ctx.measureText(toLines[toLines.length - 1] ?? '').width;
  drawFlag(ctx, data.toFlag, toX + toLastW / 2 + 5, y + 36 + (toLines.length - 1) * 17 - 10, 16, 11);

  ctx.fillStyle = '#555B64';
  ctx.font = `400 11px ${fontStack}`;
  ctx.fillText('Group', width - px - 110, y + 18);
  ctx.fillStyle = '#111315';
  ctx.font = `700 26px ${fontStack}`;
  ctx.fillText(data.group, width - px - 110, y + 48);

  ctx.fillStyle = '#555B64';
  ctx.font = `400 11px ${fontStack}`;
  ctx.fillText('Seat', width - px - 36, y + 18);
  ctx.fillStyle = '#111315';
  ctx.font = `700 26px ${fontStack}`;
  ctx.fillText(data.seat, width - px - 36, y + 48);

  // Row 2
  y += 88;
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(width - px, y);
  ctx.stroke();

  const colPositions = [px, px + 148, px + 340, px + 520];
  const row2Labels = ['Date', 'Clear security by', 'Boarding At', 'Departure time'];
  const row2Vals = [data.date, data.clearSecurityBy, data.boardingAt, data.departureTime];
  ctx.textAlign = 'left';
  row2Labels.forEach((lbl, idx) => {
    ctx.fillStyle = '#555B64';
    ctx.font = `400 11px ${fontStack}`;
    ctx.fillText(lbl, colPositions[idx], y + 18);
    ctx.fillStyle = '#22262B';
    ctx.font = `${idx === 1 ? '700' : '400'} 13.5px ${fontStack}`;
    ctx.fillText(row2Vals[idx], colPositions[idx], y + 38);
    if (idx === 2) {
      drawFlag(
        ctx,
        data.boardingFlag,
        colPositions[idx] + ctx.measureText(row2Vals[idx]).width + 5,
        y + 28,
        16,
        11
      );
    }
    if (idx === 3) {
      drawFlag(
        ctx,
        data.departureFlag,
        colPositions[idx] + ctx.measureText(row2Vals[idx]).width + 5,
        y + 28,
        16,
        11
      );
    }
  });

  // Row 3
  y += 52;
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(width - px, y);
  ctx.stroke();

  const row3Labels = ['Operating Airline', 'Class', 'Booking reference'];
  const row3Vals = [data.operatingAirline, data.cabinClass, data.bookingReference];
  row3Labels.forEach((lbl, idx) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#555B64';
    ctx.font = `400 11px ${fontStack}`;
    ctx.fillText(lbl, colPositions[idx], y + 18);
    ctx.fillStyle = '#2D3136';
    ctx.font = `400 14px ${fontStack}`;
    ctx.fillText(row3Vals[idx], colPositions[idx], y + 40);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7A8089';
  ctx.font = `400 11px ${fontStack}`;
  ctx.fillText('Landing At', colPositions[3] + 95, y + 18);
  ctx.fillStyle = '#374151';
  ctx.font = `400 13.5px ${fontStack}`;
  ctx.fillText(data.landingDate, colPositions[3] + 95, y + 36);
  ctx.fillText(data.landingDays, colPositions[3] + 95, y + 53);

  y += 66;
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(width - px, y);
  ctx.stroke();

  // Passport Notice Box
  y += 14;
  const boxH = 114;
  ctx.strokeStyle = '#C7BC88';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px, y, contentW, boxH);

  // Red i circle
  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.arc(px + 28, y + 26, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'italic 700 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('i', px + 28, y + 32);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#A61C1C';
  ctx.font = `700 13.5px ${fontStack}`;
  ctx.fillText(data.noticeTitle, px + 54, y + 26);

  ctx.fillStyle = '#3F444B';
  ctx.font = `400 11px ${fontStack}`;
  wrapText(ctx, data.noticeBody, contentW - 72).forEach((line, idx) => {
    ctx.fillText(line, px + 54, y + 44 + idx * 15);
  });

  ctx.fillStyle = '#2D3136';
  ctx.font = `700 11px ${fontStack}`;
  ctx.fillText(data.noticeSubTitle, px + 54, y + 78);

  ctx.fillStyle = '#3F444B';
  ctx.font = `400 11px ${fontStack}`;
  wrapText(ctx, data.noticeSubBody, contentW - 72).forEach((line, idx) => {
    ctx.fillText(line, px + 54, y + 94 + idx * 15);
  });

  // 3-Column Journey Steps
  y += boxH + 26;
  const colW = (contentW - 48) / 3;
  const headers = ['BAG DROP', 'SECURITY', 'BOARDING'];
  const subLabels = ['Opens', 'Clear security by', 'Boarding at'];
  headers.forEach((hdr, i) => {
    const cx = px + i * (colW + 24);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#2D3136';
    ctx.font = `700 13px ${fontStack}`;
    ctx.fillText(hdr, cx, y);

    // Draw the matching PDF icon inside each 44x44 slot
    if (i === 0) {
      if (icons.bagDrop) {
        ctx.drawImage(icons.bagDrop, cx, y + 10, 44, 44);
      } else {
        drawBagDropIcon(ctx, cx, y + 10, 44);
      }
    } else if (i === 1) {
      if (icons.security) {
        ctx.drawImage(icons.security, cx, y + 10, 44, 44);
      } else {
        drawSecurityOfficerIcon(ctx, cx, y + 10, 44);
      }
    } else {
      if (icons.boarding) {
        ctx.drawImage(icons.boarding, cx, y + 10, 44, 44);
      } else {
        drawBoardingEscalatorIcon(ctx, cx, y + 10, 44);
      }
    }

    // Line & label
    ctx.fillStyle = '#4B5563';
    ctx.font = `400 12px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(subLabels[i], cx + colW, y + 29);
    ctx.strokeStyle = '#9AA3AE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + 44, y + 34);
    ctx.lineTo(cx + colW, y + 34);
    ctx.stroke();

    if (i === 2) {
      drawFlag(ctx, data.boardingFlag, cx + colW - 16, y + 39, 16, 11);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#374151';
    ctx.font = `400 10.5px ${fontStack}`;
    let textY = y + 70;
    const paragraphs =
      i === 0 ? data.bagDropDetails : i === 1 ? [data.securityDetails] : [data.boardingDetails];
    paragraphs.forEach((p) => {
      wrapText(ctx, p, colW).forEach((line) => {
        ctx.fillText(line, cx, textY);
        textY += 14;
      });
    });
  });

  // Hand baggage only row
  y += 176;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2D3136';
  ctx.font = `700 13px ${fontStack}`;
  ctx.fillText('Hand baggage only', px, y);
  ctx.fillStyle = '#374151';
  ctx.font = `400 10.5px ${fontStack}`;
  wrapText(ctx, data.handBaggageOnlyDetails, contentW - 235).forEach((line, idx) => {
    ctx.fillText(line, px + 235, y + idx * 14);
  });

  // Bottom Baggage Allowance box
  y += 38;
  ctx.strokeStyle = '#9AA3AE';
  ctx.lineWidth = 1;
  ctx.strokeRect(px, y, contentW, 58);

  if (icons.handBaggage) {
    ctx.drawImage(icons.handBaggage, px + 14, y + 10, 38, 38);
  } else {
    drawHandBaggageIcon(ctx, px + 14, y + 10, 38);
  }
  ctx.fillStyle = '#1F2328';
  ctx.font = `700 11.5px ${fontStack}`;
  ctx.fillText('Hand baggage allowance', px + 64, y + 25);
  ctx.fillStyle = '#374151';
  ctx.font = `400 11.5px ${fontStack}`;
  ctx.fillText(data.handBaggageAllowanceText, px + 64, y + 41);

  const rightX = px + contentW / 2 + 12;
  if (icons.checkedBaggage) {
    ctx.drawImage(icons.checkedBaggage, rightX, y + 10, 38, 38);
  } else {
    drawBagDropIcon(ctx, rightX, y + 10, 38);
  }
  ctx.fillStyle = '#1F2328';
  ctx.font = `700 11.5px ${fontStack}`;
  ctx.fillText('Your checked baggage allowance', rightX + 50, y + 25);
  ctx.fillStyle = '#374151';
  ctx.font = `400 11.5px ${fontStack}`;
  ctx.fillText(data.checkedBaggageAllowanceText, rightX + 50, y + 41);

  // Draw draggable logo layer at exact position (hiding brand name when customLogoUrl is set)
  if (customLogoUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const targetW = logoWidth;
        const targetH = Math.min(220, (img.height / img.width) * targetW);
        const drawW = (img.width / img.height) * targetH;
        ctx.drawImage(img, logoPosition.x, logoPosition.y, drawW, targetH);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = customLogoUrl;
    });
  } else if (data.headerAirline.trim().toLowerCase() === 'american airlines' && icons.aaLogo) {
    const aaW = 308;
    const aaH = (icons.aaLogo.height / icons.aaLogo.width) * aaW;
    ctx.drawImage(icons.aaLogo, logoPosition.x, logoPosition.y, aaW, aaH);
  } else {
    const words = data.headerAirline.trim().split(/\s+/);
    const topLine = words.length > 1 ? words.slice(0, -1).join(' ') : data.headerAirline;
    const bottomLine = words.length > 1 ? words[words.length - 1] : '';
    ctx.fillStyle = '#555B64';
    ctx.font = `500 28px ${fontStack}`;
    const topW = ctx.measureText(topLine).width;
    const bottomW = bottomLine ? ctx.measureText(bottomLine).width : 0;
    const blockW = Math.max(topW, bottomW);
    ctx.textAlign = 'center';
    ctx.fillText(topLine, logoPosition.x + blockW / 2, logoPosition.y + 30);
    if (bottomLine) {
      ctx.fillText(bottomLine, logoPosition.x + blockW / 2, logoPosition.y + 59);
    }

    ctx.save();
    ctx.translate(logoPosition.x + blockW + 8, logoPosition.y - 2);
    const blueGrad = ctx.createLinearGradient(14, 4, 83, 45);
    blueGrad.addColorStop(0, '#1D9AD6');
    blueGrad.addColorStop(0.55, '#0D6CB9');
    blueGrad.addColorStop(1, '#084B8A');
    ctx.fillStyle = blueGrad;
    ctx.beginPath();
    ctx.moveTo(12, 4);
    ctx.lineTo(44, 4);
    ctx.lineTo(74, 42);
    ctx.lineTo(38, 30);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#C7CDD4';
    ctx.beginPath();
    ctx.moveTo(39, 34);
    ctx.lineTo(77, 43);
    ctx.lineTo(52, 47);
    ctx.closePath();
    ctx.fill();

    const redGrad = ctx.createLinearGradient(54, 46, 104, 83);
    redGrad.addColorStop(0, '#EF3E42');
    redGrad.addColorStop(0.6, '#C8102E');
    redGrad.addColorStop(1, '#8F0A1E');
    ctx.fillStyle = redGrad;
    ctx.beginPath();
    ctx.moveTo(49, 49);
    ctx.lineTo(78, 43);
    ctx.lineTo(104, 83);
    ctx.lineTo(72, 83);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  return canvas;
}

export async function prepareBoardingPassPng(
  data: BoardingPassData,
  customLogoUrl?: string | null,
  logoPosition: LogoPosition = DEFAULT_LOGO_POSITION,
  logoWidth: number = DEFAULT_LOGO_WIDTH
): Promise<{ filename: string; save: () => void }> {
  const canvas = await renderBoardingPassCanvas(data, customLogoUrl, logoPosition, logoWidth);
  const url = canvas.toDataURL('image/png');
  const filename = `boarding-pass-${data.flightNumber || 'ticket'}-${data.bookingReference || 'pass'}.png`;
  return {
    filename,
    save: () => {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
    },
  };
}

export async function downloadBoardingPassPng(
  data: BoardingPassData,
  customLogoUrl?: string | null,
  logoPosition: LogoPosition = DEFAULT_LOGO_POSITION,
  logoWidth: number = DEFAULT_LOGO_WIDTH
) {
  const prepared = await prepareBoardingPassPng(data, customLogoUrl, logoPosition, logoWidth);
  prepared.save();
}

export async function prepareBoardingPassPdf(
  data: BoardingPassData,
  customLogoUrl?: string | null,
  logoPosition: LogoPosition = DEFAULT_LOGO_POSITION,
  logoWidth: number = DEFAULT_LOGO_WIDTH
): Promise<{ filename: string; save: () => void }> {
  const canvas = await renderBoardingPassCanvas(data, customLogoUrl, logoPosition, logoWidth);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const imgWidth = pageWidth - 16;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  pdf.addImage(imgData, 'PNG', 8, 10, imgWidth, imgHeight);
  const filename = `boarding-pass-${data.flightNumber || 'ticket'}-${data.bookingReference || 'pass'}.pdf`;
  return {
    filename,
    save: () => {
      pdf.save(filename);
    },
  };
}

export async function downloadBoardingPassPdf(
  data: BoardingPassData,
  customLogoUrl?: string | null,
  logoPosition: LogoPosition = DEFAULT_LOGO_POSITION,
  logoWidth: number = DEFAULT_LOGO_WIDTH
) {
  const prepared = await prepareBoardingPassPdf(data, customLogoUrl, logoPosition, logoWidth);
  prepared.save();
}
