/**
 * Marks a control with how a proposed value is shown, and returns the same
 * function. Only the build uses this: see `static-components` in
 * `scripts/build.mjs`. Every argument has to be a name or a plain string.
 * Webpack keeps a call that is given an object literal, even one marked
 * `@__PURE__`, and with it everything the control imports.
 */
export function withGhostValue<T extends object, K extends 'text' | 'position'>(component: T, ghostValue: K) {
  return Object.assign(component, { ghostValue });
}
