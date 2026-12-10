/**
 * Pluggable Cashfree Payment Gateway Module (PG API v2023-08-01)
 * Supports both Production and Sandbox environments.
 */
const CASHFREE_PROD_BASE = 'https://api.cashfree.com/pg';
const CASHFREE_SANDBOX_BASE = 'https://sandbox.cashfree.com/pg';
const CASHFREE_API_VERSION = '2023-08-01';

function getCashfreeEnv(config) {
  const configured = String(config?.environment || '').trim().toLowerCase();
  const clientId = String(config?.clientId || '').trim();
  const clientSecret = String(config?.clientSecret || '').trim();

  if (configured === 'sandbox') return 'sandbox';
  // Auto-fallback to sandbox if Sandbox credentials are provided before Environment Mode was saved
  if (!configured && (clientId.startsWith('TEST') || clientSecret.startsWith('cfsk_ma_test_'))) {
    return 'sandbox';
  }
  return 'production';
}

function getCashfreeBaseUrl(env) {
  return env === 'sandbox' ? CASHFREE_SANDBOX_BASE : CASHFREE_PROD_BASE;
}

function assertConfig(config, env) {
  const clientId = String(config?.clientId || '').trim();
  const clientSecret = String(config?.clientSecret || '').trim();
  if (!clientId || !clientSecret) {
    const label = env === 'sandbox' ? 'Sandbox' : 'Production';
    const err = new Error(`Cashfree payment gateway is not configured with valid ${label} Client ID and Client Secret.`);
    err.statusCode = 400;
    throw err;
  }
  if (env === 'sandbox' && clientSecret.startsWith('cfsk_ma_prod_')) {
    const err = new Error('Cashfree is set to Sandbox mode, but a Production Client Secret (cfsk_ma_prod_...) is configured. Please enter Sandbox credentials or switch to Production.');
    err.statusCode = 400;
    throw err;
  }
  if (env === 'production' && (clientId.startsWith('TEST') || clientSecret.startsWith('cfsk_ma_test_'))) {
    const err = new Error('Cashfree is set to Production mode, but Sandbox credentials (TEST... / cfsk_ma_test_...) are configured. Please switch Environment Mode to Sandbox and save.');
    err.statusCode = 400;
    throw err;
  }
  return { clientId, clientSecret };
}

exports.initiatePayment = async ({ order, user, config, originUrl, gatewayOrderId, returnUrl }) => {
  const env = getCashfreeEnv(config);
  const baseUrl = getCashfreeBaseUrl(env);
  const { clientId, clientSecret } = assertConfig(config, env);

  let rawReturn = String(returnUrl || config?.returnUrl || '').trim();
  if (rawReturn) {
    rawReturn = rawReturn
      .replace(/\{orderId\}/g, String(order._id))
      .replace(/\{id\}/g, String(order._id));
    if (!rawReturn.includes('order-payment') && !rawReturn.includes('{order_id}')) {
      rawReturn = `${rawReturn.replace(/\/$/, '')}/#order-payment/${order._id}?cf_order_id={order_id}`;
    }
  } else {
    const defaultOrigin = env === 'sandbox' ? 'http://localhost:3000' : 'https://localhost:3000';
    rawReturn = `${String(originUrl || defaultOrigin).replace(/\/$/, '')}/#order-payment/${order._id}?cf_order_id={order_id}`;
  }

  // Cashfree Production PG strictly requires https:// for order_meta.return_url
  const baseReturn = env === 'production' ? rawReturn.replace(/^http:\/\//i, 'https://') : rawReturn;

  const cfOrderId = String(gatewayOrderId || order.orderNumber).trim();

  const payload = {
    order_id: cfOrderId,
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

  const response = await fetch(`${baseUrl}/orders`, {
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
    const msg =
      response.status === 401
        ? `Cashfree ${env} authentication failed (${data?.message || 'Unauthorized'}). Verify your ${env === 'sandbox' ? 'Sandbox' : 'Production'} App ID & Secret Key and ensure the backend server was restarted if updated.`
        : data?.message || 'Cashfree order creation failed. Please check Cashfree credentials.';
    const err = new Error(msg);
    err.statusCode = response.status >= 400 && response.status < 500 ? response.status : 502;
    throw err;
  }

  return {
    gatewayId: 'cashfree',
    status: 'pending',
    mode: env,
    gatewayOrderId: data.order_id || order.orderNumber,
    paymentSessionId: data.payment_session_id,
    paymentUrl: data.payments?.url || '',
    raw: data,
  };
};

exports.verifyPayment = async ({ order, config }) => {
  const env = getCashfreeEnv(config);
  const baseUrl = getCashfreeBaseUrl(env);
  const { clientId, clientSecret } = assertConfig(config, env);
  const gatewayOrderId = order.paymentGatewayOrderId || order.orderNumber;

  const response = await fetch(`${baseUrl}/orders/${encodeURIComponent(gatewayOrderId)}`, {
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
  let isPaid = orderStatus === 'PAID';
  let isFailed = ['EXPIRED', 'TERMINATED', 'TERMINATION_REQUESTED'].includes(orderStatus);
  let failureReason = '';

  if (!isPaid && !isFailed) {
    try {
      const payRes = await fetch(`${baseUrl}/orders/${encodeURIComponent(gatewayOrderId)}/payments`, {
        method: 'GET',
        headers: {
          'x-api-version': CASHFREE_API_VERSION,
          'x-client-id': clientId,
          'x-client-secret': clientSecret,
        },
      });
      const payments = await payRes.json().catch(() => []);
      if (payRes.ok && Array.isArray(payments) && payments.length > 0) {
        const successPay = payments.find((p) => String(p.payment_status || '').toUpperCase() === 'SUCCESS');
        if (successPay) {
          isPaid = true;
        } else {
          const failedPay = payments.find((p) =>
            ['FAILED', 'CANCELLED', 'USER_DROPPED', 'VOID', 'NOT_ATTEMPTED'].includes(
              String(p.payment_status || '').toUpperCase()
            )
          );
          if (failedPay) {
            isFailed = true;
            failureReason =
              failedPay.error_details?.error_description ||
              failedPay.payment_message ||
              `Payment ${failedPay.payment_status}`;
          }
        }
      }
    } catch {
      // Fallback to order-level status if payments endpoint fails
    }
  }

  return {
    verified: isPaid,
    paymentStatus: isPaid ? 'paid' : isFailed ? 'failed' : 'pending',
    failureReason,
    raw: data,
  };
};
