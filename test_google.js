const google = require('googlethis');
const options = { page: 0, safe: false, additional_params: { hl: 'en' } };

async function test() {
  try {
    const response = await google.search('asia', options);
    console.log(JSON.stringify(response, null, 2));
  } catch(e) {
    console.error(e);
  }
}
test();
