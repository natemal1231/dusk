// Google sign-in with the OAuth 2.0 redirect flow for browser apps.
// Redirect (not popup) so it also works from an iPhone home-screen app.
import { store } from './store.js';

const SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';

export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');

export function signIn({ silent = false } = {}) {
  const { clientId } = store.settings;
  if (!clientId) return false;
  const back = location.hash && !location.hash.includes('access_token') ? location.hash : '#/subs';
  const p = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri(), response_type: 'token',
    scope: SCOPE, include_granted_scopes: 'true', state: back,
  });
  if (silent) p.set('prompt', 'none');
  sessionStorage.setItem('dusk.authTry', silent ? 'silent' : 'full');
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p);
  return true;
}

// Reads the token Google puts in the URL fragment after sign-in.
export function handleRedirect() {
  const h = location.hash;
  if (!/[#&](access_token|error)=/.test(h)) return null;
  const p = new URLSearchParams(h.replace(/^#\/?/, ''));
  const back = p.get('state') || '#/subs';
  const err = p.get('error');
  if (p.get('access_token')) {
    store.token = { value: p.get('access_token'), exp: Date.now() + (Number(p.get('expires_in') || 3600) - 90) * 1000 };
  }
  history.replaceState(null, '', location.pathname + back);
  return err ? { error: err } : { ok: true };
}

export const validToken = () => { const t = store.token; return t && t.exp > Date.now() ? t.value : null; };
export const hasSignedIn = () => !!store.token;

export function signOut() {
  const t = store.token;
  store.token = null;
  if (t) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t.value), { method: 'POST' }).catch(() => {});
}
