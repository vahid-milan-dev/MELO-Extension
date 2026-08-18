const dashboardEl = document.getElementById("dashboard");
const searchInput = document.getElementById("search-input");
const searchResultsEl = document.getElementById("search-results");
let chromeTree = [];
let chromeLoaded = false;
let chromeLoading = false;
let chromeError = "";
let pendingConfirm = null;
let activeSearch = -1;
let blurActive = false;

const $ = id => document.getElementById(id);
const escapeHtml = s => { const d = document.createElement("div"); d.textContent = s ?? ""; return d.innerHTML; };
const icon = name => ({
  plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  folder:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5h6l2 2h9v8.8a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7zM3.5 7.5V5.7A1.7 1.7 0 0 1 5.2 4h4l2 2h6.6a1.7 1.7 0 0 1 1.7 1.7V9.5"/></svg>',
  eye:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>',
  eyeOff:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17.8 17.8 0 0 1-3.2 3.8M6.3 6.8C3.9 8.3 2.5 12 2.5 12s3.5 6 9.5 6c1.3 0 2.5-.3 3.6-.8"/></svg>',
  settings:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Z"/><path d="m19.4 15 .2.1 1.2 1-.9 1.6-1.5-.5a7.7 7.7 0 0 1-1.6.9l-.3 1.6h-1.9l-.3-1.6a7.7 7.7 0 0 1-1.7-.9l-1.4.5-.9-1.6 1.2-1a7.7 7.7 0 0 1-.2-1.9 7.7 7.7 0 0 1 .2-1.9l-1.2-1 .9-1.6 1.4.5a7.7 7.7 0 0 1 1.7-.9l.3-1.6h1.9l.3 1.6a7.7 7.7 0 0 1 1.6.9l1.5-.5.9 1.6-1.2 1a7.7 7.7 0 0 1 .2 1.9 7.7 7.7 0 0 1-.2 1.9Z"/></svg>'
}[name] || '');

function openModal(el){ el.classList.remove("hidden"); }
function closeModal(el){ if(el) el.classList.add("hidden"); }
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",e=>closeModal(e.target.closest(".modal-overlay"))));
document.querySelectorAll(".modal-overlay").forEach(o=>o.addEventListener("click",e=>{if(e.target===o)closeModal(o)}));

function loadChromeTree(){
  if(!chrome.bookmarks?.getTree) return Promise.reject(new Error("Chrome Bookmarks API unavailable"));
  return new Promise((resolve,reject)=>chrome.bookmarks.getTree(tree=>{
    const err=chrome.runtime.lastError;
    if(err) reject(new Error(err.message)); else resolve(tree||[]);
  }));
}
async function refreshChromeBookmarks(force=false){
  if(!SettingsController.current.showChromeBookmarks) return;
  if(chromeLoading) return;
  if(chromeLoaded&&!force) return;
  chromeLoading=true; chromeError=""; renderDashboard();
  try { chromeTree=await loadChromeTree(); chromeLoaded=true; }
  catch(err){ chromeTree=[]; chromeLoaded=true; chromeError="Chrome bookmarks could not be loaded. Check the extension bookmark permission."; console.warn("ＭΞｌO Chrome Bookmarks:",err); }
  finally { chromeLoading=false; renderDashboard(); }
}
function chromeCount(nodes){ let n=0; for(const x of nodes||[]){ if(x.url)n++; if(x.children)n+=chromeCount(x.children); } return n; }

function renderDashboard(){
  dashboardEl.innerHTML="";
  const s=SettingsController.current;
  const wrap=document.createElement("div");
  wrap.className="category-columns";
  const categories = BookmarkStore.categories;
  let visible=BookmarkStore.bookmarks;
  if(s.startPage==="favorites") visible=visible.filter(b=>b.favorite);
  for(const c of categories){
    const items=visible.filter(b=>b.categoryId===c.id);
    wrap.appendChild(renderCategory(c,items));
  }
  if(!categories.length) wrap.appendChild(empty("No categories yet. Use the folder button to create one."));
  dashboardEl.appendChild(wrap);
  if(s.showChromeBookmarks){
    if(chromeLoading) dashboardEl.appendChild(chromeLoadingState());
    else if(chromeError) dashboardEl.appendChild(empty(chromeError));
    else if(chromeLoaded) dashboardEl.appendChild(renderChromeTree());
    else refreshChromeBookmarks();
  }
  $("stat-count").textContent=BookmarkStore.bookmarks.length;
  $("stat-cats").textContent=BookmarkStore.categories.length;
  populateCategorySelect(); renderCategoryManageList(); renderBlurState();
}
function empty(text){const d=document.createElement("div");d.className="empty-state";d.textContent=text;return d;}
function chromeLoadingState(){const d=document.createElement("div");d.className="chrome-loading";d.innerHTML='<span class="loading-dot"></span> Loading Chrome bookmarks…';return d;}

function renderCategory(c,items){
  const s=SettingsController.current;
  if(s.favoritesFirst) items=[...items].sort((a,b)=>Number(b.favorite)-Number(a.favorite)||(a.order??0)-(b.order??0));
  const sec=document.createElement("section"); sec.className="category-block"; sec.dataset.categoryBlock=c.id;
  const collapsed=!!s.collapsed?.[c.id];
  const header=document.createElement("div"); header.className="category-header";
  header.innerHTML=`<div class="category-title-wrap"><button class="collapse-btn" data-action="collapse-cat" data-id="${c.id}" aria-expanded="${!collapsed}" title="Collapse category">${collapsed?"▶":"▼"}</button><span class="category-tag">${escapeHtml(c.name)}</span><span class="category-count">${items.length}</span></div><div class="category-actions"><button class="category-add-btn" data-action="add-to-cat" data-id="${c.id}" title="Add bookmark to ${escapeHtml(c.name)}">${icon("plus")}</button><button class="category-action-btn" data-action="rename-cat" data-id="${c.id}" title="Rename">✎</button><button class="category-action-btn" data-action="delete-cat" data-id="${c.id}" title="Delete">×</button></div>`;
  sec.appendChild(header);
  if(!collapsed){
    const list=document.createElement("div"); list.className="bookmark-list"; list.dataset.categoryId=c.id;
    if(!items.length) list.appendChild(empty("Empty category")); else items.forEach(b=>list.appendChild(renderBookmarkCard(b)));
    list.addEventListener("dragover",e=>{if(e.target.closest(".bookmark-card"))return;e.preventDefault();list.classList.add("drop-target")});
    list.addEventListener("dragleave",e=>{if(!list.contains(e.relatedTarget))list.classList.remove("drop-target")});
    list.addEventListener("drop",async e=>{if(e.target.closest(".bookmark-card"))return;e.preventDefault();list.classList.remove("drop-target");const id=e.dataTransfer.getData("text/plain");const dragged=BookmarkStore.find(id);if(dragged&&dragged.categoryId!==c.id){await BookmarkStore.moveBookmark(id,c.id);renderDashboard();}});
    sec.appendChild(list);
  }
  return sec;
}
function renderBookmarkCard(b){
  const s=SettingsController.current;
  const isChrome=b.source==="chrome";
  const card=document.createElement("div");
  card.className=`bookmark-card${b.favorite?" favorite":""}${isChrome?" chrome-bookmark-card":""}`;
  card.draggable=!isChrome; card.dataset.id=b.id; card.dataset.categoryId=b.categoryId||"";
  card.innerHTML=`${s.showFavicons?`<img class="bookmark-favicon" src="${faviconUrl(b.url)}" alt="" onerror="this.style.visibility='hidden'">`:""}<div class="bookmark-text"><div class="bookmark-name" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</div>${s.showHoverUrl?`<div class="bookmark-url">${escapeHtml(shortUrl(b.url))}</div>`:""}</div>${!isChrome?`<button class="star-btn ${b.favorite?"active":""}" data-action="favorite-bm" data-id="${b.id}" title="Favorite" aria-label="Favorite">${b.favorite?"★":"☆"}</button><div class="bookmark-controls"><button data-action="edit-bm" data-id="${b.id}" title="Edit" aria-label="Edit">✎</button><button data-action="delete-bm" data-id="${b.id}" title="Delete" aria-label="Delete">×</button></div>`:""}`;
  card.addEventListener("click",e=>{if(e.target.closest("button"))return;window.location.href=b.url;});
  if(!isChrome){
    card.addEventListener("dragstart",e=>{e.dataTransfer.setData("text/plain",b.id);e.dataTransfer.effectAllowed="move";card.classList.add("dragging")});
    card.addEventListener("dragend",()=>card.classList.remove("dragging"));
    card.addEventListener("dragover",e=>{e.preventDefault();card.classList.add("drag-over")});
    card.addEventListener("dragleave",()=>card.classList.remove("drag-over"));
    card.addEventListener("drop",async e=>{e.preventDefault();card.classList.remove("drag-over");const id=e.dataTransfer.getData("text/plain");if(!id||id===b.id)return;const dragged=BookmarkStore.find(id);if(!dragged)return;if(dragged.categoryId!==b.categoryId)await BookmarkStore.moveBookmark(id,b.categoryId);await BookmarkStore.reorder(id,b.id);renderDashboard()});
  }
  return card;
}

function renderChromeTree(){
  const sec=document.createElement("section"); sec.className="chrome-tree";
  const heading=document.createElement("div"); heading.className="category-header"; heading.innerHTML=`<div class="category-title-wrap"><span class="category-tag">CHROME BOOKMARKS</span><span class="category-count">${chromeCount(chromeTree)}</span></div><span class="settings-note">Read-only</span>`; sec.appendChild(heading);
  const root=document.createElement("div"); root.className="chrome-root-groups";
  const roots=chromeTree[0]?.children||[];
  for(const node of roots){ if(node.children) root.appendChild(renderChromeFolder(node,[])); }
  if(!root.children.length) root.appendChild(empty("No Chrome bookmark folders or items found."));
  sec.appendChild(root); return sec;
}
function renderChromeFolder(node,path){
  const section=document.createElement("section"); section.className="chrome-folder";
  const fullPath=[...path,node.title||"Folder"];
  const items=(node.children||[]).filter(x=>x.url);
  const folders=(node.children||[]).filter(x=>x.children);
  section.innerHTML=`<div class="chrome-folder-title"><span>${escapeHtml(fullPath.join(" / "))}</span><span class="category-count">${items.length+folders.reduce((n,f)=>n+chromeCount([f]),0)}</span></div>`;
  const list=document.createElement("div"); list.className="bookmark-list";
  items.forEach(x=>{const c=renderBookmarkCard({id:`chrome_${x.id}`,name:x.title||shortUrl(x.url),url:x.url,source:"chrome"});list.appendChild(c)});
  if(!items.length&&!folders.length) list.appendChild(empty("Empty folder"));
  section.appendChild(list);
  for(const folder of folders) section.appendChild(renderChromeFolder(folder,fullPath));
  return section;
}

function populateCategorySelect(selected){const s=$("bookmark-category"),cur=selected||s.value;s.innerHTML=BookmarkStore.categories.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");if(cur)s.value=cur;}
function renderCategoryManageList(){$("category-manage-list").innerHTML=BookmarkStore.categories.map(c=>`<div class="category-manage-item"><span>${escapeHtml(c.name)} <small>${BookmarkStore.getBookmarksByCategory(c.id).length}</small></span><button data-action="rename-cat" data-id="${c.id}" title="Rename">✎</button><button class="danger" data-action="delete-cat" data-id="${c.id}" title="Delete">×</button></div>`).join("")||'<div class="settings-note">No categories yet.</div>';}

function openBookmark(b={},categoryId){
  $("bookmark-modal-title").textContent=b.id?"EDIT BOOKMARK":"ADD BOOKMARK";
  $("bookmark-id").value=b.id||""; $("bookmark-name").value=b.name||""; $("bookmark-url").value=b.url||"";
  populateCategorySelect(categoryId||b.categoryId); openModal($("bookmark-modal")); setTimeout(()=>$('bookmark-name').focus(),40);
}
$("bookmark-form").addEventListener("submit",async e=>{e.preventDefault();const id=$("bookmark-id").value,name=$("bookmark-name").value.trim(),url=$("bookmark-url").value.trim(),categoryId=$("bookmark-category").value;if(!name||!url||!categoryId)return;if(id)await BookmarkStore.updateBookmark(id,{name,url,categoryId});else{const r=await BookmarkStore.addBookmark({name,url,categoryId});if(r?.duplicate){askConfirm(`Bookmark already exists: “${r.duplicate.name}”. Save another copy anyway?`,async()=>{BookmarkStore.bookmarks.push({id:uid("bm"),name,url:normalizeUrl(url),categoryId,favorite:false,order:Date.now()});await Store.setBookmarks(BookmarkStore.bookmarks);renderDashboard()});return}}closeModal($("bookmark-modal"));renderDashboard();});
function openCategory(c={}){$("category-modal-title").textContent=c.id?"RENAME CATEGORY":"NEW CATEGORY";$("category-id").value=c.id||"";$("category-name").value=c.name||"";openModal($("category-modal"));setTimeout(()=>$('category-name').focus(),40)}
$("category-form").addEventListener("submit",async e=>{e.preventDefault();const id=$("category-id").value,n=$("category-name").value.trim();if(id)await BookmarkStore.renameCategory(id,n);else if(n)await BookmarkStore.addCategory(n);closeModal($("category-modal"));renderDashboard();});

function askConfirm(message,fn){$("confirm-message").textContent=message;pendingConfirm=fn;openModal($("confirm-modal"));}
$("confirm-ok").onclick=async()=>{if(pendingConfirm)await pendingConfirm();pendingConfirm=null;closeModal($("confirm-modal"));renderDashboard();};

document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-action]"); if(!b)return;
  const a=b.dataset.action,id=b.dataset.id;
  if(a==="edit-bm"){e.preventDefault();openBookmark(BookmarkStore.find(id));}
  else if(a==="delete-bm"){e.preventDefault();const bm=BookmarkStore.find(id);if(bm)askConfirm(`Delete “${bm.name}”?`,()=>BookmarkStore.deleteBookmark(id));}
  else if(a==="favorite-bm"){e.preventDefault();await BookmarkStore.toggleFavorite(id);renderDashboard();}
  else if(a==="rename-cat"){e.preventDefault();openCategory(BookmarkStore.categories.find(c=>c.id===id));}
  else if(a==="delete-cat"){e.preventDefault();const c=BookmarkStore.categories.find(x=>x.id===id);if(c)askConfirm(`Delete “${c.name}” and its bookmarks?`,()=>BookmarkStore.deleteCategory(id));}
  else if(a==="collapse-cat"){const s=SettingsController.current;await SettingsController.update({collapsed:{...s.collapsed,[id]:!s.collapsed?.[id]}});renderDashboard();}
  else if(a==="add-to-cat"){e.preventDefault();openBookmark({},id);}
});

$("add-bookmark-fab").onclick=()=>openBookmark();
$("new-category-fab").onclick=()=>openCategory();
$("new-category-btn").onclick=()=>{closeSettings();openCategory();};
$("blur-btn").onclick=()=>{blurActive=!blurActive;renderBlurState();};
function renderBlurState(){document.querySelectorAll(".bookmark-card:not(.chrome-bookmark-card)").forEach(c=>c.classList.toggle("privacy-blur",blurActive));const b=$("blur-btn");b.classList.toggle("active",blurActive);b.innerHTML=icon(blurActive?"eyeOff":"eye");b.setAttribute("aria-label",blurActive?"Show bookmarks":"Blur bookmarks");b.title=blurActive?"Show bookmarks":"Blur bookmarks";}

searchInput.addEventListener("input",()=>{const t=searchInput.value.trim();if(!t){hideSearch();return}if(t.startsWith(":")){renderCommandSearch(t);return}renderSearch(Search.query(t,BookmarkStore.bookmarks,BookmarkStore.categories,SettingsController.current.showChromeBookmarks?chromeTree:[]));});
function renderSearch(results){activeSearch=-1;let html=results.slice(0,12).map((r,i)=>r.source==="category"?`<div class="search-result-item" data-index="${i}" data-category="${escapeHtml(r.categoryId)}"><span class="result-symbol">#</span><div><b>${escapeHtml(r.name)}</b><small>Category</small></div></div>`:`<div class="search-result-item" data-index="${i}" data-url="${escapeHtml(r.url)}"><img src="${faviconUrl(r.url)}" alt=""><div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.categoryName)} · ${escapeHtml(shortUrl(r.url))}</small></div></div>`).join("");if(!results.length){const q=searchInput.value.trim();html=`<div class="web-search-item" data-web="${escapeHtml(q)}"><span>⌕</span><div><b>Search the web</b><small>“${escapeHtml(q)}”</small></div></div>`}searchResultsEl.innerHTML=html;searchResultsEl.classList.remove("hidden");}
function hideSearch(){searchResultsEl.classList.add("hidden");searchResultsEl.innerHTML="";activeSearch=-1;}
function webSearch(q){if(q.trim())window.location.href=`https://www.google.com/search?q=${encodeURIComponent(q.trim())}`;}
searchResultsEl.onclick=e=>{const web=e.target.closest("[data-web]");if(web){webSearch(web.dataset.web);return}const c=e.target.closest("[data-command]");if(c){runCommand(c.dataset.command);return}const cat=e.target.closest("[data-category]");if(cat){hideSearch();document.querySelector(`[data-category-block="${CSS.escape(cat.dataset.category)}"]`)?.scrollIntoView({behavior:"smooth",block:"start"});return}const it=e.target.closest(".search-result-item");if(it&&it.dataset.url)window.location.href=it.dataset.url;};
document.addEventListener("click",e=>{if(!e.target.closest(".search-wrap"))hideSearch();});
searchInput.addEventListener("keydown",e=>{const items=searchResultsEl.querySelectorAll(".search-result-item");if(e.key==="ArrowDown"){e.preventDefault();if(items.length)activeSearch=(activeSearch+1)%items.length;updateSearch(items)}else if(e.key==="ArrowUp"){e.preventDefault();if(items.length)activeSearch=(activeSearch-1+items.length)%items.length;updateSearch(items)}else if(e.key==="Enter"){if(searchInput.value.trim().startsWith(":")){runCommand(searchInput.value.trim());return}if(activeSearch>=0&&items[activeSearch]){const selected=items[activeSearch];if(selected.dataset.category){hideSearch();document.querySelector(`[data-category-block="${CSS.escape(selected.dataset.category)}"]`)?.scrollIntoView({behavior:"smooth",block:"start"});}else if(selected.dataset.url)window.location.href=selected.dataset.url;}else if(items.length===1){const selected=items[0];if(selected.dataset.category){hideSearch();document.querySelector(`[data-category-block="${CSS.escape(selected.dataset.category)}"]`)?.scrollIntoView({behavior:"smooth",block:"start"});}else if(selected.dataset.url)window.location.href=selected.dataset.url;}else if(!items.length)webSearch(searchInput.value.trim())}else if(e.key==="Escape"){hideSearch();searchInput.blur();}});
function updateSearch(items){items.forEach((x,i)=>x.classList.toggle("active",i===activeSearch));items[activeSearch]?.scrollIntoView({block:"nearest"});}

const commands=["Add Bookmark","Open Settings","Toggle Blur","Create Category","Toggle Theme","Export Data"];
function openPalette(){$("command-palette").classList.remove("hidden");$("command-input").value="";renderCommands("");setTimeout(()=>$('command-input').focus(),20)}
function closePalette(){closeModal($("command-palette"));}
function renderCommands(q){const a=commands.filter(x=>x.toLowerCase().includes(q.toLowerCase()));$("command-list").innerHTML=a.map(x=>`<button class="command-item" data-command="${x}">${x}</button>`).join("")}
$("command-input").addEventListener("input",e=>renderCommands(e.target.value));$("command-input").addEventListener("keydown",e=>{if(e.key==="Escape")closePalette();if(e.key==="Enter"){const x=$("command-list").querySelector(".command-item");if(x)runCommand(x.dataset.command)}});$("command-list").onclick=e=>{const x=e.target.closest("[data-command]");if(x)runCommand(x.dataset.command)};
function renderCommandSearch(q){const map={":add":"Add Bookmark",":settings":"Open Settings",":blur":"Toggle Blur",":export":"Export Data"};const hits=Object.entries(map).filter(([k])=>k.startsWith(q.toLowerCase()));searchResultsEl.innerHTML=hits.map(([k,v])=>`<div class="search-result-item command-search" data-command="${v}"><div><b>${k}</b><small>${v}</small></div></div>`).join("")||`<div class="search-empty">No command</div>`;searchResultsEl.classList.remove("hidden");}
function runCommand(cmd){hideSearch();closePalette();switch(cmd){case"Add Bookmark":openBookmark();break;case"Open Settings":openSettings();break;case"Toggle Blur":blurActive=!blurActive;renderBlurState();break;case"Create Category":openCategory();break;case"Toggle Theme":SettingsController.update({theme:SettingsController.current.theme==="dark"?"light":"dark"});BackgroundFX.restart();break;case"Export Data":exportData();break;}}

function openSettings(){$("settings-panel").classList.remove("hidden");}
function closeSettings(){closeModal($("settings-panel"));}
$("settings-btn").onclick=openSettings;$("settings-close").onclick=closeSettings;

const settingMap={"bg-style-select":"bgStyle","theme-select":"theme","density-select":"density","toggle-clock":"showClock","toggle-24h":"clock24","toggle-status":"showStatus","toggle-chrome-bookmarks":"showChromeBookmarks","toggle-favicons":"showFavicons","toggle-hover-url":"showHoverUrl","toggle-favorites-first":"favoritesFirst","toggle-animations":"animations","toggle-privacy-blur":"privacyBlur","start-page":"startPage","card-transparency":"cardTransparency","card-border":"cardBorder","card-radius":"cardRadius"};
for(const [id,key] of Object.entries(settingMap))$(id).addEventListener("change",async e=>{await SettingsController.update({[key]:e.target.type==="checkbox"?e.target.checked:e.target.value});if(key==="bgStyle"||key==="theme"||key==="animations")BackgroundFX.restart();if(key==="showChromeBookmarks"){chromeLoaded=false;chromeError="";chromeTree=[];if(e.target.checked)await refreshChromeBookmarks(true);else renderDashboard();}else if(["density","showFavicons","showHoverUrl","favoritesFirst","startPage","cardBorder","cardRadius"].includes(key))renderDashboard();if(key==="privacyBlur"){blurActive=e.target.checked;renderBlurState();}});
$("accent-swatches").onclick=async e=>{const x=e.target.closest(".swatch");if(x){await SettingsController.update({accent:x.dataset.accent});BackgroundFX.restart();tickClock();}};
$("custom-color").oninput=async e=>{await SettingsController.update({accent:"custom",customAccent:e.target.value});BackgroundFX.restart();tickClock();};
$("reset-settings-btn").onclick=()=>askConfirm("Reset all ＭΞｌO data and restore the default seed? Your actual Chrome bookmarks will not be changed.",async()=>{await BookmarkStore.resetAll();await SettingsController.load();blurActive=SettingsController.current.privacyBlur;SettingsController.apply();chromeLoaded=false;chromeTree=[];chromeError="";renderDashboard();BackgroundFX.restart();});
$("export-btn").onclick=exportData;
$("import-btn").onclick=()=>$("import-file").click();
$("import-file").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const d=JSON.parse(await file.text());if(!Array.isArray(d.bookmarks)||!Array.isArray(d.categories)||!d.settings)throw new Error("Invalid backup");askConfirm("Import this backup? Existing ＭΞｌO data will be replaced.",async()=>{await Store.setBookmarks(d.bookmarks);await Store.setCategories(d.categories);await Store.setSettings({...DEFAULT_SETTINGS,...d.settings});await BookmarkStore.load();await SettingsController.load();SettingsController.apply();renderDashboard();});}catch(err){alert("Invalid ＭΞｌO backup file.");}e.target.value="";};
async function exportData(){const d=await Store.exportData();const blob=new Blob([JSON.stringify(d,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="melo-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);}

function tickClock(){const n=new Date(),s=SettingsController.current;if(!s)return;const h=s.clock24?String(n.getHours()).padStart(2,"0"):String((n.getHours()%12)||12).padStart(2,"0");$("clock").innerHTML=`<strong>${h}:${String(n.getMinutes()).padStart(2,"0")}</strong><small>${n.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</small>`;}
setInterval(tickClock,1000);
document.addEventListener("keydown",e=>{const typing=["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName);if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();searchInput.focus();searchInput.select()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="b"){e.preventDefault();openBookmark()}else if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==="p"){e.preventDefault();openPalette()}else if(e.key==="Escape"){document.querySelectorAll(".modal-overlay:not(.hidden)").forEach(closeModal);closeSettings();if(!typing)hideSearch();}});

const BackgroundFX={canvas:$('bg-grid'),ctx:null,raf:null,particles:[],init(){this.ctx=this.canvas.getContext("2d");addEventListener("resize",()=>{this.resize();this.restart()});this.resize();this.restart()},resize(){this.canvas.width=innerWidth*devicePixelRatio;this.canvas.height=innerHeight*devicePixelRatio;this.canvas.style.width=innerWidth+"px";this.canvas.style.height=innerHeight+"px";this.ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)},restart(){if(this.raf)cancelAnimationFrame(this.raf);this.raf=null;this.ctx.clearRect(0,0,innerWidth,innerHeight);if(SettingsController.current.bgStyle==="grid")this.drawGrid();else if(SettingsController.current.bgStyle==="particles"&&SettingsController.current.animations){this.initParticles();this.loop()}else if(SettingsController.current.bgStyle==="particles")this.drawStaticParticles()},color(){return SettingsController.current.accent==="custom"?SettingsController.current.customAccent:ACCENTS[SettingsController.current.accent]||ACCENTS.green},drawGrid(){const c=this.ctx,w=innerWidth,h=innerHeight,light=SettingsController.current.theme==="light";c.clearRect(0,0,w,h);c.strokeStyle=light?"rgba(30,55,52,.075)":"rgba(120,200,190,.055)";c.lineWidth=1;for(let x=0;x<w;x+=42){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(let y=0;y<h;y+=42){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}const g=c.createRadialGradient(w*.5,0,0,w*.5,0,h*.7);g.addColorStop(0,hexToRgba(this.color(),light?.055:.055));g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.fillRect(0,0,w,h)},initParticles(){const count=Math.min(64,Math.max(20,Math.floor(innerWidth*innerHeight/36000)));this.particles=Array.from({length:count},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.15+.35,vx:(Math.random()-.5)*.11,vy:(Math.random()-.5)*.11,a:Math.random()*.26+.1}))},drawStaticParticles(){const c=this.ctx,col=this.color();this.particles.length||this.initParticles();for(const p of this.particles){c.beginPath();c.arc(p.x,p.y,p.r,0,Math.PI*2);c.fillStyle=hexToRgba(col,p.a);c.fill()}},loop(){const c=this.ctx,col=this.color();c.clearRect(0,0,innerWidth,innerHeight);for(const p of this.particles){p.x+=p.vx;p.y+=p.vy;if(p.x<0)p.x=innerWidth;if(p.x>innerWidth)p.x=0;if(p.y<0)p.y=innerHeight;if(p.y>innerHeight)p.y=0;c.beginPath();c.arc(p.x,p.y,p.r,0,Math.PI*2);c.fillStyle=hexToRgba(col,p.a);c.fill()}this.raf=requestAnimationFrame(()=>this.loop())}};
function hexToRgba(hex,a){const h=hex.replace("#","");const n=parseInt(h.length===3?h.split("").map(x=>x+x).join(""):h,16);return`rgba(${n>>16},${n>>8&255},${n&255},${a})`}

async function bootstrap(){await SettingsController.load();await BookmarkStore.load();blurActive=SettingsController.current.privacyBlur;SettingsController.apply();BackgroundFX.init();renderDashboard();tickClock();if(SettingsController.current.showChromeBookmarks)refreshChromeBookmarks(true);}
bootstrap();
