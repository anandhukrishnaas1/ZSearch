/**
 * server.js
 * Express server entry point.
 * Serves the frontend and the search API.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');

const DocumentStore = require('../utils/documentStore');
const InvertedIndex = require('../index/invertedIndex');
const TFIDFRanker = require('../index/tfidf');
const createRouter = require('./routes');

// ─── Initialize ──────────────────────────────────────────────────────────────

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..', '..', 'public')));

// ─── Load Data ───────────────────────────────────────────────────────────────

console.log('\n🔍 Zsearch — Starting up...\n');

const docStore = new DocumentStore();
docStore.load();

const invertedIndex = new InvertedIndex();
invertedIndex.load();

const ranker = new TFIDFRanker(invertedIndex, docStore);

// ─── Mount API ───────────────────────────────────────────────────────────────

const apiRouter = createRouter(ranker, invertedIndex, docStore);
app.use('/api', apiRouter);

// ─── SPA Fallback ────────────────────────────────────────────────────────────

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', '..', 'public', 'index.html'));
});

// ─── Start Server ────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log('═'.repeat(60));
  console.log(`🚀 Zsearch is running at http://localhost:${PORT}`);
  console.log(`   📄 Documents: ${docStore.count()}`);
  console.log(`   📇 Index terms: ${invertedIndex.getTermCount()}`);
  console.log('═'.repeat(60) + '\n');
});
