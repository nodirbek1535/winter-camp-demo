import { bindText, bookField, displayName, getLanguage, getLocale, hasMessage, localizeDocument, msg, setLanguage, t } from '/i18n.js';
import { mountLens } from '/lens.js';
import { initDocumentAdmin } from '/document-admin.js';
import { renderTraceRecord } from '/trace-view.js';

const byId = (id) => document.getElementById(id);
const tabs = Array.from(document.querySelectorAll('[data-tab]'));
const panels = Array.from(document.querySelectorAll('[data-panel]'));
const readerTab = tabs.find((item) => item.dataset.tab === 'reader');
const state = { account: null, accounts: [], books: [], tab: 'catalog', revision: 0, imageUrl: null, imageRequest: null, traceRequest: 0 };
let releaseLens;
let readerCopy;
let selectedBookId;
let photoRequest = 0;

const modes = {
  download: { name: msg('modeDownload'), description: msg('modeDownloadDescription') },
  read: { name: msg('modeRead'), description: msg('modeReadDescription') },
  lens: { name: msg('modeLens'), description: msg('modeLensDescription') },
};

const roles = { guest: 'roleGuest', reader: 'roleReader', admin: 'roleAdmin' };
const dateTime = new Map();

function formatDate(value) {
  const locale = getLocale();
  if (!dateTime.has(locale)) dateTime.set(locale, new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'medium' }));
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? dateTime.get(locale).format(date) : '—';
}

const bookText = (book, field) => () => bookField(book, field);
const titleFor = (bookId, title, catalog = state.books) => bookText(catalog.find((book) => book.id === bookId) || { title }, 'title');

class DisplayError extends Error {
  constructor(message, code) {
    super(message());
    this.localized = message;
    this.code = code;
  }
}

function apiError(result, status, fallback = msg('requestFailed', { status })) {
  const key = `error_${result?.error}`;
  return new DisplayError(hasMessage(key) ? msg(key) : fallback, result?.error);
}

const errorMessage = (error) => error.localized || msg('connectionError');

function element(tag, className, contents) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (contents !== undefined) bindText(node, contents);
  return node;
}

function button(label, style, onClick) {
  const node = element('button', `btn ${style}`, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function status(id, message, tone = '') {
  const node = byId(id);
  bindText(node, message);
  node.dataset.tone = tone;
  node.hidden = !message;
}

async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const request = { method, headers, cache: 'no-store', signal };
  if (body instanceof Blob) {
    headers['Content-Type'] = body.type || 'application/octet-stream';
    request.body = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    request.body = JSON.stringify(body);
  }
  const response = await fetch(path, request);
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw apiError(result, response.status);
  return result;
}

function isAdmin() {
  return state.account?.role === 'admin' && !state.account.blocked;
}

function selectTab(tab, { refresh = true } = {}) {
  const target = tabs.find((item) => item.dataset.tab === tab && !item.hidden);
  if (!target) return;
  state.tab = tab;
  for (const item of tabs) {
    const current = item === target;
    item.classList.toggle('active', current);
    item.setAttribute('aria-selected', String(current));
    if (current) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
    item.tabIndex = current ? 0 : -1;
  }
  for (const panel of panels) panel.hidden = panel.dataset.panel !== tab;
  if (refresh && tab === 'audit') loadAudit();
  if (refresh && tab === 'integrity') loadIntegrity();
}

function clearImage() {
  state.imageRequest?.abort();
  state.imageRequest = null;
  if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = null;
}

function resetReader() {
  releaseLens?.();
  releaseLens = undefined;
  clearImage();
  readerCopy = undefined;
  readerTab.hidden = true;
  bindText(byId('reader-title'), msg('documentViewer'));
  byId('reader-content').replaceChildren(element('p', 'empty-state', msg('chooseMaterial')));
  byId('reader-download').hidden = true;
  byId('reader-download').removeAttribute('href');
  byId('reader-page-controls').hidden = true;
  status('reader-guide', '');
  status('reader-status', '');
}

function clearAdmin() {
  state.traceRequest += 1;
  photoRequest += 1;
  for (const id of ['trace-result', 'photo-result', 'audit-stats', 'audit-events', 'integrity-list']) byId(id).replaceChildren();
  byId('trace-result').hidden = true;
  byId('trace-form').reset();
  byId('photo-form').reset();
  documents.reset();
}

function setBootstrap(data, { reset = false } = {}) {
  if (reset) {
    state.revision += 1;
    selectedBookId = undefined;
    resetReader();
    clearAdmin();
  }
  state.account = data.account;
  state.accounts = data.accounts;
  state.books = data.books;
  const select = byId('account-select');
  select.replaceChildren(element('option', '', msg('guestCatalog')));
  select.options[0].value = '';
  for (const account of state.accounts) {
    if (account.role === 'guest') continue;
    const option = element('option', '', () => `${displayName(account.id, account.name)} · ${roles[account.role] ? t(roles[account.role]) : account.role}`);
    option.value = account.id;
    select.append(option);
  }
  select.value = state.account?.id || '';
  byId('logout').hidden = !state.account;
  status('account-status', state.account?.blocked ? msg('accountBlocked') : '');
  for (const tab of tabs.filter((item) => item.hasAttribute('data-admin'))) tab.hidden = !isAdmin();
  if (reset || !tabs.some((tab) => tab.dataset.tab === state.tab && !tab.hidden)) selectTab('catalog');
  renderCatalog();
}

function renderCatalog() {
  const container = byId('catalog-list');
  const details = byId('catalog-selection');
  const normalize = (value) => String(value ?? '').toLocaleLowerCase(getLocale()).replace(/[‘’ʻʼ]/g, "'");
  const query = normalize(byId('catalog-search').value.trim());
  const books = state.books.filter((book) => ['title', 'author', 'year', 'place', 'description', 'tag']
    .some((field) => normalize(bookField(book, field)).includes(query) || normalize(book[field]).includes(query)));
  const sort = byId('catalog-sort').value;
  if (sort === 'title') books.sort((a, b) => bookField(a, 'title').localeCompare(bookField(b, 'title'), getLocale()));
  if (sort === 'year') books.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  container.replaceChildren();
  bindText(byId('catalog-count'), msg('shelfCount', { count: books.length }));
  if (!books.length) {
    container.append(element('p', 'empty-state', msg(query ? 'nothingFound' : 'catalogEmpty')));
    details.hidden = true;
    details.replaceChildren();
    return;
  }
  let row;
  for (const [index, book] of books.entries()) {
    if (index % 6 === 0) {
      const frame = element('div', 'shelf-frame');
      row = element('div', 'shelf-row');
      frame.append(row);
      container.append(frame);
    }
    const card = element('article', 'book-card');
    const cover = element('button', 'book-cover');
    cover.type = 'button';
    cover.dataset.theme = book.theme || 'paper';
    cover.dataset.book = book.id;
    cover.setAttribute('aria-controls', details.id);
    bindText(cover, msg('shelfSelectTitle', { title: bookText(book, 'title') }), 'aria-label');
    const ornament = element('span', 'book-spine-mark');
    ornament.setAttribute('aria-hidden', 'true');
    cover.append(ornament, element('span', 'book-spine-title', bookText(book, 'title')));
    if (book.author) cover.append(element('span', 'book-spine-author', bookText(book, 'author')));
    cover.addEventListener('click', (event) => {
      showBookSelection(book);
      if (event.detail === 0) {
        details.focus();
      } else if (matchMedia('(max-width: 815px)').matches) {
        revealRegion(details);
      }
    });
    card.append(cover);
    row.append(card);
  }
  showBookSelection(books.find((book) => book.id === selectedBookId) || books[0]);
}

function revealRegion(node, block = 'nearest') {
  if (!node) return;
  node.scrollIntoView({ block, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

function showBookSelection(book) {
  selectedBookId = book.id;
  const details = byId('catalog-selection');
  for (const spine of byId('catalog-list').querySelectorAll('[data-book]')) {
    spine.setAttribute('aria-pressed', String(spine.dataset.book === book.id));
  }
  const mode = modes[book.mode];
  const text = element('div', 'shelf-detail-copy');
  const badge = element('span', 'mode-badge', mode?.name || book.mode);
  badge.dataset.mode = book.mode;
  const title = element('h3', '', bookText(book, 'title'));
  title.id = 'selected-book-heading';
  text.append(element('p', 'eyebrow ink-eyebrow', msg('shelfBookDetail')), title, badge);
  if (book.author || book.place || book.year) text.append(element('p', 'book-meta', () => [bookField(book, 'author'), bookField(book, 'place'), book.year].filter(Boolean).join(' · ')));
  text.append(element('p', 'book-description', book.description ? bookText(book, 'description') : mode?.description || ''));
  const actions = element('div', 'shelf-detail-actions');
  actions.append(book.allowed ? button(msg('readButton'), 'btn-primary', () => openBook(book)) : element('span', 'status-badge', msg('accessLimited')));
  details.setAttribute('aria-labelledby', title.id);
  details.tabIndex = -1;
  details.hidden = false;
  details.dataset.theme = book.theme || 'paper';
  details.replaceChildren(text, actions);
}

async function switchAccount(accountId) {
  const select = byId('account-select');
  select.disabled = true;
  byId('logout').disabled = true;
  status('app-status', msg('demoSessionLoading'));
  try {
    const response = accountId
      ? await api('/api/session', { method: 'POST', body: { accountId } })
      : await api('/api/session', { method: 'DELETE' });
    setBootstrap(response?.books ? response : await api('/api/bootstrap'), { reset: true });
    status('app-status', '');
  } catch (error) {
    select.value = state.account?.id || '';
    status('app-status', errorMessage(error), 'error');
  } finally {
    select.disabled = false;
    byId('logout').disabled = false;
  }
}

async function openBook(book, existingCopy) {
  const revision = state.revision;
  resetReader();
  const request = new AbortController();
  state.imageRequest = request;
  const title = byId('reader-title');
  bindText(title, bookText(book, 'title'));
  title.tabIndex = -1;
  byId('reader-content').replaceChildren();
  readerTab.hidden = false;
  selectTab('reader');
  title.focus();
  status('reader-status', msg('requestDocument'));
  try {
    const copy = existingCopy ?? await api(`/api/books/${encodeURIComponent(book.id)}/issue`, { method: 'POST', body: {}, signal: request.signal });
    if (state.revision !== revision || request.signal.aborted) return;
    readerCopy = { copy, book, page: 1, path: `/api/copies/${encodeURIComponent(copy.code)}` };
    if (copy.mode === 'download') {
      const download = byId('reader-download');
      download.href = `${readerCopy.path}/download`;
      download.hidden = false;
    }
    await renderReaderPage(1);
  } catch (error) {
    if (state.revision === revision && !request.signal.aborted) {
      status('reader-status', error.code === 'unknown_book' ? msg('accessLimited') : errorMessage(error), 'error');
    }
  }
}

async function renderReaderPage(page) {
  if (!readerCopy || page < 1 || page > readerCopy.copy.pageCount) return;
  const { copy, book, path } = readerCopy;
  readerCopy.page = page;
  releaseLens?.();
  releaseLens = undefined;
  clearImage();
  status('reader-status', '');
  byId('reader-page-controls').hidden = copy.pageCount < 2;
  byId('reader-page-prev').disabled = page <= 1;
  byId('reader-page-next').disabled = page >= copy.pageCount;
  bindText(byId('reader-page-count'), msg('pageOf', { page, total: copy.pageCount }));
  const container = byId('reader-content');
  if (copy.mode === 'lens') {
    status('reader-guide', msg('lensHelp'));
    releaseLens = mountLens({
      container, url: path, page, geometry: copy.geometries[page - 1], label: t('lensAria'),
      onStatus: (key, error) => status('reader-status', key ? msg(key) : '', error ? 'error' : ''),
    });
    bindText(container.querySelector('canvas'), msg('lensAria'), 'aria-label');
    return;
  }
  const image = element('img', 'reader-image');
  bindText(image, msg('previewAlt', { title: bookText(book, 'title') }), 'alt');
  image.hidden = true;
  container.replaceChildren(image);
  await showImage(`${path}/page?p=${page}`, image);
}

async function showImage(path, image) {
  clearImage();
  const request = new AbortController();
  state.imageRequest = request;
  image.hidden = true;
  image.removeAttribute('src');
  status('reader-status', msg('imageLoading'));
  try {
    const response = await fetch(path, { cache: 'no-store', signal: request.signal });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw apiError(result, response.status, msg('imageUnavailable'));
    }
    const blob = await response.blob();
    if (request.signal.aborted) return;
    if (!blob.type.startsWith('image/')) throw new DisplayError(msg('imageInvalid'));
    state.imageUrl = URL.createObjectURL(blob);
    image.src = state.imageUrl;
    image.hidden = false;
    status('reader-status', '');
  } catch (error) {
    if (!request.signal.aborted) status('reader-status', errorMessage(error), 'error');
  }
}

function appendField(list, label, value) {
  list.append(element('dt', '', label), element('dd', '', value ?? '—'));
}

async function loadTrace(code, { source = 'manual', reveal = true } = {}) {
  if (!isAdmin()) return;
  const request = ++state.traceRequest;
  const container = byId('trace-result');
  container.hidden = false;
  container.dataset.state = 'loading';
  container.replaceChildren(element('p', 'trace-feedback', msg('traceLookingUp', { code })));
  try {
    const { copy } = await api(`/api/admin/trace?code=${encodeURIComponent(code)}`);
    if (request !== state.traceRequest) return;
    container.dataset.state = 'resolved';
    renderTraceRecord(container, {
      copy,
      bookName: bookText({ title: copy.bookTitle || copy.bookId, translations: copy.bookTranslations }, 'title'),
      accountName: () => copy.accountName ? displayName(copy.accountId, copy.accountName) : copy.accountId,
      formattedTime: () => formatDate(copy.issuedAt),
      onAccess: changeAccess,
    });
  } catch (error) {
    if (request !== state.traceRequest) return;
    container.dataset.state = 'error';
    const missing = error.code === 'unknown_copy';
    const message = missing && source === 'photo' ? msg('traceNoRecord', { code }) : errorMessage(error);
    const feedback = element('div', 'trace-feedback');
    feedback.append(element('p', 'error-text', message));
    if (!missing && error.code !== 'bad_code' && error.code !== 'admin_required') {
      feedback.append(button(msg('traceTryAgain'), 'btn-secondary', () => loadTrace(code, { source })));
    }
    container.replaceChildren(feedback);
  }
  if (reveal && state.tab === 'incident') {
    container.focus({ preventScroll: true });
    revealRegion(container, 'start');
  }
}

async function changeAccess(event, copy, revoked, bookId) {
  const control = event.currentTarget;
  const revision = state.revision;
  control.disabled = true;
  try {
    await api('/api/admin/access', { method: 'POST', body: { accountId: copy.accountId, bookId, revoked } });
    if (revision !== state.revision) return;
    if (byId('trace-code').value === copy.code) await loadTrace(copy.code);
    status('app-status', msg(revoked ? 'restrictionApplied' : 'restrictionRemoved'), 'success');
  } catch (error) {
    if (revision === state.revision) status('app-status', errorMessage(error), 'error');
  } finally {
    control.disabled = false;
  }
}

function findCode(code, source = 'manual') {
  byId('trace-code').value = code;
  return loadTrace(code, { source });
}

async function readPhotoMarker(file) {
  try {
    const { decodeFingerprintBlob } = await import('/fingerprint.js');
    const result = await decodeFingerprintBlob(file);
    if (/^VC-\d{6}$/.test(result?.code)) return result.code;
  } catch {
    // Previously issued samples can still be checked by the legacy decoder below.
  }
  try {
    const { decodePhotoMarker } = await import('/marker.js');
    const code = await decodePhotoMarker(file);
    return /^VC-\d{6}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

async function recognizePhoto(event) {
  event.preventDefault();
  const file = byId('photo-file').files[0];
  if (!file) {
    byId('photo-result').replaceChildren(element('p', 'error-text', msg('choosePhoto')));
    return;
  }
  await processPhoto(file, event.submitter);
}

async function processPhoto(source, submit, preview = false) {
  if (!isAdmin()) return;
  const requestId = ++photoRequest;
  const revision = state.revision;
  const current = () => revision === state.revision && requestId === photoRequest;
  const traceAtStart = ++state.traceRequest;
  byId('trace-result').replaceChildren();
  byId('trace-result').hidden = true;
  const result = byId('photo-result');
  let previewNode;
  const output = (...nodes) => result.replaceChildren(...(previewNode ? [previewNode, ...nodes] : nodes));
  if (submit) submit.disabled = true;
  if (preview) {
    previewNode = element('img', 'sample-preview');
    previewNode.src = '/api/admin/sample';
    bindText(previewNode, msg('sampleAlt'), 'alt');
  }
  output(element('p', 'muted', msg('checkingPhoto')));
  try {
    const file = typeof source === 'function' ? await source() : source;
    if (!current()) return;
    const marker = await readPhotoMarker(file);
    if (!current()) return;
    if (marker) {
      output(
        element('p', 'muted', msg('machineMarkFound')),
        element('strong', 'trace-detected-code', marker),
      );
      if (traceAtStart === state.traceRequest) await findCode(marker, 'photo');
      return;
    }
    const response = await api('/api/admin/recognize', { method: 'POST', body: file });
    if (!current()) return;
    const candidates = [...new Set(response.candidates)].filter((code) => /^VC-\d{6}$/.test(code));
    if (!candidates.length) {
      output(element('p', 'muted', msg('noReadableCode')));
      return;
    }
    if (candidates.length === 1) {
      output(element('p', 'muted', msg('oneCode')), element('strong', 'trace-detected-code', candidates[0]));
      if (traceAtStart === state.traceRequest) await findCode(candidates[0], 'photo');
    } else {
      output(element('p', 'muted', msg('traceMultiple')));
      for (const code of candidates) result.append(button(code, 'btn-secondary', () => findCode(code, 'photo')));
    }
  } catch (error) {
    if (current()) output(element('p', 'error-text', errorMessage(error)));
  } finally {
    if (submit) submit.disabled = false;
  }
}

async function trySample(event) {
  const submit = event.currentTarget;
  await processPhoto(async () => {
    const response = await fetch('/api/admin/sample', { cache: 'no-store' });
    if (!response.ok) throw new DisplayError(msg('sampleUnavailable'));
    return response.blob();
  }, submit, true);
}

function auditDetail(event, accounts) {
  const detail = {
    issued: event.code === 'VC-483216' ? 'detailSeed' : 'detailIssue', downloaded: 'detailDownload', imported: 'detailImport',
    denied: 'accessLimited', traced: 'detailTrace', revoked: 'detailRevoke', blocked: 'detailRevoke',
    restored: 'detailRestore', unblocked: 'detailRestore', 'integrity-alert': 'detailIntegrity', 'file-restored': 'detailRecovery',
  }[event.action];
  const name = event.detail?.split(': ').at(-1);
  const account = accounts.find((item) => item.name === name);
  const values = { name: () => account ? displayName(account.id, account.name) : name || '—' };
  return detail ? msg(detail, values) : () => getLanguage() === 'ru' ? event.detail || '—' : '—';
}

function renderAudit(data) {
  const stats = byId('audit-stats');
  stats.replaceChildren();
  for (const [key, label] of Object.entries({ issued: 'statIssued', denied: 'statDenied', revoked: 'statRevoked' })) {
    const card = element('div', 'stat-card');
    card.append(element('strong', 'stat-value', data.stats[key] ?? 0), element('span', 'stat-label', msg(label)));
    stats.append(card);
  }
  const container = byId('audit-events');
  if (!data.events.length) {
    container.replaceChildren(element('p', 'empty-state', msg('auditEmpty')));
    return;
  }
  const accountNames = new Map(data.accounts.map((item) => [item.id, item.name]));
  const bookTitles = new Map(data.books.map((item) => [item.id, item.title]));
  const table = element('table', 'event-table');
  const heading = table.createTHead().insertRow();
  for (const label of ['fieldTime', 'fieldEvent', 'fieldAccount', 'fieldDocument', 'fieldCode', 'fieldDetails']) {
    const cell = element('th', '', msg(label));
    cell.scope = 'col';
    heading.append(cell);
  }
  const body = table.createTBody();
  for (const event of data.events) {
    const row = body.insertRow();
    const action = `audit_${event.action}`;
    const values = [() => formatDate(event.at), msg(hasMessage(action) ? action : 'audit_unknown'),
      () => displayName(event.accountId, accountNames.get(event.accountId)) || event.accountId || '—',
      titleFor(event.bookId, bookTitles.get(event.bookId) || event.bookId || '—', data.books),
      event.code, auditDetail(event, data.accounts)];
    for (const value of values) bindText(row.insertCell(), value || '—');
  }
  container.replaceChildren(table);
}

async function loadAudit() {
  if (!isAdmin()) return;
  const revision = state.revision;
  const refresh = byId('audit-refresh');
  refresh.disabled = true;
  try {
    const data = await api('/api/admin/overview');
    if (revision === state.revision) renderAudit(data);
  } catch (error) {
    if (revision === state.revision) byId('audit-events').replaceChildren(element('p', 'error-text', errorMessage(error)));
  } finally {
    refresh.disabled = false;
  }
}

function renderIntegrity(data) {
  const list = byId('integrity-list');
  list.replaceChildren();
  if (!data.originals.length) list.append(element('p', 'empty-state', msg('integrityEmpty')));
  for (const item of data.originals) {
    const row = element('article', 'hash-row');
    const badge = element('span', 'status-badge', msg(item.valid ? 'hashSame' : 'hashDifferent'));
    badge.dataset.tone = item.valid ? 'success' : 'error';
    const fields = element('dl', 'trace-details');
    appendField(fields, msg('hashExpected'), item.expected);
    appendField(fields, msg('hashActual'), item.actual);
    const actions = element('div', 'trace-actions');
    const action = item.valid ? 'simulate' : 'restore';
    actions.append(button(msg(item.valid ? 'simulateChange' : 'restoreSample'), 'btn-secondary', (event) => updateIntegrity(event, item.bookId, action)));
    row.append(element('h3', '', titleFor(item.bookId, item.title)), badge, fields);
    if (!item.readonly) row.append(actions);
    list.append(row);
  }
}

async function loadIntegrity() {
  if (!isAdmin()) return;
  const revision = state.revision;
  const refresh = byId('integrity-refresh');
  refresh.disabled = true;
  try {
    const data = await api('/api/admin/integrity');
    if (revision === state.revision) renderIntegrity(data);
  } catch (error) {
    if (revision === state.revision) byId('integrity-list').replaceChildren(element('p', 'error-text', errorMessage(error)));
  } finally {
    refresh.disabled = false;
  }
}

async function updateIntegrity(event, bookId, action) {
  const revision = state.revision;
  const control = event.currentTarget;
  control.disabled = true;
  try {
    const data = await api('/api/admin/integrity', { method: 'POST', body: { bookId, action } });
    if (revision === state.revision) renderIntegrity(data);
  } catch (error) {
    if (revision === state.revision) status('app-status', errorMessage(error), 'error');
  } finally {
    control.disabled = false;
  }
}

tabs[0]?.parentElement.setAttribute('role', 'tablist');
for (const tab of tabs) {
  const panel = panels.find((item) => item.dataset.panel === tab.dataset.tab);
  tab.id ||= `tab-${tab.dataset.tab}`;
  panel.id ||= `panel-${panel.dataset.panel}`;
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  panel.setAttribute('role', 'tabpanel');
  tab.addEventListener('click', () => selectTab(tab.dataset.tab));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const visible = tabs.filter((item) => !item.hidden);
    const origin = visible.indexOf(tab);
    let next = (origin + (event.key === 'ArrowLeft' ? -1 : 1) + visible.length) % visible.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = visible.length - 1;
    selectTab(visible[next].dataset.tab);
    visible[next].focus();
  });
}

byId('account-select').addEventListener('change', (event) => switchAccount(event.currentTarget.value));
const languageSelect = byId('language-select');
languageSelect.value = getLanguage();
languageSelect.addEventListener('change', (event) => {
  setLanguage(event.currentTarget.value);
  if (byId('catalog-search').value || byId('catalog-sort').value === 'title') renderCatalog();
});
localizeDocument();
byId('logout').addEventListener('click', () => switchAccount(''));
byId('catalog-search').addEventListener('input', renderCatalog);
byId('catalog-sort').addEventListener('change', renderCatalog);
byId('reader-page-prev').addEventListener('click', () => { if (readerCopy) renderReaderPage(readerCopy.page - 1); });
byId('reader-page-next').addEventListener('click', () => { if (readerCopy) renderReaderPage(readerCopy.page + 1); });
const documents = initDocumentAdmin({
  refresh: async () => {
    const revision = state.revision;
    const data = await api('/api/bootstrap');
    if (revision === state.revision && data.account?.role === 'admin') setBootstrap(data);
  },
  onPublished: (book, copy) => { if (isAdmin()) openBook(book, copy); },
});
byId('trace-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const code = byId('trace-code').value.trim().toUpperCase();
  if (code) findCode(code);
});
byId('photo-form').addEventListener('submit', recognizePhoto);
byId('photo-try-sample').addEventListener('click', trySample);
byId('audit-refresh').addEventListener('click', loadAudit);
byId('integrity-refresh').addEventListener('click', loadIntegrity);

api('/api/bootstrap')
  .then((data) => setBootstrap(data, { reset: true }))
  .catch((error) => status('app-status', errorMessage(error), 'error'));
