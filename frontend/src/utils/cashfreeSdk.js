/**
 * Loads the Cashfree JS SDK v3 script once and returns window.Cashfree.
 */
export function loadCashfreeSdk() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Cashfree SDK requires a browser environment'));
      return;
    }
    if (window.Cashfree) {
      resolve(window.Cashfree);
      return;
    }
    const existing = document.getElementById('bd-cashfree-sdk');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Cashfree));
      existing.addEventListener('error', () => reject(new Error('Failed to load Cashfree SDK')));
      return;
    }
    const script = document.createElement('script');
    script.id = 'bd-cashfree-sdk';
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve(window.Cashfree);
    script.onerror = () => reject(new Error('Failed to load Cashfree SDK'));
    document.body.appendChild(script);
  });
}

export async function launchCashfreeCheckout({ orderId, paymentSessionId, mode }) {
  const Cashfree = await loadCashfreeSdk();
  const cfMode = mode === 'sandbox' ? 'sandbox' : 'production';
  const cashfree = Cashfree({ mode: cfMode });
  const isLocalHttp = typeof window !== 'undefined' && window.location.protocol === 'http:';
  const useModal = isLocalHttp && cfMode !== 'sandbox';

  const result = await cashfree.checkout({
    paymentSessionId,
    redirectTarget: useModal ? '_modal' : '_self',
  });

  if (useModal) {
    const failedSuffix = result?.error ? '?payment_failed=1' : '';
    window.location.hash = `#order-payment/${orderId}${failedSuffix}`;
  }
  return result;
}
