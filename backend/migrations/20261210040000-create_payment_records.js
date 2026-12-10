/**
 * Creates the `paymentrecords` collection (Admin → Payments → Records passbook)
 * and backfills existing order payments, wallet top-ups / refunds and paid
 * payment entries so the ledger is complete from day one.
 */
module.exports = {
  async up(db) {
    const cols = await db.listCollections({ name: 'paymentrecords' }).toArray();
    if (cols.length === 0) {
      await db.createCollection('paymentrecords');
    }
    const col = db.collection('paymentrecords');

    // Sparse unique index => idempotent auto posting; manual entries omit it.
    await col
      .createIndex(
        { dedupeKey: 1 },
        {
          unique: true,
          sparse: true,
          name: 'dedupeKey_1',
        }
      )
      .catch(() => {});
    await col.createIndex({ entryDate: -1, createdAt: -1 });
    await col.createIndex({ direction: 1, entryDate: -1 });
    await col.createIndex({ settlement: 1, entryDate: -1 });
    await col.createIndex({ purpose: 1, entryDate: -1 });
    await col.createIndex({ orderId: 1 });
    await col.createIndex({ userId: 1 });

    const users = await db.collection('users').find({}, { projection: { name: 1, email: 1, mobile: 1 } }).toArray();
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const ops = [];

    /* Orders: payment captured => credit (wallet orders are internal). */
    const orders = await db
      .collection('orders')
      .find(
        { paymentStatus: { $in: ['paid', 'refunded'] }, grandTotal: { $gt: 0 } },
        {
          projection: {
            orderNumber: 1,
            userId: 1,
            grandTotal: 1,
            paymentMethod: 1,
            paymentStatus: 1,
            deliveryAddress: 1,
            createdAt: 1,
            updatedAt: 1,
            deliveredAt: 1,
          },
        }
      )
      .toArray();
    const orderById = new Map(orders.map((order) => [String(order._id), order]));

    for (const order of orders) {
      const user = userMap.get(String(order.userId)) || {};
      ops.push({
        updateOne: {
          filter: { dedupeKey: `order-payment:${order._id}` },
          update: {
            $setOnInsert: {
              entryDate: order.deliveredAt || order.updatedAt || order.createdAt || new Date(),
              direction: 'credit',
              settlement: order.paymentMethod === 'wallet' ? 'wallet' : 'external',
              channel: order.paymentMethod === 'cod' ? 'cash' : order.paymentMethod || '',
              purpose: 'order_payment',
              source: 'order',
              amount: Math.round(Number(order.grandTotal || 0) * 100) / 100,
              referenceType: 'Order',
              referenceId: order._id,
              orderId: order._id,
              orderNumber: order.orderNumber || '',
              userId: order.userId || null,
              userName: order.deliveryAddress?.fullName || user.name || '',
              userEmail: user.email || '',
              userMobile: order.deliveryAddress?.phone || user.mobile || '',
              description: `Order payment received for ${order.orderNumber || order._id}`,
              dedupeKey: `order-payment:${order._id}`,
              createdAt: order.createdAt || new Date(),
              updatedAt: new Date(),
            },
          },
          upsert: true,
        },
      });
    }

    /* Wallet transactions: top-ups are external credits, refunds internal debits. */
    const walletTxns = await db
      .collection('wallettransactions')
      .find(
        { status: 'completed', purpose: { $in: ['topup', 'order_refund', 'admin_adjustment'] } },
        {
          projection: {
            userId: 1,
            type: 1,
            amount: 1,
            purpose: 1,
            paymentMethod: 1,
            orderId: 1,
            note: 1,
            createdAt: 1,
          },
        }
      )
      .toArray();

    for (const tx of walletTxns) {
      const user = userMap.get(String(tx.userId)) || {};
      const linkedOrder = tx.orderId ? orderById.get(String(tx.orderId)) : null;
      const isTopup = tx.purpose === 'topup';
      const dedupeKey =
        tx.purpose === 'order_refund' && tx.orderId
          ? `order-refund:${tx.orderId}`
          : `wallet-${tx.purpose}:${tx._id}`;
      ops.push({
        updateOne: {
          filter: { dedupeKey },
          update: {
            $setOnInsert: {
              entryDate: tx.createdAt || new Date(),
              direction: isTopup ? 'credit' : tx.type === 'debit' ? 'credit' : 'debit',
              settlement: isTopup ? 'external' : 'wallet',
              channel: isTopup ? tx.paymentMethod || '' : 'wallet',
              purpose: isTopup ? 'wallet_topup' : tx.purpose === 'order_refund' ? 'refund' : 'adjustment',
              source: 'wallet',
              amount: Math.round(Number(tx.amount || 0) * 100) / 100,
              referenceType: 'WalletTransaction',
              referenceId: tx._id,
              orderId: tx.orderId || null,
              orderNumber: linkedOrder?.orderNumber || '',
              userName: linkedOrder?.deliveryAddress?.fullName || user.name || '',
              userEmail: user.email || '',
              userMobile: linkedOrder?.deliveryAddress?.phone || user.mobile || '',
              userId: tx.userId || null,
              description:
                tx.note ||
                (isTopup
                  ? `Wallet top-up via ${String(tx.paymentMethod || '').toUpperCase()}`
                  : 'Wallet adjustment'),
              dedupeKey,
              createdAt: tx.createdAt || new Date(),
              updatedAt: new Date(),
            },
          },
          upsert: true,
        },
      });
    }

    /* Paid payment entries => actual cash paid out (debit) or received (credit). */
    const entries = await db
      .collection('paymententries')
      .find(
        { status: 'paid' },
        {
          projection: {
            direction: 1,
            amount: 1,
            orderId: 1,
            orderNumber: 1,
            userId: 1,
            userName: 1,
            userEmail: 1,
            userMobile: 1,
            paymentMethod: 1,
            note: 1,
            paidAt: 1,
            createdAt: 1,
          },
        }
      )
      .toArray();

    for (const entry of entries) {
      ops.push({
        updateOne: {
          filter: { dedupeKey: `payment-entry:${entry._id}` },
          update: {
            $setOnInsert: {
              entryDate: entry.paidAt || entry.createdAt || new Date(),
              direction: entry.direction === 'to_pay' ? 'debit' : 'credit',
              settlement: 'external',
              channel: entry.paymentMethod || 'bank',
              purpose: 'refund',
              source: 'order',
              amount: Math.round(Number(entry.amount || 0) * 100) / 100,
              referenceType: 'PaymentEntry',
              referenceId: entry._id,
              orderId: entry.orderId || null,
              orderNumber: entry.orderNumber || '',
              userId: entry.userId || null,
              userName: entry.userName || '',
              userEmail: entry.userEmail || '',
              userMobile: entry.userMobile || '',
              description:
                entry.direction === 'to_pay'
                  ? `Refund paid out${entry.orderNumber ? ` for ${entry.orderNumber}` : ''}`
                  : `Payment received${entry.orderNumber ? ` for ${entry.orderNumber}` : ''}`,
              note: entry.note || '',
              dedupeKey: `payment-entry:${entry._id}`,
              createdAt: entry.createdAt || new Date(),
              updatedAt: new Date(),
            },
          },
          upsert: true,
        },
      });
    }

    if (ops.length > 0) {
      await col.bulkWrite(ops, { ordered: false });
    }
  },

  async down(db) {
    await db.collection('paymentrecords').drop().catch(() => {});
  },
};
