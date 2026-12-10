/**
 * Pluggable Cash on Delivery (COD) Gateway Module
 */
exports.initiatePayment = async ({ order, config }) => {
  const minAmt = Number(config?.minOrderAmount || 0);
  const maxAmt = Number(config?.maxOrderAmount || 0);
  const grandTotal = Number(order?.grandTotal || 0);

  if (minAmt > 0 && grandTotal < minAmt) {
    const err = new Error(`Cash on Delivery is only available for orders of ₹${minAmt} or more.`);
    err.statusCode = 400;
    throw err;
  }
  if (maxAmt > 0 && grandTotal > maxAmt) {
    const err = new Error(`Cash on Delivery is only available for orders up to ₹${maxAmt}.`);
    err.statusCode = 400;
    throw err;
  }

  return {
    gatewayId: 'cod',
    status: 'pending',
    gatewayOrderId: order.orderNumber,
    paymentSessionId: '',
    paymentUrl: '',
    raw: { mode: 'cod' },
  };
};

exports.verifyPayment = async ({ order }) => {
  return {
    verified: true,
    paymentStatus: order.paymentStatus || 'pending',
    raw: { mode: 'cod' },
  };
};
