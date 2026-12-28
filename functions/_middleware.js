const OLD_HOSTS = new Set(["www.tchsheliotech.com", "tchsheliotech.pages.dev"]);

export function onRequest({ request, next }) {
    const url = new URL(request.url);
    const host = url.hostname.replace(/\.$/, "");
    if (!OLD_HOSTS.has(host) || /^\/google[0-9a-f]+\.html$/.test(url.pathname)) return next();
    return new Response(null, {
        status: 301,
        headers: { Location: "https://tchsheliotech.com" + url.pathname + url.search, "Cache-Control": "public, max-age=3600" }
    });
}
