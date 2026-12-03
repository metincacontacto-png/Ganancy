const LEGAL_NOINDEX_PATHS = /^\/(terminos|privacidad|reembolsos)\/?$/i;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (
    url.hostname === 'www.ganancy.cl' &&
    (context.request.method === 'GET' || context.request.method === 'HEAD')
  ) {
    url.hostname = 'ganancy.cl';
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }

  const response = await context.next();

  // Bloquea la indexación de páginas legales mientras están en revisión
  if (LEGAL_NOINDEX_PATHS.test(url.pathname)) {
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
}
