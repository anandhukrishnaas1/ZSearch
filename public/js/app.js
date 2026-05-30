const search = window.fetchResults;
const suggest = async (q) => {
  const res = await window.fetchSuggestions(q);
  return res.suggestions || [];
};
const api = { stats: window.fetchStats };

document.addEventListener('DOMContentLoaded', () => {
  // ─── DOM Elements ────────────────────────────────────────────────────────
  const homeView = document.getElementById('home-view');
  const resultsView = document.getElementById('results-view');
  
  const homeForm = document.getElementById('home-search-form');
  const homeInput = document.getElementById('home-search-input');
  const homeClearBtn = document.getElementById('home-clear-btn');
  const homeSuggestions = document.getElementById('home-suggestions');
  
  const resultsForm = document.getElementById('results-search-form');
  const resultsInput = document.getElementById('results-search-input');
  const resultsClearBtn = document.getElementById('results-clear-btn');
  const resultsSuggestions = document.getElementById('results-suggestions');
  
  const resultsMeta = document.getElementById('results-meta');
  const resultsList = document.getElementById('results-list');
  const skeleton = document.getElementById('results-skeleton');
  const noResults = document.getElementById('no-results');
  const pagination = document.getElementById('pagination');

  // State
  let currentQuery = '';
  let currentPage = 1;
  let currentTab = 'all';
  let suggestionTimeout = null;
  let activeSuggestionIndex = -1;

  // ─── Initialization ──────────────────────────────────────────────────────
  function init() {
    // Check URL params for deep linking
    const urlParams = new URLSearchParams(window.location.search);
    const q = urlParams.get('q');
    const p = parseInt(urlParams.get('page'), 10) || 1;

    if (q) {
      currentQuery = q;
      currentPage = p;
      resultsInput.value = q;
      homeInput.value = q;
      showView('results');
      performSearch(q, p);
    } else {
      showView('home');
    }

    // Load stats
    loadStats();

    // ── Form submissions ──
    homeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = homeInput.value.trim();
      if (q) navigateToSearch(q);
    });

    resultsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = resultsInput.value.trim();
      if (q) navigateToSearch(q);
    });

    // ── Input handlers (Clear button & Autocomplete) ──
    setupInput(homeInput, homeClearBtn, homeSuggestions, homeForm);
    setupInput(resultsInput, resultsClearBtn, resultsSuggestions, resultsForm);

    // ── Keyboard Shortcuts ──
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        const activeInput = homeView.classList.contains('active') ? homeInput : resultsInput;
        activeInput.focus();
      }
      if (e.key === 'Escape') {
        if (homeView.classList.contains('active')) {
          homeInput.value = '';
          homeInput.blur();
          homeClearBtn.classList.add('hidden');
          homeSuggestions.classList.add('hidden');
        } else {
          resultsInput.value = currentQuery; // Revert to current query
          resultsInput.blur();
          resultsSuggestions.classList.add('hidden');
        }
      }
    });

    // Handle back/forward buttons
    window.addEventListener('popstate', () => {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q');
      const p = parseInt(params.get('page'), 10) || 1;

      if (q) {
        currentQuery = q;
        currentPage = p;
        resultsInput.value = q;
        showView('results');
        performSearch(q, p, false);
      } else {
        showView('home');
      }
    });
    
    // Close suggestions on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-form') && !e.target.closest('.results-search-form')) {
        homeSuggestions.classList.add('hidden');
        resultsSuggestions.classList.add('hidden');
      }
    });

    // Tab switching
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentTab = tab.dataset.tab;
        
        if (currentQuery) {
          performSearch(currentQuery, 1);
        }
      });
    });
  }

  // ─── Input Setup (Autocomplete & Clear) ──────────────────────────────────
  function setupInput(input, clearBtn, suggestionsBox, form) {
    input.addEventListener('input', () => {
      const val = input.value;
      if (val.length > 0) {
        clearBtn.classList.remove('hidden');
      } else {
        clearBtn.classList.add('hidden');
        suggestionsBox.classList.add('hidden');
      }

      // Debounce autocomplete
      clearTimeout(suggestionTimeout);
      if (val.trim().length >= 2) {
        suggestionTimeout = setTimeout(() => fetchSuggestions(val, suggestionsBox, input), 150);
      } else {
        suggestionsBox.classList.add('hidden');
      }
    });

    clearBtn.addEventListener('click', () => {
      input.value = '';
      input.focus();
      clearBtn.classList.add('hidden');
      suggestionsBox.classList.add('hidden');
    });

    // Keyboard navigation for suggestions
    input.addEventListener('keydown', (e) => {
      if (suggestionsBox.classList.contains('hidden')) return;

      const items = suggestionsBox.querySelectorAll('.suggestion-item');
      if (items.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeSuggestionIndex = (activeSuggestionIndex + 1) % items.length;
        updateActiveSuggestion(items, input);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeSuggestionIndex = (activeSuggestionIndex - 1 + items.length) % items.length;
        updateActiveSuggestion(items, input);
      }
    });
  }

  function updateActiveSuggestion(items, input) {
    items.forEach(item => item.classList.remove('active'));
    if (activeSuggestionIndex >= 0) {
      items[activeSuggestionIndex].classList.add('active');
      input.value = items[activeSuggestionIndex].dataset.query;
    }
  }

  async function fetchSuggestions(query, suggestionsBox, input) {
    try {
      const results = await suggest(query);
      if (results.length > 0) {
        renderSuggestions(results, suggestionsBox, input);
      } else {
        suggestionsBox.classList.add('hidden');
      }
    } catch (err) {
      console.error('Suggest error:', err);
    }
  }

  function renderSuggestions(suggestions, box, input) {
    activeSuggestionIndex = -1;
    box.innerHTML = suggestions.map(s => `
      <div class="suggestion-item" data-query="${escapeHtml(s)}">
        <span>${escapeHtml(s)}</span>
      </div>
    `).join('');
    
    box.querySelectorAll('.suggestion-item').forEach(item => {
      item.addEventListener('click', () => {
        input.value = item.dataset.query;
        box.classList.add('hidden');
        navigateToSearch(item.dataset.query);
      });
    });
    
    box.classList.remove('hidden');
  }

  // ─── Search Execution ────────────────────────────────────────────────────
  function navigateToSearch(query, page = 1) {
    currentQuery = query;
    currentPage = page;
    
    // Update URL
    const url = new URL(window.location);
    url.searchParams.set('q', query);
    if (page > 1) url.searchParams.set('page', page);
    else url.searchParams.delete('page');
    window.history.pushState({}, '', url);

    showView('results');
    resultsInput.value = query;
    resultsInput.blur();
    resultsSuggestions.classList.add('hidden');
    homeSuggestions.classList.add('hidden');
    resultsClearBtn.classList.remove('hidden');

    performSearch(query, page);
  }

  async function performSearch(query, page, pushState = true) {
    // Show loading state
    resultsList.innerHTML = '';
    resultsMeta.innerHTML = '';
    pagination.innerHTML = '';
    noResults.classList.add('hidden');
    skeleton.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const data = await search(query, page);
      skeleton.classList.add('hidden');

      if (data.results.length === 0) {
        noResults.classList.remove('hidden');
        resultsMeta.innerHTML = `About 0 results (0.00 seconds)`;
        return;
      }

      // Render meta
      resultsMeta.innerHTML = `About ${data.total} results (${data.timing.toFixed(2)} seconds)`;

      // Render results with Google layout
      renderResults(data.results);

      // Render pagination
      renderPagination(data.total, page);

    } catch (err) {
      skeleton.classList.add('hidden');
      noResults.classList.remove('hidden');
      noResults.innerHTML = `<h2>Error</h2><p>${escapeHtml(err.message)}</p>`;
    }
  }

  function renderResults(results) {
    if (currentTab === 'images') {
      renderImagesGrid(results);
      return;
    } else if (currentTab === 'videos') {
      renderVideosList(results);
      return;
    } else if (currentTab !== 'all') {
      resultsList.innerHTML = `<div style="margin-left: 150px; margin-top: 2rem; color: #9aa0a6;">Not implemented in demo</div>`;
      return;
    }

    // Generate standard results
    const standardResultsHtml = results.map((result, i) => {
      const domain = extractDomain(result.url);
      return `
        <article class="result-item" style="animation-delay: ${i * 0.05}s">
          <div class="result-url">
            <span class="result-url-favicon">
              <img src="https://www.google.com/s2/favicons?domain=${domain}" alt="" style="width:16px;height:16px;border-radius:50%;">
            </span>
            <div class="result-url-text">
              <span class="result-url-domain">${domain}</span>
              <span>${truncateUrl(result.url)}</span>
            </div>
          </div>
          <h2 class="result-title">
            <a href="${escapeHtml(result.url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(result.title)}
            </a>
          </h2>
          <p class="result-snippet">${result.snippet || escapeHtml(result.description) || ''}</p>
        </article>
      `;
    });

    // Knowledge panel (using the first result's data)
    let knowledgePanel = '';
    if (results.length > 0) {
      const mainResult = results[0];
      knowledgePanel = `
        <div class="knowledge-panel">
          <div class="kp-images">
            <div class="kp-img mock-img-1"></div>
            <div class="kp-img mock-img-2"></div>
            <div class="kp-img mock-img-3"></div>
          </div>
          <div class="kp-content">
            <h2 class="kp-title">${escapeHtml(currentQuery.charAt(0).toUpperCase() + currentQuery.slice(1))}</h2>
            <p class="kp-type">Topic</p>
            <p class="kp-desc">${mainResult.snippet || escapeHtml(mainResult.description) || ''}</p>
            <div class="kp-fact"><b>Wikipedia:</b> <a href="${escapeHtml(mainResult.url)}">${escapeHtml(mainResult.title)}</a></div>
            <div class="kp-fact"><b>Source:</b> ${extractDomain(mainResult.url)}</div>
          </div>
        </div>
      `;
    }

    // Video widget mock
    const videoWidget = `
      <div class="video-widget result-item">
        <h3 class="widget-title">Videos</h3>
        <div class="video-carousel">
          <div class="video-card">
            <div class="video-thumb mock-vid-1"><span class="vid-duration">8:34</span></div>
            <div class="video-info">
              <div class="vid-title">All about ${escapeHtml(currentQuery)} for Kids</div>
              <div class="vid-channel">YouTube · Learn Bright</div>
              <div class="vid-date">10 Jan 2025</div>
            </div>
          </div>
          <div class="video-card">
            <div class="video-thumb mock-vid-2"><span class="vid-duration">6:05</span></div>
            <div class="video-info">
              <div class="vid-title">${escapeHtml(currentQuery)} Explained</div>
              <div class="vid-channel">YouTube · Happy Learning</div>
              <div class="vid-date">13 May 2024</div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Combine them in a layout
    let leftColumnHtml = standardResultsHtml[0];
    if (results.length > 1) {
      leftColumnHtml += videoWidget;
      leftColumnHtml += standardResultsHtml.slice(1).join('');
    }

    resultsList.innerHTML = `
      <div class="serp-layout">
        <div class="serp-left">
          ${leftColumnHtml}
        </div>
        <div class="serp-right">
          ${knowledgePanel}
        </div>
      </div>
    `;
  }

  function renderImagesGrid(results) {
    const imagesHtml = results.map((result, i) => {
      const domain = extractDomain(result.url);
      return `
        <article class="image-card" style="animation-delay: ${i * 0.05}s">
          <div class="image-thumb" style="background-image: url('https://picsum.photos/seed/${result.docId * 10}/300/200')"></div>
          <div class="image-info">
            <h3 class="image-title" title="${escapeHtml(result.title)}">${escapeHtml(result.title)}</h3>
            <p class="image-domain">${domain}</p>
          </div>
        </article>
      `;
    }).join('');

    resultsList.innerHTML = `<div class="images-grid" style="margin-left: 150px; padding-right: 2rem; margin-top: 1rem;">${imagesHtml}</div>`;
  }

  function renderVideosList(results) {
    const videosHtml = results.map((result, i) => {
      const domain = extractDomain(result.url);
      const minutes = Math.max(1, (result.score * 1000).toFixed(0));
      const seconds = Math.floor(Math.random() * 60).toString().padStart(2, '0');
      
      return `
        <article class="video-list-card" style="animation-delay: ${i * 0.05}s">
          <div class="video-list-thumb" style="background-image: url('https://picsum.photos/seed/${result.docId * 20}/320/180')">
            <span class="vid-duration">${minutes}:${seconds}</span>
          </div>
          <div class="video-list-info">
            <span class="result-url-domain" style="font-size:0.875rem; color:#bdc1c6; margin-bottom: 0.25rem">${domain}</span>
            <h3 class="video-list-title"><a href="${escapeHtml(result.url)}" style="color: #8ab4f8; text-decoration: none;" target="_blank">${escapeHtml(result.title)}</a></h3>
            <div class="video-list-meta">Uploaded by Wikipedia · 10 months ago</div>
            <p class="video-list-desc">${result.snippet || escapeHtml(result.description) || ''}</p>
          </div>
        </article>
      `;
    }).join('');

    resultsList.innerHTML = `<div class="videos-list" style="margin-left: 150px; margin-top: 1rem;">${videosHtml}</div>`;
  }

  function renderPagination(total, currentPage) {
    const totalPages = Math.ceil(total / 10);
    if (totalPages <= 1) return;

    let html = '';
    
    if (currentPage > 1) {
      html += `<a class="page-btn" data-page="${currentPage - 1}">Previous</a>`;
    }

    const start = Math.max(1, currentPage - 4);
    const end = Math.min(totalPages, start + 9);

    for (let i = start; i <= end; i++) {
      html += `<a class="page-btn ${i === currentPage ? 'active' : ''}" data-page="${i}">${i}</a>`;
    }

    if (currentPage < totalPages) {
      html += `<a class="page-btn" data-page="${currentPage + 1}">Next</a>`;
    }

    pagination.innerHTML = html;
    pagination.classList.remove('hidden');

    pagination.querySelectorAll('.page-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        if (btn.classList.contains('active')) return;
        const p = parseInt(btn.dataset.page, 10);
        navigateToSearch(currentQuery, p);
      });
    });
  }

  // ─── Utilities ───────────────────────────────────────────────────────────
  function showView(viewName) {
    homeView.classList.remove('active');
    resultsView.classList.remove('active');

    if (viewName === 'home') {
      homeView.classList.add('active');
      document.title = 'Zsearch — Search Engine';
      // Clear URL
      window.history.replaceState({}, '', '/');
      homeInput.focus();
    } else {
      resultsView.classList.add('active');
      document.title = `${currentQuery} - Zsearch`;
    }
  }

  async function loadStats() {
    try {
      const stats = await api.stats();
      if (stats) {
        document.getElementById('stat-docs').textContent = stats.documents;
        document.getElementById('stat-terms').textContent = stats.terms.toLocaleString();
        document.getElementById('stat-size').textContent = stats.indexSize;
        document.getElementById('home-stats').classList.remove('hidden');
      }
    } catch (e) {
      console.log('Could not load stats');
    }
  }

  function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
  }

  function truncateUrl(url) {
    try {
      const u = new URL(url);
      let path = u.pathname;
      if (path.length > 25) {
        path = path.substring(0, 25) + '...';
      }
      return u.origin + path;
    } catch {
      return url;
    }
  }

  function extractDomain(url) {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return url;
    }
  }

  // Boot
  init();
});
