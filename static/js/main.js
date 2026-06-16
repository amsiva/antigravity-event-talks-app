// DOM Element Selectors
const refreshBtn = document.getElementById('refresh-btn');
const refreshSpinner = document.getElementById('refresh-spinner');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const filterPillsContainer = document.getElementById('filter-pills');
const releasesGrid = document.getElementById('releases-grid');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const retryBtn = document.getElementById('retry-btn');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Stats Elements
const statsContainer = document.getElementById('stats-container');
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statIssues = document.getElementById('stat-issues');
const statOthers = document.getElementById('stat-others');
const lastUpdatedContainer = document.getElementById('last-updated-container');
const lastUpdatedTime = document.getElementById('last-updated-time');

// Dialog Elements
const tweetDialog = document.getElementById('tweet-dialog');
const closeDialogBtn = document.getElementById('close-dialog-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const submitTweetBtn = document.getElementById('submit-tweet-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const previewBadge = document.getElementById('preview-badge');
const previewDate = document.getElementById('preview-date');
const previewDesc = document.getElementById('preview-desc');
const charCounter = document.getElementById('char-counter');
const progressCircle = document.getElementById('progress-ring-circle');
const tweetWarning = document.getElementById('tweet-warning');

// Hashtag Checkboxes
const hashTagsList = [
  document.getElementById('tag-bq'),
  document.getElementById('tag-gcp'),
  document.getElementById('tag-data')
];

// Application State
let releases = [];
let filteredReleases = [];
let currentFilter = 'all';
let searchQuery = '';
let selectedNote = null;
let lastFocusedElement = null;

// Progress Ring Configuration
const CIRCLE_RADIUS = 14;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS; // ~87.96

// Initialize the progress ring
if (progressCircle) {
  progressCircle.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`;
  progressCircle.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;
}

// ----------------------------------------------------
// FETCH AND PARSE RELEASES
// ----------------------------------------------------
async function fetchReleases(bypassCache = false) {
  showState('loading');
  setSpinnerState(true);
  
  try {
    const url = bypassCache ? '/api/releases?refresh=true' : '/api/releases';
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    if (result.status === 'success') {
      releases = result.data;
      updateStats(releases);
      
      // Update last updated timestamp
      if (result.last_updated) {
        const date = new Date(result.last_updated * 1000);
        lastUpdatedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        lastUpdatedContainer.style.display = 'flex';
      }
      
      applyFiltersAndSearch();
    } else {
      throw new Error(result.message || 'Unknown server error');
    }
  } catch (error) {
    console.error('Error fetching release notes:', error);
    errorMessage.textContent = `Could not load release notes: ${error.message}`;
    showState('error');
  } finally {
    setSpinnerState(false);
  }
}

function setSpinnerState(isSpinning) {
  if (isSpinning) {
    refreshSpinner.classList.add('spinning');
    refreshBtn.disabled = true;
  } else {
    refreshSpinner.classList.remove('spinning');
    refreshBtn.disabled = false;
  }
}

function updateStats(items) {
  const total = items.length;
  const features = items.filter(i => i.type.toLowerCase() === 'feature').length;
  const issues = items.filter(i => ['issue', 'fixed', 'deprecation'].includes(i.type.toLowerCase())).length;
  const others = total - features - issues;
  
  statTotal.textContent = total;
  statFeatures.textContent = features;
  statIssues.textContent = issues;
  statOthers.textContent = others;
  
  statsContainer.style.display = 'grid';
}

// ----------------------------------------------------
// UI STATE CONTROLLER
// ----------------------------------------------------
function showState(state) {
  loadingState.style.display = state === 'loading' ? 'flex' : 'none';
  errorState.style.display = state === 'error' ? 'flex' : 'none';
  emptyState.style.display = state === 'empty' ? 'flex' : 'none';
  releasesGrid.style.display = state === 'grid' ? 'grid' : 'none';
}

// ----------------------------------------------------
// FILTER & SEARCH LOGIC
// ----------------------------------------------------
function applyFiltersAndSearch() {
  filteredReleases = releases.filter(note => {
    // 1. Filter by category
    const matchesFilter = currentFilter === 'all' || note.type.toLowerCase() === currentFilter.toLowerCase();
    
    // 2. Filter by search text
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
                          note.type.toLowerCase().includes(searchLower) ||
                          note.date.toLowerCase().includes(searchLower) ||
                          note.description.toLowerCase().includes(searchLower);
                          
    return matchesFilter && matchesSearch;
  });
  
  if (filteredReleases.length === 0) {
    showState('empty');
  } else {
    renderGrid(filteredReleases);
    showState('grid');
  }
}

// ----------------------------------------------------
// RENDER RELEASES GRID
// ----------------------------------------------------
function renderGrid(notes) {
  releasesGrid.innerHTML = '';
  
  notes.forEach(note => {
    const card = document.createElement('article');
    card.className = 'release-card';
    
    // Setup badge class & side-border color mapping
    let typeClass = 'badge-general';
    let typeColor = 'var(--color-general)';
    const typeLower = note.type.toLowerCase();
    
    if (typeLower === 'feature') {
      typeClass = 'badge-feature';
      typeColor = 'var(--color-feature)';
    } else if (typeLower === 'issue') {
      typeClass = 'badge-issue';
      typeColor = 'var(--color-issue)';
    } else if (typeLower === 'changed') {
      typeClass = 'badge-changed';
      typeColor = 'var(--color-changed)';
    } else if (typeLower === 'deprecation') {
      typeClass = 'badge-deprecation';
      typeColor = 'var(--color-deprecation)';
    } else if (typeLower === 'fixed') {
      typeClass = 'badge-fixed';
      typeColor = 'var(--color-fixed)';
    }
    
    card.style.setProperty('--color-type', typeColor);
    
    // Build Card Layout
    card.innerHTML = `
      <div class="card-header">
        <div class="card-meta">
          <span class="badge ${typeClass}">${note.type}</span>
          <span class="release-date">
            <i class="fa-regular fa-calendar"></i>
            ${note.date}
          </span>
        </div>
        <div class="card-actions">
          <a href="${note.link}" target="_blank" class="action-btn" title="View official release documentation" rel="noopener noreferrer">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
          <button class="action-btn tweet-btn-direct" title="Tweet about this update" data-id="${note.id}">
            <i class="fa-brands fa-x-twitter"></i>
          </button>
        </div>
      </div>
      <div class="card-content">
        ${note.html}
      </div>
    `;
    
    // Add Event Listener directly to Tweet Button
    const tweetBtn = card.querySelector('.tweet-btn-direct');
    tweetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      lastFocusedElement = tweetBtn; // Remember trigger element for accessibility
      openTweetDialog(note);
    });
    
    releasesGrid.appendChild(card);
  });
}

// ----------------------------------------------------
// TWEET MODAL & CHARACTER COUNTING LOGIC
// ----------------------------------------------------
function openTweetDialog(note) {
  selectedNote = note;
  
  // Update badge
  previewBadge.textContent = note.type;
  previewBadge.className = 'badge';
  const typeLower = note.type.toLowerCase();
  if (typeLower === 'feature') previewBadge.classList.add('badge-feature');
  else if (typeLower === 'issue') previewBadge.classList.add('badge-issue');
  else if (typeLower === 'changed') previewBadge.classList.add('badge-changed');
  else if (typeLower === 'deprecation') previewBadge.classList.add('badge-deprecation');
  else if (typeLower === 'fixed') previewBadge.classList.add('badge-fixed');
  else previewBadge.classList.add('badge-general');
  
  previewDate.textContent = note.date;
  previewDesc.textContent = note.description;
  
  // Compose default tweet text
  // Twitter treats any URL as 23 characters.
  // We want to format a neat tweet:
  // "BigQuery [Type]: [Desc] [Link] #[tags]"
  const typeLabel = note.type.toUpperCase();
  const rawDesc = note.description;
  const docLink = note.link;
  
  // Base text setup
  const header = `📢 BigQuery ${typeLabel} (${note.date}): `;
  
  // Determine hashtag lengths
  const activeTags = hashTagsList
    .filter(cb => cb.checked)
    .map(cb => cb.getAttribute('data-tag'))
    .join(' ');
  const tagsSegment = activeTags ? `\n\n${activeTags}` : '';
  
  // Calculate maximum allowed characters for description
  // Max Tweet = 280
  // t.co URL = 23
  // Overhead = header.length + Link (23) + tagsSegment.length + spaces
  const urlLength = 23;
  const overhead = header.length + urlLength + tagsSegment.length + 3; // +3 for spacing/newlines
  const maxDescLength = Math.max(10, 280 - overhead);
  
  let truncatedDesc = rawDesc;
  if (rawDesc.length > maxDescLength) {
    truncatedDesc = rawDesc.slice(0, maxDescLength - 3).trim() + '...';
  }
  
  const defaultTweet = `${header}${truncatedDesc}\n\n${docLink}${tagsSegment}`;
  tweetTextarea.value = defaultTweet;
  
  // Reset dialog view & open
  updateCharCount();
  tweetDialog.showModal();
}

function closeTweetDialog() {
  tweetDialog.close();
  selectedNote = null;
  if (lastFocusedElement) {
    lastFocusedElement.focus();
    lastFocusedElement = null;
  }
}

// Calculate Twitter-compliant character length (handling t.co wrapped URLs as 23 chars)
function getTwitterLength(text) {
  const urlRegex = /https?:\/\/[^\s]+/g;
  let len = text.length;
  let match;
  
  while ((match = urlRegex.exec(text)) !== null) {
    len = len - match[0].length + 23;
  }
  
  return len;
}

function updateCharCount() {
  const text = tweetTextarea.value;
  const count = getTwitterLength(text);
  const remaining = 280 - count;
  
  charCounter.textContent = remaining;
  
  // UI colors based on remaining count
  charCounter.classList.remove('warning', 'danger');
  submitTweetBtn.disabled = false;
  tweetWarning.style.display = 'none';
  
  if (remaining < 0) {
    charCounter.classList.add('danger');
    submitTweetBtn.disabled = true;
    tweetWarning.style.display = 'flex';
  } else if (remaining <= 20) {
    charCounter.classList.add('warning');
  }
  
  // Update progress ring SVG
  if (progressCircle) {
    const percentage = Math.min(100, (count / 280) * 100);
    const offset = CIRCLE_CIRCUMFERENCE - (percentage / 100) * CIRCLE_CIRCUMFERENCE;
    progressCircle.style.strokeDashoffset = offset;
    
    // Change progress circle color dynamically
    if (remaining < 0) {
      progressCircle.style.stroke = 'var(--color-issue)';
    } else if (remaining <= 20) {
      progressCircle.style.stroke = 'var(--color-deprecation)';
    } else {
      progressCircle.style.stroke = 'var(--twitter-blue)';
    }
  }
}

// Handle checkbox hashtag updates by modifying the textarea value dynamically
function handleHashtagToggle(checkbox) {
  if (!selectedNote) return;
  
  const tag = checkbox.getAttribute('data-tag');
  let text = tweetTextarea.value;
  
  if (checkbox.checked) {
    // Check if tag is already in text, if not, append it
    if (!text.includes(tag)) {
      text = text.trim() + ' ' + tag;
    }
  } else {
    // Remove the tag and clean up spaces
    const regex = new RegExp(`\\s*${tag}`, 'g');
    text = text.replace(regex, '').trim();
  }
  
  tweetTextarea.value = text;
  updateCharCount();
}

// ----------------------------------------------------
// EVENT LISTENERS
// ----------------------------------------------------
function setupEventListeners() {
  // Refresh Notes
  refreshBtn.addEventListener('click', () => fetchReleases(true));
  
  // Search Input
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
    applyFiltersAndSearch();
  });
  
  // Clear Search
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    applyFiltersAndSearch();
  });
  
  // Category Pills Filter
  filterPillsContainer.addEventListener('click', (e) => {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    
    // Toggle active classes
    filterPillsContainer.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    
    currentFilter = pill.getAttribute('data-filter');
    applyFiltersAndSearch();
  });
  
  // State Retry & Reset buttons
  retryBtn.addEventListener('click', () => fetchReleases(true));
  resetFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    
    filterPillsContainer.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    filterPillsContainer.querySelector('[data-filter="all"]').classList.add('active');
    currentFilter = 'all';
    
    applyFiltersAndSearch();
  });
  
  // Tweet Dialog close handlers
  closeDialogBtn.addEventListener('click', closeTweetDialog);
  cancelTweetBtn.addEventListener('click', closeTweetDialog);
  
  // Click outside dialog to close
  tweetDialog.addEventListener('click', (e) => {
    const rect = tweetDialog.getBoundingClientRect();
    const isInDialog = (
      rect.top <= e.clientY &&
      e.clientY <= rect.top + rect.height &&
      rect.left <= e.clientX &&
      e.clientX <= rect.left + rect.width
    );
    if (!isInDialog) {
      closeTweetDialog();
    }
  });
  
  // Textarea changes
  tweetTextarea.addEventListener('input', updateCharCount);
  
  // Hashtag checkbox changes
  hashTagsList.forEach(cb => {
    if (cb) {
      cb.addEventListener('change', () => handleHashtagToggle(cb));
    }
  });
  
  // Submit Tweet to X Intent
  submitTweetBtn.addEventListener('click', () => {
    const text = tweetTextarea.value;
    const count = getTwitterLength(text);
    
    if (count > 280) return; // Do not submit if invalid
    
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
    closeTweetDialog();
  });
}

// ----------------------------------------------------
// INITIALIZATION
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  fetchReleases();
});
