/**
 * api.js
 * Zsearch API client utilities.
 */

const API_BASE = '/api';

/**
 * Fetch search results from the API.
 * @param {string} query — search query
 * @param {number} [page=1] — page number
 * @param {number} [perPage=10] — results per page
 * @returns {Promise<{query, results, total, page, perPage, totalPages, timing}>}
 */
async function fetchResults(query, page = 1, perPage = 10) {
  const params = new URLSearchParams({ q: query, page, per_page: perPage });
  const res = await fetch(`${API_BASE}/search?${params}`);

  if (!res.ok) {
    throw new Error(`Search API error: ${res.status}`);
  }

  return res.json();
}

/**
 * Fetch autocomplete suggestions.
 * @param {string} prefix — query prefix
 * @returns {Promise<{suggestions: string[]}>}
 */
async function fetchSuggestions(prefix) {
  const params = new URLSearchParams({ q: prefix });
  const res = await fetch(`${API_BASE}/suggest?${params}`);

  if (!res.ok) {
    throw new Error(`Suggest API error: ${res.status}`);
  }

  return res.json();
}

/**
 * Fetch index statistics.
 * @returns {Promise<{documents, terms, indexSizeFormatted, documentsSizeFormatted}>}
 */
async function fetchStats() {
  const res = await fetch(`${API_BASE}/stats`);

  if (!res.ok) {
    throw new Error(`Stats API error: ${res.status}`);
  }

  return res.json();
}
