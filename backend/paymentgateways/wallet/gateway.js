/**
 * Pluggable Bazardoot Wallet Payment Gateway Module
 */
exports.initiatePayment = async ({ order, user }) => {
  const balance = Number(user?.walletBalance || 0);
  const amount = Number(order?.grandTotal || 0);
  if (balance < amount) {
    const err = new Error('Insufficient wallet balance. Please add balance to continue.');
    err.statusCode = 400;
    throw err;
  }

  return {
    gatewayId: 'wallet',
    status: 'paid',
    gatewayOrderId: order.orderNumber,
    paymentSessionId: '',
    paymentUrl: '',
    raw: {
      paidViaWallet: true,
      amount,
    },
  };
};

exports.verifyPayment = async ({ order }) => {
  const isPaid = order.paymentStatus === 'paid';
  return {
    verified: isPaid,
    paymentStatus: isPaid ? 'paid' : order.paymentStatus || 'pending',
    raw: order.paymentDetails || {},
  };
};
