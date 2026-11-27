import { createServer } from 'node:http';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { accounts, books, originalText } from './books.mjs';
import { makePdf, preparePage, prepareRaster, fullPagePng, circularPng, pageGeometry } from './render.mjs';
import { importDocument, ImportError, parseUploadHeader } from './documents.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const sessionLifetime = 8 * 60 * 60 * 1000;
const sampleCode = 'VC-483216';
const copyPattern = /^VC-\d{6}$/;
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const now = () => new Date().toISOString();
const staticFiles = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/trace-view.js': ['trace-view.js', 'text/javascript; charset=utf-8'],
  '/document-admin.js': ['document-admin.js', 'text/javascript; charset=utf-8'],
  '/i18n.js': ['i18n.js', 'text/javascript; charset=utf-8'],
  '/lens.js': ['lens.js', 'text/javascript; charset=utf-8'],
  '/fingerprint.js': ['fingerprint.js', 'text/javascript; charset=utf-8'],
  '/marker.js': ['marker.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/shelf.css': ['shelf.css', 'text/css; charset=utf-8'],
  '/trace.css': ['trace.css', 'text/css; charset=utf-8'],
  '/archive-hero.jpg': ['archive-hero.jpg', 'image/jpeg'],
};

class RequestError extends Error {
  constructor(status, key, message) {
    super(message);
    this.status = status;
    this.key = key;
  }
}

function reject(status, key, message) {
  throw new RequestError(status, key, message);
}

function send(res, status, data, type, extra = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
    ...extra,
  });
  res.end(data);
}

function json(res, data, extra) {
  send(res, 200, JSON.stringify(data), 'application/json; charset=utf-8', extra);
}

async function bodyBytes(req, limit) {
  if (Number(req.headers['content-length']) > limit) reject(413, 'too_large', 'Файл превышает допустимый размер.');
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > limit) reject(413, 'too_large', 'Файл превышает допустимый размер.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function bodyJson(req) {
  try {
    if (!req.headers['content-type']?.startsWith('application/json')) throw new Error();
    const value = JSON.parse((await bodyBytes(req, 4096)).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    reject(400, 'bad_json', 'Нужен корректный JSON-запрос.');
  }
}

function hasImageSignature(buffer) {
  return buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
    buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ||
    (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP');
}

function runChild(command, args, { input, timeout, limit = 6 * 1024 * 1024 }) {
  return new Promise((resolve, rejectChild) => {
    const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    const output = [];
    let bytes = 0;
    const timer = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.stdout.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > limit) child.kill('SIGKILL');
      else output.push(chunk);
    });
    child.stderr.resume();
    child.stdin.on('error', () => {});
    child.on('error', (error) => { clearTimeout(timer); rejectChild(error); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && bytes <= limit) resolve(Buffer.concat(output));
      else rejectChild(new Error(`Helper exited with status ${code}`));
    });
    child.stdin.end(input);
  });
}

function readCodes(lines) {
  const matches = lines.flatMap((line) => Array.from(line.toUpperCase().matchAll(/(?:^|[^A-Z0-9])VC\s*[-–—:]?\s*((?:\d\s*){6})(?![\d\s]*\d)/g),
    (match) => `VC-${match[1].replace(/\s/g, '')}`));
  return [...new Set(matches)].slice(0, 12);
}

export function createDemo({ dataDir = process.env.WALLENRODT_DEMO_DATA || join(root, '.demo-data'), ocrBin = process.env.WALLENRODT_OCR_BIN } = {}) {
  const originalDir = join(dataDir, 'originals');
  const backupDir = join(dataDir, 'backup');
  const uploadDir = join(dataDir, 'documents');
  for (const dir of [originalDir, backupDir]) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const originalPath = (book) => join(originalDir, `${book.id}.json`);
  const backupPath = (book) => join(backupDir, `${book.id}.json`);
  const expected = new Map(books.map((book) => [book.id, sha256(originalText(book))]));
  for (const book of books) {
    for (const path of [originalPath(book), backupPath(book)]) {
      if (!existsSync(path)) writeFileSync(path, originalText(book), { mode: 0o600 });
    }
  }

  const storePath = join(dataDir, 'audit.json');
  const seedTime = now();
  const state = existsSync(storePath) ? JSON.parse(readFileSync(storePath, 'utf8')) : {
    copies: { [sampleCode]: { code: sampleCode, accountId: 'reader-anna', bookId: 'flora', issuedAt: seedTime, mode: 'read' } },
    blocked: [], revoked: {}, events: [{ at: seedTime, action: 'issued', accountId: 'reader-anna', bookId: 'flora', code: sampleCode, detail: 'Учебная выдача для образца фотографии' }],
  };
  state.documents ||= {};
  const allBooks = () => [...books, ...Object.values(state.documents)];
  const lookupBook = (id) => books.find((book) => book.id === id) || (Object.hasOwn(state.documents, id) && state.documents[id]);
  const sessions = new Map();
  const persist = () => {
    const temporary = `${storePath}.next`;
    writeFileSync(temporary, JSON.stringify(state, null, 2), { mode: 0o600 });
    renameSync(temporary, storePath);
  };
  persist();

  function audit(action, accountId, bookId, code, detail) {
    state.events.unshift({ at: now(), action, accountId: accountId ?? null, bookId: bookId ?? null, code: code ?? null, detail });
    persist();
  }

  function findBook(id) {
    const book = lookupBook(id);
    if (!book) reject(404, 'unknown_book', 'Издание не найдено.');
    return book;
  }

  function accessReason(account, bookId) {
    if (!account) return 'Войдите под учебной учётной записью.';
    if (state.blocked.includes(account.id)) return 'Читатель временно заблокирован.';
    if ((state.revoked[account.id] || []).includes(bookId)) return 'Доступ к изданию отозван хранителем.';
    return null;
  }

  function visibleInCatalog(account, book) {
    if (account?.role === 'admin') return true;
    if (book.classification === 'confidential') return account?.role === 'reader' && !accessReason(account, book.id);
    if (book.mode !== 'lens') return true;
    return account?.id === 'reader-anna' && !accessReason(account, book.id);
  }

  function catalogBook({ folios, heading, imprint, pages, sourceHash, initialCopyCode, ...catalog }, account) {
    const reason = accessReason(account, catalog.id);
    return { ...catalog, pageCount: pages?.length ?? 1, reason, allowed: reason === null };
  }

  function actorFor(req) {
    const sessionKey = req.headers.cookie?.match(/(?:^|;\s*)wallenrodt_session=([0-9a-f]{64})(?:;|$)/)?.[1];
    const session = sessionKey && sessions.get(sessionKey);
    if (session && session.expires <= Date.now()) sessions.delete(sessionKey);
    const account = session && session.expires > Date.now() ? accounts.find((item) => item.id === session.id) : null;
    return { sessionKey, account: account ?? null };
  }

  const requireAdmin = (account) => {
    if (account?.role !== 'admin') reject(403, 'admin_required', 'Требуется роль хранителя.');
  };

  function bootstrap(account) {
    return {
      account: account ? { ...account, blocked: state.blocked.includes(account.id) } : null,
      accounts,
      books: allBooks().filter((book) => visibleInCatalog(account, book)).map((book) => catalogBook(book, account)),
      version: '3.0',
    };
  }

  const fileHashes = new Map();
  function currentHash(path) {
    if (!existsSync(path)) return null;
    const stat = statSync(path);
    const version = `${stat.ino}:${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
    const cached = fileHashes.get(path);
    if (cached?.version === version) return cached.hash;
    const hash = sha256(readFileSync(path));
    fileHashes.set(path, { version, hash });
    return hash;
  }

  function integrity(book) {
    const target = book.sourceHash ? join(uploadDir, book.id, 'original.bin') : originalPath(book);
    const actual = currentHash(target);
    const desired = book.sourceHash ?? expected.get(book.id);
    return { bookId: book.id, title: book.title, expected: desired, actual, valid: actual === desired, readonly: Boolean(book.pages) };
  }

  const pages = new Map();
  function getPage(book, code, pageIndex = 0) {
    const key = `${code}:${pageIndex}`;
    const stored = book.pages?.[pageIndex];
    const initial = stored && book.initialCopyCode === code;
    const sourcePath = stored ? join(uploadDir, book.id, `${initial ? 'copy' : 'page'}-${pageIndex + 1}.png`) : originalPath(book);
    const expectedHash = stored ? (initial ? stored.copyHash : stored.sourceHash) : expected.get(book.id);
    if (currentHash(sourcePath) !== expectedHash) reject(409, 'integrity_mismatch', 'Копия недоступна до проверки оригинала.');
    if (!pages.has(key)) {
      const raw = readFileSync(sourcePath);
      if (pages.size >= 12) pages.delete(pages.keys().next().value);
      const page = stored ? prepareRaster(raw, initial ? null : code) : preparePage(JSON.parse(raw), code);
      pages.set(key, page);
      page.catch(() => { if (pages.get(key) === page) pages.delete(key); });
    }
    return pages.get(key);
  }

  function copyPayload(book, copy) {
    const geometries = book.pages ? book.pages.map(({ width, height, maxRadius }) => ({ width, height, maxRadius })) : [pageGeometry];
    return { code: copy.code, bookId: book.id, mode: book.mode, pageCount: geometries.length, geometries, issuedAt: copy.issuedAt };
  }

  const reservedCodes = new Set();
  function nextCode() {
    let code;
    do { code = `VC-${randomInt(1_000_000).toString().padStart(6, '0')}`; } while (Object.hasOwn(state.copies, code) || reservedCodes.has(code));
    return code;
  }

  function requireInt(query, key, lower, upper) {
    const raw = query.get(key) ?? '';
    const value = /^\d{1,4}$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(value) || value < lower || value > upper) reject(400, 'bad_region', 'Область просмотра недоступна.');
    return value;
  }

  async function getOcr() {
    if (ocrBin) return ocrBin;
    if (process.platform !== 'darwin') return null;
    const source = join(root, 'tools', 'recognize.swift');
    const binary = join(dataDir, 'recognize');
    if (existsSync(binary) && statSync(binary).mtimeMs >= statSync(source).mtimeMs) return binary;
    await runChild('/usr/bin/swiftc', ['-O', '-module-cache-path', join(dataDir, 'swift-cache'), source, '-o', binary], { timeout: 85_000 });
    return binary;
  }

  let ocrBusy = false;
  let uploadBusy = false;
  async function ocrJob(task) {
    if (ocrBusy) reject(409, 'recognition_busy', 'Дождитесь окончания текущего распознавания.');
    ocrBusy = true;
    try { return await task(await getOcr()); }
    finally { ocrBusy = false; }
  }

  async function route(req, res) {
    if (!/^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(req.headers.host ?? '')) reject(403, 'local_only', 'Стенд доступен только локально.');
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.host !== req.headers.host) reject(400, 'invalid_url', 'Некорректный адрес.');
    const method = req.method;
    if (!['GET', 'HEAD'].includes(method) && ((req.headers.origin && req.headers.origin !== url.origin) || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin' && req.headers['sec-fetch-site'] !== 'none'))) {
      reject(403, 'invalid_origin', 'Запрос должен быть отправлен со страницы стенда.');
    }
    const path = url.pathname;
    const { account, sessionKey } = actorFor(req);

    if ((method === 'GET' || method === 'HEAD') && Object.hasOwn(staticFiles, path)) {
      const [file, contentType] = staticFiles[path];
      const filePath = join(root, 'public', file);
      if (!existsSync(filePath)) reject(404, 'not_found', 'Файл не найден.');
      return send(res, 200, method === 'HEAD' ? '' : readFileSync(filePath), contentType);
    }
    if (method === 'GET' && path === '/api/bootstrap') return json(res, bootstrap(account));
    if (method === 'POST' && path === '/api/session') {
      const { accountId } = await bodyJson(req);
      const selected = accounts.find(({ id }) => id === accountId);
      if (!selected) reject(400, 'unknown_account', 'Неизвестная учебная роль.');
      if (sessionKey) sessions.delete(sessionKey);
      for (const [token, session] of sessions) if (session.expires <= Date.now()) sessions.delete(token);
      const token = randomBytes(32).toString('hex');
      sessions.set(token, { id: selected.id, expires: Date.now() + sessionLifetime });
      return json(res, bootstrap(selected), { 'Set-Cookie': `wallenrodt_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLifetime / 1000}` });
    }
    if (method === 'DELETE' && path === '/api/session') {
      if (sessionKey) sessions.delete(sessionKey);
      return json(res, bootstrap(null), { 'Set-Cookie': 'wallenrodt_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    }

    const issueMatch = path.match(/^\/api\/books\/([a-z0-9-]{1,45})\/issue$/);
    if (method === 'POST' && issueMatch) {
      await bodyJson(req);
      const book = lookupBook(issueMatch[1]);
      if (!book || !visibleInCatalog(account, book)) {
        audit('denied', account?.id, null, null, 'Запрошено издание вне доступного каталога');
        reject(404, 'unknown_book', 'Издание не найдено.');
      }
      const reason = accessReason(account, book.id);
      if (reason) {
        audit('denied', account?.id, book.id, null, reason);
        reject(403, 'access_denied', reason);
      }
      if (!integrity(book).valid) reject(409, 'integrity_mismatch', 'Копия недоступна до проверки оригинала.');
      const code = nextCode();
      const copy = { code, bookId: book.id, accountId: account.id, mode: book.mode, issuedAt: now() };
      state.copies[code] = copy;
      audit('issued', account.id, book.id, code, 'Персональная копия выдана');
      return json(res, copyPayload(book, copy));
    }

    const copyMatch = path.match(/^\/api\/copies\/(VC-\d{6})\/(page|download|preview|spotlight)$/);
    if (method === 'GET' && copyMatch) {
      const [, code, operation] = copyMatch;
      const copy = state.copies[code];
      if (!copy || account?.id !== copy.accountId) {
        audit('denied', account?.id, null, null, 'Запрошена недоступная персональная копия');
        reject(403, 'copy_denied', 'Эта персональная копия недоступна.');
      }
      const reason = accessReason(account, copy.bookId);
      if (reason) {
        audit('denied', account.id, copy.bookId, code, reason);
        reject(403, 'access_denied', reason);
      }
      const book = findBook(copy.bookId);
      const operationAllowed = (operation === 'page' && copy.mode !== 'lens') || (operation === 'download' && copy.mode === 'download') || (copy.mode === 'lens' && (operation === 'preview' || operation === 'spotlight'));
      if (!operationAllowed) {
        audit('denied', account.id, book.id, code, 'Запрошен режим, недоступный для этого издания');
        reject(403, 'mode_denied', 'Запрошенный режим закрыт для этого издания.');
      }
      if (!integrity(book).valid) reject(409, 'integrity_mismatch', 'Обнаружено изменение оригинала.');
      const index = url.searchParams.has('p') ? requireInt(url.searchParams, 'p', 1, book.pages?.length ?? 1) - 1 : 0;
      const geometry = book.pages?.[index] ?? pageGeometry;
      const region = operation === 'spotlight' ? [
        requireInt(url.searchParams, 'x', 0, geometry.width - 1),
        requireInt(url.searchParams, 'y', 0, geometry.height - 1),
        requireInt(url.searchParams, 'r', 18, geometry.maxRadius),
      ] : null;
      const page = operation === 'download' ? null : await getPage(book, code, index);
      const data = operation === 'download' ? await makePdf(await Promise.all(Array.from({ length: book.pages?.length ?? 1 }, (_, i) => getPage(book, code, i)))) :
        operation === 'page' ? await fullPagePng(page) : operation === 'preview' ? page.blurred : await circularPng(page, ...region);
      const latestReason = accessReason(account, copy.bookId);
      if (latestReason || actorFor(req).account?.id !== copy.accountId) reject(403, 'access_denied', latestReason || 'Эта персональная копия недоступна.');
      if (!integrity(book).valid) reject(409, 'integrity_mismatch', 'Обнаружено изменение оригинала.');
      if (operation === 'download') {
        audit('downloaded', account.id, book.id, code, 'Скачан маркированный PDF');
        return send(res, 200, data, 'application/pdf', { 'Content-Disposition': `attachment; filename="${book.id}-${code}.pdf"` });
      }
      return send(res, 200, data, 'image/png');
    }

    if (path.startsWith('/api/admin/')) requireAdmin(account);
    if (method === 'POST' && path === '/api/admin/documents') {
      if (uploadBusy) reject(409, 'upload_busy', 'Дождитесь окончания импорта.');
      const metadata = parseUploadHeader(req.headers['x-document-metadata']);
      const id = `doc-${randomBytes(12).toString('hex')}`;
      const code = nextCode();
      const issuedAt = now();
      reservedCodes.add(code);
      uploadBusy = true;
      try {
        const file = await bodyBytes(req, 12 * 1024 * 1024);
        const book = await importDocument({ directory: uploadDir, file, isImage: hasImageSignature(file), metadata, id, code, time: issuedAt, runChild, isAuthorized: () => actorFor(req).account?.role === 'admin' });
        const copy = { code, bookId: id, accountId: account.id, mode: book.mode, issuedAt };
        state.documents[id] = book;
        state.copies[code] = copy;
        audit('imported', account.id, id, code, 'Документ добавлен; маркированная копия создана');
        return json(res, { book: catalogBook(book, account), copy: copyPayload(book, copy) });
      } finally {
        uploadBusy = false;
        reservedCodes.delete(code);
      }
    }
    if (method === 'GET' && path === '/api/admin/overview') {
      const count = (...actions) => state.events.filter(({ action }) => actions.includes(action)).length;
      return json(res, {
        events: state.events.slice(0, 150), books: bootstrap(account).books,
        accounts: accounts.filter(({ role }) => role === 'reader').map((item) => ({ ...item, blocked: state.blocked.includes(item.id), revokedBookIds: state.revoked[item.id] || [] })),
        stats: { issued: count('issued'), denied: count('denied'), revoked: count('revoked', 'blocked') },
      });
    }
    if (method === 'GET' && path === '/api/admin/trace') {
      const code = (url.searchParams.get('code') || '').trim().toUpperCase();
      if (!copyPattern.test(code)) reject(400, 'bad_code', 'Введите код в формате VC-123456.');
      const copy = state.copies[code];
      if (!copy) reject(404, 'unknown_copy', 'Код не найден в журнале выдач.');
      const recipient = accounts.find((item) => item.id === copy.accountId);
      const book = findBook(copy.bookId);
      const accountBlocked = state.blocked.includes(copy.accountId);
      const documentRevoked = (state.revoked[copy.accountId] || []).includes(copy.bookId);
      const classification = book.classification ?? { download: 'public', read: 'confidential', lens: 'secret' }[copy.mode];
      const bookTranslations = Object.fromEntries(Object.entries(book.translations ?? {})
        .filter(([, value]) => value?.title).map(([lang, value]) => [lang, { title: value.title }]));
      audit('traced', account.id, copy.bookId, code, `Проверена выдача: ${recipient?.name ?? copy.accountId}`);
      return json(res, { copy: {
        ...copy, accountName: recipient?.name ?? null, accountRole: recipient?.role ?? null,
        accountBlocked, documentRevoked, revoked: accountBlocked || documentRevoked || !recipient,
        bookTitle: book.title, bookTranslations, classification,
      } });
    }
    if (method === 'POST' && path === '/api/admin/access') {
      const { accountId, bookId, revoked } = await bodyJson(req);
      const recipient = accounts.find((item) => item.id === accountId && item.role === 'reader');
      if (!recipient || typeof revoked !== 'boolean') reject(400, 'bad_access', 'Выберите читателя и действие.');
      const ids = bookId == null ? new Set(state.blocked) : new Set(state.revoked[accountId] || []);
      const key = bookId == null ? accountId : findBook(bookId).id;
      if (ids.has(key) !== revoked) {
        if (revoked) ids.add(key); else ids.delete(key);
        if (bookId == null) state.blocked = [...ids]; else state.revoked[accountId] = [...ids];
        const action = bookId == null ? (revoked ? 'blocked' : 'unblocked') : (revoked ? 'revoked' : 'restored');
        audit(action, account.id, bookId, null, `${revoked ? 'Доступ отозван' : 'Доступ восстановлен'}: ${recipient.name}`);
      }
      return json(res, { ok: true, revoked });
    }
    if (method === 'GET' && path === '/api/admin/integrity') return json(res, { originals: allBooks().map(integrity) });
    if (method === 'POST' && path === '/api/admin/integrity') {
      const { bookId, action } = await bodyJson(req);
      const book = findBook(bookId);
      if (book.pages) reject(400, 'bad_integrity_action', 'Загруженный оригинал доступен только для проверки.');
      if (action === 'simulate') {
        writeFileSync(originalPath(book), `${originalText(book)}\n[Демонстрационное изменение]\n`, { mode: 0o600 });
        audit('integrity-alert', account.id, book.id, null, 'Контрольная сумма оригинала не совпадает');
      } else if (action === 'restore') {
        const backup = readFileSync(backupPath(book));
        if (sha256(backup) !== expected.get(book.id)) reject(409, 'backup_mismatch', 'Резервная копия не прошла проверку.');
        writeFileSync(originalPath(book), backup, { mode: 0o600 });
        audit('file-restored', account.id, book.id, null, 'Восстановлено из проверенной копии');
      } else reject(400, 'bad_integrity_action', 'Неизвестное действие.');
      return json(res, { originals: allBooks().map(integrity) });
    }
    if (method === 'POST' && path === '/api/admin/recognize') {
      const image = await bodyBytes(req, 12 * 1024 * 1024);
      if (!hasImageSignature(image)) reject(415, 'invalid_image', 'Поддерживаются изображения PNG, JPEG и WebP.');
      try {
        const result = await ocrJob(async (binary) => {
          if (binary) {
            const data = JSON.parse(await runChild(binary, [], { input: image, timeout: 12_000, limit: 400_000 }));
            return { candidates: readCodes(data.lines || []), engine: 'macOS Vision' };
          }
          const data = await runChild('tesseract', ['stdin', 'stdout', '--psm', '11'], { input: image, timeout: 12_000, limit: 400_000 });
          return { candidates: readCodes(data.toString('utf8').split('\n')), engine: 'Tesseract' };
        });
        return json(res, result);
      } catch (error) {
        if (error instanceof RequestError) throw error;
        reject(422, 'ocr_unavailable', 'Не удалось распознать фото. Попробуйте PNG или JPG либо введите код вручную.');
      }
    }
    if (method === 'GET' && path === '/api/admin/sample') {
      const example = findBook('flora');
      const sample = await fullPagePng(await preparePage(JSON.parse(originalText(example)), sampleCode));
      return send(res, 200, sample, 'image/png', { 'Content-Disposition': 'attachment; filename="sample-report.png"' });
    }
    reject(404, 'not_found', 'Страница не найдена.');
  }

  return createServer((req, res) => {
    route(req, res).catch((error) => {
      if (error instanceof RequestError || error instanceof ImportError) return send(res, error.status, JSON.stringify({ error: error.key, message: error.message }), 'application/json; charset=utf-8');
      console.error(error);
      send(res, 500, JSON.stringify({ error: 'server_error', message: 'Ошибка локального стенда.' }), 'application/json; charset=utf-8');
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.WALLENRODT_PORT || 4173);
  const server = createDemo();
  server.listen(port, '127.0.0.1', () => console.log(`Wallenrodt demo: http://127.0.0.1:${server.address().port}`));
}
