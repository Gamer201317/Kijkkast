import { authenticateRequest } from '../_shared/auth.ts';
import {
  encryptProviderKey,
  isProviderKey,
  type ProviderKey,
} from '../_shared/provider-keys.ts';
import {
  errorResponse,
  jsonResponse,
  methodResponse,
} from '../_shared/http.ts';

type RequestBody = {
  action?: unknown;
  provider?: unknown;
  apiKey?: unknown;
};

const providerColumns: Record<ProviderKey, 'tmdb' | 'omdb' | 'google_books'> = {
  tmdb: 'tmdb',
  omdb: 'omdb',
  google_books: 'google_books',
};

Deno.serve(async (request) => {
  const methodError = methodResponse(request);
  if (methodError) return methodError;

  try {
    const { admin, user } = await authenticateRequest(request);
    const body = (await request.json()) as RequestBody;

    if (body.action === 'status') {
      const { data, error } = await admin
        .from('provider_secrets')
        .select('provider')
        .eq('user_id', user.id);
      if (error) throw new Error('Could not read provider status.');
      const configured = new Set((data ?? []).map((row) => row.provider));
      return jsonResponse(request, {
        tmdb: configured.has(providerColumns.tmdb),
        omdb: configured.has(providerColumns.omdb),
        googleBooks: configured.has(providerColumns.google_books),
        musicBrainz: true,
      });
    }

    if (body.action !== 'save' && body.action !== 'delete') {
      return jsonResponse(request, { error: 'Ongeldige actie.' }, 400);
    }
    if (!isProviderKey(body.provider)) {
      return jsonResponse(request, { error: 'Onbekende gegevensprovider.' }, 400);
    }

    if (body.action === 'delete') {
      const { error } = await admin
        .from('provider_secrets')
        .delete()
        .eq('user_id', user.id)
        .eq('provider', body.provider);
      if (error) throw new Error('Could not remove provider configuration.');
      return jsonResponse(request, { removed: true });
    }

    if (
      typeof body.apiKey !== 'string' ||
      body.apiKey.trim().length < 4 ||
      body.apiKey.length > 1000 ||
      /[\u0000-\u001f\u007f]/.test(body.apiKey)
    ) {
      return jsonResponse(request, { error: 'Vul een geldige API-sleutel in.' }, 400);
    }

    const encrypted = await encryptProviderKey(body.apiKey.trim());
    const { error } = await admin.from('provider_secrets').upsert(
      {
        user_id: user.id,
        provider: body.provider,
        ...encrypted,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,provider' },
    );
    if (error) throw new Error('Could not save provider configuration.');
    return jsonResponse(request, { saved: true });
  } catch (error) {
    return errorResponse(request, error);
  }
});
