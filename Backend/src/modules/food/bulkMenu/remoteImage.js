import dns from 'dns/promises';
import net from 'net';
import { LIMITS } from './constants.js';

/** Cheap syntax check used at validation time (no network). */
export const isValidImageUrl = (value) => {
    if (typeof value !== 'string' || value.length > 2000) return false;
    try {
        const url = new URL(value);
        return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
    } catch {
        return false;
    }
};

const isPrivateIp = (ip) => {
    if (net.isIPv4(ip)) {
        const [a, b] = ip.split('.').map(Number);
        return (
            a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
        );
    }
    const v6 = ip.toLowerCase();
    if (v6.startsWith('::ffff:')) return isPrivateIp(v6.slice(7));
    return v6 === '::' || v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe8') || v6.startsWith('fe9') || v6.startsWith('fea') || v6.startsWith('feb');
};

// shortcut: DNS is resolved here and again by fetch (rebinding window), put the app behind an egress proxy if that matters.
const assertPublicHost = async (url) => {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
    if (!addresses.length || addresses.some((a) => isPrivateIp(a.address))) {
        throw new Error('Image link points to a private or unreachable address.');
    }
};

const EXT_BY_TYPE = { 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

/** Download one image link into memory: public hosts only, size/time capped, image content only. */
export async function fetchRemoteImage(rawUrl) {
    let current = rawUrl;
    for (let hop = 0; hop <= LIMITS.maxImageRedirects; hop += 1) {
        if (!isValidImageUrl(current)) throw new Error('Image link is not a valid http(s) URL.');
        const url = new URL(current);
        await assertPublicHost(url);

        const res = await fetch(url, {
            redirect: 'manual',
            signal: AbortSignal.timeout(LIMITS.imageDownloadTimeoutMs),
            headers: { Accept: 'image/*' }
        });
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
            current = new URL(res.headers.get('location'), url).toString();
            continue;
        }
        if (!res.ok) throw new Error(`Image link returned HTTP ${res.status}.`);

        const type = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!EXT_BY_TYPE[type]) throw new Error(`Image link is not a jpg, png or webp image (got "${type || 'unknown'}").`);
        if (Number(res.headers.get('content-length')) > LIMITS.maxImageBytes) {
            throw new Error(`Image is larger than ${Math.round(LIMITS.maxImageBytes / 1024 / 1024)}MB.`);
        }

        const chunks = [];
        let size = 0;
        for await (const chunk of res.body) {
            size += chunk.length;
            if (size > LIMITS.maxImageBytes) throw new Error(`Image is larger than ${Math.round(LIMITS.maxImageBytes / 1024 / 1024)}MB.`);
            chunks.push(chunk);
        }
        return Buffer.concat(chunks);
    }
    throw new Error('Image link redirects too many times.');
}
