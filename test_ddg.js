const { search, SafeSearchType } = require('duck-duck-scrape');

async function test() {
  try {
    const searchResults = await search('asia', {
      safeSearch: SafeSearchType.MODERATE
    });
    console.log(JSON.stringify(searchResults.results.slice(0, 2), null, 2));
  } catch(e) {
    console.error(e);
  }
}
test();
