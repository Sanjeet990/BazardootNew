const mongoose = require('mongoose');
const PaymentRecord = require('../models/PaymentRecord');
const { buildXlsxBuffer, buildPdfBuffer } = require('../utils/exportBuilder');

const round2 = (value) => Math.round(Number(value || 0) * 100) / 100;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBoundary(value, endOfDay = false) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Translates query string filters into a Mongo match object shared by the
 * list, summary and export endpoints so every view sees exactly the same data.
 */
function buildFilter(query = {}) {
  const search = String(query.search || '').trim();
  const direction = String(query.direction || 'all').trim().toLowerCase();
  const settlement = String(query.settlement || 'all').trim().toLowerCase();
  const purpose = String(query.purpose || 'all').trim().toLowerCase();

  const filter = {};

  if (['credit', 'debit'].includes(direction)) filter.direction = direction;
  if (['external', 'wallet'].includes(settlement)) filter.settlement = settlement;
  if (purpose && purpose !== 'all') filter.purpose = purpose;

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { orderNumber: rx },
      { userName: rx },
      { userEmail: rx },
      { userMobile: rx },
      { description: rx },
      { note: rx },
      { channel: rx },
      { purpose: rx },
      { referenceType: rx },
    ];
  }

  const from = parseBoundary(query.dateFrom, false);
  const to = parseBoundary(query.dateTo, true);
  if (from || to) {
    filter.entryDate = {};
    if (from) filter.entryDate.$gte = from;
    if (to) filter.entryDate.$lte = to;
  }

  return { filter, from, to };
}

async function computeSummary(filter, from) {
  const [grouped, openingAgg] = await Promise.all([
    PaymentRecord.aggregate([
      { $match: filter },
      {
        $group: {
          _id: { direction: '$direction', settlement: '$settlement' },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    from
      ? PaymentRecord.aggregate([
          {
            $match: {
              entryDate: { $lt: from },
              settlement: 'external',
            },
          },
          { $group: { _id: '$direction', total: { $sum: '$amount' } } },
        ])
      : Promise.resolve([]),
  ]);

  const summary = {
    creditTotal: 0,
    creditCount: 0,
    debitTotal: 0,
    debitCount: 0,
    externalCreditTotal: 0,
    externalDebitTotal: 0,
    walletCreditTotal: 0,
    walletDebitTotal: 0,
    count: 0,
    netTotal: 0,
    cashNet: 0,
    openingCash: 0,
    closingCash: 0,
  };

  for (const row of grouped) {
    const total = round2(row.total);
    if (row._id.direction === 'credit') {
      summary.creditTotal = round2(summary.creditTotal + total);
      summary.creditCount += row.count;
      if (row._id.settlement === 'wallet') summary.walletCreditTotal = round2(summary.walletCreditTotal + total);
      else summary.externalCreditTotal = round2(summary.externalCreditTotal + total);
    } else {
      summary.debitTotal = round2(summary.debitTotal + total);
      summary.debitCount += row.count;
      if (row._id.settlement === 'wallet') summary.walletDebitTotal = round2(summary.walletDebitTotal + total);
      else summary.externalDebitTotal = round2(summary.externalDebitTotal + total);
    }
    summary.count += row.count;
  }

  for (const row of openingAgg) {
    if (row._id === 'credit') summary.openingCash = round2(summary.openingCash + row.total);
    else summary.openingCash = round2(summary.openingCash - row.total);
  }

  summary.netTotal = round2(summary.creditTotal - summary.debitTotal);
  summary.cashNet = round2(summary.externalCreditTotal - summary.externalDebitTotal);
  summary.closingCash = round2(summary.openingCash + summary.cashNet);

  return summary;
}

/**
 * GET /api/payment-records
 * Super Admin / Admin passbook view with server-side search, filters,
 * daily / monthly / financial-year / custom date ranges and pagination.
 */
exports.getPaymentRecords = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));
    const { filter, from } = buildFilter(req.query);

    const [items, total, summary] = await Promise.all([
      PaymentRecord.find(filter)
        .sort({ entryDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PaymentRecord.countDocuments(filter),
      computeSummary(filter, from),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      summary,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getPaymentRecords Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load payment records.' });
  }
};

/**
 * GET /api/payment-records/:id
 */
exports.getPaymentRecordById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid payment record ID.' });
    }
    const record = await PaymentRecord.findById(id).lean();
    if (!record) {
      return res.status(404).json({ status: 'error', message: 'Payment record not found.' });
    }
    return res.status(200).json({ status: 'success', data: record });
  } catch (error) {
    console.error('getPaymentRecordById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load payment record.' });
  }
};

function validatePayload(body = {}) {
  const direction = String(body.direction || '').trim().toLowerCase();
  const settlement = String(body.settlement || 'external').trim().toLowerCase();
  const purpose = String(body.purpose || 'manual').trim().toLowerCase();
  const amount = round2(body.amount);

  if (!['credit', 'debit'].includes(direction)) {
    return { error: 'Direction must be either credit (Cr) or debit (Dr).' };
  }
  if (!['external', 'wallet'].includes(settlement)) {
    return { error: 'Settlement must be either external or wallet.' };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Enter a valid amount greater than zero.' };
  }
  if (amount > 100000000) {
    return { error: 'Amount is too large.' };
  }

  let entryDate = new Date();
  if (body.entryDate) {
    const parsed = new Date(body.entryDate);
    if (Number.isNaN(parsed.getTime())) {
      return { error: 'Enter a valid entry date.' };
    }
    entryDate = parsed;
  }

  return {
    data: {
      entryDate,
      direction,
      settlement,
      channel: String(body.channel || '').trim().toLowerCase(),
      purpose: purpose || 'manual',
      amount,
      orderNumber: String(body.orderNumber || '').trim(),
      userName: String(body.userName || '').trim(),
      userEmail: String(body.userEmail || '').trim().toLowerCase(),
      userMobile: String(body.userMobile || '').trim(),
      description: String(body.description || '').trim(),
      note: String(body.note || '').trim(),
    },
  };
}

/**
 * POST /api/payment-records
 * Manual passbook entry (Cr / Dr).
 */
exports.createPaymentRecord = async (req, res) => {
  try {
    const { data, error } = validatePayload(req.body);
    if (error) return res.status(400).json({ status: 'error', message: error });

    const record = await PaymentRecord.create({
      ...data,
      source: 'manual',
      referenceType: 'manual',
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Payment record added to the passbook.',
      data: record,
    });
  } catch (error) {
    console.error('createPaymentRecord Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to add payment record.' });
  }
};

/**
 * PUT /api/payment-records/:id
 */
exports.updatePaymentRecord = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid payment record ID.' });
    }

    const { data, error } = validatePayload(req.body);
    if (error) return res.status(400).json({ status: 'error', message: error });

    const record = await PaymentRecord.findByIdAndUpdate(
      id,
      { ...data, updatedBy: req.user._id },
      { new: true, runValidators: true }
    );
    if (!record) {
      return res.status(404).json({ status: 'error', message: 'Payment record not found.' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Payment record updated.',
      data: record,
    });
  } catch (error) {
    console.error('updatePaymentRecord Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update payment record.' });
  }
};

/**
 * DELETE /api/payment-records/:id
 */
exports.deletePaymentRecord = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid payment record ID.' });
    }
    const deleted = await PaymentRecord.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ status: 'error', message: 'Payment record not found.' });
    }
    return res.status(200).json({ status: 'success', message: 'Payment record deleted.' });
  } catch (error) {
    console.error('deletePaymentRecord Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete payment record.' });
  }
};

const PURPOSE_LABELS = {
  order_payment: 'Order Payment',
  wallet_topup: 'Wallet Top-up',
  refund: 'Refund',
  payout: 'Payout',
  manual: 'Manual Entry',
  adjustment: 'Adjustment',
  expense: 'Expense',
  vendor_payout: 'Vendor Payout',
  commission: 'Commission',
  other: 'Other',
};

function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toExportRows(records) {
  return records.map((record) => [
    formatDate(record.entryDate),
    record.direction === 'credit' ? 'Cr' : 'Dr',
    round2(record.amount),
    record.settlement === 'wallet' ? 'Wallet (internal)' : 'External',
    record.channel || '-',
    PURPOSE_LABELS[record.purpose] || record.purpose,
    record.orderNumber || '-',
    [record.userName, record.userMobile].filter(Boolean).join(' / ') || '-',
    record.description || record.note || '-',
  ]);
}

const EXPORT_HEADERS = [
  'Date',
  'Dr/Cr',
  'Amount (INR)',
  'Settlement',
  'Channel',
  'Purpose',
  'Order No',
  'Customer',
  'Description',
];

/**
 * GET /api/payment-records/export?format=xlsx|pdf
 * Exports every record that matches the active filters (not just the page).
 */
exports.exportPaymentRecords = async (req, res) => {
  try {
    const format = String(req.query.format || 'xlsx').trim().toLowerCase();
    const { filter, from, to } = buildFilter(req.query);

    const records = await PaymentRecord.find(filter)
      .sort({ entryDate: -1, createdAt: -1 })
      .limit(10000)
      .lean();

    const summary = await computeSummary(filter, from);
    const rangeLabel =
      from || to
        ? `${from ? from.toLocaleDateString('en-IN') : 'Beginning'} to ${
            to ? to.toLocaleDateString('en-IN') : 'Today'
          }`
        : 'All time';
    const subtitle =
      `${rangeLabel}  |  Cr: Rs.${summary.creditTotal.toFixed(2)}  ` +
      `Dr: Rs.${summary.debitTotal.toFixed(2)}  Net: Rs.${summary.netTotal.toFixed(2)}  ` +
      `Cash position: Rs.${summary.closingCash.toFixed(2)}`;
    const stamp = new Date().toISOString().slice(0, 10);

    if (format === 'pdf') {
      const rows = toExportRows(records);
      const buffer = buildPdfBuffer({
        title: 'Bazardoot Payment Records (Passbook)',
        subtitle,
        columns: [
          { label: 'Date', width: 92 },
          { label: 'Cr/Dr', width: 34 },
          { label: 'Amount (INR)', width: 78, align: 'right' },
          { label: 'Settlement', width: 72 },
          { label: 'Channel', width: 62 },
          { label: 'Purpose', width: 82 },
          { label: 'Order No', width: 82 },
          { label: 'Customer', width: 108 },
          { label: 'Description', width: 176 },
        ],
        rows,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="payment-records-${stamp}.pdf"`);
      return res.send(buffer);
    }

    const rows = [EXPORT_HEADERS, ...toExportRows(records)];
    rows.push([]);
    rows.push(['Summary', '', '', '', '', '', '', '', '']);
    rows.push(['Total Credit (Cr)', '', summary.creditTotal]);
    rows.push(['Total Debit (Dr)', '', summary.debitTotal]);
    rows.push(['Wallet (internal) Credit', '', summary.walletCreditTotal]);
    rows.push(['Wallet (internal) Debit', '', summary.walletDebitTotal]);
    rows.push(['Net movement', '', summary.netTotal]);
    rows.push(['Opening cash position', '', summary.openingCash]);
    rows.push(['Closing cash position', '', summary.closingCash]);

    const buffer = buildXlsxBuffer('Payment Records', rows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="payment-records-${stamp}.xlsx"`);
    return res.send(buffer);
  } catch (error) {
    console.error('exportPaymentRecords Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to export payment records.' });
  }
};
