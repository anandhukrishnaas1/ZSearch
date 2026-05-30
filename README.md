# Zsearch 🚀

A high-performance, Google-like search engine clone featuring a premium Dark Mode UI, autocomplete, and universal search layout. 

Zsearch was built to demonstrate core search engine mechanics (crawling, indexing, TF-IDF ranking) as well as live API proxying for real-time results. 

![Zsearch Demo](https://img.shields.io/badge/Status-Active-brightgreen) ![License](https://img.shields.io/badge/License-MIT-blue)

## ✨ Features

- **Google-like Dark Mode UI**: A meticulously crafted interface matching Google's dark theme aesthetics without relying on any external CSS frameworks (100% Vanilla CSS).
- **Universal Search Simulation**: Includes interactive tabs for "All", "Images", and "Videos", dynamically rendering mock image grids and video carousels alongside standard text results.
- **Knowledge Panel**: Generates a rich "About" panel on the right side of the results page for the top search hit, emulating Google's Knowledge Graph.
- **Live Autocomplete**: Real-time search suggestions as you type, powered by Wikipedia's Opensearch API with keyboard navigation support (↑/↓/Enter).
- **Live Search Results**: Proxies the Wikipedia Search API to deliver highly relevant, real-world results for any query instantly.
- **Core Engine (Educational)**: Contains a built-in multi-threaded web crawler (`worker_threads`) and a custom TF-IDF inverted index for indexing local documents.

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML5, CSS3, ES6 JavaScript
- **Backend**: Node.js, Express.js
- **Crawling/Parsing**: Cheerio (for HTML parsing), Node `worker_threads` (for parallel scraping)

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher)
- npm

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/anandhukrishnaas1/ZSearch.git
   cd ZSearch
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```
   *The server will start on `http://localhost:3000`.*

### Running the Crawler (Optional)

If you want to test the local inverted index capability, you can run the web crawler to build a local index of Wikipedia pages:

```bash
npm run crawl
```
This will spawn 4 worker threads, crawl pages via BFS, and generate an `index.json` and `documents.json` in the `/data` directory based on TF-IDF scoring.

## 📁 Project Structure

```
Zsearch/
├── public/                # Frontend assets
│   ├── css/
│   │   └── style.css      # Dark mode UI and layout
│   ├── js/
│   │   ├── api.js         # API client logic
│   │   └── app.js         # UI interactivity & rendering
│   └── index.html         # Main entry point
├── src/                   # Backend source code
│   ├── api/
│   │   ├── routes.js      # Express API endpoints
│   │   └── server.js      # Server initialization
│   ├── crawler/           # Multi-threaded crawler
│   ├── index/             # Inverted index & TF-IDF ranking
│   └── utils/             # Helpers (text processing, etc.)
└── package.json
```

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/anandhukrishnaas1/ZSearch/issues).

## 📝 License

This project is licensed under the MIT License.
