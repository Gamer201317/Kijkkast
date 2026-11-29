import { HttpError } from './http.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

export type ProviderKey = 'tmdb' | 'omdb' | 'google_books';

const providers = new Set<ProviderKey>(['tmdb', 'omdb', 'google_books']);

export function isProviderKey(value: unknown): value is ProviderKey {
  return typeof value === 'string' && providers.has(value as ProviderKey);
}

function encryptionKeyBytes() {
  const hex = Deno.env.get('PROVIDER_KEYS_ENCRYPTION_KEY') ?? '';
  if (!/^[a-f0-9]{64}$/i.test(hex)) {
    throw new Error(
      'Configureer PROVIDER_KEYS_ENCRYPTION_KEY als een privésleutel van 64 hextekens.',
    );
  }
  return new Uint8Array(hex.match(/.{2}/g)!.map((pair) => Number.parseInt(pair, 16)));
}

async function getCryptoKey() {
  return crypto.subtle.importKey(
    'raw',
    encryptionKeyBytes(),
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  );
}

function toBase64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

export async function encryptProviderKey(value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await getCryptoKey(),
    new TextEncoder().encode(value),
  );
  return {
    key_ciphertext: toBase64(new Uint8Array(encrypted)),
    key_iv: toBase64(iv),
  };
}

export async function decryptProviderKey(ciphertext: string, iv: string) {
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(iv) },
      await getCryptoKey(),
      fromBase64(ciphertext),
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new HttpError(
      503,
      'De versleutelde API-sleutel kan niet worden gelezen. Controleer de Supabase-functieconfiguratie.',
    );
  }
}

export async function loadProviderKey(
  admin: SupabaseClient,
  userId: string,
  provider: ProviderKey,
) {
  const { data, error } = await admin
    .from('provider_secrets')
    .select('key_ciphertext,key_iv')
    .eq('user_id', userId)
    .eq('provider', provider)
    .maybeSingle();

  if (error) throw new Error('Could not read provider configuration.');
  if (!data) return null;
  return decryptProviderKey(data.key_ciphertext, data.key_iv);
}
