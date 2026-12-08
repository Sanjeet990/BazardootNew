/**
 * Pluggable Cashfree Production Payment Gateway Module (PG API v2023-08-01)
 */
const CASHFREE_PROD_BASE = 'https://api.cashfree.com/pg';
const CASHFREE_API_VERSION = '2023-08-01';

function assertConfig(config) {
  const clientId = String(config?.clientId || '').trim();
  const clientSecret = String(config?.clientSecret || '').trim();
  if (!clientId || !clientSecret) {
    const err = new Error('Cashfree payment gateway is not configured with valid Production Client ID and Client Secret.');
    err.statusCode = 400;
    throw err;
  }
  return { clientId, clientSecret };
}

exports.initiatePayment = async ({ order, user, config, originUrl }) => {
  const { clientId, clientSecret } = assertConfig(config);

  const baseReturn =
    String(config?.returnUrl || '').trim() ||
    `${String(originUrl || 'http://localhost:3000').replace(/\/$/, '')}/#order-payment/${order._id}?cf_order_id={order_id}`;

  const payload = {
    order_id: order.orderNumber,
    order_amount: Math.round(Number(order.grandTotal) * 100) / 100,
    order_currency: 'INR',
    customer_details: {
      customer_id: String(user._id),
      customer_name: String(order.deliveryAddress?.fullName || user.name || 'Customer').slice(0, 100),
      customer_email: String(user.email || 'customer@bazardoot.com'),
      customer_phone: String(order.deliveryAddress?.phone || user.mobile || '9999999999').replace(/\D/g, '').slice(-10) || '9999999999',
    },
    order_meta: {
      return_url: baseReturn,
    },
  };

  const response = await fetch(`${CASHFREE_PROD_BASE}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-version': CASHFREE_API_VERSION,
      'x-client-id': clientId,
      'x-client-secret': clientSecret,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.payment_session_id) {
    const err = new Error(data?.message || 'Cashfree order creation failed. Please check Cashfree credentials.');
    err.statusCode = response.status >= 400 && response.status < 500 ? response.status : 502;
    throw err;
  }

  return {
    gatewayId: 'cashfree',
    status: 'pending',
    gatewayOrderId: data.order_id || order.orderNumber,
    paymentSessionId: data.payment_session_id,
    paymentUrl: data.payments?.url || '',
    raw: data,
  };
};

exports.verifyPayment = async ({ order, config }) => {
  const { clientId, clientSecret } = assertConfig(config);
  const gatewayOrderId = order.paymentGatewayOrderId || order.orderNumber;

  const response = await fetch(`${CASHFREE_PROD_BASE}/orders/${encodeURIComponent(gatewayOrderId)}`, {
    method: 'GET',
    headers: {
      'x-api-version': CASHFREE_API_VERSION,
      'x-client-id': clientId,
      'x-client-secret': clientSecret,
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data?.message || 'Failed to verify payment with Cashfree.');
    err.statusCode = 502;
    throw err;
  }

  const orderStatus = String(data.order_status || '').toUpperCase();
  const isPaid = orderStatus === 'PAID';
  const isFailed = ['EXPIRED', 'TERMINATED', 'TERMINATION_REQUESTED'].includes(orderStatus);

  return {
    verified: isPaid,
    paymentStatus: isPaid ? 'paid' : isFailed ? 'failed' : 'pending',
    raw: data,
  };
};
