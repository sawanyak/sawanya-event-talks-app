# BigQuery Release Notes Tracker

A sleek, modern web application built using Python Flask, plain HTML5, CSS3, and JavaScript that aggregates, filters, and shares Google BigQuery release notes.

## 🚀 Features

- **Split-Screen Dashboard Layout**: A premium dark-themed dashboard.
- **Granular Update Partitioning**: Converts multi-item daily release notes into separate, easy-to-read cards categorized as *Feature*, *Announcement*, *Issue*, or *Deprecation*.
- **Live Search & Category Filtering**: Instantly search updates using keywords or filter them by clicking category tabs.
- **Twitter/X Sharing Hub**: Select any release card to view the parsed HTML and draft a customized tweet.
  - Generates three draft presets: *Headline*, *Promo*, or *Short*.
  - A character limit indicator displays progress towards the 280-character maximum with a dynamic ring indicator.
  - Redirects securely to the official Twitter/X intent editor so no OAuth API keys/tokens are required.
- **Robust Caching**: Implements a 10-minute cache mechanism to avoid rate-limiting. A spinner-based **Refresh** button clears the cache and fetches live data.

## 🛠️ Installation & Setup

1. **Activate Virtual Environment**:
   ```bash
   source .venv/bin/activate
   ```

2. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Start the Application**:
   ```bash
   python app.py
   ```
   *(Note: The server runs on port `5001` to avoid macOS AirPlay Receiver conflicts).*

4. **Open in Browser**:
   Open [http://localhost:5001](http://localhost:5001) in your browser.

## 📂 Project Structure

- `app.py`: Flask backend, caches feed data and splits XML articles into individual updates.
- `requirements.txt`: Project dependencies.
- `templates/index.html`: Desktop/mobile split layout page.
- `static/css/style.css`: Glassmorphic styling, custom scrollbars, transitions, and theme.
- `static/js/app.js`: Fetches data, filters, updates card highlights, manages tweet draft presets, and calculates character limits.
