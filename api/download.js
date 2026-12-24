const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const OWNER = 'Aryanlohri';
const REPO = 'Umbra';
const RELEASES_LATEST_API = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`;
const RELEASES_LATEST_PAGE = `https://github.com/${OWNER}/${REPO}/releases/latest`;
const ALLOWED_ASSET_PREFIX = `https://github.com/${OWNER}/${REPO}/releases/download/`;

const SAME_ORIGIN_EXE = '/downloads/Umbra-Setup.exe';
const SAME_ORIGIN_MSI = '/downloads/Umbra.msi';

function sanitizeFilename(name, fallback) {
  const base = String(name || '').split(/[\\/]/).pop() || '';
  return /^[A-Za-z0-9._-]+$/.test(base) ? base : fallback;
}

function getParam(req, key) {
  if (req.query && typeof req.query[key] === 'string') return req.query[key];
  try {
    const u = new URL(req.url || '/', 'http://localhost');
    return u.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

async function headAsset(url, name) {
  if (!url.startsWith(ALLOWED_ASSET_PREFIX)) return null;
  const res = await fetch(url, {
    method: 'HEAD',
    redirect: 'follow',
    headers: { 'User-Agent': 'Umbra-Site-Download-Proxy' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const len = Number(res.headers.get('content-length') || 0);
  return {
    name,
    browser_download_url: url,
    size: Number.isFinite(len) && len > 0 ? len : 0,
  };
}

/**
 * Resolves the latest release via GitHub's web redirect (avoids the 60 req/hr
 * unauthenticated api.github.com rate limit shared across serverless IPs),
 * falling back to the REST API if a future release changes installer naming.
 */
async function fetchLatestRelease() {
  try {
    const latestRes = await fetch(RELEASES_LATEST_PAGE, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': 'Umbra-Site-Download-Proxy' },
      signal: AbortSignal.timeout(8000),
    });
    const loc = latestRes.headers.get('location') || '';
    const marker = '/releases/tag/';
    const idx = loc.indexOf(marker);
    if (idx !== -1) {
      const tag = loc.slice(idx + marker.length).split(/[?#]/)[0].trim();
      const ver = tag.replace(/^v/, '');
      if (/^[A-Za-z0-9._-]+$/.test(tag) && /^[A-Za-z0-9._-]+$/.test(ver)) {
        const exeName = `Umbra_${ver}_x64-setup.exe`;
        const msiName = `Umbra_${ver}_x64_en-US.msi`;
        const [exe, msi] = await Promise.all([
          headAsset(`${ALLOWED_ASSET_PREFIX}${tag}/${exeName}`, exeName),
          headAsset(`${ALLOWED_ASSET_PREFIX}${tag}/${msiName}`, msiName),
        ]);
        if (exe || msi) return { tag, exe, msi };
      }
    }
  } catch {
    // Fall through to REST API below.
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Umbra-Site-Download-Proxy',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(RELEASES_LATEST_API, {
    headers,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data || !Array.isArray(data.assets)) return null;
  const exe = data.assets.find(
    (a) =>
      typeof a?.name === 'string' &&
      (a.name.endsWith('-setup.exe') || a.name.endsWith('.exe')) &&
      typeof a?.browser_download_url === 'string' &&
      a.browser_download_url.startsWith(ALLOWED_ASSET_PREFIX),
  );
  const msi = data.assets.find(
    (a) =>
      typeof a?.name === 'string' &&
      a.name.endsWith('.msi') &&
      typeof a?.browser_download_url === 'string' &&
      a.browser_download_url.startsWith(ALLOWED_ASSET_PREFIX),
  );
  return { tag: data.tag_name || 'latest', exe, msi };
}

module.exports = async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }

  const infoOnly = getParam(req, 'info') === '1';
  const fileKind = getParam(req, 'file').toLowerCase();

  if (!infoOnly && fileKind !== 'exe' && fileKind !== 'msi') {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Specify ?file=exe, ?file=msi, or ?info=1.' }));
    return;
  }

  let release = null;
  try {
    release = await fetchLatestRelease();
  } catch {
    release = null;
  }

  if (infoOnly) {
    if (!release || (!release.exe && !release.msi)) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ error: 'No published release assets found.' }));
      return;
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    res.end(
      JSON.stringify({
        tag: release.tag,
        exeUrl: release.exe ? SAME_ORIGIN_EXE : null,
        msiUrl: release.msi ? SAME_ORIGIN_MSI : null,
        exeName: release.exe ? sanitizeFilename(release.exe.name, 'Umbra-Setup.exe') : null,
        msiName: release.msi ? sanitizeFilename(release.msi.name, 'Umbra.msi') : null,
        exeSize: release.exe?.size || 0,
        msiSize: release.msi?.size || 0,
      }),
    );
    return;
  }

  const asset = fileKind === 'msi' ? release?.msi : release?.exe;
  if (!asset) {
    res.statusCode = 302;
    res.setHeader('Location', RELEASES_LATEST_PAGE);
    res.setHeader('Cache-Control', 'no-store');
    res.end();
    return;
  }

  const fallbackName = fileKind === 'msi' ? 'Umbra.msi' : 'Umbra-Setup.exe';
  const filename = sanitizeFilename(asset.name, fallbackName);
  const contentType = fileKind === 'msi' ? 'application/x-msi' : 'application/vnd.microsoft.portable-executable';

  if (method === 'HEAD') {
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    if (asset.size > 0) res.setHeader('Content-Length', String(asset.size));
    res.end();
    return;
  }

  let upstream;
  try {
    upstream = await fetch(asset.browser_download_url, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Umbra-Site-Download-Proxy' },
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    res.statusCode = 302;
    res.setHeader('Location', RELEASES_LATEST_PAGE);
    res.end();
    return;
  }

  if (!upstream.ok || !upstream.body) {
    res.statusCode = 302;
    res.setHeader('Location', RELEASES_LATEST_PAGE);
    res.end();
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  const len = upstream.headers.get('content-length') || (asset.size > 0 ? String(asset.size) : '');
  if (len) res.setHeader('Content-Length', len);

  try {
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch {
    if (!res.writableEnded) res.end();
  }
};
