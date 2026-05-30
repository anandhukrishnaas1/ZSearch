/**
 * tfidf.js
 * TF-IDF Ranking Engine.
 *
 * Computes relevance scores for documents matching a query using:
 *   TF(t, d) = termFrequency / totalTermsInDoc
 *   IDF(t)   = log(N / df(t))
 *   Score    = Σ TF(t, d) × IDF(t)  for each query term t
 *
 * Also generates highlighted text snippets around matches.
 */

const { tokenize, normalizeTerm } = require('../utils/textProcessor');

class TFIDFRanker {
  /**
   * @param {import('./invertedIndex')} invertedIndex
   * @param {import('../utils/documentStore')} documentStore
   */
  constructor(invertedIndex, documentStore) {
    this.index = invertedIndex;
    this.store = documentStore;
  }

  /**
   * Compute TF for a term in a document.
   * @param {number} rawTF — raw term frequency count
   * @param {number} docLength — total tokens in document
   * @returns {number}
   */
  tf(rawTF, docLength) {
    if (docLength === 0) return 0;
    return rawTF / docLength;
  }

  /**
   * Compute IDF for a term.
   * @param {number} docFrequency — number of docs containing the term
   * @returns {number}
   */
  idf(docFrequency) {
    if (docFrequency === 0) return 0;
    return Math.log(this.index.totalDocs / docFrequency);
  }

  /**
   * Rank documents for a given query.
   * @param {string} query — raw query string
   * @param {number} [limit=20] — max results to return
   * @param {number} [offset=0] — pagination offset
   * @returns {{ results: Array<{docId, score, url, title, snippet, description}>, total: number, timing: number }}
   */
  rank(query, limit = 20, offset = 0) {
    const startTime = performance.now();

    const searchResults = this.index.search(query);
    if (searchResults.length === 0) {
      return {
        results: [],
        total: 0,
        timing: performance.now() - startTime
      };
    }

    // Collect all candidate doc IDs and their scores
    const docScores = new Map();

    for (const { term, postings } of searchResults) {
      const df = postings.length;
      const idfScore = this.idf(df);

      for (const { docId, tf: rawTF } of postings) {
        const docLength = this.index.getDocLength(docId);
        const tfScore = this.tf(rawTF, docLength);
        const tfidfScore = tfScore * idfScore;

        docScores.set(docId, (docScores.get(docId) || 0) + tfidfScore);
      }
    }

    // Sort by score (descending)
    const sortedDocs = Array.from(docScores.entries())
      .sort((a, b) => b[1] - a[1]);

    const total = sortedDocs.length;

    // Paginate
    const paginatedDocs = sortedDocs.slice(offset, offset + limit);

    // Build result objects with snippets
    const queryTerms = tokenize(query);
    const results = paginatedDocs.map(([docId, score]) => {
      const doc = this.store.get(docId);
      if (!doc) return null;

      return {
        docId,
        score: Math.round(score * 10000) / 10000,
        url: doc.url,
        title: doc.title || 'Untitled',
        description: doc.description || '',
        snippet: this.generateSnippet(doc.content, queryTerms)
      };
    }).filter(Boolean);

    return {
      results,
      total,
      timing: performance.now() - startTime
    };
  }

  /**
   * Generate a highlighted snippet from document content.
   * @param {string} content — raw document text
   * @param {string[]} queryTerms — stemmed query terms
   * @param {number} [snippetLength=200] — max snippet length
   * @returns {string}
   */
  generateSnippet(content, queryTerms, snippetLength = 200) {
    if (!content) return '';

    // Clean content
    const cleanContent = content
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleanContent.length === 0) return '';

    // Find the best window — position of first matching term
    const lowerContent = cleanContent.toLowerCase();
    let bestPos = 0;
    let bestScore = 0;

    // Slide a window to find the region with the most query term matches
    const words = cleanContent.split(/\s+/);
    const windowSize = 30; // words

    for (let i = 0; i < words.length; i += 5) {
      const windowWords = words.slice(i, i + windowSize);
      const windowText = windowWords.join(' ').toLowerCase();
      let score = 0;

      for (const term of queryTerms) {
        // Check both stemmed and unstemmed matches
        const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        const matches = windowText.match(regex);
        if (matches) score += matches.length;
      }

      if (score > bestScore) {
        bestScore = score;
        // Calculate character position
        bestPos = words.slice(0, i).join(' ').length;
      }
    }

    // Extract snippet around best position
    const start = Math.max(0, bestPos - 20);
    const end = Math.min(cleanContent.length, start + snippetLength);
    let snippet = cleanContent.slice(start, end);

    // Add ellipsis
    if (start > 0) snippet = '...' + snippet;
    if (end < cleanContent.length) snippet = snippet + '...';

    // Highlight matching terms with <mark> tags
    for (const term of queryTerms) {
      if (term.length < 2) continue;
      // Match the stem pattern more broadly
      const pattern = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(\\b${pattern}[a-z]*)`, 'gi');
      snippet = snippet.replace(regex, '<mark>$1</mark>');
    }

    return snippet;
  }
}

module.exports = TFIDFRanker;
