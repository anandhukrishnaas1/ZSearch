/**
 * invertedIndex.js
 * Inverted Index data structure for full-text search.
 *
 * Structure: Map<stemmedTerm, [ { docId, tf (raw count), positions: [int] } ]>
 *
 * Supports:
 *  - addDocument(docId, text) — index a document's text
 *  - search(query) — retrieve matching document IDs with posting lists
 *  - getDocFrequency(term) — number of docs containing a term
 *  - getTerms() — all indexed terms
 *  - save() / load() — persist to disk
 */

const fs = require('fs');
const path = require('path');
const { tokenize, normalizeTerm } = require('../utils/textProcessor');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const INDEX_PATH = path.join(DATA_DIR, 'index.json');

class InvertedIndex {
  constructor() {
    /** @type {Map<string, Array<{docId: string, tf: number, positions: number[]}>>} */
    this.index = new Map();

    /** @type {Map<string, number>} — docId → total token count */
    this.docLengths = new Map();

    /** Total number of indexed documents */
    this.totalDocs = 0;
  }

  /**
   * Add a document to the index.
   * @param {string} docId — unique document identifier
   * @param {string} text — raw text content to index
   */
  addDocument(docId, text) {
    const tokens = tokenize(text);
    if (tokens.length === 0) return;

    this.docLengths.set(docId, tokens.length);

    // Build term → {count, positions} for this doc
    const termData = new Map();
    tokens.forEach((term, position) => {
      if (!termData.has(term)) {
        termData.set(term, { count: 0, positions: [] });
      }
      const data = termData.get(term);
      data.count++;
      data.positions.push(position);
    });

    // Merge into global index
    for (const [term, { count, positions }] of termData) {
      if (!this.index.has(term)) {
        this.index.set(term, []);
      }

      const postings = this.index.get(term);

      // Remove existing entry for this docId (for re-indexing)
      const existingIdx = postings.findIndex(p => p.docId === docId);
      if (existingIdx !== -1) {
        postings.splice(existingIdx, 1);
      }

      postings.push({
        docId,
        tf: count,
        positions
      });
    }

    this.totalDocs = this.docLengths.size;
  }

  /**
   * Search for documents matching a query.
   * Returns posting lists for each query term.
   * @param {string} query — raw query string
   * @returns {{ term: string, postings: Array<{docId, tf, positions}> }[]}
   */
  search(query) {
    const queryTerms = tokenize(query);
    const results = [];

    for (const term of queryTerms) {
      const postings = this.index.get(term);
      if (postings && postings.length > 0) {
        results.push({
          term,
          postings: [...postings]  // shallow copy
        });
      }
    }

    return results;
  }

  /**
   * Get the number of documents containing a given (stemmed) term.
   * @param {string} term — stemmed term
   * @returns {number}
   */
  getDocFrequency(term) {
    const postings = this.index.get(term);
    return postings ? postings.length : 0;
  }

  /**
   * Get document length (token count).
   * @param {string} docId
   * @returns {number}
   */
  getDocLength(docId) {
    return this.docLengths.get(docId) || 0;
  }

  /**
   * Get all indexed terms (for autocomplete).
   * @returns {string[]}
   */
  getTerms() {
    return Array.from(this.index.keys());
  }

  /**
   * Get the total number of unique terms in the index.
   * @returns {number}
   */
  getTermCount() {
    return this.index.size;
  }

  /**
   * Save the index to disk as JSON.
   */
  save() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const serialized = {
      totalDocs: this.totalDocs,
      docLengths: Object.fromEntries(this.docLengths),
      index: {}
    };

    for (const [term, postings] of this.index) {
      serialized.index[term] = postings;
    }

    fs.writeFileSync(INDEX_PATH, JSON.stringify(serialized), 'utf-8');
    console.log(`📇 Saved index: ${this.index.size} terms, ${this.totalDocs} documents`);
  }

  /**
   * Load the index from disk.
   */
  load() {
    try {
      if (fs.existsSync(INDEX_PATH)) {
        const raw = fs.readFileSync(INDEX_PATH, 'utf-8');
        const data = JSON.parse(raw);

        this.totalDocs = data.totalDocs || 0;
        this.docLengths = new Map(Object.entries(data.docLengths || {}));

        this.index = new Map();
        for (const [term, postings] of Object.entries(data.index || {})) {
          this.index.set(term, postings);
        }

        console.log(`📇 Loaded index: ${this.index.size} terms, ${this.totalDocs} documents`);
      }
    } catch (err) {
      console.error('⚠️  Error loading index:', err.message);
    }
    return this;
  }

  /**
   * Clear the entire index.
   */
  clear() {
    this.index.clear();
    this.docLengths.clear();
    this.totalDocs = 0;
  }
}

module.exports = InvertedIndex;
