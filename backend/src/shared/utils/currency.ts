export const SUPPORTED_CURRENCIES = ['PKR', 'AED'] as const;
export type Currency = typeof SUPPORTED_CURRENCIES[number];

export const DEFAULT_CURRENCY: Currency = 'PKR';

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  PKR: '₨',
  AED: 'د.إ',
};

export const formatCurrency = (amount: number, currency: Currency = DEFAULT_CURRENCY): string => {
  const symbol = CURRENCY_SYMBOLS[currency];
  return `${symbol} ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const convertCurrency = (
  amount: number,
  from: Currency,
  to: Currency,
  exchangeRates: Record<string, number>
): number => {
  if (from === to) return amount;
  
  // Convert to base currency (PKR) first, then to target
  const baseAmount = from === 'PKR' ? amount : amount * (exchangeRates[`${from}_PKR`] || 1);
  const convertedAmount = to === 'PKR' ? baseAmount : baseAmount / (exchangeRates[`${to}_PKR`] || 1);
  
  return convertedAmount;
};


