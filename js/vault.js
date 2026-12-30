// The vault is encrypted with AES-GCM. The key comes from the passcode and lives only in memory while unlocked.
const SLOT = 'ledger.vault.v1', ROUNDS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => { let s = ''; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s); };
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let key = null, salt = null;

async function derive(pass, s) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name:'PBKDF2', salt:s, iterations:ROUNDS, hash:'SHA-256' }, raw, { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']);
}
export const exists = () => { try { return !!localStorage.getItem(SLOT); } catch { return false; } };
export async function create(pass, data) { salt = crypto.getRandomValues(new Uint8Array(16)); key = await derive(pass, salt); await save(data); navigator.storage?.persist?.(); }
export async function seal(data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  return JSON.stringify({ ledger:1, salt:b64(salt), iv:b64(iv), ct:b64(ct) });
}
let queue = Promise.resolve();
export function save(data) { const snap = structuredClone(data); return queue = queue.catch(() => {}).then(async () => localStorage.setItem(SLOT, await seal(snap))); }
export async function open(pass, blob = localStorage.getItem(SLOT), adopt = true) {
  const o = JSON.parse(blob), s = un(o.salt), k = await derive(pass, s);
  const data = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:un(o.iv) }, k, un(o.ct))));
  if (adopt) { key = k; salt = s; }
  return data;
}
export const lock = () => { key = null; };
export const erase = () => { lock(); localStorage.removeItem(SLOT); };
