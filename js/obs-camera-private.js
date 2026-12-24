const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
const algorithm = 'AES-GCM';

export function makeCameraKey() {
  return encode(crypto.getRandomValues(new Uint8Array(32)));
}

async function importKey(secret) {
  return crypto.subtle.importKey('raw', decode(secret), algorithm, false, ['encrypt', 'decrypt']);
}

export async function sealCameras(links, secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await importKey(secret);
  const data = new TextEncoder().encode(JSON.stringify(links));
  return encode(iv) + '.' + encode(await crypto.subtle.encrypt({name: algorithm, iv}, key, data));
}

export async function openCameras(payload, secret) {
  const [iv, encrypted] = payload.split('.');
  const key = await importKey(secret);
  const data = await crypto.subtle.decrypt({name: algorithm, iv: decode(iv)}, key, decode(encrypted));
  return JSON.parse(new TextDecoder().decode(data));
}
