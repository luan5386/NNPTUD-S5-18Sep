// app.js - fetch data from server and implement search + suggestions + range slider filter
const API_BASE = 'http://localhost:3000'; // server must be running (node main.js)
const searchInput = document.getElementById('search');
const suggestionsEl = document.getElementById('suggestions');
const postsContainer = document.getElementById('postsContainer');
const statusEl = document.getElementById('status');
const minRange = document.getElementById('minRange');
const maxRange = document.getElementById('maxRange');
const minValEl = document.getElementById('minVal');
const maxValEl = document.getElementById('maxVal');
const applyBtn = document.getElementById('applyFilters');
const resetBtn = document.getElementById('resetFilters');

// utils
const qs = (obj) => Object.keys(obj).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&');

function showStatus(txt){ statusEl.textContent = txt; }

// fetch posts with optional filters
async function fetchPosts({ title_like, views_gte, views_lte } = {}){
  try{
    showStatus('Đang tải...');
    const q = {};
    if(title_like) q.title_like = title_like;
    if(views_gte != null) q.views_gte = views_gte;
    if(views_lte != null) q.views_lte = views_lte;
    const url = API_BASE + '/posts' + (Object.keys(q).length ? ('?' + qs(q)) : '');
    const res = await fetch(url);
    if(!res.ok) throw new Error('Server trả về ' + res.status);
    const data = await res.json();
    showStatus('Đã tải ' + data.length + ' bài.');
    return Array.isArray(data) ? data : [];
  }catch(err){
    showStatus('Lỗi: ' + err.message);
    return [];
  }
}

// render posts to DOM
function renderPosts(posts){
  postsContainer.innerHTML = '';
  if(!posts.length){
    postsContainer.innerHTML = '<div class="status">Không có bài nào khớp.</div>';
    return;
  }
  for(const p of posts){
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `<h3>${escapeHtml(p.title || '(no-title)')}</h3>
                    <p>id: ${escapeHtml(p.id || '')}</p>
                    <p class="small">views: ${escapeHtml(String(p.views || 0))}</p>`;
    postsContainer.appendChild(el);
  }
}

// basic escape to avoid HTML injection
function escapeHtml(s){ return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

// debounce helper
function debounce(fn, wait=300){
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  }
}

// SUGGESTIONS: call server with title_like as user types
const fetchSuggestions = debounce(async (text) => {
  if(!text || text.length < 1){ suggestionsEl.classList.add('hidden'); return; }
  const posts = await fetchPosts({ title_like: text, views_gte: null, views_lte: null });
  // unique titles
  const uniq = [...new Map(posts.map(p => [p.title, p])).values()];
  suggestionsEl.innerHTML = '';
  if(uniq.length === 0){
    suggestionsEl.classList.add('hidden');
    return;
  }
  for(const p of uniq){
    const li = document.createElement('li');
    li.textContent = p.title;
    li.addEventListener('click', ()=>{
      searchInput.value = p.title;
      suggestionsEl.classList.add('hidden');
      doSearch(); // run search immediately on click
    });
    suggestionsEl.appendChild(li);
  }
  suggestionsEl.classList.remove('hidden');
}, 200);

// update slider labels & ensure min <= max
function updateRangeLabels(){
  let minV = Number(minRange.value);
  let maxV = Number(maxRange.value);
  if(minV > maxV){
    // swap to keep consistency
    const tmp = minV;
    minV = maxV;
    maxV = tmp;
  }
  minValEl.textContent = minV;
  maxValEl.textContent = maxV;
}

// perform search using current controls
const doSearch = debounce(async () => {
  const title = searchInput.value.trim();
  let minV = Number(minRange.value);
  let maxV = Number(maxRange.value);
  if(minV > maxV){ const t=minV; minV=maxV; maxV=t; }

  const posts = await fetchPosts({
    title_like: title ? title : undefined,
    views_gte: minV,
    views_lte: maxV
  });
  renderPosts(posts);
}, 200);

// events
searchInput.addEventListener('input', (e)=>{
  fetchSuggestions(e.target.value.trim());
  // also live-search (but debounced)
  doSearch();
});

searchInput.addEventListener('focus', ()=>{
  if(suggestionsEl.children.length) suggestionsEl.classList.remove('hidden');
});
document.addEventListener('click', (e)=>{
  if(!e.target.closest('.search-block')) suggestionsEl.classList.add('hidden');
});

[minRange, maxRange].forEach(el => {
  el.addEventListener('input', ()=>{
    updateRangeLabels();
    doSearch();
  });
});

applyBtn.addEventListener('click', ()=> doSearch());
resetBtn.addEventListener('click', ()=>{
  minRange.value = 0;
  maxRange.value = 6000;
  searchInput.value = '';
  updateRangeLabels();
  doSearch();
});

// init
(function init(){
  // set sensible defaults based on dataset: try fetch all posts once to compute suggested min/max
  (async ()=>{
    const all = await fetchPosts();
    // compute max view to set slider range better
    if(all.length){
      const views = all.map(p=>Number(p.views||0));
      const maxObserved = Math.max(...views);
      const suggestedMax = Math.max(6000, maxObserved);
      minRange.min = 0;
      maxRange.max = suggestedMax;
      maxRange.value = suggestedMax;
      updateRangeLabels();
    }
    renderPosts(all);
  })();
})();