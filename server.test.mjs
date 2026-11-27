import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { createDemo } from './server.mjs';
import { books, originalText } from './books.mjs';
import { fullPagePng, makePdf, preparePage, prepareRaster } from './render.mjs';
import { decodeFingerprintPixels } from './public/fingerprint.js';

async function start(t) {
  const dir = await mkdtemp(join(tmpdir(), 'wallenrodt-test-'));
  const server = createDemo({ dataDir: dir });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = `http://127.0.0.1:${server.address().port}`;
  return function client() {
    let cookie;
    return async function request(path, details = {}) {
      const headers = { ...details.headers };
      if (cookie) headers.cookie = cookie;
      if (details.json) headers['Content-Type'] = 'application/json';
      const response = await fetch(address + path, { method: details.method, headers, body: details.json ? JSON.stringify(details.json) : details.body });
      const session = response.headers.get('set-cookie');
      if (session) cookie = session.split(';')[0];
      return response;
    };
  };
}

const post = (request, path, json) => request(path, { method: 'POST', json });
const issue = async (client, id) => {
  const response = await post(client, `/api/books/${id}/issue`, {});
  assert.equal(response.status, 200);
  return response.json();
};
const login = async (client, id) => {
  assert.equal((await post(client, '/api/session', { accountId: id })).status, 200);
};

test('a decoded sample resolves directly to the recipient and document in the single admin trace response', async (t) => {
  const client = await start(t);
  const admin = client();
  const reader = client();
  await login(admin, 'admin');
  await login(reader, 'reader-anna');
  const { bytes } = await readPng(await admin('/api/admin/sample'));
  const image = await prepareRaster(bytes, null);
  const mark = decodeFingerprintPixels(image.pixels, image.width, image.height);
  assert.equal(mark?.code, 'VC-483216');
  const path = `/api/admin/trace?code=${mark.code}`;
  const read = async () => (await (await admin(path)).json()).copy;
  const original = await read();
  assert.equal(original.accountName, 'Анна Орлова');
  assert.equal(original.accountId, 'reader-anna');
  assert.equal(original.accountRole, 'reader');
  assert.equal(original.bookTitle, 'Северный гербарий');
  assert.equal(original.bookTranslations.uz.title, 'Shimoliy gerbariy');
  assert.equal(original.classification, 'confidential');
  assert.equal(original.accountBlocked, false);
  assert.equal(original.documentRevoked, false);
  assert.ok(!Number.isNaN(Date.parse(original.issuedAt)));
  assert.equal((await reader(path)).status, 403);
  assert.equal((await admin('/api/admin/trace?code=VC-000000')).status, 404);
  await post(admin, '/api/admin/access', { accountId: original.accountId, bookId: original.bookId, revoked: true });
  const changed = await read();
  assert.deepEqual([changed.accountBlocked, changed.documentRevoked, changed.revoked], [false, true, true]);
  await post(admin, '/api/admin/access', { accountId: original.accountId, bookId: null, revoked: true });
  assert.equal((await read()).accountBlocked, true);
});

async function readPng(response) {
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  return { bytes, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function firstPixelAlpha(bytes) {
  assert.equal(bytes[25], 6);
  const blocks = [];
  for (let offset = 8; offset < bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    if (bytes.toString('ascii', offset + 4, offset + 8) === 'IDAT') blocks.push(bytes.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  return inflateSync(Buffer.concat(blocks))[4];
}

test('all three modes are enforced on the server and private copies stay account-bound', async (t) => {
  const client = await start(t);
  const anna = client();
  const max = client();
  assert.equal((await anna('/')).status, 200);
  assert.equal((await anna('/.demo-data/originals/atlas.json')).status, 404);
  assert.equal((await post(anna, '/api/books/flora/issue', {})).status, 403);
  await login(anna, 'reader-anna');
  await login(max, 'reader-max');
  const atlas = await issue(anna, 'atlas');
  const pdf = await anna(`/api/copies/${atlas.code}/download`);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.match(pdf.headers.get('content-disposition'), /^attachment/);
  const pdfText = (await pdf.text());
  assert.match(pdfText, /^%PDF-1\.4[\s\S]*\/Subtype \/Image/);
  assert.doesNotMatch(pdfText, /ISSUED COPY|VC-\d{6}/);
  const flora = await issue(anna, 'flora');
  const floraOther = await issue(max, 'flora');
  assert.notEqual(flora.code, floraOther.code);
  const page = await anna(`/api/copies/${flora.code}/page`);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.equal((await readPng(page)).width, 1160);
  assert.equal((await anna(`/api/copies/${flora.code}/download`)).status, 403);
  assert.equal((await max(`/api/copies/${flora.code}/page`)).status, 403);
  assert.equal((await anna('/api/admin/overview')).status, 403);
  const ledger = await issue(anna, 'ledger');
  const preview = await readPng(await anna(`/api/copies/${ledger.code}/preview`));
  assert.equal(preview.width, 65);
  assert.ok(preview.height < 55);
  const patch = await readPng(await anna(`/api/copies/${ledger.code}/spotlight?x=580&y=440&r=100`));
  assert.equal(patch.width, 200);
  assert.equal(patch.height, 200);
  assert.equal(firstPixelAlpha(patch.bytes), 0);
  assert.equal((await anna(`/api/copies/${ledger.code}/page`)).status, 403);
  assert.equal((await anna(`/api/copies/${ledger.code}/download`)).status, 403);
  assert.equal((await anna(`/api/copies/${ledger.code}/spotlight?x=0&y=0&r=500`)).status, 400);
  assert.equal((await max(`/api/copies/${ledger.code}/spotlight?x=580&y=440&r=100`)).status, 403);
});

test('non-members see the same response for a hidden document and a missing document', async (t) => {
  const client = await start(t);
  const guest = client();
  const max = client();
  const anna = client();
  const admin = client();
  await login(max, 'reader-max');
  await login(anna, 'reader-anna');
  await login(admin, 'admin');
  for (const request of [guest, max]) {
    const catalog = await (await request('/api/bootstrap')).json();
    assert.equal(catalog.books.some(({ id }) => id === 'ledger'), false);
    assert.doesNotMatch(JSON.stringify(catalog), /Custodian’s Records|Fond saqlovchisining qaydlari|Записи хранителя/);
    const hidden = await post(request, '/api/books/ledger/issue', {});
    const missing = await post(request, '/api/books/missing/issue', {});
    assert.equal(hidden.status, 404);
    assert.deepEqual(await hidden.json(), await missing.json());
  }
  const browserDictionary = await (await guest('/i18n.js')).text();
  assert.doesNotMatch(browserDictionary, /Custodian’s Records|Fond saqlovchisining qaydlari|Записи хранителя/);
  const entitled = await (await anna('/api/bootstrap')).json();
  assert.equal(entitled.books.find(({ id }) => id === 'ledger').translations.uz.title, 'Fond saqlovchisining qaydlari');
  const ledger = await issue(anna, 'ledger');
  await post(admin, '/api/admin/access', { accountId: 'reader-anna', bookId: 'ledger', revoked: true });
  assert.ok(!(await (await anna('/api/bootstrap')).json()).books.some(({ id }) => id === 'ledger'));
  assert.equal((await anna(`/api/copies/${ledger.code}/preview`)).status, 403);
  assert.equal((await anna(`/api/copies/${ledger.code}/spotlight?x=100&y=100&r=80`)).status, 403);
  assert.equal((await readPng(await admin('/api/admin/sample'))).width, 1160);
});

test('operator may trace, revoke an existing copy, block a reader and restore permissions', async (t) => {
  const client = await start(t);
  const anna = client();
  const admin = client();
  await login(anna, 'reader-anna');
  await login(admin, 'admin');
  const flora = await issue(anna, 'flora');
  const trace = await (await admin(`/api/admin/trace?code=${flora.code}`)).json();
  assert.equal(trace.copy.accountId, 'reader-anna');
  assert.equal(trace.copy.bookId, 'flora');
  assert.equal(trace.copy.revoked, false);
  const changeAccess = (revoked, bookId) => post(admin, '/api/admin/access', { accountId: 'reader-anna', bookId, revoked });
  assert.equal((await changeAccess(true, 'flora')).status, 200);
  assert.equal((await anna(`/api/copies/${flora.code}/page`)).status, 403);
  await issue(anna, 'atlas');
  assert.equal((await changeAccess(false, 'flora')).status, 200);
  assert.equal((await anna(`/api/copies/${flora.code}/page`)).status, 200);
  await changeAccess(true);
  assert.equal((await post(anna, '/api/books/atlas/issue', {})).status, 403);
  await changeAccess(false);
  await issue(anna, 'atlas');
  const overview = await (await admin('/api/admin/overview')).json();
  for (const action of ['traced', 'revoked', 'restored', 'blocked', 'unblocked', 'denied']) {
    assert.ok(overview.events.some((event) => event.action === action), action);
  }
  assert.equal((await admin('/api/admin/trace?code=VC-000000')).status, 404);
  assert.equal((await admin('/api/admin/recognize', { method: 'POST', body: 'not an image' })).status, 415);
});

test('SHA-256 reports a changed original, stops delivery and verifies the restored backup', async (t) => {
  const client = await start(t);
  const reader = client();
  const admin = client();
  await login(reader, 'reader-anna');
  await login(admin, 'admin');
  const atlas = await issue(reader, 'atlas');
  const status = async (action) => (await (await post(admin, '/api/admin/integrity', { bookId: 'atlas', action })).json()).originals.find(({ bookId }) => bookId === 'atlas');
  const changed = await status('simulate');
  assert.equal(changed.valid, false);
  assert.notEqual(changed.actual, changed.expected);
  assert.equal((await reader(`/api/copies/${atlas.code}/download`)).status, 409);
  const restored = await status('restore');
  assert.equal(restored.valid, true);
  assert.equal(restored.actual, restored.expected);
  assert.equal((await reader(`/api/copies/${atlas.code}/download`)).status, 200);
});

const upload = (client, title, classification, body, contentType = 'image/png') => client('/api/admin/documents', {
  method: 'POST', body,
  headers: { 'Content-Type': contentType, 'X-Document-Metadata': encodeURIComponent(JSON.stringify({ title, classification, description: 'QA sample' })) },
});

test('admin import creates real marked copies and applies all three classifications', async (t) => {
  const client = await start(t);
  const guest = client();
  const admin = client();
  const anna = client();
  const max = client();
  await login(admin, 'admin');
  await login(anna, 'reader-anna');
  await login(max, 'reader-max');
  const image = await fullPagePng(await preparePage(JSON.parse(originalText(books[0])), null));
  assert.equal((await upload(anna, 'Denied import', 'public', image)).status, 403);
  assert.equal((await upload(admin, 'Invalid class', 'example', image)).status, 400);
  assert.equal((await upload(admin, 'Invalid file', 'public', Buffer.from('x'))).status, 415);
  const imported = {};
  for (const [classification, mode] of [['public', 'download'], ['confidential', 'read'], ['secret', 'lens']]) {
    const response = await upload(admin, `Example ${classification}`, classification, image);
    assert.equal(response.status, 200, await response.clone().text());
    const item = await response.json();
    assert.equal(item.book.mode, mode);
    assert.equal(item.book.pageCount, 1);
    assert.ok(!('initialCopyCode' in item.book));
    assert.match(item.copy.code, /^VC-\d{6}$/);
    const trace = await (await admin(`/api/admin/trace?code=${item.copy.code}`)).json();
    assert.equal(trace.copy.accountId, 'admin');
    assert.equal(trace.copy.bookTitle, item.book.title);
    imported[classification] = item;
  }
  const titles = async (request) => (await (await request('/api/bootstrap')).json()).books.map(({ id }) => id);
  assert.ok((await titles(guest)).includes(imported.public.book.id));
  assert.ok(!(await titles(guest)).includes(imported.confidential.book.id));
  assert.ok((await titles(max)).includes(imported.confidential.book.id));
  assert.ok(!(await titles(max)).includes(imported.secret.book.id));
  assert.ok((await titles(anna)).includes(imported.secret.book.id));

  const initial = imported.confidential.copy.code;
  const marked = await readPng(await admin(`/api/copies/${initial}/page`));
  const pixels = await prepareRaster(marked.bytes, null);
  assert.equal(decodeFingerprintPixels(pixels.pixels, pixels.width, pixels.height)?.code, initial);
  const reader = await issue(max, imported.confidential.book.id);
  assert.notEqual(reader.code, initial);
  assert.equal((await max(`/api/copies/${reader.code}/download`)).status, 403);
  const delivered = await readPng(await max(`/api/copies/${reader.code}/page`));
  const readerPixels = await prepareRaster(delivered.bytes, null);
  assert.equal(decodeFingerprintPixels(readerPixels.pixels, readerPixels.width, readerPixels.height)?.code, reader.code);
  const secretReader = await issue(anna, imported.secret.book.id);
  assert.equal((await anna(`/api/copies/${secretReader.code}/page`)).status, 403);
  assert.equal((await anna(`/api/copies/${secretReader.code}/spotlight?x=120&y=120&r=40`)).status, 200);
  const originals = await (await admin('/api/admin/integrity')).json();
  assert.ok(originals.originals.find((book) => book.bookId === imported.secret.book.id)?.readonly);
  assert.equal((await post(admin, '/api/admin/integrity', { bookId: imported.secret.book.id, action: 'simulate' })).status, 400);
});

test('multi-page PDF import preserves page order and downloads a rebuilt marked PDF', async (t) => {
  const client = await start(t);
  const admin = client();
  await login(admin, 'admin');
  const pages = await Promise.all(books.slice(0, 2).map((book) => preparePage(JSON.parse(originalText(book)), null)));
  const original = await makePdf(pages);
  const response = await upload(admin, 'Two-page archive example', 'public', original, 'application/pdf');
  if (response.status === 503 && (await response.clone().json()).error === 'pdf_unavailable') {
    t.skip('Poppler is unavailable');
    return;
  }
  assert.equal(response.status, 200, await response.clone().text());
  const { book, copy } = await response.json();
  assert.equal(book.pageCount, 2);
  const first = await readPng(await admin(`/api/copies/${copy.code}/page?p=1`));
  const second = await readPng(await admin(`/api/copies/${copy.code}/page?p=2`));
  assert.notDeepEqual(first.bytes, second.bytes);
  assert.equal((await admin(`/api/copies/${copy.code}/page?p=3`)).status, 400);
  const document = Buffer.from(await (await admin(`/api/copies/${copy.code}/download`)).arrayBuffer());
  assert.match(document.toString('latin1'), /\/Count 2/);
  assert.notDeepEqual(original, document);
});
