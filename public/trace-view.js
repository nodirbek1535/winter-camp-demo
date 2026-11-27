import { bindText, getLocale, msg, t } from '/i18n.js';

const roleLabels = { reader: 'roleReader', admin: 'roleAdmin', guest: 'roleGuest' };
const modeLabels = { download: 'modeDownload', read: 'modeRead', lens: 'modeLens' };
const classificationLabels = { public: 'doc_public', confidential: 'doc_confidential', secret: 'doc_secret' };

function node(tag, className, value) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (value !== undefined) bindText(item, value);
  return item;
}

function field(section, key, value, style = '') {
  const item = node('div', `trace-field ${style}`.trim());
  item.append(node('dt', '', msg(key)), node('dd', '', value || '—'));
  section.append(item);
}

function action(label, primary, handler) {
  const button = node('button', `btn btn-${primary ? 'primary' : 'secondary'}`, msg(label));
  button.type = 'button';
  button.addEventListener('click', handler);
  return button;
}

function initials(name) {
  return String(name || '').match(/[\p{L}\p{N}]+/gu)?.slice(0, 2)
    .map((part) => Array.from(part)[0].toLocaleUpperCase(getLocale())).join('') || '—';
}

function usable(value) {
  return typeof value === 'function' ? value() : value;
}

export function renderTraceRecord(container, { copy, bookName, accountName, formattedTime, onAccess, account }) {
  const name = () => usable(accountName) || copy.accountName || t('traceUnknownRecipient');
  const role = copy.accountRole ?? account?.role;
  const blocked = copy.accountBlocked ?? account?.blocked;
  const documentRevoked = copy.documentRevoked ?? account?.revokedBookIds?.includes(copy.bookId);
  const card = node('article', 'trace-record');
  card.setAttribute('aria-labelledby', 'trace-recipient-name');

  const header = node('header', 'trace-record-header');
  const avatar = node('span', 'trace-avatar', () => initials(name()));
  avatar.setAttribute('aria-hidden', 'true');
  const identity = node('div', 'trace-identity');
  const heading = node('h2', '', name);
  heading.id = 'trace-recipient-name';
  identity.append(node('p', 'trace-record-kicker', msg('traceFound')), heading);
  const code = node('div', 'trace-record-code');
  code.append(node('span', '', msg('fieldCode')), node('strong', '', copy.code || '—'));
  header.append(avatar, identity, code);

  const fields = node('dl', 'trace-record-fields');
  field(fields, 'traceAccountId', copy.accountId, 'trace-mono');
  field(fields, 'traceRole', roleLabels[role] ? msg(roleLabels[role]) : '—');
  field(fields, 'traceAccountStatus', typeof blocked === 'boolean' ? msg(blocked ? 'traceAccountSuspended' : 'traceAccountActive') : '—', blocked ? 'trace-unavailable' : '');
  field(fields, 'fieldDocument', bookName || copy.bookTitle || copy.bookId);
  field(fields, 'fieldMode', modeLabels[copy.mode] ? msg(modeLabels[copy.mode]) : '—');
  if (classificationLabels[copy.classification]) field(fields, 'traceClassification', msg(classificationLabels[copy.classification]));
  field(fields, 'fieldIssuedAt', formattedTime || copy.issuedAt);
  field(fields, 'fieldCopyStatus', msg(copy.revoked ? 'copyRevoked' : 'copyActive'), copy.revoked ? 'trace-unavailable' : '');

  const footer = node('footer', 'trace-record-footer');
  footer.append(node('p', 'trace-privacy', msg('tracePrivacy')));
  if (role === 'reader' && typeof onAccess === 'function') {
    const controls = node('div', 'trace-record-actions');
    controls.append(
      action(documentRevoked ? 'restoreDocumentAccess' : 'revokeDocumentAccess', true, (event) => onAccess(event, copy, !documentRevoked, copy.bookId)),
      action(blocked ? 'unblockAccount' : 'blockAccount', false, (event) => onAccess(event, copy, !blocked, null)),
    );
    footer.append(controls);
  }
  card.append(header, fields, footer);
  container.replaceChildren(card);
  return card;
}
