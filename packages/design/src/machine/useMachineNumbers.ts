'use client';

import { useMemo } from 'react';
import { useLocale } from 'react-aria-components';
import { machineNumbers } from './shared';

export function useMachineNumbers() {
  const { locale } = useLocale();
  return useMemo(() => machineNumbers(locale), [locale]);
}
