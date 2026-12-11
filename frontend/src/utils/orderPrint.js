import QRCode from 'qrcode';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function generateOrderQrDataUrl(order) {
  const payload = JSON.stringify({
    type: 'BD_ORDER_TRACK',
    orderId: String(order._id || ''),
    orderNumber: String(order.orderNumber || ''),
    sellerId: String(order.sellerId?._id || order.sellerId || ''),
  });
  return QRCode.toDataURL(payload, { width: 220, margin: 1 });
}

function openPrintWindow(html, title) {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    throw new Error('Pop-up blocked. Please allow pop-ups to print.');
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.document.title = title;
  win.focus();
  setTimeout(() => {
    win.print();
  }, 300);
}

export async function printOrderInvoice(order) {
  const qrDataUrl = await generateOrderQrDataUrl(order);
  const logoUrl = `${window.location.origin}/bazardootlogo.svg`;
  const sellerAddr = order.sellerId?.sellerStoreAddress || {};
  const delAddr = order.deliveryAddress || {};

  const itemsRows = (order.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <strong>${escapeHtml(it.name)}</strong>
          ${it.variantName ? `<div class="muted">${escapeHtml(it.variantName)}</div>` : ''}
          ${it.sku ? `<div class="muted">SKU: ${escapeHtml(it.sku)}</div>` : ''}
        </td>
        <td class="num">${it.quantity}</td>
        <td class="num">₹${Number(it.sellingPrice || 0).toFixed(2)}</td>
        <td class="num">${it.offerDiscount > 0 ? `-₹${Number(it.offerDiscount).toFixed(2)}` : '—'}</td>
        <td class="num">
          ${it.gstRate || 0}% (₹${Number(it.gstAmount || 0).toFixed(2)})
          ${order.taxType === 'intra_state'
            ? `<div class="muted">CGST ${Number(it.cgstRate || 0)}%: ₹${Number(it.cgstAmount || 0).toFixed(2)}<br/>SGST ${Number(it.sgstRate || 0)}%: ₹${Number(it.sgstAmount || 0).toFixed(2)}</div>`
            : order.taxType === 'inter_state'
            ? `<div class="muted">IGST ${Number(it.igstRate ?? it.gstRate ?? 0)}%: ₹${Number(it.igstAmount ?? it.gstAmount ?? 0).toFixed(2)}</div>`
            : ''}
        </td>
        <td class="num"><strong>₹${Number(it.lineTotal || 0).toFixed(2)}</strong></td>
      </tr>
    `
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice - ${escapeHtml(order.orderNumber)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 24px; font-size: 12px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; }
    .title { font-size: 22px; font-weight: 800; margin: 0 0 4px 0; }
    .muted { color: #64748b; font-size: 11px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .box h4 { margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; color: #475569; letter-spacing: 0.5px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; }
    .num { text-align: right; white-space: nowrap; }
    .totals { width: 320px; margin-left: auto; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .grand { border-top: 2px solid #0f172a; padding-top: 8px; margin-top: 8px; font-size: 15px; font-weight: 800; }
    .qr-wrap { text-align: right; }
    .qr-wrap img { width: 84px; height: 84px; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <img src="${logoUrl}" alt="Bazardoot" style="height: 36px; width: auto; margin-bottom: 8px; display: block;" />
      <h1 class="title">TAX INVOICE</h1>
      <div><strong>Order / Invoice #:</strong> ${escapeHtml(order.orderNumber)}</div>
      <div><strong>Date:</strong> ${escapeHtml(new Date(order.createdAt).toLocaleString())}</div>
      <div><strong>Payment:</strong> ${escapeHtml(String(order.paymentMethod || '').toUpperCase())} (${escapeHtml(String(order.paymentStatus || '').toUpperCase())})</div>
      <div><strong>Tax Type:</strong> ${order.taxType === 'intra_state' ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}</div>
      ${delAddr.state ? `<div><strong>Place of Supply:</strong> ${escapeHtml(delAddr.state)}</div>` : ''}
    </div>
    <div class="qr-wrap">
      <img src="${qrDataUrl}" alt="Order QR" />
      <div class="muted">${escapeHtml(order.orderNumber)}</div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <h4>Sold By (Seller)</h4>
      <div><strong>${escapeHtml(sellerAddr.businessName || order.sellerName)}</strong></div>
      ${sellerAddr.gstNumber ? `<div>GSTIN: ${escapeHtml(sellerAddr.gstNumber)}</div>` : ''}
      <div>${escapeHtml([sellerAddr.addressLine1, sellerAddr.addressLine2, sellerAddr.city, sellerAddr.district, sellerAddr.state, sellerAddr.pincode].filter(Boolean).join(', '))}</div>
      ${sellerAddr.contactPhone ? `<div>Phone: ${escapeHtml(sellerAddr.contactPhone)}</div>` : ''}
    </div>
    <div class="box">
      <h4>Ship To / Bill To (Customer)</h4>
      <div><strong>${escapeHtml(delAddr.fullName || order.userId?.name || 'Customer')}</strong></div>
      <div>${escapeHtml([delAddr.addressLine1, delAddr.addressLine2, delAddr.landmark].filter(Boolean).join(', '))}</div>
      <div>${escapeHtml([delAddr.city, delAddr.district, delAddr.state].filter(Boolean).join(', '))} — <strong>${escapeHtml(delAddr.pincode)}</strong></div>
      ${delAddr.phone ? `<div>Phone: ${escapeHtml(delAddr.phone)}</div>` : ''}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Product</th>
        <th class="num">Qty</th>
        <th class="num">Unit Price</th>
        <th class="num">Offer</th>
        <th class="num">GST</th>
        <th class="num">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsRows}
    </tbody>
  </table>

  <div class="totals">
    <div class="row"><span>Items Subtotal</span><span>₹${Number(order.itemsSubtotal || 0).toFixed(2)}</span></div>
    ${order.offerDiscountTotal > 0 ? `<div class="row"><span>Offer Savings</span><span>-₹${Number(order.offerDiscountTotal).toFixed(2)}</span></div>` : ''}
    ${order.couponCode ? `<div class="row"><span>Coupon (${escapeHtml(order.couponCode)})</span><span>-₹${Number(order.couponDiscount || 0).toFixed(2)}</span></div>` : ''}
    <div class="row"><span>Shipping (${escapeHtml(order.shippingModeName || 'Standard')})</span><span>${order.customerShippingPayable === 0 ? 'FREE' : `₹${Number(order.customerShippingPayable || 0).toFixed(2)}`}</span></div>
    ${order.taxType === 'intra_state'
      ? `<div class="row muted"><span>CGST</span><span>₹${Number(order.cgstTotal || 0).toFixed(2)}</span></div>
    <div class="row muted"><span>SGST</span><span>₹${Number(order.sgstTotal || 0).toFixed(2)}</span></div>`
      : order.taxType === 'inter_state'
      ? `<div class="row muted"><span>IGST</span><span>₹${Number(order.igstTotal ?? order.gstTotal ?? 0).toFixed(2)}</span></div>`
      : `<div class="row muted"><span>GST Included/Applied</span><span>₹${Number(order.gstTotal || 0).toFixed(2)}</span></div>`}
    <div class="row muted"><span>Total Tax (GST)</span><span>₹${Number(order.gstTotal || 0).toFixed(2)}</span></div>
    <div class="row grand"><span>Grand Total</span><span>₹${Number(order.grandTotal || 0).toFixed(2)}</span></div>
  </div>
</body>
</html>`;

  openPrintWindow(html, `Invoice - ${order.orderNumber}`);
}

export async function printPackingLabel(order) {
  const qrDataUrl = await generateOrderQrDataUrl(order);
  const logoUrl = `${window.location.origin}/bazardootlogo.svg`;
  const sellerAddr = order.sellerId?.sellerStoreAddress || {};
  const delAddr = order.deliveryAddress || {};
  const isCodPending = order.paymentMethod === 'cod' && order.paymentStatus !== 'paid';
  const totalQty = (order.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Packing Label - ${escapeHtml(order.orderNumber)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 20px; }
    .label { width: 420px; border: 2px solid #0f172a; border-radius: 10px; overflow: hidden; }
    .top { background: #0f172a; color: #fff; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 16px; font-weight: 800; letter-spacing: 0.5px; }
    .badge { background: #0284c7; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 800; text-transform: uppercase; }
    .qr-row { display: flex; align-items: center; justify-content: space-between; padding: 14px; border-bottom: 2px dashed #94a3b8; gap: 12px; }
    .qr-row img { width: 130px; height: 130px; border: 1px solid #cbd5e1; border-radius: 6px; }
    .order-meta { flex: 1; font-size: 12px; }
    .order-num { font-family: monospace; font-size: 16px; font-weight: 800; margin-bottom: 6px; }
    .cod-box { margin-top: 8px; padding: 6px 8px; border: 2px solid #0f172a; font-weight: 800; font-size: 13px; text-align: center; background: #fef3c7; }
    .section { padding: 12px 14px; border-bottom: 1px solid #cbd5e1; font-size: 12px; line-height: 1.45; }
    .section:last-child { border-bottom: none; }
    .sec-title { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #475569; margin-bottom: 4px; letter-spacing: 0.6px; }
    .pin { font-size: 16px; font-weight: 800; letter-spacing: 1px; }
    @media print { body { margin: 8px; } }
  </style>
</head>
<body>
  <div class="label">
    <div class="top">
      <div style="display: flex; align-items: center; gap: 8px;">
        <img src="${logoUrl}" alt="Bazardoot" style="height: 22px; width: auto; background: #fff; padding: 2px 6px; border-radius: 4px;" />
        <span class="brand">BAZARDOOT</span>
      </div>
      <span class="badge">${order.isQuickOrder ? 'QUICK DELIVERY' : escapeHtml(order.shippingScope || 'STANDARD')}</span>
    </div>

    <div class="qr-row">
      <img src="${qrDataUrl}" alt="Tracking QR Code" />
      <div class="order-meta">
        <div class="order-num">${escapeHtml(order.orderNumber)}</div>
        <div><strong>Mode:</strong> ${escapeHtml(order.shippingModeName || 'Standard')}</div>
        <div><strong>Items:</strong> ${totalQty} unit(s)</div>
        <div><strong>Date:</strong> ${escapeHtml(new Date(order.createdAt).toLocaleDateString())}</div>
        <div class="cod-box">
          ${isCodPending ? `COD • COLLECT ₹${Number(order.grandTotal || 0).toFixed(2)}` : 'PREPAID • DO NOT COLLECT'}
        </div>
      </div>
    </div>

    <div class="section">
      <div class="sec-title">Deliver To (Customer)</div>
      <div><strong>${escapeHtml(delAddr.fullName || order.userId?.name || 'Customer')}</strong></div>
      <div>${escapeHtml([delAddr.addressLine1, delAddr.addressLine2, delAddr.landmark].filter(Boolean).join(', '))}</div>
      <div>${escapeHtml([delAddr.city, delAddr.district, delAddr.state].filter(Boolean).join(', '))}</div>
      <div class="pin">PIN: ${escapeHtml(delAddr.pincode)}</div>
      ${delAddr.phone ? `<div><strong>Phone:</strong> ${escapeHtml(delAddr.phone)}</div>` : ''}
    </div>

    <div class="section">
      <div class="sec-title">From (Seller)</div>
      <div><strong>${escapeHtml(sellerAddr.businessName || order.sellerName)}</strong></div>
      <div>${escapeHtml([sellerAddr.addressLine1, sellerAddr.city, sellerAddr.district, sellerAddr.state, sellerAddr.pincode].filter(Boolean).join(', '))}</div>
      ${sellerAddr.contactPhone ? `<div>Phone: ${escapeHtml(sellerAddr.contactPhone)}</div>` : ''}
    </div>
  </div>
</body>
</html>`;

  openPrintWindow(html, `Packing Label - ${order.orderNumber}`);
}
