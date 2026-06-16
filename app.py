import os
import time
import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template

app = Flask(__name__)

# Simple cache structure
cache = {
    "data": None,
    "last_updated": 0
}
CACHE_DURATION_SECS = 300 # 5 minutes

def fetch_and_parse_feed():
    current_time = time.time()
    if cache["data"] is not None and (current_time - cache["last_updated"]) < CACHE_DURATION_SECS:
        print("Serving feed from cache.")
        return cache["data"]
        
    print("Fetching fresh feed from Google Cloud.")
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url, timeout=15)
    response.raise_for_status()
    
    namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
    root = ET.fromstring(response.content)
    
    release_notes = []
    item_counter = 0
    
    for entry in root.findall('atom:entry', namespaces):
        title_elem = entry.find('atom:title', namespaces)
        updated_elem = entry.find('atom:updated', namespaces)
        link_elem = entry.find('atom:link', namespaces)
        content_elem = entry.find('atom:content', namespaces)
        
        date_str = title_elem.text if title_elem is not None else ""
        updated_str = updated_elem.text if updated_elem is not None else ""
        link_url = link_elem.get('href') if link_elem is not None else ""
        content_html = content_elem.text if content_elem is not None else ""
        
        soup = BeautifulSoup(content_html, 'html.parser')
        h3s = soup.find_all('h3')
        
        if not h3s:
            text_content = soup.get_text(separator=' ').strip()
            item_counter += 1
            release_notes.append({
                'id': f"item-{item_counter}",
                'date': date_str,
                'updated': updated_str,
                'link': link_url,
                'type': 'General',
                'description': text_content,
                'html': content_html
            })
            continue
            
        for h3 in h3s:
            item_type = h3.get_text().strip()
            sibling_htmls = []
            sibling_texts = []
            sibling = h3.next_sibling
            while sibling and sibling.name != 'h3':
                if sibling.name:
                    sibling_htmls.append(str(sibling))
                    sibling_texts.append(sibling.get_text().strip())
                else:
                    val = str(sibling).strip()
                    if val:
                        sibling_texts.append(val)
                sibling = sibling.next_sibling
            
            description_text = " ".join([t for t in sibling_texts if t])
            description_html = "".join(sibling_htmls)
            
            item_counter += 1
            release_notes.append({
                'id': f"item-{item_counter}",
                'date': date_str,
                'updated': updated_str,
                'link': link_url,
                'type': item_type,
                'description': description_text,
                'html': f"<h3>{item_type}</h3>{description_html}"
            })
            
    cache["data"] = release_notes
    cache["last_updated"] = current_time
    return release_notes

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        from flask import request
        refresh = request.args.get('refresh', 'false').lower() == 'true'
        if refresh:
            cache["data"] = None # Invalidate cache
            
        notes = fetch_and_parse_feed()
        return jsonify({
            'status': 'success',
            'count': len(notes),
            'last_updated': cache["last_updated"],
            'data': notes
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
