import { Landmark } from 'lucide-react';
import { getBankMeta } from '../utils/indianBanks';

export default function BankLogo({ bankName, size = 'md' }) {
  const meta = getBankMeta(bankName);
  const sizeClasses =
    size === 'sm'
      ? 'w-8 h-8 text-[9px] rounded-lg'
      : size === 'lg'
      ? 'w-11 h-11 text-[11px] rounded-xl'
      : 'w-9 h-9 text-[10px] rounded-xl';

  return (
    <div
      title={bankName}
      className={`${sizeClasses} ${meta.bgClass} flex flex-col items-center justify-center font-extrabold tracking-tight shadow-xs shrink-0 select-none`}
    >
      <Landmark className="w-3 h-3 opacity-85 mb-0.5" />
      <span className="leading-none">{meta.shortCode}</span>
    </div>
  );
}
