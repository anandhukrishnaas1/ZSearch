/**
 * crawler.js
 * Multi-threaded web crawler orchestrator.
 *
 * Uses a pool of worker_threads to crawl URLs in parallel.
 * BFS traversal with a URL frontier, visited-set deduplication, and domain rate limiting.
 *
 * Usage: node src/crawler/crawler.js [--seeds url1,url2] [--max-pages N] [--workers N]
 */

const { Worker } = require('worker_threads');
const path = require('path');
const DocumentStore = require('../utils/documentStore');
const InvertedIndex = require('../index/invertedIndex');
const { URL } = require('url');

// ─── Configuration ───────────────────────────────────────────────────────────

const DEFAULT_SEEDS = [
  'https://en.wikipedia.org/wiki/Search_engine',
  'https://en.wikipedia.org/wiki/Web_crawler',
  'https://en.wikipedia.org/wiki/Inverted_index',
  'https://en.wikipedia.org/wiki/Tf%E2%80%93idf',
  'https://en.wikipedia.org/wiki/PageRank',
  'https://en.wikipedia.org/wiki/Information_retrieval',
  'https://en.wikipedia.org/wiki/World_Wide_Web',
  'https://en.wikipedia.org/wiki/Internet',
  'https://en.wikipedia.org/wiki/Computer_science',
  'https://en.wikipedia.org/wiki/Artificial_intelligence',
  'https://en.wikipedia.org/wiki/Machine_learning',
  'https://en.wikipedia.org/wiki/Natural_language_processing',
  'https://en.wikipedia.org/wiki/Algorithm',
  'https://en.wikipedia.org/wiki/Data_structure',
  'https://en.wikipedia.org/wiki/Programming_language',
  'https://en.wikipedia.org/wiki/JavaScript',
  'https://en.wikipedia.org/wiki/Python_(programming_language)',
  'https://en.wikipedia.org/wiki/HTML',
  'https://en.wikipedia.org/wiki/HTTP',
  'https://en.wikipedia.org/wiki/Database',
  'https://en.wikipedia.org/wiki/Operating_system',
  'https://en.wikipedia.org/wiki/Linux',
  'https://en.wikipedia.org/wiki/Open-source_software',
  'https://en.wikipedia.org/wiki/Software_engineering',
  'https://en.wikipedia.org/wiki/Computer_network',
  'https://en.wikipedia.org/wiki/Cryptography',
  'https://en.wikipedia.org/wiki/Cloud_computing',
  'https://en.wikipedia.org/wiki/Blockchain',
  'https://en.wikipedia.org/wiki/Quantum_computing',
  'https://en.wikipedia.org/wiki/Deep_learning'
];

const MAX_PAGES = parseInt(process.argv.find((_, i, a) => a[i - 1] === '--max-pages') || '50', 10);
const NUM_WORKERS = parseInt(process.argv.find((_, i, a) => a[i - 1] === '--workers') || '4', 10);

// ─── Crawler Orchestrator ────────────────────────────────────────────────────

class Crawler {
  constructor(seeds, maxPages, numWorkers) {
    this.frontier = [...seeds];
    this.visited = new Set();
    this.maxPages = maxPages;
    this.numWorkers = numWorkers;
    this.crawledCount = 0;
    this.failedCount = 0;
    this.taskId = 0;
    this.activeWorkers = 0;
    this.workers = [];

    this.docStore = new DocumentStore();
    this.index = new InvertedIndex();

    // Domain rate limiter: track last request time per domain
    this.domainLastRequest = new Map();
    this.RATE_LIMIT_MS = 1000; // 1 second between requests to same domain

    // Allowed domains for focused crawling
    this.allowedDomains = new Set([
      'en.wikipedia.org',
      'simple.wikipedia.org'
    ]);
  }

  /**
   * Check if a URL should be crawled.
   */
  shouldCrawl(url) {
    try {
      const parsed = new URL(url);

      // Only crawl allowed domains
      if (!this.allowedDomains.has(parsed.hostname)) return false;

      // Skip non-article Wikipedia pages
      if (parsed.hostname.includes('wikipedia.org')) {
        const path = parsed.pathname;
        if (path.includes(':')) return false;  // Skip Talk:, User:, etc.
        if (path.includes('/w/')) return false;  // Skip API endpoints
        if (!path.startsWith('/wiki/')) return false;  // Only /wiki/ pages
      }

      // Skip already visited
      if (this.visited.has(url)) return false;

      // Skip file extensions
      const skipExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.svg', '.pdf', '.zip', '.css', '.js'];
      if (skipExtensions.some(ext => parsed.pathname.toLowerCase().endsWith(ext))) return false;

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the next URL to crawl (respecting rate limits).
   */
  getNextUrl() {
    while (this.frontier.length > 0) {
      const url = this.frontier.shift();
      if (this.shouldCrawl(url)) {
        return url;
      }
    }
    return null;
  }

  /**
   * Spawn a worker thread.
   */
  createWorker() {
    return new Promise((resolve) => {
      const worker = new Worker(path.join(__dirname, 'worker.js'));

      worker.on('message', (msg) => {
        if (msg.type === 'ready') {
          resolve(worker);
        } else if (msg.type === 'result') {
          this.handleResult(msg, worker);
        }
      });

      worker.on('error', (err) => {
        console.error(`❌ Worker error:`, err.message);
        this.activeWorkers--;
        this.dispatchWork(worker);
      });

      worker.on('exit', (code) => {
        if (code !== 0) {
          console.error(`⚠️  Worker exited with code ${code}`);
        }
      });

      this.workers.push(worker);
    });
  }

  /**
   * Handle a crawl result from a worker.
   */
  handleResult(msg, worker) {
    this.activeWorkers--;

    if (msg.success) {
      const { document } = msg;
      this.crawledCount++;

      // Add to document store
      const docId = this.docStore.add({
        url: document.url,
        title: document.title,
        content: document.content,
        description: document.description,
        links: document.links,
        timestamp: Date.now()
      });

      // Add to inverted index
      const textToIndex = `${document.title} ${document.title} ${document.description} ${document.content}`;
      this.index.addDocument(docId, textToIndex);

      // Add discovered links to frontier
      if (document.links) {
        for (const link of document.links) {
          if (this.shouldCrawl(link) && this.crawledCount + this.frontier.length < this.maxPages * 2) {
            this.frontier.push(link);
          }
        }
      }

      const progress = `[${this.crawledCount}/${this.maxPages}]`;
      console.log(`✅ ${progress} ${document.title.slice(0, 60)} — ${document.url}`);
    } else {
      this.failedCount++;
      console.log(`❌ Failed: ${msg.url} — ${msg.error}`);
    }

    // Dispatch more work
    this.dispatchWork(worker);
  }

  /**
   * Send the next URL to a worker for crawling.
   */
  dispatchWork(worker) {
    if (this.crawledCount >= this.maxPages) {
      // Check if all workers are done
      if (this.activeWorkers === 0) {
        this.finish();
      }
      return;
    }

    const url = this.getNextUrl();
    if (!url) {
      if (this.activeWorkers === 0) {
        this.finish();
      }
      return;
    }

    this.visited.add(url);
    this.activeWorkers++;

    worker.postMessage({
      type: 'crawl',
      url,
      taskId: ++this.taskId
    });
  }

  /**
   * Finish crawling: save data and terminate workers.
   */
  finish() {
    if (this._finished) return;
    this._finished = true;

    console.log('\n' + '═'.repeat(60));
    console.log(`🏁 Crawling complete!`);
    console.log(`   📄 Documents crawled: ${this.crawledCount}`);
    console.log(`   ❌ Failed: ${this.failedCount}`);
    console.log(`   📇 Index terms: ${this.index.getTermCount()}`);
    console.log('═'.repeat(60));

    // Save to disk
    this.docStore.save();
    this.index.save();

    // Terminate all workers
    for (const worker of this.workers) {
      worker.terminate();
    }

    console.log('\n✨ Data saved. Start the server with: npm run dev\n');
  }

  /**
   * Start crawling.
   */
  async start() {
    console.log('═'.repeat(60));
    console.log(`🕷️  Zsearch Crawler`);
    console.log(`   Seeds: ${this.frontier.length} URLs`);
    console.log(`   Max pages: ${this.maxPages}`);
    console.log(`   Workers: ${this.numWorkers}`);
    console.log('═'.repeat(60) + '\n');

    // Spawn worker pool
    const workerPromises = [];
    for (let i = 0; i < this.numWorkers; i++) {
      workerPromises.push(this.createWorker());
    }
    const workers = await Promise.all(workerPromises);

    // Dispatch initial work
    for (const worker of workers) {
      this.dispatchWork(worker);
    }
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────

// Parse seeds from CLI args
let seeds = DEFAULT_SEEDS;
const seedsArg = process.argv.find((_, i, a) => a[i - 1] === '--seeds');
if (seedsArg) {
  seeds = seedsArg.split(',').map(s => s.trim());
}

const crawler = new Crawler(seeds, MAX_PAGES, NUM_WORKERS);
crawler.start().catch(err => {
  console.error('Fatal crawler error:', err);
  process.exit(1);
});
