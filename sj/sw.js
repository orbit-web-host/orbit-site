// Scramjet's service worker for Tots's Browser tab: proxies every request
// under ./scramjet/ (scope = this folder). See CLAUDE.md → "Browser tab".
importScripts('scram/scramjet.all.js');

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const scramjet = new ScramjetServiceWorker();

// ad endpoints YouTube TV / sites call — answered empty (same idea as other proxies' block lists)
const BLOCK = /(youtube\.com\/(pagead|api\/stats\/ads)|youtube\.com\/get_video_info.*adformat=|doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.|\.adnxs\.com|amazon-adsystem\.com|facebook\.com\/tr\b)/i;

let BLOCK_ON = true;
self.addEventListener('message', (e) => { if (e.data && typeof e.data.orbitBlock === 'boolean') BLOCK_ON = e.data.orbitBlock; });

const TV_UA = 'Mozilla/5.0 (SMART-TV; Linux; Tizen 5.0) AppleWebKit/537.36 (KHTML, like Gecko) 69.0.3497.106.1 TV Safari/537.36';
const YT_HOST = /(youtube\.com|youtubei|ytimg\.com)/i;
// YouTube TV only loads for a TV browser, so YouTube requests go out with a TV user agent (other sites keep yours)
function tvEvent(event) {
    try {
        if (!YT_HOST.test(decodeURIComponent(event.request.url))) return event;
        const h = new Headers(event.request.headers); h.set('User-Agent', TV_UA);
        const req = new Proxy(event.request, { get(t, k) { if (k === 'headers') return h; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
        return new Proxy(event, { get(t, k) { if (k === 'request') return req; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
    } catch (e) { return event; }
}

async function handleRequest(event) {
    // Jan 1 2027: free ad-supported services (Tubi, Pluto TV) keep their ads, so only block when the page isn't one of them
    try { if (BLOCK_ON && BLOCK.test(decodeURIComponent(event.request.url)) && !/tubitv\.com|pluto\.tv/i.test(decodeURIComponent(event.request.referrer || ''))) return new Response('', { status: 204 }); } catch (e) {}
    await scramjet.loadConfig();
    if (scramjet.route(event)) return scramjet.fetch(tvEvent(event));
    return fetch(event.request);
}

self.addEventListener('fetch', (event) => event.respondWith(handleRequest(event)));
