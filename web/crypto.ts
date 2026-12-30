const utf8 = new TextEncoder()
export const rounds = 800_000
export function random(bytes: number) {
  return crypto.getRandomValues(new Uint8Array(bytes))
}

export async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey(
    'raw',
    utf8.encode(password.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

function params(id: string, iv: Uint8Array<ArrayBuffer>) {
  return { name: 'AES-GCM', iv, additionalData: utf8.encode('nn-v1/' + id), tagLength: 128 }
}

export async function seal(key: CryptoKey, id: string, plain: Uint8Array<ArrayBuffer>) {
  const iv = random(12)
  const data = await crypto.subtle.encrypt(params(id, iv), key, plain)
  const output = new Uint8Array(12 + data.byteLength)
  output.set(iv)
  output.set(new Uint8Array(data), 12)
  return output
}

export function openAsset(key: CryptoKey, id: string, data: ArrayBuffer) {
  return crypto.subtle.decrypt(params(id, new Uint8Array(data, 0, 12)), key, data.slice(12))
}
