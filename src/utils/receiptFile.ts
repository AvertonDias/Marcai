import { SaleReceipt, buildSaleReceiptText, formatSaleDateTime, paymentMethodLabel } from './saleReceipt';
import { formatCurrency } from './storage';

// Recibo como arquivo (pedido do Ton): imagem PNG desenhada em canvas
// e PDF montado à mão com a imagem dentro — sem biblioteca pesada.

export const receiptFileName = (receipt: SaleReceipt, ext: 'png' | 'pdf'): string =>
  `recibo-${receipt.saleId.replace(/[^a-zA-Z0-9_-]/g, '') || 'venda'}.${ext}`;

const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
};

export const drawReceiptCanvas = (receipt: SaleReceipt): HTMLCanvasElement => {
  const width = 640;
  const pad = 48;
  const inner = width - pad * 2;
  // Mede primeiro num canvas temporário para saber a altura.
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = '28px Arial, sans-serif';
  const salonLines = wrapText(measure, receipt.salonName, inner);
  measure.font = '26px Arial, sans-serif';
  const itemLines = receipt.items.map((item) =>
    wrapText(measure, `${item.qty}x ${item.name}`, inner - 150)
  );
  const height =
    pad * 2 + salonLines.length * 36 + 34 + 34 + 20 + 40 +
    itemLines.reduce((acc, lines) => acc + lines.length * 34, 0) +
    20 + 44 + 38 + 34 + 20 + 36;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#cbd5e1';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, width - 32, height - 32);
  ctx.setLineDash([]);
  ctx.fillStyle = '#0f172a';
  let y = pad + 28;
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px Arial, sans-serif';
  for (const line of salonLines) { ctx.fillText(line, width / 2, y); y += 36; }
  ctx.font = '24px Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('Recibo da venda', width / 2, y); y += 34;
  ctx.fillText(formatSaleDateTime(receipt.soldAt), width / 2, y); y += 20;
  const divider = () => {
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke(); y += 40;
  };
  divider();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = '26px Arial, sans-serif';
  ctx.fillText(`Cliente: ${receipt.clientName}`, pad, y - 6);
  y += 14;
  divider();
  receipt.items.forEach((item, i) => {
    const lines = itemLines[i];
    lines.forEach((line, li) => {
      ctx.fillText(line, pad, y);
      if (li === 0) {
        ctx.textAlign = 'right';
        ctx.font = 'bold 26px Arial, sans-serif';
        ctx.fillText(formatCurrency(item.qty * item.unitPrice), width - pad, y);
        ctx.textAlign = 'left';
        ctx.font = '26px Arial, sans-serif';
      }
      y += 34;
    });
  });
  y += 6;
  divider();
  ctx.font = '26px Arial, sans-serif';
  ctx.fillText('Total', pad, y);
  ctx.textAlign = 'right';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(formatCurrency(receipt.total), width - pad, y);
  ctx.textAlign = 'left';
  y += 44;
  ctx.font = '26px Arial, sans-serif';
  ctx.fillText('Pagamento', pad, y);
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(paymentMethodLabel(receipt.paymentMethod), width - pad, y);
  ctx.textAlign = 'left';
  y += 38;
  ctx.fillStyle = '#64748b';
  ctx.font = '22px Arial, sans-serif';
  ctx.fillText('Venda', pad, y);
  ctx.textAlign = 'right';
  ctx.fillText(receipt.saleId, width - pad, y);
  y += 34;
  ctx.textAlign = 'center';
  ctx.font = '24px Arial, sans-serif';
  ctx.fillText('Obrigado pela preferência!', width / 2, y);
  return canvas;
};

const canvasBlob = (canvas: HTMLCanvasElement, type: string): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas'))), type, 0.92)
  );

export const receiptPngBlob = (receipt: SaleReceipt): Promise<Blob> =>
  canvasBlob(drawReceiptCanvas(receipt), 'image/png');

// PDF mínimo de 1 página com a imagem do recibo (JPEG embutido).
export const buildReceiptPdf = (jpeg: Uint8Array, imgW: number, imgH: number): Blob => {
  const pageW = 320;
  const pageH = Math.round((pageW * imgH) / imgW);
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  };
  const obj = (n: number, body: string | Uint8Array) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    push(body);
    push('\nendobj\n');
  };
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = length;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  push(jpeg);
  push('\nendstream\nendobj\n');
  const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`;
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xrefStart = length;
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (let n = 1; n <= 5; n++) xref += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
  push(xref);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
};

export const receiptPdfBlob = async (receipt: SaleReceipt): Promise<Blob> => {
  const canvas = drawReceiptCanvas(receipt);
  const jpegBlob = await canvasBlob(canvas, 'image/jpeg');
  const jpeg = new Uint8Array(await jpegBlob.arrayBuffer());
  return buildReceiptPdf(jpeg, canvas.width, canvas.height);
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};

// Compartilha o arquivo pelo compartilhamento do celular; sem suporte,
// baixa o arquivo (PDF também abre) e o texto vai para o WhatsApp.
export const shareReceiptFile = async (
  receipt: SaleReceipt,
  kind: 'png' | 'pdf'
): Promise<'shared' | 'downloaded'> => {
  const blob = kind === 'png' ? await receiptPngBlob(receipt) : await receiptPdfBlob(receipt);
  const filename = receiptFileName(receipt, kind);
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ title: 'Recibo da venda', text: buildSaleReceiptText(receipt), files: [file] });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'shared';
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
};
