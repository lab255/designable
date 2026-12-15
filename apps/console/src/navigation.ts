export function go(path: string, replace = false) {
  const url = new URL(location.href);
  url.pathname = path;
  if (path !== location.pathname) url.searchParams.delete('q');
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  dispatchEvent(new PopStateEvent('popstate'));
}

export function focusTitle() {
  window.scrollTo(0, 0);
  document.querySelector('main')?.scrollTo(0, 0);
  document.querySelector('h1')?.focus({ preventScroll: true });
}

