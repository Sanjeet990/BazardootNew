import { useState } from 'react';
import { CreditCard } from 'lucide-react';

export function getPaymentLogoSrc(gatewayId, logoUrl) {
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  const path = logoUrl || `/api/payment-gateways/${encodeURIComponent(String(gatewayId || 'default').toLowerCase())}/logo`;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${base}${path}`;
}

export default function PaymentGatewayLogo({ gatewayId, logoUrl, name, size = 'md', className = '' }) {
  const [errored, setErrored] = useState(false);

  const sizeMap = {
    xs: 'w-4 h-4 rounded',
    sm: 'w-6 h-6 rounded-md',
    md: 'w-9 h-9 rounded-lg',
    lg: 'w-11 h-11 rounded-xl',
  };
  const cls = sizeMap[size] || sizeMap.md;

  if (!gatewayId || errored) {
    return (
      <span
        className={`${cls} inline-flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0 ${className}`}
      >
        <CreditCard className={size === 'xs' ? 'w-3 h-3' : 'w-4 h-4'} />
      </span>
    );
  }

  return (
    <img
      src={getPaymentLogoSrc(gatewayId, logoUrl)}
      alt={name || gatewayId}
      onError={() => setErrored(true)}
      className={`${cls} object-contain shrink-0 ${size === 'xs' ? '' : 'bg-white dark:bg-slate-800 p-0.5 shadow-xs'} ${className}`}
    />
  );
}
