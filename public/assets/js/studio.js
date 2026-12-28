/* VITAURA Studio — no frameworks, no external JS libraries */
(() => {
  'use strict';

  const KEY_STORAGE = 'vitaura_studio_key';
  const PLATFORMS = ['instagram', 'facebook', 'tiktok', 'pinterest', 'x'];
  const FORMATS = ['carousel', 'single', 'reel', 'story', 'pin', 'thread'];
  const TONES = ['poetic', 'sensual', 'minimal', 'editorial', 'playful'];
  const STATUSES = ['draft', 'approved', 'scheduled', 'published', 'failed'];
  const AI_PROVIDERS = ['local', 'openai', 'anthropic', 'gemini'];

  const CONNECTIONS = {
    instagram: {
      label: 'Instagram',
      fields: [
        ['handle', 'Handle', 'text'],
        ['accessToken', 'Long-lived access token', 'password'],
        ['igUserId', 'Instagram Business Account ID', 'text']
      ],
      setup: 'Create a Meta Business app with the Instagram Graph API. Grant instagram_basic, instagram_content_publish and pages_show_list, exchange the short-lived token for a long-lived token, and link your Instagram Business or Creator account to a Facebook Page.'
    },
    facebook: {
      label: 'Facebook',
      fields: [
        ['handle', 'Page name', 'text'],
        ['pageId', 'Page ID', 'text'],
        ['accessToken', 'Page access token', 'password']
      ],
      setup: 'In your Meta Business app, add the Facebook Pages API with pages_manage_posts and pages_read_engagement. Generate a Page access token with publishing permission for the VITAURA Page.'
    },
    tiktok: {
      label: 'TikTok',
      fields: [
        ['handle', 'Handle', 'text'],
        ['accessToken', 'Access token', 'password'],
        ['openId', 'Open ID', 'text']
      ],
      setup: 'Register a TikTok Business API application, request video.publish, video.list and user.info.basic scopes, and authorize an approved TikTok Business account. Video publishing requires business verification.'
    },
    pinterest: {
      label: 'Pinterest',
      fields: [
        ['handle', 'Handle', 'text'],
        ['accessToken', 'OAuth access token', 'password'],
        ['boardId', 'Target board ID', 'text']
      ],
      setup: 'Configure a Pinterest OAuth app with pins:read, pins:write and boards:read scopes, connect the VITAURA account, and provide the board ID where pins should be saved.'
    },
    x: {
      label: 'X',
      fields: [
        ['handle', 'Handle', 'text'],
        ['bearerToken', 'Bearer token', 'password']
      ],
      setup: 'Create an X API v2 project with Read and write permissions and generate a user-context Bearer token. Posting requires an approved developer account and write access.'
    },
    webhook: {
      label: 'Webhook',
      fields: [
        ['handle', 'Label', 'text'],
        ['url', 'Webhook URL', 'url'],
        ['secret', 'Signing secret', 'password']
      ],
      setup: 'Create a Make or n8n scenario with a webhook trigger that receives each approved post and forwards it to your publishing flow. This is the easiest universal bridge for any channel.'
    }
  };

  const VIEW_META = {
    overview: ['CONTROL ROOM', 'Overview & Calendar', 'Your seven-day publishing agenda and content queue.'],
    ai: ['CONTENT ENGINE', 'AI Content Engine', 'Generate on-brand copy, build a content calendar, and choose your provider.'],
    brand: ['IDENTITY', 'Brand & Voice', 'Shape how VITAURA sounds and when content goes out.'],
    products: ['CATALOG', 'Products', 'The single catalog powering both the storefront and AI copy.'],
    connections: ['CHANNELS', 'Social Connections', 'Connect approved business accounts and test publishing.'],
    activity: ['DIAGNOSTICS', 'Activity Log', 'A chronological record of studio actions and publishing runs.']
  };

  let studioKey = localStorage.getItem(KEY_STORAGE) || '';
  let state = { brand: {}, products: [], journal: [], settings: {}, connections: {}, posts: [], activity: [], aiProviders: {}, stats: {} };
  let currentView = 'overview';
  let modalOpen = false;
  let busyCount = 0;
  let lastGenerated = [];
  let filters = { status: 'all', platform: 'all' };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function titleCase(str) {
    return String(str || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function splitList(value) {
    return String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
  }

  function asList(value) {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return splitList(value);
    return [];
  }

  function listText(value) {
    return Array.isArray(value) ? value.join(', ') : String(value || '');
  }

  function productById(id) {
    return (state.products || []).find((p) => p.id === id) || null;
  }

  function postProductName(post) {
    const product = productById(post.productId);
    return (product && product.name) || post.productName || 'Brand story';
  }

  function postDate(post) {
    const raw = post.scheduledAt || post.publishedAt || post.createdAt || post.created || '';
    if (!raw) return null;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function dayKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function timeText(d) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function dateTimeText(raw) {
    if (!raw) return 'Not scheduled';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function toDatetimeLocal(raw) {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day}T${h}:${min}`;
  }

  function fromDatetimeLocal(value) {
    if (!value) return '';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toISOString();
  }

  function nextPostingTime(platform) {
    const times = ((state.settings || {}).postingTimes || {})[platform] || [];
    const now = new Date();
    for (const t of times) {
      const parts = String(t).split(':').map(Number);
      if (parts.length < 2 || Number.isNaN(parts[0])) continue;
      const candidate = new Date(now);
      candidate.setHours(parts[0], parts[1] || 0, 0, 0);
      if (candidate.getTime() > now.getTime() + 5 * 60 * 1000) return candidate;
    }
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    if (times.length) {
      const parts = String(times[0]).split(':').map(Number);
      if (parts.length >= 2 && !Number.isNaN(parts[0])) {
        tomorrow.setHours(parts[0], parts[1] || 0, 0, 0);
        return tomorrow;
      }
    }
    tomorrow.setHours(12, 0, 0, 0);
    return tomorrow;
  }

  function statusPill(status) {
    const s = String(status || 'draft').toLowerCase();
    return `<span class="pill status-${esc(STATUSES.includes(s) ? s : 'draft')}">${esc(titleCase(s))}</span>`;
  }

  function platformBadge(platform) {
    return `<span class="platform-badge">${esc(titleCase(platform))}</span>`;
  }

  function stats() {
    const s = state.stats || {};
    const posts = state.posts || [];
    return {
      drafts: Number.isFinite(s.drafts) ? s.drafts : posts.filter((p) => p.status === 'draft').length,
      approved: Number.isFinite(s.approved) ? s.approved : posts.filter((p) => p.status === 'approved').length,
      scheduled: Number.isFinite(s.scheduled) ? s.scheduled : posts.filter((p) => p.status === 'scheduled').length,
      published: Number.isFinite(s.published) ? s.published : posts.filter((p) => p.status === 'published').length,
      failed: Number.isFinite(s.failed) ? s.failed : posts.filter((p) => p.status === 'failed').length
    };
  }

  /* ---------- Networking ---------- */

  class AuthError extends Error {}

  async function request(path, options = {}) {
    const { method = 'GET', body, noAuthRedirect = false } = options;
    const headers = { 'X-Vitaura-Key': studioKey };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let res;
    try {
      res = await fetch(path, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
    } catch (err) {
      throw new Error('Could not reach the studio server. Check that it is running.');
    }

    let data = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try { data = await res.json(); } catch (err) { data = null; }
    } else {
      const text = await res.text();
      if (text) data = { message: text.slice(0, 240) };
    }

    if (res.status === 401 || res.status === 403) {
      if (!noAuthRedirect) {
        studioKey = '';
        localStorage.removeItem(KEY_STORAGE);
        showGate('Your studio key was rejected. Enter it again to continue.');
      }
      throw new AuthError((data && (data.error || data.message)) || 'Unauthorized. Check your studio key.');
    }

    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data || {};
  }

  function startLoading() {
    $('#loadingBar').classList.add('is-active');
  }

  function stopLoading() {
    if (busyCount <= 0) $('#loadingBar').classList.remove('is-active');
  }

  async function runAction(btn, fn) {
    const el = btn && btn.closest ? btn : null;
    if (el) { el.disabled = true; el.classList.add('is-busy'); }
    busyCount++;
    startLoading();
    try {
      return await fn();
    } catch (err) {
      toast(err && err.message ? err.message : 'Something went wrong.', 'error');
      return null;
    } finally {
      if (el) { el.disabled = false; el.classList.remove('is-busy'); }
      busyCount--;
      stopLoading();
    }
  }

  /* ---------- Feedback ---------- */

  function toast(message, type = 'success') {
    const root = $('#toastRoot');
    const item = document.createElement('div');
    item.className = `toast toast-${type}`;
    item.textContent = message;
    root.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transition = 'opacity 0.25s ease';
      setTimeout(() => item.remove(), 260);
    }, 4200);
  }

  function confirmDialog(title, message, okLabel = 'Confirm') {
    return new Promise((resolve) => {
      const root = $('#confirmRoot');
      root.innerHTML = `
        <div class="modal-backdrop is-centered" data-confirm-backdrop>
          <div class="confirm-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
            <h2 class="confirm-title">${esc(title)}</h2>
            <p class="confirm-text">${esc(message)}</p>
            <div class="confirm-actions">
              <button class="btn btn-ghost" type="button" data-confirm="no">Cancel</button>
              <button class="btn btn-danger" type="button" data-confirm="yes">${esc(okLabel)}</button>
            </div>
          </div>
        </div>`;
      const finish = (value) => {
        root.innerHTML = '';
        resolve(value);
      };
      $('[data-confirm="yes"]', root).addEventListener('click', () => finish(true));
      $('[data-confirm="no"]', root).addEventListener('click', () => finish(false));
      $('[data-confirm-backdrop]', root).addEventListener('click', (e) => {
        if (e.target === $('[data-confirm-backdrop]', root)) finish(false);
      });
    });
  }

  function openModal({ title, subtitle, body, footer, centered = false, onMount }) {
    const root = $('#modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop${centered ? ' is-centered' : ''}" data-modal-backdrop>
        <div class="modal-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <div class="modal-head">
            <div>
              <h2 class="modal-title">${esc(title)}</h2>
              ${subtitle ? `<p class="modal-subtitle">${esc(subtitle)}</p>` : ''}
            </div>
            <button class="modal-close" type="button" data-modal-close aria-label="Close">&times;</button>
          </div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
        </div>
      </div>`;
    modalOpen = true;
    $$('[data-modal-close]', root).forEach((btn) => btn.addEventListener('click', closeModal));
    $('[data-modal-backdrop]', root).addEventListener('click', (e) => {
      if (e.target === $('[data-modal-backdrop]', root)) closeModal();
    });
    if (onMount) onMount(root);
  }

  function closeModal() {
    $('#modalRoot').innerHTML = '';
    modalOpen = false;
  }

  /* ---------- Auth ---------- */

  function showGate(message) {
    closeModal();
    $('#app').hidden = true;
    $('#authGate').hidden = false;
    const err = $('#authError');
    if (message) {
      err.textContent = message;
      err.hidden = false;
    } else {
      err.textContent = '';
      err.hidden = true;
    }
    $('#authKey').value = '';
    setTimeout(() => $('#authKey').focus(), 40);
  }

  function showApp() {
    $('#authGate').hidden = true;
    $('#app').hidden = false;
    $('#lastSync').textContent = `Synced ${timeText(new Date())}`;
    renderAll();
  }

  async function refreshState(silent = false) {
    const btn = $('#refreshBtn');
    const data = await runAction(btn, async () => {
      const result = await request('/api/state');
      state = result || state;
      $('#lastSync').textContent = `Synced ${timeText(new Date())}`;
      renderAll();
      return result;
    });
    if (data && !silent) toast('Studio state refreshed.', 'info');
    return data;
  }

  /* ---------- Navigation & chrome ---------- */

  function setView(view) {
    if (!VIEW_META[view]) view = 'overview';
    currentView = view;
    $$('.nav-item').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.view === view));
    $$('.view').forEach((el) => { el.hidden = el.dataset.view !== view; });
    const meta = VIEW_META[view];
    $('#topbarEyebrow').textContent = meta[0];
    $('#pageTitle').textContent = meta[1];
    $('#pageSubtitle').textContent = meta[2];
    renderView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderStatusPill() {
    const on = Boolean((state.settings || {}).autoPublish);
    const pill = $('#autoPublishPill');
    pill.className = `status-pill ${on ? 'pill-success' : 'pill-dark'}`;
    $('#autoPublishPillText').textContent = on ? 'ON' : 'OFF';
    $('#autoPublishHint').textContent = on
      ? 'Auto-publish active. Scheduled posts go live automatically.'
      : 'Approval required before publishing.';
  }

  function renderAll() {
    renderStatusPill();
    renderView(currentView);
  }

  function renderView(view) {
    if (view === 'overview') renderOverview();
    else if (view === 'ai') renderAI();
    else if (view === 'brand') renderBrand();
    else if (view === 'products') renderProducts();
    else if (view === 'connections') renderConnections();
    else if (view === 'activity') renderActivity();
  }

  /* ---------- 1. Overview / Calendar ---------- */

  function renderOverview() {
    const el = $('#view-overview');
    const s = stats();
    const posts = state.posts || [];

    const kpis = [
      ['Drafts', s.drafts, ''],
      ['Approved', s.approved, ''],
      ['Scheduled', s.scheduled, ''],
      ['Published', s.published, ''],
      ['Failed', s.failed, 'is-failed']
    ].map(([label, value, cls]) => `
      <div class="kpi-card ${cls}">
        <span class="kpi-label">${esc(label)}</span>
        <span class="kpi-value">${esc(value)}</span>
      </div>`).join('');

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today.getTime() + i * 86400000);
      const key = dayKey(d);
      const dayPosts = posts.filter((p) => {
        const pd = postDate(p);
        return (pd ? dayKey(pd) : dayKey(today)) === key;
      }).sort((a, b) => (postDate(a)?.getTime() || 0) - (postDate(b)?.getTime() || 0));
      days.push({ date: d, key, posts: dayPosts });
    }

    const agenda = days.map(({ date, key, posts: dayPosts }) => `
      <div class="agenda-day${key === dayKey(today) ? ' is-today' : ''}" data-day="${esc(key)}">
        <div class="agenda-day-head">
          <span class="agenda-weekday">${esc(date.toLocaleDateString([], { weekday: 'short' }))}</span>
          <span class="agenda-date">${esc(date.getDate())}</span>
        </div>
        <div class="stack" style="gap:8px;">
          ${dayPosts.length ? dayPosts.map((p) => {
            const pd = postDate(p);
            return `
              <div class="agenda-post" data-action="open-post" data-id="${esc(p.id)}" title="Open post editor">
                <div class="agenda-post-top">
                  ${platformBadge(p.platform)}
                  <span class="agenda-post-meta">${pd ? esc(timeText(pd)) : 'No time'}</span>
                </div>
                <div class="agenda-post-title">${esc(postProductName(p))}</div>
                <div>${statusPill(p.status)}</div>
                <div class="agenda-post-actions">
                  <button class="btn btn-xs btn-ghost" type="button" data-action="open-post" data-id="${esc(p.id)}">Review</button>
                  ${p.status !== 'published' ? `<button class="btn btn-xs btn-ghost" type="button" data-action="publish-post" data-id="${esc(p.id)}">Publish now</button>` : ''}
                  <button class="btn btn-xs btn-danger" type="button" data-action="delete-post" data-id="${esc(p.id)}">Delete</button>
                </div>
              </div>`;
          }).join('') : '<div class="agenda-empty">No posts scheduled</div>'}
        </div>
      </div>`).join('');

    const platformOptions = Array.from(new Set([...PLATFORMS, ...posts.map((p) => p.platform)])).filter(Boolean);
    const filtered = posts.filter((p) =>
      (filters.status === 'all' || p.status === filters.status) &&
      (filters.platform === 'all' || p.platform === filters.platform)
    ).sort((a, b) => (postDate(b)?.getTime() || 0) - (postDate(a)?.getTime() || 0));

    el.innerHTML = `
      <div class="kpi-strip">
        ${kpis}
        <div class="kpi-cta">
          <button class="btn btn-primary" type="button" data-action="generate-weekly">Generate weekly content</button>
        </div>
      </div>

      <div class="section-head">
        <div>
          <h2 class="section-title">Seven-day agenda</h2>
          <p class="section-note">Select any post to edit its copy, schedule, or publishing details.</p>
        </div>
        <button class="btn btn-ghost btn-sm" type="button" data-action="new-post">New post</button>
      </div>
      <div class="agenda-strip">${agenda}</div>

      <div class="section-head" style="margin-top:32px;">
        <div>
          <h2 class="section-title">All posts</h2>
          <p class="section-note">Filter the full content queue by status or channel.</p>
        </div>
      </div>
      <div class="filter-bar">
        <label class="field-label" for="filterStatus">Status</label>
        <select id="filterStatus" class="select">
          <option value="all">All statuses</option>
          ${STATUSES.map((s) => `<option value="${esc(s)}"${filters.status === s ? ' selected' : ''}>${esc(titleCase(s))}</option>`).join('')}
        </select>
        <label class="field-label" for="filterPlatform">Platform</label>
        <select id="filterPlatform" class="select">
          <option value="all">All platforms</option>
          ${platformOptions.map((p) => `<option value="${esc(p)}"${filters.platform === p ? ' selected' : ''}>${esc(titleCase(p))}</option>`).join('')}
        </select>
        <button class="btn btn-ghost btn-sm" type="button" data-action="apply-filters">Apply</button>
        <span class="filter-count">${esc(filtered.length)} of ${esc(posts.length)} posts</span>
      </div>
      ${filtered.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Content</th><th>Channel</th><th>Product</th><th>Status</th><th>Scheduled</th><th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((p) => `
                <tr>
                  <td class="cell-caption">
                    <strong>${esc(p.hook || postProductName(p))}</strong>
                    <span>${esc((p.caption || '').replace(/\s+/g, ' ')) || 'No caption'}</span>
                  </td>
                  <td class="nowrap">${platformBadge(p.platform)} <span class="subtle">${esc(titleCase(p.format || ''))}</span></td>
                  <td class="nowrap">${esc(postProductName(p))}</td>
                  <td>${statusPill(p.status)}</td>
                  <td class="nowrap subtle">${esc(dateTimeText(p.scheduledAt || p.publishedAt))}</td>
                  <td class="cell-actions">
                    <button class="btn btn-xs btn-ghost" type="button" data-action="open-post" data-id="${esc(p.id)}">Review</button>
                    ${p.status !== 'published' ? `<button class="btn btn-xs btn-ghost" type="button" data-action="publish-post" data-id="${esc(p.id)}">Publish now</button>` : ''}
                    <button class="btn btn-xs btn-danger" type="button" data-action="delete-post" data-id="${esc(p.id)}">Delete</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : '<div class="empty-state"><h3>No posts match these filters</h3><p class="subtle">Generate content in the AI Content Engine or create a post manually.</p></div>'}
    `;
  }

  /* ---------- Post detail modal ---------- */

  function postPreviewMarkup(post) {
    const slides = Array.isArray(post.carouselSlides) ? post.carouselSlides : [];
    const rawScript = post.reelScript || post.script;
    const script = Array.isArray(rawScript) ? rawScript : (typeof rawScript === 'string' && rawScript.trim() ? [rawScript] : []);
    if (!slides.length && !script.length) {
      return '<p class="subtle">No slide deck or reel script attached to this post.</p>';
    }
    const slideMarkup = slides.length ? `
      <div class="field-label" style="margin-bottom:6px;">Carousel slides</div>
      <ol class="slide-list">
        ${slides.map((s) => {
          if (s && typeof s === 'object') {
            return `<li><strong>${esc(s.heading || s.title || '')}</strong>${s.body ? `<br><span class="muted">${esc(s.body)}</span>` : ''}</li>`;
          }
          return `<li>${esc(s)}</li>`;
        }).join('')}
      </ol>` : '';
    const scriptMarkup = script.length ? `
      <div class="field-label" style="margin:12px 0 6px;">Reel script</div>
      <ol class="slide-list">
        ${script.map((s, i) => {
          if (s && typeof s === 'object') {
            const scene = s.scene != null ? `Scene ${esc(s.scene)} · ` : '';
            const parts = [s.visual, s.voiceover].filter(Boolean).map((v) => esc(v)).join(' — ');
            return `<li>${scene}${parts || esc(JSON.stringify(s))}${s.duration ? ` <span class="subtle">(${esc(s.duration)})</span>` : ''}</li>`;
          }
          return `<li>${esc(s)}</li>`;
        }).join('')}
      </ol>` : '';
    return slideMarkup + scriptMarkup;
  }

  function openPostModal(post) {
    const isNew = !post;
    const p = post || {
      platform: 'instagram',
      productId: '',
      format: 'carousel',
      status: 'draft',
      scheduledAt: '',
      caption: '',
      hook: '',
      hashtags: [],
      cta: '',
      altText: '',
      imagePrompt: '',
      carouselSlides: [],
      reelScript: ''
    };
    const productOptions = [
      '<option value="">Brand story / general</option>',
      ...(state.products || []).map((prod) => `<option value="${esc(prod.id)}"${p.productId === prod.id ? ' selected' : ''}>${esc(prod.name)}</option>`)
    ].join('');
    const failure = p.error || p.publishResult;
    const failureText = typeof failure === 'string' ? failure : failure ? JSON.stringify(failure, null, 2) : '';

    const body = `
      <div class="field-grid" style="margin-bottom:16px;">
        <div class="field">
          <label class="field-label" for="postPlatform">Platform</label>
          <select id="postPlatform" class="select">${PLATFORMS.map((x) => `<option value="${esc(x)}"${p.platform === x ? ' selected' : ''}>${esc(titleCase(x))}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label class="field-label" for="postProduct">Product</label>
          <select id="postProduct" class="select">${productOptions}</select>
        </div>
        <div class="field">
          <label class="field-label" for="postFormat">Format</label>
          <select id="postFormat" class="select">${FORMATS.map((x) => `<option value="${esc(x)}"${p.format === x ? ' selected' : ''}>${esc(titleCase(x))}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label class="field-label" for="postStatus">Status</label>
          <select id="postStatus" class="select">${STATUSES.map((x) => `<option value="${esc(x)}"${p.status === x ? ' selected' : ''}>${esc(titleCase(x))}</option>`).join('')}</select>
        </div>
      </div>
      <div class="field" style="margin-bottom:16px;">
        <label class="field-label" for="postScheduledAt">Scheduled for (local time)</label>
        <input id="postScheduledAt" class="input" type="datetime-local" value="${esc(toDatetimeLocal(p.scheduledAt))}">
      </div>
      <div class="stack" style="gap:14px;">
        <div class="field">
          <label class="field-label" for="postHook">Hook</label>
          <input id="postHook" class="input" type="text" value="${esc(p.hook || '')}" placeholder="Opening line that stops the scroll">
        </div>
        <div class="field">
          <label class="field-label" for="postCaption">Caption</label>
          <textarea id="postCaption" class="textarea" rows="6">${esc(p.caption || '')}</textarea>
        </div>
        <div class="field">
          <label class="field-label" for="postHashtags">Hashtags (comma-separated)</label>
          <input id="postHashtags" class="input" type="text" value="${esc(listText(p.hashtags))}" placeholder="#VITAURA, #QuietLuxury">
        </div>
        <div class="field-grid">
          <div class="field">
            <label class="field-label" for="postCta">Call to action</label>
            <input id="postCta" class="input" type="text" value="${esc(p.cta || '')}" placeholder="Explore the collection">
          </div>
          <div class="field">
            <label class="field-label" for="postAltText">Image alt text</label>
            <input id="postAltText" class="input" type="text" value="${esc(p.altText || '')}" placeholder="Accessible description">
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="postImagePrompt">Image prompt</label>
          <textarea id="postImagePrompt" class="textarea" rows="2">${esc(p.imagePrompt || '')}</textarea>
        </div>
      </div>
      <div class="divider"></div>
      <div class="section-head" style="margin-bottom:10px;"><h3 class="section-title" style="font-size:19px;">Slides &amp; script</h3></div>
      ${postPreviewMarkup(p)}
      ${failureText ? `<div class="divider"></div><div class="callout-error"><strong>Publishing result / error</strong><div class="preview-box" style="margin-top:8px;">${esc(failureText)}</div></div>` : ''}
    `;

    const footer = `
      <div>${isNew ? '' : '<button class="btn btn-danger btn-sm" type="button" data-action="post-delete" data-id="' + esc(p.id) + '">Delete</button>'}</div>
      <div class="row" style="gap:8px;">
        <button class="btn btn-ghost" type="button" data-action="post-save">Save</button>
        <button class="btn btn-bronze" type="button" data-action="post-approve-schedule">Approve &amp; Schedule</button>
        <button class="btn btn-primary" type="button" data-action="post-publish">Publish Now</button>
      </div>
    `;

    openModal({
      title: isNew ? 'New post' : 'Edit post',
      subtitle: isNew ? 'Create a social post for the VITAURA queue.' : `${titleCase(p.platform || 'Post')} · ${postProductName(p)} · ${titleCase(p.status || 'draft')}`,
      body,
      footer,
      onMount: () => {
        $('#modalRoot').dataset.postId = isNew ? '' : String(p.id);
        $('#modalRoot').dataset.postHashtagsIsArray = String(Array.isArray(p.hashtags));
      }
    });
  }

  function readPostForm() {
    const root = $('#modalRoot');
    const platform = $('#postPlatform', root).value;
    const status = $('#postStatus', root).value;
    let scheduledAt = fromDatetimeLocal($('#postScheduledAt', root).value);
    if (status === 'scheduled' && !scheduledAt) scheduledAt = nextPostingTime(platform).toISOString();
    const hashtagsRaw = $('#postHashtags', root).value;
    return {
      platform,
      productId: $('#postProduct', root).value || null,
      format: $('#postFormat', root).value,
      status,
      scheduledAt: scheduledAt || null,
      hook: $('#postHook', root).value.trim(),
      caption: $('#postCaption', root).value.trim(),
      hashtags: root.dataset.postHashtagsIsArray === 'false' ? hashtagsRaw : splitList(hashtagsRaw),
      cta: $('#postCta', root).value.trim(),
      altText: $('#postAltText', root).value.trim(),
      imagePrompt: $('#postImagePrompt', root).value.trim()
    };
  }

  async function savePostModal(btn) {
    const root = $('#modalRoot');
    const id = root.dataset.postId;
    const payload = readPostForm();
    const saved = await runAction(btn, async () => {
      const res = id
        ? await request(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
        : await request('/api/posts', { method: 'POST', body: payload });
      await refreshState(true);
      return (res && res.post) || (res && res.id ? res : payload);
    });
    if (saved) { toast('Post saved.'); closeModal(); }
    return saved;
  }

  async function approveAndSchedulePost(btn) {
    const root = $('#modalRoot');
    const id = root.dataset.postId;
    const payload = readPostForm();
    payload.status = 'scheduled';
    if (!payload.scheduledAt) payload.scheduledAt = nextPostingTime(payload.platform).toISOString();
    const saved = await runAction(btn, async () => {
      const res = id
        ? await request(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
        : await request('/api/posts', { method: 'POST', body: payload });
      await refreshState(true);
      return res;
    });
    if (saved) { toast('Post approved and scheduled.'); closeModal(); }
    return saved;
  }

  async function publishPostById(id, btn) {
    const result = await runAction(btn, async () => {
      const res = await request(`/api/posts/${encodeURIComponent(id)}/publish`, { method: 'POST' });
      if (res && res.ok === false) throw new Error(res.error || res.message || 'Publishing failed.');
      await refreshState(true);
      return res;
    });
    if (result) {
      const msg = (result && (result.message || result.error)) || 'Post published.';
      toast(msg, result && result.ok === false ? 'error' : 'success');
    }
    return result;
  }

  async function deletePostById(id, btn) {
    const ok = await confirmDialog('Delete post?', 'This removes the post from the content queue permanently.', 'Delete post');
    if (!ok) return;
    await runAction(btn, async () => {
      await request(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await refreshState(true);
    });
    toast('Post deleted.');
    if ($('#modalRoot').dataset.postId === String(id)) closeModal();
  }

  /* ---------- 2. AI Content Engine ---------- */

  function draftCard(p) {
    const tags = listText(p.hashtags);
    return `
      <article class="draft-card">
        <div class="draft-card-head">
          ${platformBadge(p.platform)}
          ${statusPill(p.status)}
        </div>
        <div class="draft-meta">${esc(postProductName(p))} · ${esc(titleCase(p.format || 'post'))}${p.tone ? ' · ' + esc(titleCase(p.tone)) : ''}</div>
        ${p.hook ? `<div style="font-weight:500;">${esc(p.hook)}</div>` : ''}
        <div class="draft-caption">${esc((p.caption || '').slice(0, 340))}${String(p.caption || '').length > 340 ? '...' : ''}</div>
        ${tags ? `<div class="draft-hashtags">${esc(tags)}</div>` : ''}
        <div class="draft-actions">
          <button class="btn btn-xs btn-ghost" type="button" data-action="open-post" data-id="${esc(p.id)}">Edit</button>
          ${p.status !== 'approved' && p.status !== 'scheduled' && p.status !== 'published' ? `<button class="btn btn-xs btn-bronze" type="button" data-action="approve-post" data-id="${esc(p.id)}">Approve</button>` : ''}
          ${p.status !== 'published' ? `<button class="btn btn-xs btn-primary" type="button" data-action="publish-post" data-id="${esc(p.id)}">Publish</button>` : ''}
        </div>
      </article>`;
  }

  function renderAI() {
    const el = $('#view-ai');
    const settings = state.settings || {};
    const provider = settings.aiProvider || 'local';
    const aiConfig = settings.aiConfig || {};
    const providers = state.aiProviders || {};
    const activeNote = provider === 'local'
      ? 'Local offline engine — free, no API key needed'
      : (providers[provider] ? 'API key saved on the server — ready' : 'Add an API key below to activate');

    const draftsToShow = lastGenerated.length
      ? lastGenerated
      : (state.posts || []).filter((p) => p.status === 'draft').slice(0, 6);
    const draftsHeading = lastGenerated.length ? 'Generated drafts' : 'Recent drafts';

    el.innerHTML = `
      <div class="grid-main-side" style="margin-bottom:24px;">
        <div class="card">
          <h2 class="card-title">Generate a post</h2>
          <p class="card-subtitle">Compose on-brand copy from your catalog and voice rules.</p>
          <form id="aiGenerateForm" data-form="generate">
            <div class="field-grid" style="margin-bottom:14px;">
              <div class="field">
                <label class="field-label" for="aiProduct">Product</label>
                <select id="aiProduct" class="select">
                  <option value="">Brand story / general</option>
                  ${(state.products || []).map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="aiPlatform">Platform</label>
                <select id="aiPlatform" class="select">${PLATFORMS.map((x) => `<option value="${esc(x)}">${esc(titleCase(x))}</option>`).join('')}</select>
              </div>
              <div class="field">
                <label class="field-label" for="aiFormat">Format</label>
                <select id="aiFormat" class="select">${FORMATS.map((x) => `<option value="${esc(x)}">${esc(titleCase(x))}</option>`).join('')}</select>
              </div>
              <div class="field">
                <label class="field-label" for="aiTone">Tone</label>
                <select id="aiTone" class="select">${TONES.map((x) => `<option value="${esc(x)}">${esc(titleCase(x))}</option>`).join('')}</select>
              </div>
            </div>
            <div class="field-grid" style="grid-template-columns: 1fr 2fr; margin-bottom:14px;">
              <div class="field">
                <label class="field-label" for="aiCount">Number of posts (1–10)</label>
                <input id="aiCount" class="input" type="number" min="1" max="10" value="3">
              </div>
              <div class="field">
                <label class="field-label" for="aiPrompt">Creative brief (optional)</label>
                <input id="aiPrompt" class="input" type="text" placeholder="Evening ritual, linen and amber, quiet intimacy">
              </div>
            </div>
            <button class="btn btn-primary" type="submit">Generate posts</button>
          </form>
        </div>

        <div class="card">
          <h2 class="card-title">Build a content calendar</h2>
          <p class="card-subtitle">Fill multiple days across selected channels at once.</p>
          <form id="aiBatchForm" data-form="batch">
            <div class="field" style="margin-bottom:14px;">
              <label class="field-label" for="batchDays">Days to fill (1–14)</label>
              <input id="batchDays" class="input" type="number" min="1" max="14" value="7">
            </div>
            <div class="field" style="margin-bottom:14px;">
              <span class="field-label">Platforms</span>
              <div class="check-grid" style="margin-top:8px;">
                ${PLATFORMS.map((x) => `<label class="check-row"><input type="checkbox" name="batchPlatforms" value="${esc(x)}"${x === 'instagram' || x === 'tiktok' ? ' checked' : ''}><span>${esc(titleCase(x))}</span></label>`).join('')}
              </div>
            </div>
            <div class="field" style="margin-bottom:14px;">
              <span class="field-label">Formats</span>
              <div class="check-grid" style="margin-top:8px;">
                ${FORMATS.slice(0, 4).map((x) => `<label class="check-row"><input type="checkbox" name="batchFormats" value="${esc(x)}"${x === 'carousel' || x === 'single' ? ' checked' : ''}><span>${esc(titleCase(x))}</span></label>`).join('')}
              </div>
            </div>
            <div class="field" style="margin-bottom:16px;">
              <label class="field-label" for="batchTone">Tone</label>
              <select id="batchTone" class="select">${TONES.map((x) => `<option value="${esc(x)}">${esc(titleCase(x))}</option>`).join('')}</select>
            </div>
            <button class="btn btn-bronze" type="submit">Build content calendar</button>
          </form>
        </div>
      </div>

      <div class="card" style="margin-bottom:24px;">
        <div class="spread" style="margin-bottom:14px;">
          <div>
            <h2 class="card-title">AI provider</h2>
            <p class="card-subtitle" style="margin-bottom:0;">Active: <strong>${esc(titleCase(provider))}</strong> — ${esc(activeNote)}</p>
          </div>
          <span class="pill pill-bronze">${esc(titleCase(provider))}</span>
        </div>
        <div class="provider-banner">
          <div class="provider-banner-icon">AI</div>
          <div>
            <strong>The local offline engine is free and works with zero API keys or credits.</strong>
            <p class="subtle" style="margin-top:4px;">It composes structured drafts directly from your brand voice and product catalog. Adding an API key below upgrades generation to that provider; you can switch back to local at any time.</p>
          </div>
        </div>
        <span class="field-label">Choose active provider</span>
        <div class="provider-options">
          ${AI_PROVIDERS.map((p) => `
            <label class="provider-option${provider === p ? ' is-active' : ''}">
              <span class="provider-option-title">
                <input type="radio" name="aiProviderSelect" value="${esc(p)}" data-action="select-provider"${provider === p ? ' checked' : ''}>
                ${esc(titleCase(p))}
              </span>
              <small>${p === 'local' ? 'Free, offline, no key required' : (providers[p] ? 'Key saved — ready' : 'Add a key to activate')}</small>
            </label>`).join('')}
        </div>

        <div class="divider"></div>
        <h3 class="section-title" style="font-size:19px; margin-bottom:4px;">Provider API keys</h3>
        <p class="card-subtitle">Keys are stored on the server, never in the browser. Leave blank to keep an existing key.</p>
        <form id="aiKeysForm" data-form="keys">
          <div class="field-grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label class="field-label" for="openaiKey">OpenAI API key</label>
              <input id="openaiKey" class="input" type="password" placeholder="sk-..." autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="anthropicKey">Anthropic API key</label>
              <input id="anthropicKey" class="input" type="password" placeholder="sk-ant-..." autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="geminiKey">Gemini API key</label>
              <input id="geminiKey" class="input" type="password" placeholder="AIza..." autocomplete="off">
            </div>
          </div>
          <button class="btn btn-ghost btn-sm" type="submit">Save API keys</button>
        </form>

        <div class="divider"></div>
        <h3 class="section-title" style="font-size:19px; margin-bottom:4px;">Models &amp; endpoints</h3>
        <p class="card-subtitle">Optional overrides for the external providers.</p>
        <form id="aiConfigForm" data-form="ai-config">
          <div class="field-grid" style="margin-bottom:14px;">
            <div class="field">
              <label class="field-label" for="openaiBaseUrl">OpenAI base URL</label>
              <input id="openaiBaseUrl" class="input" type="text" value="${esc(aiConfig.openaiBaseUrl || '')}">
            </div>
            <div class="field">
              <label class="field-label" for="openaiModel">OpenAI model</label>
              <input id="openaiModel" class="input" type="text" value="${esc(aiConfig.openaiModel || '')}">
            </div>
            <div class="field">
              <label class="field-label" for="anthropicModel">Anthropic model</label>
              <input id="anthropicModel" class="input" type="text" value="${esc(aiConfig.anthropicModel || '')}">
            </div>
            <div class="field">
              <label class="field-label" for="geminiModel">Gemini model</label>
              <input id="geminiModel" class="input" type="text" value="${esc(aiConfig.geminiModel || '')}">
            </div>
          </div>
          <button class="btn btn-ghost btn-sm" type="submit">Save model settings</button>
        </form>
      </div>

      <div class="section-head">
        <div>
          <h2 class="section-title">${esc(draftsHeading)}</h2>
          <p class="section-note">Review, approve, or publish generated content.</p>
        </div>
      </div>
      ${draftsToShow.length
        ? `<div class="draft-grid">${draftsToShow.map(draftCard).join('')}</div>`
        : '<div class="empty-state"><h3>No drafts yet</h3><p class="subtle">Use the generator above to create your first on-brand posts.</p></div>'}
    `;
  }

  /* ---------- 3. Brand & Voice ---------- */

  function renderBrand() {
    const el = $('#view-brand');
    const b = state.brand || {};
    const s = state.settings || {};
    const aiConfig = s.aiConfig || {};
    const handles = b.handles || {};
    const times = s.postingTimes || {};

    el.innerHTML = `
      <form id="brandForm" data-form="brand">
        <div class="grid-2" style="margin-bottom:22px;">
          <div class="card">
            <h2 class="card-title">Brand identity</h2>
            <p class="card-subtitle">Core copy used across the website and AI generation.</p>
            <div class="stack" style="gap:14px;">
              <div class="field">
                <label class="field-label" for="brandTagline">Tagline</label>
                <input id="brandTagline" class="input" type="text" value="${esc(b.tagline || '')}">
              </div>
              <div class="field">
                <label class="field-label" for="brandStoryShort">Short story</label>
                <textarea id="brandStoryShort" class="textarea" rows="2">${esc(b.storyShort || '')}</textarea>
              </div>
              <div class="field">
                <label class="field-label" for="brandStory">Full story</label>
                <textarea id="brandStory" class="textarea" rows="6">${esc(b.story || '')}</textarea>
              </div>
              <div class="field">
                <label class="field-label" for="brandContactEmail">Contact email</label>
                <input id="brandContactEmail" class="input" type="email" value="${esc(b.contactEmail || '')}">
              </div>
            </div>
          </div>

          <div class="card">
            <h2 class="card-title">Voice &amp; audience</h2>
            <p class="card-subtitle">Guardrails that shape every AI draft.</p>
            <div class="stack" style="gap:14px;">
              <div class="field">
                <label class="field-label" for="brandVoice">Voice traits (comma-separated)</label>
                <input id="brandVoice" class="input" type="text" value="${esc(listText(b.voice))}">
              </div>
              <div class="field">
                <label class="field-label" for="brandAudience">Audience</label>
                <textarea id="brandAudience" class="textarea" rows="3">${esc(b.audience || '')}</textarea>
              </div>
              <div class="field">
                <label class="field-label" for="brandBannedWords">Banned words (comma-separated)</label>
                <input id="brandBannedWords" class="input" type="text" value="${esc(listText(b.bannedWords))}">
              </div>
              <div class="field">
                <label class="field-label" for="brandHashtags">Base hashtags (comma-separated)</label>
                <input id="brandHashtags" class="input" type="text" value="${esc(listText(b.hashtags))}">
              </div>
              <div class="divider" style="margin:4px 0;"></div>
              <span class="field-label">Social handles</span>
              <div class="field-grid">
                ${PLATFORMS.map((p) => `
                  <div class="field">
                    <label class="field-label" for="handle-${esc(p)}">${esc(titleCase(p))}</label>
                    <input id="handle-${esc(p)}" class="input" type="text" value="${esc(handles[p] || '')}">
                  </div>`).join('')}
              </div>
            </div>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:22px;">
          <div class="card">
            <h2 class="card-title">Publishing controls</h2>
            <p class="card-subtitle">Approval workflow and daily schedule.</p>
            <div class="stack" style="gap:14px;">
              <div class="field">
                <label class="field-label" for="approvalMode">Approval mode</label>
                <select id="approvalMode" class="select">
                  <option value="approve"${s.approvalMode !== 'auto' ? ' selected' : ''}>Approve — review every post before publishing</option>
                  <option value="auto"${s.approvalMode === 'auto' ? ' selected' : ''}>Auto — allow automatic publishing</option>
                </select>
              </div>
              <label class="switch">
                <input id="autoPublish" type="checkbox"${s.autoPublish ? ' checked' : ''}>
                <span class="switch-track"></span>
                <span>Enable auto-publish</span>
              </label>
              <div class="callout-error" style="margin:0;">
                <strong>Warning:</strong> Turning on auto-publish lets the scheduler push approved and scheduled posts to connected platforms automatically. Keep this OFF until every business account is connected, tested, and you trust the generated copy.
              </div>
              <div class="field-grid">
                <div class="field">
                  <label class="field-label" for="dailyCadence">Daily post cadence</label>
                  <input id="dailyCadence" class="input" type="number" min="1" max="12" value="${esc(s.dailyCadence || 2)}">
                </div>
                <div class="field">
                  <label class="field-label" for="schedulerIntervalSeconds">Scheduler interval (seconds)</label>
                  <input id="schedulerIntervalSeconds" class="input" type="number" min="10" max="3600" value="${esc(s.schedulerIntervalSeconds || 30)}">
                </div>
              </div>
              <div class="field">
                <span class="field-label">Preferred posting times per platform (HH:MM, comma-separated)</span>
                <div class="field-grid" style="margin-top:8px;">
                  ${PLATFORMS.map((p) => `
                    <div class="field">
                      <label class="field-label" for="postingTimes-${esc(p)}">${esc(titleCase(p))}</label>
                      <input id="postingTimes-${esc(p)}" class="input" type="text" value="${esc(listText(times[p] || []))}" placeholder="11:00, 19:30">
                    </div>`).join('')}
                </div>
                <span class="field-help">Used as default time slots when scheduling new posts, in your local timezone (${esc(s.timezone || 'local')}).</span>
              </div>
            </div>
          </div>

          <div class="card">
            <h2 class="card-title">AI model settings</h2>
            <p class="card-subtitle">Models used when an external provider is active.</p>
            <div class="stack" style="gap:14px;">
              <div class="field">
                <label class="field-label" for="brandAiProvider">Active provider</label>
                <select id="brandAiProvider" class="select">
                  ${AI_PROVIDERS.map((p) => `<option value="${esc(p)}"${(s.aiProvider || 'local') === p ? ' selected' : ''}>${esc(titleCase(p))}${p === 'local' ? ' (free, offline)' : ''}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="brandOpenaiBaseUrl">OpenAI base URL</label>
                <input id="brandOpenaiBaseUrl" class="input" type="text" value="${esc(aiConfig.openaiBaseUrl || '')}">
              </div>
              <div class="field">
                <label class="field-label" for="brandOpenaiModel">OpenAI model</label>
                <input id="brandOpenaiModel" class="input" type="text" value="${esc(aiConfig.openaiModel || '')}">
              </div>
              <div class="field">
                <label class="field-label" for="brandAnthropicModel">Anthropic model</label>
                <input id="brandAnthropicModel" class="input" type="text" value="${esc(aiConfig.anthropicModel || '')}">
              </div>
              <div class="field">
                <label class="field-label" for="brandGeminiModel">Gemini model</label>
                <input id="brandGeminiModel" class="input" type="text" value="${esc(aiConfig.geminiModel || '')}">
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <button class="btn btn-primary" type="submit">Save brand &amp; settings</button>
          <span class="subtle">Changes feed directly into the storefront and the AI content engine.</span>
        </div>
      </form>
    `;
  }

  /* ---------- 4. Products ---------- */

  function renderProducts() {
    const el = $('#view-products');
    const products = state.products || [];
    el.innerHTML = `
      <div class="section-head">
        <div>
          <h2 class="section-title">Fragrance catalog</h2>
          <p class="section-note">The website and AI content engine both read this same catalog. Edits appear immediately.</p>
        </div>
        <button class="btn btn-primary" type="button" data-action="add-product">Add product</button>
      </div>
      ${products.length ? `
        <div class="product-grid">
          ${products.map((p) => `
            <article class="product-card">
              <div class="product-media">
                ${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : `<span class="product-placeholder">${esc((p.name || 'V').slice(0, 1))}</span>`}
              </div>
              <div class="product-body">
                <div class="spread">
                  <span class="product-family">${esc(p.family || 'Fragrance')}</span>
                  <div class="row" style="gap:5px;">
                    ${p.featured ? '<span class="pill pill-bronze">Featured</span>' : ''}
                    <span class="pill ${p.inStock !== false ? 'pill-success' : 'pill-error'}">${p.inStock !== false ? 'In stock' : 'Sold out'}</span>
                  </div>
                </div>
                <h3 class="product-name">${esc(p.name)}</h3>
                <p class="subtle">${esc(p.subtitle || '')}${p.size ? ' · ' + esc(p.size) : ''}</p>
                <p class="product-desc">${esc((p.description || '').slice(0, 150))}${String(p.description || '').length > 150 ? '...' : ''}</p>
                <div class="product-foot">
                  <span class="product-price">$${esc(p.price)}</span>
                  <div class="row" style="gap:6px;">
                    <button class="btn btn-xs btn-ghost" type="button" data-action="edit-product" data-id="${esc(p.id)}">Edit</button>
                    <button class="btn btn-xs btn-danger" type="button" data-action="delete-product" data-id="${esc(p.id)}">Delete</button>
                  </div>
                </div>
              </div>
            </article>`).join('')}
        </div>` : '<div class="empty-state"><h3>No products in the catalog</h3><p class="subtle">Add your first fragrance to get started.</p></div>'}
    `;
  }

  function slugify(value) {
    return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function openProductModal(product) {
    const isNew = !product;
    const p = product || {
      id: '', name: '', subtitle: 'Eau de Parfum', family: '', price: 145, size: '50 ml',
      concentration: '', description: '', notes: { top: [], heart: [], base: [] },
      mood: [], season: [], image: '', accent: '#B08A56', featured: false, inStock: true
    };
    const notes = p.notes || {};
    const body = `
      <form id="productForm" data-form="product" data-product-id="${esc(isNew ? '' : p.id)}">
        <div class="field-grid" style="margin-bottom:14px;">
          <div class="field">
            <label class="field-label" for="prodName">Name</label>
            <input id="prodName" class="input" type="text" value="${esc(p.name || '')}" required>
          </div>
          <div class="field">
            <label class="field-label" for="prodId">ID / slug</label>
            <input id="prodId" class="input" type="text" value="${esc(p.id || '')}" ${isNew ? '' : 'readonly'} placeholder="auto-generated from name">
          </div>
        </div>
        <div class="field-grid-3" style="margin-bottom:14px;">
          <div class="field">
            <label class="field-label" for="prodSubtitle">Subtitle</label>
            <input id="prodSubtitle" class="input" type="text" value="${esc(p.subtitle || '')}">
          </div>
          <div class="field">
            <label class="field-label" for="prodFamily">Family</label>
            <input id="prodFamily" class="input" type="text" value="${esc(p.family || '')}">
          </div>
          <div class="field">
            <label class="field-label" for="prodPrice">Price (USD)</label>
            <input id="prodPrice" class="input" type="number" min="0" step="1" value="${esc(p.price)}" required>
          </div>
        </div>
        <div class="field-grid" style="margin-bottom:14px;">
          <div class="field">
            <label class="field-label" for="prodSize">Size</label>
            <input id="prodSize" class="input" type="text" value="${esc(p.size || '')}">
          </div>
          <div class="field">
            <label class="field-label" for="prodConcentration">Concentration</label>
            <input id="prodConcentration" class="input" type="text" value="${esc(p.concentration || '')}">
          </div>
        </div>
        <div class="field" style="margin-bottom:14px;">
          <label class="field-label" for="prodDescription">Description</label>
          <textarea id="prodDescription" class="textarea" rows="4">${esc(p.description || '')}</textarea>
        </div>
        <div class="field-grid-3" style="margin-bottom:14px;">
          <div class="field">
            <label class="field-label" for="prodTop">Top notes (comma-separated)</label>
            <input id="prodTop" class="input" type="text" value="${esc(listText(notes.top))}">
          </div>
          <div class="field">
            <label class="field-label" for="prodHeart">Heart notes (comma-separated)</label>
            <input id="prodHeart" class="input" type="text" value="${esc(listText(notes.heart))}">
          </div>
          <div class="field">
            <label class="field-label" for="prodBase">Base notes (comma-separated)</label>
            <input id="prodBase" class="input" type="text" value="${esc(listText(notes.base))}">
          </div>
        </div>
        <div class="field-grid" style="margin-bottom:14px;">
          <div class="field">
            <label class="field-label" for="prodMood">Mood (comma-separated)</label>
            <input id="prodMood" class="input" type="text" value="${esc(listText(p.mood))}">
          </div>
          <div class="field">
            <label class="field-label" for="prodSeason">Season (comma-separated)</label>
            <input id="prodSeason" class="input" type="text" value="${esc(listText(p.season))}">
          </div>
        </div>
        <div class="field-grid" style="margin-bottom:14px;">
          <div class="field">
            <label class="field-label" for="prodImage">Image path</label>
            <input id="prodImage" class="input" type="text" value="${esc(p.image || '')}" placeholder="/assets/img/bottle-....svg">
          </div>
          <div class="field">
            <label class="field-label" for="prodAccent">Accent color</label>
            <div class="row" style="gap:8px;">
              <input id="prodAccentSwatch" type="color" value="${esc(/^#[0-9a-fA-F]{6}$/.test(p.accent || '') ? p.accent : '#B08A56')}" style="width:42px;height:36px;padding:2px;border:1px solid var(--line-strong);background:var(--paper);cursor:pointer;">
              <input id="prodAccent" class="input" type="text" value="${esc(p.accent || '#B08A56')}" style="flex:1;">
            </div>
          </div>
        </div>
        <div class="row" style="gap:22px; padding:12px 0; border-top:1px solid var(--line); border-bottom:1px solid var(--line);">
          <label class="check-row"><input id="prodFeatured" type="checkbox"${p.featured ? ' checked' : ''}><span>Featured on storefront</span></label>
          <label class="check-row"><input id="prodInStock" type="checkbox"${p.inStock !== false ? ' checked' : ''}><span>In stock</span></label>
        </div>
      </form>
    `;

    openModal({
      title: isNew ? 'Add product' : 'Edit product',
      subtitle: 'Changes update both the storefront and AI-generated copy.',
      body,
      footer: `
        <button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>
        <button class="btn btn-primary" type="button" data-action="save-product">Save product</button>`,
      centered: true,
      onMount: (root) => {
        const name = $('#prodName', root);
        const id = $('#prodId', root);
        name.addEventListener('input', () => {
          if (isNew && !id.dataset.touched) id.value = slugify(name.value);
        });
        id.addEventListener('input', () => { id.dataset.touched = '1'; });
        $('#prodAccentSwatch', root).addEventListener('input', (e) => {
          $('#prodAccent', root).value = e.target.value;
        });
      }
    });
  }

  async function saveProductForm(btn) {
    const root = $('#modalRoot');
    const form = $('#productForm', root);
    const id = form.dataset.productId;
    const product = {
      id: slugify($('#prodId', form).value) || slugify($('#prodName', form).value),
      name: $('#prodName', form).value.trim(),
      subtitle: $('#prodSubtitle', form).value.trim(),
      family: $('#prodFamily', form).value.trim(),
      price: Number($('#prodPrice', form).value) || 0,
      size: $('#prodSize', form).value.trim(),
      concentration: $('#prodConcentration', form).value.trim(),
      description: $('#prodDescription', form).value.trim(),
      notes: {
        top: splitList($('#prodTop', form).value),
        heart: splitList($('#prodHeart', form).value),
        base: splitList($('#prodBase', form).value)
      },
      mood: splitList($('#prodMood', form).value),
      season: splitList($('#prodSeason', form).value),
      image: $('#prodImage', form).value.trim(),
      accent: $('#prodAccent', form).value.trim(),
      featured: $('#prodFeatured', form).checked,
      inStock: $('#prodInStock', form).checked
    };
    if (!product.name || !product.id) { toast('A product name and ID are required.', 'error'); return; }

    await runAction(btn, async () => {
      if (id) {
        const updated = (state.products || []).map((p) => (p.id === id ? product : p));
        await request('/api/products', { method: 'PUT', body: updated });
      } else {
        if ((state.products || []).some((p) => p.id === product.id)) {
          throw new Error('A product with this ID already exists.');
        }
        await request('/api/products', { method: 'POST', body: product });
      }
      await refreshState(true);
    });
    toast(id ? 'Product updated.' : 'Product added.');
    closeModal();
  }

  async function deleteProductById(id, btn) {
    const product = productById(id);
    const ok = await confirmDialog('Delete product?', `Remove ${(product && product.name) || id} from the VITAURA catalog? This affects both the website and AI content.`, 'Delete product');
    if (!ok) return;
    await runAction(btn, async () => {
      await request('/api/products', { method: 'PUT', body: (state.products || []).filter((p) => p.id !== id) });
      await refreshState(true);
    });
    toast('Product deleted.');
  }

  /* ---------- 5. Social Connections ---------- */

  function lastTestMarkup(test) {
    if (!test) return '<span class="subtle">Not tested yet</span>';
    if (typeof test === 'string') return `<span class="subtle">${esc(test)}</span>`;
    const ok = test.ok === true || test.success === true;
    return `<span class="pill ${ok ? 'pill-success' : 'pill-error'}">${ok ? 'Passed' : 'Failed'}</span>
      <span class="subtle" style="margin-left:6px;">${esc(test.message || test.error || '')}${test.at ? ' · ' + esc(dateTimeText(test.at)) : ''}</span>`;
  }

  function renderConnections() {
    const el = $('#view-connections');
    const conns = state.connections || {};
    el.innerHTML = `
      <div class="callout">
        <strong>Safety first:</strong> Auto-publish is OFF by default. Every platform requires an approved business account and publicly accessible image URLs. Test each connection before enabling auto-publish, and review generated copy before it goes live.
      </div>
      <div class="connection-grid">
        ${Object.entries(CONNECTIONS).map(([key, meta]) => {
          const c = conns[key] || {};
          const configured = Boolean(c.configured || meta.fields.slice(1).some(([name]) => c[name]));
          const connected = Boolean(c.enabled && configured);
          return `
            <article class="connection-card" data-connection="${esc(key)}">
              <div class="spread">
                <div>
                  <h2 class="card-title">${esc(meta.label)}</h2>
                  <p class="card-subtitle" style="margin-bottom:0;">${esc(c.handle || 'Not set')}</p>
                </div>
                <span class="pill ${connected ? 'pill-success' : 'status-draft'}">${connected ? 'Connected' : 'Not connected'}</span>
              </div>
              <p class="connection-setup">${esc(meta.setup)}</p>
              <form id="conn-${esc(key)}" data-form="connection" data-platform="${esc(key)}">
                <div class="field-grid" style="margin-bottom:14px;">
                  ${meta.fields.map(([name, label, type]) => {
                    const hasFlag = c['has' + name[0].toUpperCase() + name.slice(1)];
                    return `
                    <div class="field">
                      <label class="field-label" for="conn-${esc(key)}-${esc(name)}">${esc(label)}${hasFlag ? ' <span class="pill pill-success" style="margin-left:5px; padding:1px 6px; font-size:9px;">Saved</span>' : ''}</label>
                      <input id="conn-${esc(key)}-${esc(name)}" class="input" type="${esc(type)}" name="${esc(name)}" value="${name === 'handle' ? esc(c.handle || '') : ''}" placeholder="${hasFlag ? 'Saved — leave blank to keep' : (type === 'password' ? 'Enter credential' : '')}" autocomplete="off">
                    </div>`;
                  }).join('')}
                </div>
                <div class="toggle-row" style="margin-bottom:14px;">
                  <label class="switch">
                    <input type="checkbox" name="enabled"${c.enabled ? ' checked' : ''}>
                    <span class="switch-track"></span>
                    <span>Enable ${esc(meta.label)} publishing</span>
                  </label>
                  <span class="subtle">${configured ? 'Credentials on file' : 'No credentials yet'}</span>
                </div>
                <div class="row">
                  <button class="btn btn-primary btn-sm" type="submit">Save</button>
                  <button class="btn btn-ghost btn-sm" type="button" data-action="test-connection" data-platform="${esc(key)}">Test connection</button>
                </div>
              </form>
              <div data-test-result="${esc(key)}">Last test: ${lastTestMarkup(c.lastTest)}</div>
            </article>`;
        }).join('')}
      </div>
    `;
  }

  /* ---------- 6. Activity Log ---------- */

  function renderActivity() {
    const el = $('#view-activity');
    let items = state.activity || [];
    items = items.slice().sort((a, b) => {
      const ta = new Date(a.timestamp || a.at || a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.timestamp || b.at || b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });
    el.innerHTML = `
      <div class="section-head">
        <div>
          <h2 class="section-title">Recent activity</h2>
          <p class="section-note">Newest first. Includes generation, approvals, publishing attempts, and scheduler runs.</p>
        </div>
        <div class="row" style="gap:8px;">
          <button class="btn btn-ghost btn-sm" type="button" data-action="refresh-activity">Refresh</button>
          <button class="btn btn-primary btn-sm" type="button" data-action="scheduler-now">Run scheduler now</button>
        </div>
      </div>
      ${items.length ? `
        <div class="activity-list">
          ${items.map((a) => {
            const level = String(a.level || a.type || 'info').toLowerCase();
            const ts = a.timestamp || a.at || a.createdAt;
            return `
              <div class="activity-item">
                <span class="activity-time">${esc(ts ? dateTimeText(ts) : '—')}</span>
                <span class="activity-level"><span class="pill level-${esc(['info','success','warn','warning','error'].includes(level) ? level : 'info')}">${esc(titleCase(level))}</span></span>
                <span class="activity-message">${esc(a.message || a.text || JSON.stringify(a))}</span>
              </div>`;
          }).join('')}
        </div>` : '<div class="empty-state"><h3>No activity recorded yet</h3><p class="subtle">Generate content, publish a post, or run the scheduler to see events here.</p></div>'}
    `;
  }

  /* ---------- Form submissions & actions ---------- */

  async function handleFormSubmit(form, btn) {
    const type = form.dataset.form;
    if (type === 'generate') {
      const count = Math.min(10, Math.max(1, Number($('#aiCount', form).value) || 3));
      const payload = {
        productId: $('#aiProduct', form).value || null,
        platform: $('#aiPlatform', form).value,
        format: $('#aiFormat', form).value,
        tone: $('#aiTone', form).value,
        prompt: $('#aiPrompt', form).value.trim(),
        count
      };
      const res = await runAction(btn, async () => {
        const result = await request('/api/ai/generate', { method: 'POST', body: payload });
        lastGenerated = (result && result.posts) || [];
        await refreshState(true);
        return result;
      });
      if (res) {
        toast(`Generated ${lastGenerated.length} post${lastGenerated.length === 1 ? '' : 's'}.`);
        renderAI();
      }
    } else if (type === 'batch') {
      const platforms = $$('input[name="batchPlatforms"]:checked', form).map((x) => x.value);
      const formats = $$('input[name="batchFormats"]:checked', form).map((x) => x.value);
      if (!platforms.length || !formats.length) { toast('Select at least one platform and one format.', 'error'); return; }
      const payload = {
        days: Math.min(14, Math.max(1, Number($('#batchDays', form).value) || 7)),
        platforms,
        formats,
        tone: $('#batchTone', form).value
      };
      const res = await runAction(btn, async () => {
        const result = await request('/api/ai/generate-batch', { method: 'POST', body: payload });
        lastGenerated = (result && result.posts) || [];
        await refreshState(true);
        return result;
      });
      if (res) {
        toast(`Built ${lastGenerated.length} post${lastGenerated.length === 1 ? '' : 's'} for your calendar.`);
        renderAI();
      }
    } else if (type === 'keys') {
      const body = {};
      for (const key of ['openaiKey', 'anthropicKey', 'geminiKey']) {
        const value = $(`#${key}`, form).value.trim();
        if (value) body[key] = value;
      }
      if (!Object.keys(body).length) { toast('Enter at least one provider key before saving.', 'error'); return; }
      await runAction(btn, async () => {
        await request('/api/secrets/ai', { method: 'PUT', body });
        form.reset();
        await refreshState(true);
      });
      toast('API keys saved on the server.');
    } else if (type === 'ai-config') {
      const aiConfig = {
        openaiBaseUrl: $('#openaiBaseUrl', form).value.trim(),
        openaiModel: $('#openaiModel', form).value.trim(),
        anthropicModel: $('#anthropicModel', form).value.trim(),
        geminiModel: $('#geminiModel', form).value.trim()
      };
      await runAction(btn, async () => {
        await request('/api/settings', { method: 'PUT', body: { aiConfig } });
        await refreshState(true);
      });
      toast('Model settings saved.');
    } else if (type === 'brand') {
      const brand = {
        tagline: $('#brandTagline', form).value.trim(),
        storyShort: $('#brandStoryShort', form).value.trim(),
        story: $('#brandStory', form).value.trim(),
        voice: splitList($('#brandVoice', form).value),
        audience: $('#brandAudience', form).value.trim(),
        bannedWords: splitList($('#brandBannedWords', form).value),
        hashtags: splitList($('#brandHashtags', form).value),
        contactEmail: $('#brandContactEmail', form).value.trim(),
        handles: Object.fromEntries(PLATFORMS.map((p) => [p, $(`#handle-${p}`, form).value.trim()]))
      };
      const postingTimes = {};
      for (const p of PLATFORMS) {
        postingTimes[p] = splitList($(`#postingTimes-${p}`, form).value).filter((t) => /^\d{1,2}:\d{2}$/.test(t));
      }
      const settings = {
        approvalMode: $('#approvalMode', form).value,
        autoPublish: $('#autoPublish', form).checked,
        dailyCadence: Math.max(1, Number($('#dailyCadence', form).value) || 2),
        schedulerIntervalSeconds: Math.max(10, Number($('#schedulerIntervalSeconds', form).value) || 30),
        aiProvider: $('#brandAiProvider', form).value,
        aiConfig: {
          openaiBaseUrl: $('#brandOpenaiBaseUrl', form).value.trim(),
          openaiModel: $('#brandOpenaiModel', form).value.trim(),
          anthropicModel: $('#brandAnthropicModel', form).value.trim(),
          geminiModel: $('#brandGeminiModel', form).value.trim()
        },
        postingTimes
      };
      await runAction(btn, async () => {
        await request('/api/brand', { method: 'PUT', body: brand });
        await request('/api/settings', { method: 'PUT', body: settings });
        await refreshState(true);
      });
      toast('Brand & settings saved.');
    } else if (type === 'product') {
      await saveProductForm(btn);
    } else if (type === 'connection') {
      const platform = form.dataset.platform;
      const body = { enabled: $('input[name="enabled"]', form).checked };
      $$('input[name]', form).forEach((input) => {
        if (input.name === 'enabled') return;
        const value = input.value.trim();
        if (value) body[input.name] = value;
      });
      await runAction(btn, async () => {
        await request(`/api/connections/${encodeURIComponent(platform)}`, { method: 'PUT', body });
        await refreshState(true);
      });
      toast(`${CONNECTIONS[platform] ? CONNECTIONS[platform].label : titleCase(platform)} settings saved.`);
    }
  }

  async function handleAction(action, trigger) {
    const id = trigger.dataset.id || '';
    const platform = trigger.dataset.platform || '';

    if (action === 'generate-weekly') {
      const voice = ((state.brand || {}).voice || [])[0];
      const tone = TONES.includes(voice) ? voice : 'poetic';
      const res = await runAction(trigger, async () => {
        const result = await request('/api/ai/generate-batch', {
          method: 'POST',
          body: { days: 7, platforms: PLATFORMS, formats: ['carousel', 'single', 'reel'], tone }
        });
        lastGenerated = (result && result.posts) || [];
        await refreshState(true);
        return result;
      });
      if (res) {
        toast(`Generated ${lastGenerated.length} posts for the week.`);
        setView('ai');
      }
    } else if (action === 'apply-filters') {
      filters.status = $('#filterStatus').value;
      filters.platform = $('#filterPlatform').value;
      renderOverview();
    } else if (action === 'new-post') {
      openPostModal(null);
    } else if (action === 'open-post') {
      const post = (state.posts || []).find((p) => String(p.id) === String(id))
        || lastGenerated.find((p) => String(p.id) === String(id));
      if (post) openPostModal(post);
      else toast('Post not found.', 'error');
    } else if (action === 'publish-post') {
      await publishPostById(id, trigger);
    } else if (action === 'delete-post') {
      await deletePostById(id, trigger);
    } else if (action === 'post-save') {
      await savePostModal(trigger);
    } else if (action === 'post-approve-schedule') {
      await approveAndSchedulePost(trigger);
    } else if (action === 'post-publish') {
      const saved = await savePostModal(trigger);
      if (saved && saved.id) await publishPostById(saved.id, trigger);
    } else if (action === 'post-delete') {
      await deletePostById($('#modalRoot').dataset.postId, trigger);
    } else if (action === 'approve-post') {
      await runAction(trigger, async () => {
        await request(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: 'approved' } });
        await refreshState(true);
      });
      toast('Post approved.');
      lastGenerated = lastGenerated.map((p) => String(p.id) === String(id) ? { ...p, status: 'approved' } : p);
      renderAI();
    } else if (action === 'add-product') {
      openProductModal(null);
    } else if (action === 'edit-product') {
      const product = productById(id);
      if (product) openProductModal(product);
    } else if (action === 'delete-product') {
      await deleteProductById(id, trigger);
    } else if (action === 'save-product') {
      await saveProductForm(trigger);
    } else if (action === 'test-connection') {
      const res = await runAction(trigger, async () => {
        const result = await request(`/api/connections/${encodeURIComponent(platform)}/test`, { method: 'POST' });
        await refreshState(true);
        return result;
      });
      if (res) {
        const ok = res.ok === true || res.success === true;
        toast(res.message || res.error || (ok ? 'Connection test passed.' : 'Connection test failed.'), ok ? 'success' : 'error');
      }
    } else if (action === 'refresh-activity') {
      const res = await runAction(trigger, async () => {
        const result = await request('/api/activity');
        if (result && Array.isArray(result.activity)) state.activity = result.activity;
        else if (Array.isArray(result)) state.activity = result;
        renderActivity();
        return result;
      });
      if (res) toast('Activity log refreshed.', 'info');
    } else if (action === 'scheduler-now') {
      const res = await runAction(trigger, async () => {
        const result = await request('/api/posts/publish-due', { method: 'POST' });
        await refreshState(true);
        return result;
      });
      if (res) {
        const summary = res.attempted != null
          ? `Scheduler checked ${res.attempted} due post(s): ${res.published || 0} published, ${res.failed || 0} failed.`
          : 'Scheduler run complete.';
        toast(res.message || summary, (res.failed || 0) > 0 ? 'error' : 'success');
      }
    } else if (action === 'select-provider') {
      const provider = trigger.value;
      await runAction(null, async () => {
        await request('/api/settings', { method: 'PUT', body: { aiProvider: provider } });
        await refreshState(true);
      });
      toast(`Active AI provider: ${titleCase(provider)}.`);
    } else if (action === 'toggle-auto-publish') {
      const target = !(state.settings || {}).autoPublish;
      if (target) {
        const ok = await confirmDialog('Enable auto-publish?', 'Scheduled posts will be published automatically to enabled channels. Make sure every connection has been tested and your brand voice is approved.', 'Enable auto-publish');
        if (!ok) return;
      }
      await runAction(null, async () => {
        await request('/api/settings', { method: 'PUT', body: { autoPublish: target } });
        await refreshState(true);
      });
      toast(target ? 'Auto-publish enabled.' : 'Auto-publish disabled.');
    }
  }

  /* ---------- Event wiring ---------- */

  function bindEvents() {
    $('#authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('#authKey');
      const btn = $('#authSubmit');
      const key = input.value.trim();
      if (!key) return;
      studioKey = key;
      const ok = await runAction(btn, async () => {
        const data = await request('/api/state', { noAuthRedirect: true });
        state = data || state;
        localStorage.setItem(KEY_STORAGE, key);
        return true;
      });
      if (ok) {
        $('#authError').hidden = true;
        showApp();
        toast('Welcome to VITAURA Studio.');
      } else {
        studioKey = '';
        localStorage.removeItem(KEY_STORAGE);
        const err = $('#authError');
        err.textContent = 'That studio key was not accepted. Please try again.';
        err.hidden = false;
      }
    });

    document.addEventListener('click', (e) => {
      const nav = e.target.closest('.nav-item[data-view]');
      if (nav) { setView(nav.dataset.view); return; }
      const actionEl = e.target.closest('[data-action]');
      if (actionEl && actionEl.tagName !== 'INPUT' && actionEl.tagName !== 'SELECT') {
        e.preventDefault();
        e.stopPropagation();
        handleAction(actionEl.dataset.action, actionEl);
      }
    });

    document.addEventListener('submit', (e) => {
      const form = e.target.closest('form[data-form]');
      if (!form) return;
      e.preventDefault();
      const submitBtn = $('button[type="submit"]', form);
      handleFormSubmit(form, submitBtn);
    });

    document.addEventListener('change', (e) => {
      if (e.target.matches('input[data-action="select-provider"]')) {
        handleAction('select-provider', e.target);
      } else if (e.target.matches('#filterStatus, #filterPlatform')) {
        handleAction('apply-filters', e.target);
      }
    });

    $('#refreshBtn').addEventListener('click', () => refreshState(false));
    $('#autoPublishPill').addEventListener('click', (e) => handleAction('toggle-auto-publish', e.currentTarget));
    $('#signOutBtn').addEventListener('click', () => {
      studioKey = '';
      localStorage.removeItem(KEY_STORAGE);
      showGate();
      toast('Studio locked.', 'info');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if ($('#confirmRoot').innerHTML) return;
        if (modalOpen) closeModal();
      }
    });

    setInterval(() => {
      if (modalOpen || busyCount > 0 || document.hidden || $('#authGate').hidden === false) return;
      refreshState(true);
    }, 45000);
  }

  /* ---------- Boot ---------- */

  async function boot() {
    bindEvents();
    if (!studioKey) { showGate(); return; }
    const ok = await runAction(null, async () => {
      const data = await request('/api/state', { noAuthRedirect: true });
      state = data || state;
      return true;
    });
    if (ok) showApp();
    else showGate('Enter your studio key to continue.');
  }

  boot();
})();
