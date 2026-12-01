(() => {
  'use strict';
  const cfg = window.GALLERY_CONFIG || {};
  const configured = cfg.supabaseUrl && cfg.supabaseAnonKey && !cfg.supabaseUrl.includes('PASTE_') && !cfg.supabaseAnonKey.includes('PASTE_');
  const client = configured && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
  const $ = (id) => document.getElementById(id);
  const state = { user: null, items: [], visible: [], filter: 'all', viewerIndex: 0 };
  const bucket = cfg.bucket || 'gallery-media';
  $('brandName').textContent = (cfg.siteName || 'My Gallery').toUpperCase();
  document.title = cfg.siteName || 'My Personal Gallery';

  // Persist the visitor's theme choice on this device.
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function applyTheme(theme) {
    const light = theme === 'light';
    document.body.classList.toggle('light', light);
    $('themeButton').textContent = light ? '☾' : '☼';
    $('themeButton').setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    $('themeButton').title = light ? 'Switch to dark mode' : 'Switch to light mode';
    if (themeMeta) themeMeta.setAttribute('content', light ? '#f6f3ed' : '#0b0b0d');
  }
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem('gallery-theme') || 'dark'; } catch (_) {}
  applyTheme(savedTheme);

  function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2600); }
  function showModal(id) { $(id).classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
  function hideModal(id) { $(id).classList.add('hidden'); if (!$('loginModal').classList.contains('hidden') || !$('uploadModal').classList.contains('hidden') || !$('viewer').classList.contains('hidden')) return; document.body.style.overflow = ''; }
  function escapeHtml(value='') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function prettyDate(value) { try { return new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}); } catch { return ''; } }
  function setAuthUI() { $('loginOpen').classList.toggle('hidden', !!state.user); $('uploadOpen').classList.toggle('hidden', !state.user); }

  async function loadGallery() {
    if (!client) { renderGallery(); $('galleryNote').textContent = 'Setup required: connect your Supabase project to load your collection.'; return; }
    const { data, error } = await client.from('media').select('*').order('created_at', { ascending: false });
    if (error) { console.error(error); $('galleryNote').textContent = 'Could not load gallery. Check the Supabase setup and database policies.'; return; }
    state.items = (data || []).map(item => ({...item, url: null}));
    // Use short-lived signed URLs for both public and private files. Storage RLS
    // permits visitors to sign only files whose media row is marked public.
    await Promise.all(state.items.map(async item => {
      const { data: signed } = await client.storage.from(bucket).createSignedUrl(item.storage_path, 3600);
      item.url = signed?.signedUrl || null;
    }));
    renderGallery();
  }

  function renderGallery() {
    const search = $('searchInput').value.trim().toLowerCase();
    const album = $('albumSelect').value;
    const sort = $('sortSelect').value;
    let items = state.items.filter(item => {
      const kindOk = state.filter === 'all' || item.kind === state.filter;
      const albumOk = album === 'all' || item.album === album;
      const searchOk = !search || `${item.title} ${item.album}`.toLowerCase().includes(search);
      const accessOk = item.visibility !== 'private' || !!state.user;
      return kindOk && albumOk && searchOk && accessOk && !!item.url;
    });
    items.sort((a,b) => sort === 'oldest' ? new Date(a.created_at)-new Date(b.created_at) : sort === 'name' ? a.title.localeCompare(b.title) : new Date(b.created_at)-new Date(a.created_at));
    state.visible = items;
    const publicItems = state.items.filter(x => x.visibility !== 'private' || !!state.user);
    $('photoCount').textContent = publicItems.filter(x => x.kind === 'image').length;
    $('videoCount').textContent = publicItems.filter(x => x.kind === 'video').length;
    const albums = [...new Set(publicItems.map(x => x.album).filter(Boolean))].sort();
    const currentAlbum = $('albumSelect').value;
    $('albumSelect').innerHTML = '<option value="all">All albums</option>' + albums.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
    $('albumSelect').value = albums.includes(currentAlbum) ? currentAlbum : 'all';
    const grid = $('galleryGrid');
    if (!items.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-icon">✦</div><h3>${state.user ? 'Nothing here yet' : 'Your gallery is waiting'}</h3><p>${state.user ? 'Use “Add media” to upload your first photo or video.' : 'Media added by the gallery admin will appear here.'}</p></div>`;
      return;
    }
    grid.innerHTML = items.map((item,index) => {
      const thumb = item.kind === 'video' ? `<video src="${escapeHtml(item.url)}#t=0.1" muted preload="metadata" playsinline></video><span class="play-mark">▶</span>` : `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}" loading="lazy">`;
      return `<article class="media-card" data-index="${index}" tabindex="0" aria-label="Open ${escapeHtml(item.title)}"><div class="media-thumb">${thumb}<span class="media-kind">${item.kind === 'video' ? 'VIDEO' : 'PHOTO'}</span>${state.user ? `<button class="card-delete" data-delete="${escapeHtml(item.id)}" title="Delete media" aria-label="Delete ${escapeHtml(item.title)}">×</button>` : ''}</div><div class="media-info"><div class="media-title">${escapeHtml(item.title)}</div><div class="media-sub">${escapeHtml(item.album || 'Unsorted')} · ${prettyDate(item.created_at)}</div></div></article>`;
    }).join('');
    grid.querySelectorAll('.media-card').forEach(card => {
      const open = () => openViewer(Number(card.dataset.index));
      card.addEventListener('click', e => { if (!e.target.closest('[data-delete]')) open(); });
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    grid.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', async e => { e.stopPropagation(); await deleteItem(button.dataset.delete); }));
  }

  function openViewer(index) { if (!state.visible.length) return; state.viewerIndex = index; renderViewer(); $('viewer').classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
  function renderViewer() {
    const item = state.visible[state.viewerIndex]; if (!item) return;
    $('viewerContent').innerHTML = item.kind === 'video' ? `<video src="${escapeHtml(item.url)}" controls autoplay playsinline></video>` : `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}">`;
    $('viewerCaption').textContent = `${item.title} · ${item.album || 'Unsorted'}`;
    $('viewerPrev').disabled = state.visible.length < 2; $('viewerNext').disabled = state.visible.length < 2;
  }
  function closeViewer() { $('viewer').classList.add('hidden'); $('viewerContent').innerHTML = ''; document.body.style.overflow = ''; }
  $('viewerClose').addEventListener('click', closeViewer);
  $('viewerPrev').addEventListener('click', () => { state.viewerIndex = (state.viewerIndex - 1 + state.visible.length) % state.visible.length; renderViewer(); });
  $('viewerNext').addEventListener('click', () => { state.viewerIndex = (state.viewerIndex + 1) % state.visible.length; renderViewer(); });

  async function optimizeImage(file) {
    // Strict quality-preservation mode: upload the exact original file.
    // Re-encoding may change pixels or metadata, so no lossy conversion is attempted.
    return file;
  }

  async function uploadFiles(files) {
    if (!client || !state.user) throw new Error('Please sign in as the gallery admin first.');
    const album = $('albumInput').value.trim() || 'Unsorted';
    const visibility = $('visibilityInput').value;
    for (let i=0;i<files.length;i++) {
      const original = files[i];
      const processed = original.type.startsWith('image/') ? await optimizeImage(original) : original;
      const kind = processed.type.startsWith('video/') ? 'video' : 'image';
      const safeName = processed.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-').slice(-90);
      const path = `${state.user.id}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;
      $('uploadMessage').textContent = `Uploading ${i+1} of ${files.length}: ${original.name}`;
      const { error: storageError } = await client.storage.from(bucket).upload(path, processed, { upsert:false, contentType:processed.type || 'application/octet-stream', cacheControl:'3600' });
      if (storageError) throw storageError;
      const { error: dbError } = await client.from('media').insert({
        title: original.name.replace(/\.[^.]+$/,''), album, kind, visibility,
        storage_path:path, public_url:null,
        mime_type:processed.type, size_bytes:processed.size, owner_id:state.user.id
      });
      if (dbError) { await client.storage.from(bucket).remove([path]); throw dbError; }
    }
  }

  async function deleteItem(id) {
    if (!client || !state.user || !confirm('Delete this media permanently?')) return;
    const item = state.items.find(x => x.id === id); if (!item) return;
    const { error: storageError } = await client.storage.from(bucket).remove([item.storage_path]);
    if (storageError) { toast('Could not delete file: ' + storageError.message); return; }
    const { error } = await client.from('media').delete().eq('id',id);
    if (error) { toast('File deleted; metadata cleanup failed.'); console.error(error); }
    else toast('Media deleted.');
    await loadGallery();
  }

  $('loginOpen').addEventListener('click', () => { if (!client) { toast('Connect Supabase first. See README.'); return; } showModal('loginModal'); });
  $('uploadOpen').addEventListener('click', () => showModal('uploadModal'));
  document.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => hideModal(el.dataset.close)));
  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault(); if (!client) return;
    $('loginMessage').textContent = 'Signing in…';
    const { data, error } = await client.auth.signInWithPassword({email:$('emailInput').value,password:$('passwordInput').value});
    if (error) { $('loginMessage').textContent = error.message; return; }
    state.user = data.user; setAuthUI(); hideModal('loginModal'); $('loginForm').reset(); $('loginMessage').textContent = ''; toast('Admin signed in.'); await loadGallery();
  });
  $('uploadForm').addEventListener('submit', async e => {
    e.preventDefault(); const files = [...$('fileInput').files]; if (!files.length) return;
    $('uploadSubmit').disabled = true; $('uploadSubmit').textContent = 'Uploading…'; $('uploadMessage').textContent = 'Preparing upload…';
    try { await uploadFiles(files); $('uploadMessage').textContent = 'Upload complete.'; $('uploadForm').reset(); $('selectedFiles').textContent = 'No files selected'; hideModal('uploadModal'); toast('Your media has been added.'); await loadGallery(); }
    catch (error) { console.error(error); $('uploadMessage').textContent = error.message || 'Upload failed. Check storage limits and policies.'; }
    finally { $('uploadSubmit').disabled = false; $('uploadSubmit').textContent = 'Upload selected media'; }
  });
  $('fileInput').addEventListener('change', () => { const files=[...$('fileInput').files]; $('selectedFiles').textContent = files.length ? files.map(f=>`${f.name} (${(f.size/1024/1024).toFixed(2)} MB)`).join(' · ') : 'No files selected'; });
  $('searchInput').addEventListener('input',renderGallery); $('sortSelect').addEventListener('change',renderGallery); $('albumSelect').addEventListener('change',renderGallery);
  document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('.filter').forEach(x=>x.classList.remove('active')); button.classList.add('active'); state.filter=button.dataset.filter; renderGallery(); }));
  $('themeButton').addEventListener('click', () => {
    const nextTheme = document.body.classList.contains('light') ? 'dark' : 'light';
    applyTheme(nextTheme);
    try { localStorage.setItem('gallery-theme', nextTheme); } catch (_) {}
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeViewer(); hideModal('loginModal'); hideModal('uploadModal'); } if (!$('viewer').classList.contains('hidden') && e.key === 'ArrowLeft') $('viewerPrev').click(); if (!$('viewer').classList.contains('hidden') && e.key === 'ArrowRight') $('viewerNext').click(); });

  async function init() {
    if (!client) { setAuthUI(); renderGallery(); $('galleryNote').textContent = 'Connect Supabase to enable uploads, login and live gallery. Setup guide: README.md'; return; }
    const { data } = await client.auth.getSession(); state.user = data.session?.user || null; setAuthUI();
    client.auth.onAuthStateChange((_event,session) => { state.user=session?.user||null; setAuthUI(); setTimeout(loadGallery,0); });
    await loadGallery();
  }
  init();
})();
