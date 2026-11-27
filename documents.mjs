import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fullPagePng, normalizePage, prepareRaster } from './render.mjs';

export const classifications = {
  public: { mode: 'download', theme: 'teal', tag: 'Открытый фонд', en: 'Open collection', uz: 'Ochiq fond' },
  confidential: { mode: 'read', theme: 'plum', tag: 'Конфиденциально', en: 'Confidential', uz: 'Maxfiy' },
  secret: { mode: 'lens', theme: 'ochre', tag: 'Строго конфиденциально', en: 'Highly confidential', uz: 'O‘ta maxfiy' },
};

const digest = (value) => createHash('sha256').update(value).digest('hex');

export class ImportError extends Error {
  constructor(key, message, status = 400) {
    super(message);
    this.key = key;
    this.status = status;
  }
}

export function parseUploadHeader(value) {
  let metadata;
  try { metadata = JSON.parse(decodeURIComponent(value ?? '')); }
  catch { throw new ImportError('bad_document', 'Проверьте название и описание документа.'); }
  const field = (key) => typeof metadata?.[key] === 'string' ? metadata[key].trim() : '';
  const title = field('title');
  const author = field('author');
  const description = field('description');
  const classification = field('classification');
  if (!title || title.length > 110 || author.length > 100 || description.length > 360) {
    throw new ImportError('bad_document', 'Проверьте название и описание документа.');
  }
  if (!Object.hasOwn(classifications, classification)) {
    throw new ImportError('bad_classification', 'Выберите уровень доступа.');
  }
  return { title, author, description, classification };
}

function tool(name) {
  const configured = process.env[`WALLENRODT_${name.toUpperCase()}`];
  if (configured) return configured;
  const bundled = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/override', name);
  return existsSync(bundled) ? bundled : name;
}

async function pdfPages(path, staging, runChild) {
  const maxPages = 12;
  try {
    const info = (await runChild(tool('pdfinfo'), [path], { timeout: 7_000, limit: 80_000 })).toString();
    const count = Number(info.match(/^Pages:\s+([0-9]+)/m)?.[1]);
    if (!count || /Encrypted:\s+yes/i.test(info)) throw new Error('Unsupported PDF');
    if (count > maxPages) throw new ImportError('too_many_pages', `Лимит PDF: ${maxPages} страниц.`, 422);
    await runChild(tool('pdftoppm'), ['-f', '1', '-l', String(count), '-scale-to', '1440', '-png', path, join(staging, 'render')], { timeout: 38_000, limit: 32_000 });
    const files = readdirSync(staging).filter((name) => /^render-\d+\.png$/.test(name)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (files.length !== count) throw new Error('Missing raster page');
    return files;
  } catch (error) {
    if (error instanceof ImportError) throw error;
    if (error.code === 'ENOENT') throw new ImportError('pdf_unavailable', 'Для импорта PDF нужен Poppler.', 503);
    throw new ImportError('invalid_upload', 'Не удалось открыть PDF. Проверьте файл и снимите пароль.', 422);
  }
}

export async function importDocument({ directory, file, isImage, metadata, id, code, time, runChild, isAuthorized }) {
  const isPdf = /^%PDF-\d\.\d/.test(file.subarray(0, 9).toString('ascii'));
  if (!isPdf && !isImage) throw new ImportError('invalid_upload', 'Выберите PDF либо изображение PNG, JPEG или WebP.', 415);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const staging = mkdtempSync(join(directory, '.import-'));
  const original = join(staging, 'original.bin');
  try {
    writeFileSync(original, file, { mode: 0o600 });
    const filenames = isPdf ? await pdfPages(original, staging, runChild) : [];
    const pages = [];
    for (let index = 0; index < Math.max(filenames.length, 1); index += 1) {
      let clean;
      try { clean = await normalizePage(isPdf ? readFileSync(join(staging, filenames[index])) : file); }
      catch { throw new ImportError('invalid_upload', 'Не удалось обработать страницу документа.', 422); }
      const marked = await fullPagePng(await prepareRaster(clean.data, code));
      writeFileSync(join(staging, `page-${index + 1}.png`), clean.data, { mode: 0o600 });
      writeFileSync(join(staging, `copy-${index + 1}.png`), marked, { mode: 0o600 });
      if (isPdf) rmSync(join(staging, filenames[index]));
      pages.push({ ...clean.geometry, sourceHash: digest(clean.data), copyHash: digest(marked) });
    }
    if (!isAuthorized()) throw new ImportError('admin_required', 'Требуется роль хранителя.', 403);
    renameSync(staging, join(directory, id));
    const { mode, theme, tag, en, uz } = classifications[metadata.classification];
    return {
      id, ...metadata, mode, theme, tag, translations: { en: { tag: en }, uz: { tag: uz } },
      pages, sourceHash: digest(file), initialCopyCode: code, uploadedAt: time,
    };
  } finally {
    // On success the staging path no longer exists. On failure only this import's files are removed.
    rmSync(staging, { recursive: true, force: true });
  }
}
