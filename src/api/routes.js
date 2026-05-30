/**
 * routes.js
 * Express router with search, suggest, and stats endpoints.
 */

const express = require('express');
const { tokenize, normalizeTerm } = require('../utils/textProcessor');

/**
 * Create the API router.
 * @param {import('../index/tfidf')} ranker — TF-IDF ranker instance
 * @param {import('../index/invertedIndex')} index — inverted index instance
 * @param {import('../utils/documentStore')} store — document store instance
 */
function createRouter(ranker, index, store) {
  const router = express.Router();

  // ─── GET /api/search ─────────────────────────────────────────────────────
  router.get('/search', async (req, res) => {
    const query = (req.query.q || '').trim();
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const perPage = Math.min(50, Math.max(1, parseInt(req.query.per_page || '10', 10)));

    if (!query) {
      return res.json({
        query: '',
        results: [],
        total: 0,
        page: 1,
        perPage,
        totalPages: 0,
        timing: 0
      });
    }

    const offset = (page - 1) * perPage;
    const start = performance.now();

    try {
      const wpUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&sroffset=${offset}&srlimit=${perPage}&utf8=&format=json`;
      const response = await fetch(wpUrl);
      const data = await response.json();

      const total = data.query?.searchinfo?.totalhits || 0;
      const wpResults = data.query?.search || [];

      const results = wpResults.map(item => ({
        docId: item.pageid.toString(),
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
        title: item.title,
        snippet: item.snippet.replace(/<span class="searchmatch">/g, '<mark>').replace(/<\/span>/g, '</mark>'),
        description: '',
        score: 1.0
      }));

      const timing = performance.now() - start;

      res.json({
        query,
        results,
        total,
        page,
        perPage,
        totalPages: Math.ceil(total / perPage),
        timing: Math.round(timing * 100) / 100
      });
    } catch (error) {
      console.error('Wikipedia API Error:', error);
      res.status(500).json({ error: 'Failed to fetch search results' });
    }
  });

  router.get('/suggest', async (req, res) => {
    const prefix = (req.query.q || '').trim().toLowerCase();

    if (!prefix || prefix.length < 2) {
      return res.json({ suggestions: [] });
    }

    try {
      const wpUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(prefix)}&limit=8&namespace=0&format=json`;
      const response = await fetch(wpUrl);
      const data = await response.json();
      
      const matches = data[1] || [];
      res.json({ suggestions: matches });
    } catch (error) {
      console.error('Wikipedia Suggest API Error:', error);
      res.json({ suggestions: [] });
    }
  });

  // ─── GET /api/stats ──────────────────────────────────────────────────────
  router.get('/stats', (req, res) => {
    const fs = require('fs');
    const path = require('path');
    const dataDir = path.join(__dirname, '..', '..', 'data');

    let indexSize = 0;
    let docsSize = 0;

    try {
      const indexPath = path.join(dataDir, 'index.json');
      const docsPath = path.join(dataDir, 'documents.json');
      if (fs.existsSync(indexPath)) indexSize = fs.statSync(indexPath).size;
      if (fs.existsSync(docsPath)) docsSize = fs.statSync(docsPath).size;
    } catch { /* ignore */ }

    res.json({
      documents: store.count(),
      terms: index.getTermCount(),
      indexSizeBytes: indexSize,
      documentsSizeBytes: docsSize,
      indexSizeFormatted: formatBytes(indexSize),
      documentsSizeFormatted: formatBytes(docsSize)
    });
  });

  return router;
}

/**
 * Format bytes to a human-readable string.
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

module.exports = createRouter;
