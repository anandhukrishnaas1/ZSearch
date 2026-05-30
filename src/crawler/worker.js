/**
 * worker.js
 * Worker thread: receives a URL, fetches the page, parses HTML with cheerio,
 * and posts the extracted document back to the parent thread.
 */

const { parentPort, workerData } = require('worker_threads');
const https = require('https');
const http = require('http');
const { URL } = require('url');

/**
 * Fetch a URL and return the HTML body.
 * Follows up to 5 redirects. Timeout: 10s.
 */
function fetchUrl(url, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      return reject(new Error('Too many redirects'));
    }

    const parsedUrl = new URL(url);
    const client = parsedUrl.protocol === 'https:' ? https : http;

    const req = client.get(url, {
      timeout: 10000,
      headers: {
        'User-Agent': 'ZsearchBot/1.0 (Educational Search Engine Crawler)',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    }, (res) => {
      // Handle redirects
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        const redirectUrl = new URL(res.headers.location, url).href;
        return resolve(fetchUrl(redirectUrl, redirectCount + 1));
      }

      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode}`));
      }

      const contentType = res.headers['content-type'] || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        return reject(new Error('Not HTML content'));
      }

      let body = '';
      res.setEncoding('utf-8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve(body));
      res.on('error', reject);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
    req.on('error', reject);
  });
}

/**
 * Parse HTML and extract structured data using cheerio.
 */
function parseHtml(html, url) {
  // Dynamic import cheerio
  let cheerio;
  try {
    cheerio = require('cheerio');
  } catch {
    // If cheerio isn't installed, do basic parsing
    return basicParse(html, url);
  }

  const $ = cheerio.load(html);

  // Remove scripts, styles, nav, footer, etc.
  $('script, style, noscript, nav, footer, header, aside, .sidebar, .menu, .nav, .advertisement, .ad').remove();

  const title = $('title').text().trim() ||
                $('h1').first().text().trim() ||
                'Untitled';

  const description = $('meta[name="description"]').attr('content') ||
                      $('meta[property="og:description"]').attr('content') ||
                      '';

  // Extract body text
  const content = $('body').text()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50000);  // Cap content at 50k chars

  // Extract links
  const links = [];
  const parsedBase = new URL(url);
  $('a[href]').each((_, el) => {
    try {
      const href = $(el).attr('href');
      if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:')) return;
      const absoluteUrl = new URL(href, url).href;
      // Only follow http/https links
      if (absoluteUrl.startsWith('http://') || absoluteUrl.startsWith('https://')) {
        links.push(absoluteUrl.split('#')[0]); // strip fragment
      }
    } catch {
      // Invalid URL — skip
    }
  });

  return { url, title, description, content, links: [...new Set(links)] };
}

/**
 * Fallback parser if cheerio is not available.
 */
function basicParse(html, url) {
  const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/is);
  const title = titleMatch ? titleMatch[1].trim() : 'Untitled';

  const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["'](.*?)["']/is);
  const description = descMatch ? descMatch[1].trim() : '';

  // Strip tags for content
  const content = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50000);

  // Extract links
  const linkRegex = /href=["'](https?:\/\/[^"']+)["']/gi;
  const links = [];
  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    links.push(match[1].split('#')[0]);
  }

  return { url, title, description, content, links: [...new Set(links)] };
}

// ─── Worker Entry Point ─────────────────────────────────────────────────────

parentPort.on('message', async (msg) => {
  if (msg.type === 'crawl') {
    const { url, taskId } = msg;

    try {
      const html = await fetchUrl(url);
      const document = parseHtml(html, url);

      parentPort.postMessage({
        type: 'result',
        taskId,
        success: true,
        document
      });
    } catch (err) {
      parentPort.postMessage({
        type: 'result',
        taskId,
        success: false,
        url,
        error: err.message
      });
    }
  }
});

// Signal ready
parentPort.postMessage({ type: 'ready' });
