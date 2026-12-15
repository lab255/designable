import { useLocale } from 'react-aria-components';
import type { ReactNode } from 'react';

export type BillingPeriod = 'monthly' | 'yearly';

/** What a plan costs in each billing period, in whole units of the currency. */
export interface PeriodPrice { monthly: number; yearly: number }

const isPeriodPrice = (price: unknown): price is PeriodPrice =>
  typeof price === 'object' && price !== null && 'monthly' in price && 'yearly' in price;

/** Writes a price for the reader's locale. Anything already written, such as "Custom", is left as it is. */
export function usePrice(currency: string) {
  const { locale } = useLocale();
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 });
  return <T extends ReactNode>(price: T | PeriodPrice, period: BillingPeriod): T | string => isPeriodPrice(price) ? money.format(price[period]) : price;
}
