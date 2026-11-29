export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function allowedOrigins() {
  return (Deno.env.get('APP_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function isOriginAllowed(request: Request) {
  const origin = request.headers.get('origin');
  const allowlist = allowedOrigins();
  return !origin || allowlist.length === 0 || allowlist.includes(origin);
}

export function corsHeaders(request: Request) {
  const origin = request.headers.get('origin');
  const allowlist = allowedOrigins();
  const allowedOrigin =
    !origin || allowlist.length === 0
      ? '*'
      : allowlist.includes(origin)
        ? origin
        : allowlist[0];

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
}

export function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export function methodResponse(request: Request) {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(request) });
  }
  if (request.method !== 'POST') {
    return jsonResponse(request, { error: 'Gebruik een POST-verzoek.' }, 405);
  }
  if (!isOriginAllowed(request)) {
    return jsonResponse(request, { error: 'Dit domein is niet toegestaan.' }, 403);
  }
  return null;
}

export function errorResponse(request: Request, error: unknown) {
  if (error instanceof HttpError) {
    return jsonResponse(request, { error: error.message }, error.status);
  }
  return jsonResponse(
    request,
    { error: 'De aanvraag kon niet worden verwerkt. Probeer het opnieuw.' },
    500,
  );
}
