/**
 * documentStore.js
 * CRUD layer for crawled documents. Persists to data/documents.json.
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DOCS_PATH = path.join(DATA_DIR, 'documents.json');

class DocumentStore {
  constructor() {
    this.documents = new Map();
    this.nextId = 1;
  }

  /**
   * Load documents from disk.
   */
  load() {
    try {
      if (fs.existsSync(DOCS_PATH)) {
        const raw = fs.readFileSync(DOCS_PATH, 'utf-8');
        const data = JSON.parse(raw);
        this.documents = new Map(Object.entries(data.documents || {}));
        this.nextId = data.nextId || this.documents.size + 1;
        console.log(`📄 Loaded ${this.documents.size} documents from disk`);
      }
    } catch (err) {
      console.error('⚠️  Error loading document store:', err.message);
    }
    return this;
  }

  /**
   * Save documents to disk.
   */
  save() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const data = {
      nextId: this.nextId,
      documents: Object.fromEntries(this.documents)
    };

    fs.writeFileSync(DOCS_PATH, JSON.stringify(data, null, 2), 'utf-8');
    console.log(`💾 Saved ${this.documents.size} documents to disk`);
  }

  /**
   * Add a document to the store. Returns the assigned document ID.
   * @param {Object} doc — { url, title, content, description, links, timestamp }
   * @returns {string} docId
   */
  add(doc) {
    // Deduplicate by URL
    for (const [id, existing] of this.documents) {
      if (existing.url === doc.url) {
        // Update existing document
        this.documents.set(id, { ...doc, id });
        return id;
      }
    }

    const docId = String(this.nextId++);
    this.documents.set(docId, { ...doc, id: docId });
    return docId;
  }

  /**
   * Get a document by ID.
   * @param {string} docId
   * @returns {Object|null}
   */
  get(docId) {
    return this.documents.get(String(docId)) || null;
  }

  /**
   * Get all documents as an array.
   * @returns {Object[]}
   */
  getAll() {
    return Array.from(this.documents.values());
  }

  /**
   * Get the number of documents.
   * @returns {number}
   */
  count() {
    return this.documents.size;
  }

  /**
   * Check if a URL has already been crawled.
   * @param {string} url
   * @returns {boolean}
   */
  hasUrl(url) {
    for (const doc of this.documents.values()) {
      if (doc.url === url) return true;
    }
    return false;
  }

  /**
   * Clear all documents.
   */
  clear() {
    this.documents.clear();
    this.nextId = 1;
  }
}

module.exports = DocumentStore;
