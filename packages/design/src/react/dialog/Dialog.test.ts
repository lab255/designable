import { expectTypeOf, test } from 'vitest';
import type { DialogAction } from './Dialog';

test('a concise dialog action can return the ID from a toast queue', () => {
  const toasts = { add: () => 'notice-id' };
  const action = { role: 'default', label: 'Save', onPress: () => toasts.add() } satisfies DialogAction;
  expectTypeOf(action.onPress).returns.toEqualTypeOf<string>();
});
