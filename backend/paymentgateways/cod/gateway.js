/**
 * Pluggable Cash on Delivery (COD) Gateway Module
 */
exports.initiatePayment = async ({ order, config }) => {
  const maxAmt = Number(config?.maxOrderAmount || 0);
  if (maxAmt > 0 && Number(order.grandTotal) > maxAmt) {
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
