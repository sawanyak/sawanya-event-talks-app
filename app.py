import time
import os
import requests
import feedparser
from bs4 import BeautifulSoup
import re
import hashlib
import copy
from flask import Flask, render_template, jsonify, request
import urllib3

# Disable insecure request warning for fallback TLS verification bypass
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for parsed release notes
cache = {
    'data': [],
    'timestamp': 0
}
CACHE_DURATION = 600  # 10 minutes cache duration

def fetch_and_parse_feed():
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    
    # Try normal fetch first
    try:
        response = requests.get(FEED_URL, headers=headers, timeout=15)
    except requests.exceptions.SSLError:
        # Fallback to unverified request if corporate SSL verification intercepts
        response = requests.get(FEED_URL, headers=headers, timeout=15, verify=False)
    except Exception as e:
        raise Exception(f"Failed to connect to feed: {str(e)}")

    if response.status_code != 200:
        raise Exception(f"Feed server responded with status code {response.status_code}")
        
    feed_data = feedparser.parse(response.content)
    all_updates = []
    
    for entry in feed_data.entries:
        entry_date = entry.get('title', 'Unknown Date')
        content_html = entry.summary if 'summary' in entry else ''
        if not content_html and 'content' in entry and len(entry.content) > 0:
            content_html = entry.content[0].value
            
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, 'html.parser')
        headers = soup.find_all(['h2', 'h3', 'h4'])
        
        if not headers:
            text_content = re.sub(r'\s+', ' ', soup.get_text(separator=' ').strip())
            uid_hash = hashlib.md5(f"{entry_date}_General_{text_content[:50]}".encode('utf-8')).hexdigest()
            all_updates.append({
                'id': uid_hash,
                'date': entry_date,
                'type': 'General',
                'html': content_html,
                'text': text_content,
                'link': entry.get('link', '')
            })
            continue
            
        for header in headers:
            upd_type = header.get_text().strip()
            sibling_elements = []
            sibling = header.next_sibling
            while sibling and sibling.name not in ['h2', 'h3', 'h4']:
                sibling_elements.append(sibling)
                sibling = sibling.next_sibling
                
            sub_soup = BeautifulSoup('', 'html.parser')
            for el in sibling_elements:
                if el.name:
                    sub_soup.append(copy.copy(el))
                else:
                    sub_soup.append(el)
                    
            upd_html = str(sub_soup).strip()
            upd_text = re.sub(r'\s+', ' ', sub_soup.get_text(separator=' ').strip())
            
            if not upd_text:
                continue
                
            uid_hash = hashlib.md5(f"{entry_date}_{upd_type}_{upd_text[:50]}".encode('utf-8')).hexdigest()
            all_updates.append({
                'id': uid_hash,
                'date': entry_date,
                'type': upd_type,
                'html': upd_html,
                'text': upd_text,
                'link': entry.get('link', '')
            })
            
    return all_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = time.time()
    
    if force_refresh or not cache['data'] or (now - cache['timestamp'] > CACHE_DURATION):
        try:
            updates = fetch_and_parse_feed()
            cache['data'] = updates
            cache['timestamp'] = now
            return jsonify({
                'success': True,
                'data': updates,
                'source': 'network',
                'timestamp': now
            })
        except Exception as e:
            if cache['data']:
                return jsonify({
                    'success': True,
                    'data': cache['data'],
                    'source': 'stale_cache',
                    'timestamp': cache['timestamp'],
                    'warning': f"Failed to refresh, showing cached data. Error: {str(e)}"
                })
            return jsonify({
                'success': False,
                'error': f"Failed to retrieve feed: {str(e)}"
            }), 500
    else:
        return jsonify({
            'success': True,
            'data': cache['data'],
            'source': 'cache',
            'timestamp': cache['timestamp']
        })

if __name__ == '__main__':
    # Run the application
    app.run(debug=True, host='0.0.0.0', port=5001)
