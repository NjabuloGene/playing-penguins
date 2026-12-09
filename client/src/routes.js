// Simple hash routing: the address bar shows e.g. /#/fees, so the browser
// back button works and every page can be linked to or bookmarked.
export const ROUTES = [
  'home', 'apply', 'login', 'portal',
  'times', 'fees', 'stationery', 'policies', 'contact'
];

export function parseHash(hash = window.location.hash) {
  const route = hash.replace(/^#\/?/, '').split('?')[0];
  return ROUTES.includes(route) ? route : 'home';
}

export const hrefFor = (route) => (route === 'home' ? '#/' : `#/${route}`);

export function goTo(route) {
  window.location.hash = hrefFor(route).slice(1);
}
