const https = require('https');
const cheerio = require('cheerio');

async function yahooSearch(query) {
  return new Promise((resolve, reject) => {
    https.get(`https://search.yahoo.com/search?p=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const $ = cheerio.load(data);
        const results = [];
        $('.algo').each((i, el) => {
          const title = $(el).find('h3.title a').text().trim();
          const url = $(el).find('h3.title a').attr('href');
          const snippet = $(el).find('.compText').text().trim();
          if (title && url) {
            results.push({ title, url, snippet });
          }
        });
        resolve(results);
      });
    }).on('error', reject);
  });
}

yahooSearch('asia').then(r => console.log(JSON.stringify(r.slice(0, 3), null, 2)));
