import { bindText, hasMessage, msg } from '/i18n.js';

const accessPolicies = {
  public: 'docPolicyPublic',
  confidential: 'docPolicyConfidential',
  secret: 'docPolicySecret',
};

function messageNode(tag, key, variables) {
  const node = document.createElement(tag);
  bindText(node, msg(key, variables));
  return node;
}

export function initDocumentAdmin({ refresh, onPublished }) {
  const form = document.getElementById('document-form');
  const title = document.getElementById('document-title');
  const author = document.getElementById('document-author');
  const description = document.getElementById('document-description');
  const classification = document.getElementById('document-classification');
  const classificationHelp = document.getElementById('document-classification-help');
  const file = document.getElementById('document-file');
  const submit = document.getElementById('document-submit');
  const result = document.getElementById('document-result');
  let active = null;

  function updatePolicy() {
    if (classificationHelp) {
      const key = accessPolicies[classification.value];
      bindText(classificationHelp, msg(key ?? 'docPolicyChoose'));
    }
  }

  function display(tone, key, variables) {
    result.dataset.tone = tone;
    result.replaceChildren(messageNode('p', key, variables));
  }

  function reset() {
    active?.abort();
    active = null;
    form.reset();
    result.replaceChildren();
    result.removeAttribute('data-tone');
    submit.disabled = false;
    updatePolicy();
  }

  async function publish(event) {
    event.preventDefault();
    if (active) return;
    const metadata = {
      title: title.value.trim(),
      author: author.value.trim(),
      description: description.value.trim(),
      classification: classification.value,
    };
    const documentFile = file.files[0];
    if (!metadata.title) {
      display('error', 'docRequiredTitle');
      title.focus();
      return;
    }
    if (!Object.hasOwn(accessPolicies, metadata.classification)) {
      display('error', 'error_bad_classification');
      classification.focus();
      return;
    }
    if (!documentFile) {
      display('error', 'docRequiredFile');
      file.focus();
      return;
    }
    if (documentFile.size > 12 * 1024 * 1024) {
      display('error', 'error_too_large');
      file.focus();
      return;
    }

    const request = new AbortController();
    active = request;
    submit.disabled = true;
    display('', 'docUploading');
    try {
      const response = await fetch('/api/admin/documents', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          'Content-Type': documentFile.type || 'application/octet-stream',
          'X-Document-Metadata': encodeURIComponent(JSON.stringify(metadata)),
        },
        body: documentFile,
        signal: request.signal,
      });
      const data = await response.json().catch(() => null);
      if (request.signal.aborted) return;
      if (!response.ok || !data?.book) {
        const key = `error_${data?.error}`;
        display('error', hasMessage(key) ? key : 'error_upload_failed');
        return;
      }

      form.reset();
      updatePolicy();
      display('success', 'docPublished', { title: data.book.title, count: data.book.pageCount });
      result.append(messageNode('p', 'docMarkedPages'));
      if (metadata.classification === 'public') result.append(messageNode('p', 'docPublicPdf'));
      if (data.copy?.code) result.append(messageNode('p', 'docIssueCode', { code: data.copy.code }));
      if (onPublished) {
        const open = messageNode('button', 'docOpen');
        open.type = 'button';
        open.className = 'btn btn-secondary';
        open.addEventListener('click', () => onPublished(data.book, data.copy));
        result.append(open);
      }
      try {
        await refresh?.();
      } catch {
        if (!request.signal.aborted) result.append(messageNode('p', 'docRefreshFailed'));
      }
    } catch {
      if (!request.signal.aborted) display('error', 'error_upload_failed');
    } finally {
      if (active === request) {
        active = null;
        submit.disabled = false;
      }
    }
  }

  form.addEventListener('submit', publish);
  classification.addEventListener('change', updatePolicy);
  updatePolicy();
  return { reset };
}
