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
  return context.next();
}
