const normalizeState = (value) => String(value || '').trim().toLowerCase();
const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const resolveTaxType = (sellerState, deliveryState) => {
  const seller = normalizeState(sellerState);
  const delivery = normalizeState(deliveryState);
  if (seller && delivery && seller === delivery) return 'intra_state';
  return 'inter_state';
};

const splitGst = (amount, rate, taxType) => {
  const total = round2(amount);
  const gstRate = Math.max(0, Number(rate || 0));
  if (total <= 0 || gstRate <= 0) {
    return { cgstRate: 0, cgstAmount: 0, sgstRate: 0, sgstAmount: 0, igstRate: 0, igstAmount: 0 };
  }
  if (taxType === 'intra_state') {
    const halfRate = round2(gstRate / 2);
    const cgstAmount = round2(total / 2);
    const sgstAmount = round2(total - cgstAmount);
    return { cgstRate: halfRate, cgstAmount, sgstRate: halfRate, sgstAmount, igstRate: 0, igstAmount: 0 };
  }
  return { cgstRate: 0, cgstAmount: 0, sgstRate: 0, sgstAmount: 0, igstRate: gstRate, igstAmount: total };
};

module.exports = {
  /**
   * Backfill GST breakup for orders:
   * - intra-state (seller state == delivery state): CGST + SGST
   * - inter-state: IGST
   * Also backfills per-item tax breakup fields.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const ordersCol = db.collection('orders');
    const cursor = ordersCol.find({}, {
      projection: {
        sellerState: 1,
        deliveryAddress: 1,
        gstTotal: 1,
        items: 1,
        taxType: 1,
        cgstTotal: 1,
        sgstTotal: 1,
        igstTotal: 1,
      },
    });

    while (await cursor.hasNext()) {
      const order = await cursor.next();
      const taxType = resolveTaxType(order.sellerState, order.deliveryAddress?.state);

      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;
      const items = Array.isArray(order.items) ? order.items : [];

      const updatedItems = items.map((item) => {
        const lineGst = round2(item.gstAmount);
        const split = splitGst(lineGst, item.gstRate, taxType);
        cgstTotal += split.cgstAmount;
        sgstTotal += split.sgstAmount;
        igstTotal += split.igstAmount;
        return {
          ...item,
          cgstRate: split.cgstRate,
          cgstAmount: split.cgstAmount,
          sgstRate: split.sgstRate,
          sgstAmount: split.sgstAmount,
          igstRate: split.igstRate,
          igstAmount: split.igstAmount,
        };
      });

      // Preserve existing gstTotal; if missing, derive from split totals.
      const gstTotal = round2(order.gstTotal != null ? order.gstTotal : (cgstTotal + sgstTotal + igstTotal));

      await ordersCol.updateOne(
        { _id: order._id },
        {
          $set: {
            taxType,
            gstTotal,
            cgstTotal: round2(cgstTotal),
            sgstTotal: round2(sgstTotal),
            igstTotal: round2(igstTotal),
            items: updatedItems,
          },
        }
      );
    }
  },

  /**
   * Remove backfilled GST breakup fields.
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    const ordersCol = db.collection('orders');

    await ordersCol.updateMany(
      {},
      {
        $unset: {
          taxType: '',
          cgstTotal: '',
          sgstTotal: '',
          igstTotal: '',
        },
      }
    );

    // Remove per-item breakup fields.
    const cursor = ordersCol.find({}, { projection: { items: 1 } });
    while (await cursor.hasNext()) {
      const order = await cursor.next();
      const items = Array.isArray(order.items) ? order.items : [];
      const cleaned = items.map((item) => {
        const next = { ...item };
        delete next.cgstRate;
        delete next.cgstAmount;
        delete next.sgstRate;
        delete next.sgstAmount;
        delete next.igstRate;
        delete next.igstAmount;
        return next;
      });
      await ordersCol.updateOne({ _id: order._id }, { $set: { items: cleaned } });
    }
  },
};
