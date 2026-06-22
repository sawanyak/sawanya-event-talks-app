// State Management
let allReleases = [];
let filteredReleases = [];
let selectedRelease = null;
let currentPreset = 'headline'; // 'headline' | 'promotional' | 'short'

// UI Elements
const feedContainer = document.getElementById('feed-container');
const updatesList = document.getElementById('updates-list');
const skeletonLoader = document.getElementById('skeleton-loader');
const emptyState = document.getElementById('empty-state');

const searchInput = document.getElementById('search-input');
const searchClear = document.getElementById('search-clear');
const categoryTabs = document.querySelectorAll('.category-tab');

const btnRefresh = document.getElementById('btn-refresh');
const btnExport = document.getElementById('btn-export');
const btnThemeToggle = document.getElementById('btn-theme-toggle');
const themeIconSun = document.querySelector('.icon-sun');
const themeIconMoon = document.querySelector('.icon-moon');
const cacheStatus = document.getElementById('cache-status');

// Viewer UI Elements
const viewerPlaceholder = document.getElementById('viewer-placeholder');
const viewerActive = document.getElementById('viewer-active');
const viewTypeBadge = document.getElementById('view-type-badge');
const viewDate = document.getElementById('view-date');
const viewOriginalLink = document.getElementById('view-original-link');
const viewHtmlContent = document.getElementById('view-html-content');

// Composer UI Elements
const btnPresetHeadline = document.querySelector('[data-style="headline"]');
const btnPresetPromo = document.querySelector('[data-style="promotional"]');
const btnPresetShort = document.querySelector('[data-style="short"]');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountSpan = document.getElementById('char-count');
const btnTweet = document.getElementById('btn-tweet');
const progressCircle = document.getElementById('progress-circle');

// Toast Notification
const toastNotification = document.getElementById('toast-notification');
const toastMessage = document.getElementById('toast-message');

// Ring progress helper
const ringCircumference = 2 * Math.PI * 9; // radius is 9
if (progressCircle) {
    progressCircle.style.strokeDasharray = ringCircumference;
    progressCircle.style.strokeDashoffset = ringCircumference;
}

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleases();
    setupEventListeners();
});

// Setup Events
function setupEventListeners() {
    // Refresh Event
    btnRefresh.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Theme Toggle Event
    if (btnThemeToggle) {
        btnThemeToggle.addEventListener('click', () => {
            toggleTheme();
        });
    }

    // Export to CSV Event
    if (btnExport) {
        btnExport.addEventListener('click', () => {
            exportToCSV();
        });
    }

    // Search Box Events
    searchInput.addEventListener('input', () => {
        const query = searchInput.value;
        searchClear.style.display = query ? 'flex' : 'none';
        filterAndRender();
    });

    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchClear.style.display = 'none';
        searchInput.focus();
        filterAndRender();
    });

    // Category Tabs Events
    categoryTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            categoryTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            filterAndRender();
        });
    });

    // Tweet Preset Style Buttons
    document.querySelectorAll('.btn-preset').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.btn-preset').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentPreset = btn.getAttribute('data-style');
            applyTweetPreset();
        });
    });

    // Textarea character count
    tweetTextarea.addEventListener('input', () => {
        updateCharCount();
    });

    // Tweet Button click
    btnTweet.addEventListener('click', () => {
        const text = tweetTextarea.value.trim();
        if (text) {
            const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
            window.open(tweetUrl, '_blank', 'width=550,height=420');
            showToast('Opening Twitter/X composer...');
        }
    });
}

// Fetch releases from Flask API
async function fetchReleases(forceRefresh = false) {
    setLoading(true);
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        const result = await response.json();

        if (result.success) {
            allReleases = result.data;
            updateCacheBadge(result.source, result.timestamp);
            if (result.warning) {
                showToast(result.warning);
            } else if (forceRefresh) {
                showToast('Release notes updated successfully!');
            }
            filterAndRender();
        } else {
            showToast(`Error: ${result.error || 'Failed to fetch releases'}`);
            setEmptyState();
        }
    } catch (error) {
        showToast(`Network Error: ${error.message}`);
        setEmptyState();
    } finally {
        setLoading(false);
    }
}

// Loading state UI toggle
function setLoading(isLoading) {
    if (isLoading) {
        btnRefresh.classList.add('spinning');
        btnRefresh.disabled = true;
        skeletonLoader.style.display = 'block';
        updatesList.style.display = 'none';
        emptyState.style.display = 'none';
    } else {
        btnRefresh.classList.remove('spinning');
        btnRefresh.disabled = false;
        skeletonLoader.style.display = 'none';
    }
}

// Update cache source badge text
function updateCacheBadge(source, timestamp) {
    let sourceText = 'Live';
    if (source === 'cache') {
        sourceText = 'Cached';
    } else if (source === 'stale_cache') {
        sourceText = 'Stale Cache';
    }
    
    const dateStr = new Date(timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    cacheStatus.textContent = `${sourceText} (Updated ${dateStr})`;
}

// Filter and Render updates list
function filterAndRender() {
    const activeCategory = document.querySelector('.category-tab.active').getAttribute('data-category');
    const searchQuery = searchInput.value.toLowerCase().trim();

    filteredReleases = allReleases.filter(item => {
        // Match category
        const matchCategory = (activeCategory === 'ALL') || 
            (item.type.toLowerCase() === activeCategory.toLowerCase());
        
        // Match query
        const matchQuery = !searchQuery || 
            item.text.toLowerCase().includes(searchQuery) || 
            item.type.toLowerCase().includes(searchQuery) ||
            item.date.toLowerCase().includes(searchQuery);

        return matchCategory && matchQuery;
    });

    renderUpdatesList();
}

// Render the updates list inside LHS panel
function renderUpdatesList() {
    updatesList.innerHTML = '';
    
    if (filteredReleases.length === 0) {
        updatesList.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }

    emptyState.style.display = 'none';
    updatesList.style.display = 'flex';

    filteredReleases.forEach(item => {
        const card = document.createElement('article');
        card.className = 'release-card';
        if (selectedRelease && selectedRelease.id === item.id) {
            card.classList.add('selected');
        }

        const typeClass = item.type.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge ${typeClass}">${item.type}</span>
                    <span class="card-date">${item.date}</span>
                </div>
                <div class="card-actions">
                    <button class="card-action-copy" title="Copy text to clipboard" data-id="${item.id}">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                        </svg>
                    </button>
                    <button class="card-action-tweet" title="Compose tweet for this update" data-id="${item.id}">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="card-body">
                ${item.text}
            </div>
        `;

        // Card select click listener
        card.addEventListener('click', (e) => {
            // If clicked on copy button, copy text and stop propagation
            if (e.target.closest('.card-action-copy')) {
                e.stopPropagation();
                navigator.clipboard.writeText(item.text)
                    .then(() => {
                        showToast('Copied to clipboard!');
                    })
                    .catch(err => {
                        showToast('Failed to copy text.');
                    });
                return;
            }
            // If clicked on quick-tweet button, handle that first
            if (e.target.closest('.card-action-tweet')) {
                e.stopPropagation();
                selectRelease(item);
                setTimeout(() => {
                    tweetTextarea.focus();
                }, 100);
                return;
            }
            selectRelease(item);
        });

        updatesList.appendChild(card);
    });
}

// Select a release and show it on RHS
function selectRelease(release) {
    selectedRelease = release;
    
    // Highlight selected card on LHS
    document.querySelectorAll('.release-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    // Find rendering of this card to set selected class
    const cards = updatesList.querySelectorAll('.release-card');
    const index = filteredReleases.findIndex(r => r.id === release.id);
    if (index !== -1 && cards[index]) {
        cards[index].classList.add('selected');
    }

    // Show Details Pane
    viewerPlaceholder.style.display = 'none';
    viewerActive.style.display = 'flex';

    // Populate Reader Pane
    viewTypeBadge.className = `badge ${release.type.toLowerCase()}`;
    viewTypeBadge.textContent = release.type;
    viewDate.textContent = release.date;
    
    // Check link existence or fallback to standard release notes
    const entryLink = release.link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';
    viewOriginalLink.setAttribute('href', entryLink);
    
    // Load HTML details
    viewHtmlContent.innerHTML = release.html;

    // Reset preset style and draft tweet
    document.querySelectorAll('.btn-preset').forEach(b => b.classList.remove('active'));
    btnPresetHeadline.classList.add('active');
    currentPreset = 'headline';
    
    applyTweetPreset();
    
    // Scroll RHS panel to top
    document.querySelector('.viewer-reader').scrollTop = 0;
}

// Apply tweet text based on chosen style preset
function applyTweetPreset() {
    if (!selectedRelease) return;
    
    const type = selectedRelease.type;
    const text = selectedRelease.text;
    const date = selectedRelease.date;
    const link = selectedRelease.link || 'https://cloud.google.com/bigquery/docs/release-notes';
    
    let draft = '';
    
    // Truncate helper to ensure total fits 280
    // Twitter link is counted as 23 chars. Max text length is 280 - 23 - formatting spaces/lines.
    // Safe limit for pure string calculation is around 240.
    const maxTextLen = 230;
    const cleanText = text.length > maxTextLen ? text.substring(0, maxTextLen) + '...' : text;

    if (currentPreset === 'headline') {
        draft = `[BigQuery Release - ${type}] ${cleanText}\n\nRead more: ${link}`;
    } else if (currentPreset === 'promotional') {
        draft = `🚀 New BigQuery Update (${date})! 🚀\n\n📢 [${type}]: ${cleanText}\n\nDetails here: ${link}`;
    } else if (currentPreset === 'short') {
        // Just the headline, type, and url
        const shorterText = text.length > 150 ? text.substring(0, 150) + '...' : text;
        draft = `BigQuery Update [${type}]: ${shorterText} ${link}`;
    }

    tweetTextarea.value = draft;
    updateCharCount();
}

// Update Character count & progress ring
function updateCharCount() {
    const len = tweetTextarea.value.length;
    charCountSpan.textContent = `${len} / 280`;

    // Calculate ring offset
    const progress = Math.min(len / 280, 1.0);
    const offset = ringCircumference - (progress * ringCircumference);
    
    if (progressCircle) {
        progressCircle.style.strokeDashoffset = offset;
        
        // Change colors depending on length
        if (len > 280) {
            progressCircle.style.stroke = '#ef4444'; // Red
            charCountSpan.style.color = '#ef4444';
            btnTweet.disabled = true;
        } else if (len > 250) {
            progressCircle.style.stroke = '#f59e0b'; // Yellow warning
            charCountSpan.style.color = '#f59e0b';
            btnTweet.disabled = false;
        } else {
            progressCircle.style.stroke = '#4f46e5'; // Purple
            charCountSpan.style.color = 'var(--text-secondary)';
            btnTweet.disabled = false;
        }
    }
}

// Show Toast Alert
function showToast(message) {
    toastMessage.textContent = message;
    toastNotification.style.display = 'block';
    
    // Clear timeout if any
    if (window.toastTimeout) {
        clearTimeout(window.toastTimeout);
    }
    
    window.toastTimeout = setTimeout(() => {
        toastNotification.style.display = 'none';
    }, 4000);
}

// Set state when there's an error loading data
function setEmptyState() {
    skeletonLoader.style.display = 'none';
    updatesList.style.display = 'none';
    emptyState.style.display = 'flex';
}

// Export filtered releases to CSV file
function exportToCSV() {
    if (filteredReleases.length === 0) {
        showToast('No data to export.');
        return;
    }

    const headers = ['Date', 'Type', 'Description', 'Link'];
    const rows = filteredReleases.map(item => [
        item.date,
        item.type,
        item.text,
        item.link || 'https://cloud.google.com/bigquery/docs/release-notes'
    ]);

    // Construct CSV content
    const csvContent = [
        headers.join(','),
        ...rows.map(row => 
            row.map(val => {
                // Escape double quotes by doubling them, and wrap in double quotes
                const escaped = String(val).replace(/"/g, '""');
                return `"${escaped}"`;
            }).join(',')
        )
    ].join('\n');

    // Create file download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    // Set filename using current date
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('href', url);
    link.setAttribute('download', `bigquery_release_notes_${dateStr}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast(`Exported ${filteredReleases.length} updates to CSV.`);
}

// Initialize theme from localStorage
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
}

// Toggle light/dark theme
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    showToast(`Switched to ${newTheme} mode`);
}

// Apply theme attributes and update icon toggle states
function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);

    if (theme === 'light') {
        if (themeIconSun) themeIconSun.style.display = 'none';
        if (themeIconMoon) themeIconMoon.style.display = 'inline-block';
    } else {
        if (themeIconSun) themeIconSun.style.display = 'inline-block';
        if (themeIconMoon) themeIconMoon.style.display = 'none';
    }
}
