const https = require('https');
const cheerio = require('cheerio');

async function ddgSearch(query) {
  return new Promise((resolve, reject) => {
    https.get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const $ = cheerio.load(data);
        const results = [];
        $('.result').each((i, el) => {
          const title = $(el).find('.result__title a').text().trim();
          const url = $(el).find('.result__url').attr('href');
          const snippet = $(el).find('.result__snippet').text().trim();
          if (title && url) {
            let cleanUrl = url;
            if (url.includes('uddg=')) {
              cleanUrl = decodeURIComponent(url.split('uddg=')[1].split('&')[0]);
            }
            results.push({ title, url: cleanUrl, snippet, score: 1.0 - i*0.01 });
          }
        });
        resolve(results);
      });
    }).on('error', reject);
  });
}

ddgSearch('asia').then(r => console.log(JSON.stringify(r.slice(0, 2), null, 2)));
