'use strict';

const API_BASE = '/api/v1';
const TOKEN_KEY = 'lm.token';
const PREVIEW_DELAY_MS = 300;

const state = { token: null, user: null, types: [], balances: [] };

const $ = (id) => document.getElementById(id);

/* ---------- storage ---------- */

function loadToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* sessionStorage unavailable: the token stays in memory only */
  }
}

/* ---------- API (the only place that knows paths) ---------- */

class ApiError extends Error {
  constructor(status, body) {
    super((body && body.error) || `Request failed (${status})`);
    this.status = status;
    this.code = body && body.code;
    this.fields = (body && Array.isArray(body.fields) && body.fields) || [];
  }
}

async function request(method, path, body, accept) {
  const headers = { Accept: accept || 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, {
      error: 'The server cannot be reached. Check your connection and try again.',
    });
  }
  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new ApiError(response.status, errorBody);
  }
  return response;
}

function call(name, options) {
  const { id, query, body, accept } = options || {};
  const route = LM_ENDPOINTS[name];
  let path = route.path.replace('{id}', encodeURIComponent(id || ''));
  if (query) path += `?${new URLSearchParams(query)}`;
  return request(route.method, path, body, accept);
}

const json = async (name, options) => (await call(name, options)).json();

const endpoints = {
  login: (email, password) => json('login', { body: { email, password } }),
  me: () => json('me'),
  types: () => json('types'),
  balances: (year) => json('balances', { query: { year: String(year) } }),
  preview: (payload) => json('preview', { body: payload }),
  apply: (payload) => json('apply', { body: payload }),
  mine: () => json('mine'),
  inbox: () => json('inbox'),
  cancel: (id) => json('cancel', { id }),
  approve: (id, comment) => json('approve', { id, body: comment ? { comment } : {} }),
  reject: (id, comment) => json('reject', { id, body: { comment } }),
  letter: async (id) => (await call('letter', { id, accept: 'text/html' })).blob(),
};

/* ---------- DOM helpers (data is only ever set through textContent) ---------- */

function h(tag, options, ...children) {
  const node = document.createElement(tag);
  const { text, className, attrs } = options || {};
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  Object.entries(attrs || {}).forEach(([name, value]) => node.setAttribute(name, value));
  children.forEach((child) => node.append(child));
  return node;
}

function setStatus(id, message) {
  $(id).textContent = message;
}

function showBanner(message, ok) {
  const banner = $('banner');
  banner.textContent = message;
  banner.className = ok ? 'banner ok' : 'banner';
  banner.hidden = !message;
}

function clearFieldErrors(form) {
  form.querySelectorAll('[data-error-for]').forEach((node) => {
    node.hidden = true;
    node.textContent = '';
  });
  form.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
}

/** Shows 422 field messages next to the inputs. Returns the messages that had no matching input. */
function showFieldErrors(form, fields) {
  const unmatched = [];
  fields.forEach(({ field, message }) => {
    const target = form.querySelector(`[data-error-for="${CSS.escape(field)}"]`);
    if (!target) {
      unmatched.push(`${field}: ${message}`);
      return;
    }
    target.textContent = message;
    target.hidden = false;
    const input = form.elements[field];
    if (input) input.setAttribute('aria-invalid', 'true');
  });
  return unmatched;
}

function describeError(error) {
  if (error.status === 401 && state.token) return 'Your session has ended. Please sign in again.';
  if (error.status === 403) return 'You are not allowed to do that.';
  if (error.status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (error.status === 404) return 'That item was not found.';
  if (error.status === 409) return `${error.message} Refresh and try again.`;
  return error.message;
}

function showError(error, form) {
  if (error.status === 401 && state.token) {
    signOut(describeError(error));
    return;
  }
  if (error.status === 422 && form) {
    const unmatched = showFieldErrors(form, error.fields);
    showBanner([error.message, ...unmatched].join(' '));
    return;
  }
  if (error.status === 422) {
    showBanner([error.message, ...error.fields.map(({ message }) => message)].join(' '));
    return;
  }
  showBanner(describeError(error));
}

async function guarded(button, form, work) {
  button.disabled = true;
  showBanner('');
  if (form) clearFieldErrors(form);
  try {
    await work();
  } catch (error) {
    showError(error, form);
  } finally {
    button.disabled = false;
  }
}

/* ---------- formatting and normalising API shapes ---------- */

function currentYear() {
  return new Date().getFullYear();
}

/* ---------- views ---------- */

function show(view) {
  $('login-view').hidden = view !== 'login';
  $('app-view').hidden = view !== 'app';
  $('session').hidden = view !== 'app';
}

function renderBalances() {
  const container = $('balances');
  container.replaceChildren();
  $('balances-year').textContent = String(currentYear());
  setStatus('balances-status', state.balances.length ? '' : 'No balances for this year.');
  state.balances.forEach((balance) => {
    const card = h('div', { className: 'balance-card' });
    card.append(
      h('h3', { text: balance.leaveTypeName }),
      h('div', { className: 'balance-available', text: String(balance.availableDays) }),
      h('div', {
        className: 'muted',
        text: `days available of ${balance.entitlementDays}; used ${balance.usedDays}, pending ${balance.pendingDays}`,
      }),
    );
    container.append(card);
  });
}

function renderTypeOptions() {
  const select = $('apply-type');
  select.replaceChildren(h('option', { text: 'Select a type', attrs: { value: '' } }));
  state.types.forEach((type) =>
    select.append(h('option', { text: type.name, attrs: { value: type.id } })),
  );
}

function requestItem(item, actions) {
  const li = h('li', { className: 'item' });
  const status = item.status;
  const title = [item.employeeName, item.leaveTypeName].filter(Boolean).join(' - ');
  li.append(
    h(
      'div',
      { className: 'item-head' },
      h('span', { text: title }),
      h('span', { className: `status status-${status}`, text: status }),
    ),
    h('p', { text: `${item.fromDate} to ${item.toDate}, ${item.workingDays} working day(s)` }),
  );
  if (item.reason) li.append(h('p', { text: item.reason, attrs: { lang: 'bn' } }));
  if (item.decisionComment)
    li.append(
      h('p', {
        className: 'muted',
        text: `Decision comment: ${item.decisionComment}`,
        attrs: { lang: 'bn' },
      }),
    );
  const actionBar = actions(item, status);
  if (actionBar) li.append(actionBar);
  return li;
}

function mineActions(item, status) {
  if (status !== 'pending' && status !== 'approved') return null;
  const bar = h('div', { className: 'actions' });
  if (status === 'pending') {
    const cancel = h('button', {
      text: 'Cancel request',
      className: 'btn btn-danger',
      attrs: { type: 'button' },
    });
    cancel.addEventListener('click', () => guarded(cancel, null, () => cancelRequest(item.id)));
    bar.append(cancel);
  } else {
    const letter = h('button', {
      text: 'Download letter',
      className: 'btn btn-quiet',
      attrs: { type: 'button' },
    });
    letter.addEventListener('click', () => guarded(letter, null, () => openLetter(item.id)));
    bar.append(letter);
  }
  return bar;
}

function inboxActions(item, status) {
  if (status !== 'pending') return null;
  const wrapper = h('div', { className: 'decision' });
  const id = `comment-${item.id}`;
  const comment = h('textarea', { attrs: { id, rows: '2', maxlength: '500', lang: 'bn' } });
  const bar = h('div', { className: 'actions' });
  ['approve', 'reject'].forEach((action) => {
    const button = h('button', {
      text: action === 'approve' ? 'Approve' : 'Reject',
      className: action === 'approve' ? 'btn' : 'btn btn-danger',
      attrs: { type: 'button' },
    });
    button.addEventListener('click', () =>
      guarded(button, null, () => decide(item.id, action, comment.value)),
    );
    bar.append(button);
  });
  wrapper.append(
    h('label', { text: 'Comment (required to reject)', attrs: { for: id } }),
    comment,
    bar,
  );
  return wrapper;
}

function renderList(listId, statusId, items, emptyText, actions) {
  const list = $(listId);
  list.replaceChildren(...items.map((item) => requestItem(item, actions)));
  setStatus(statusId, items.length ? '' : emptyText);
}

/* ---------- data loading ---------- */

async function loadSection(statusId, work) {
  setStatus(statusId, 'Loading...');
  try {
    await work();
  } catch (error) {
    setStatus(statusId, '');
    showError(error);
  }
}

const loadBalances = () =>
  loadSection('balances-status', async () => {
    state.balances = await endpoints.balances(currentYear());
    renderBalances();
  });

const loadMine = () =>
  loadSection('mine-status', async () =>
    renderList(
      'mine',
      'mine-status',
      await endpoints.mine(),
      'You have no leave requests yet.',
      mineActions,
    ),
  );

const loadInbox = () =>
  loadSection('inbox-status', async () =>
    renderList(
      'inbox',
      'inbox-status',
      await endpoints.inbox(),
      'No requests are waiting for you.',
      inboxActions,
    ),
  );

async function loadTypes() {
  try {
    state.types = await endpoints.types();
    renderTypeOptions();
  } catch (error) {
    showError(error);
  }
}

function isManager() {
  return state.user !== null && state.user.role === 'manager';
}

function refreshAll() {
  const tasks = [loadTypes(), loadBalances(), loadMine()];
  if (isManager()) tasks.push(loadInbox());
  return Promise.all(tasks);
}

/* ---------- actions ---------- */

async function cancelRequest(id) {
  await endpoints.cancel(id);
  showBanner('Request cancelled.', true);
  await Promise.all([loadMine(), loadBalances()]);
}

async function decide(id, action, comment) {
  await endpoints[action](id, comment.trim());
  showBanner(action === 'approve' ? 'Request approved.' : 'Request rejected.', true);
  await loadInbox();
}

async function openLetter(id) {
  const blob = await endpoints.letter(id);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function applyPayload(form) {
  return {
    leaveTypeId: form.elements.leaveTypeId.value,
    fromDate: form.elements.fromDate.value,
    toDate: form.elements.toDate.value,
    reason: form.elements.reason.value.trim(),
  };
}

async function submitApplication(form) {
  await endpoints.apply(applyPayload(form));
  form.reset();
  $('preview').replaceChildren();
  showBanner('Request submitted.', true);
  await Promise.all([loadMine(), loadBalances()]);
}

/* ---------- live preview ---------- */

let previewTimer = null;
let previewSeq = 0;

function renderPreview(result) {
  const parts = [h('strong', { text: `${result.workingDays} working day(s)` })];
  result.perYear.forEach((entry) => {
    parts.push(
      document.createTextNode(
        ` | ${entry.year}: ${entry.workingDays} used, ${entry.available} available`,
      ),
    );
  });
  if (!result.sufficient) {
    parts.push(
      h('span', { className: 'preview-warning', text: ' Not enough balance for this request.' }),
    );
  }
  $('preview').replaceChildren(...parts);
}

async function refreshPreview() {
  const form = $('apply-form');
  const payload = applyPayload(form);
  const box = $('preview');
  if (!payload.leaveTypeId || !payload.fromDate || !payload.toDate) {
    box.replaceChildren();
    return;
  }
  const seq = ++previewSeq;
  box.textContent = 'Calculating...';
  try {
    const result = await endpoints.preview(payload);
    if (seq === previewSeq) renderPreview(result);
  } catch (error) {
    if (seq !== previewSeq) return;
    box.textContent =
      error.status === 422
        ? [error.message, ...error.fields.map((f) => f.message)].join(' ')
        : describeError(error);
  }
}

function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(refreshPreview, PREVIEW_DELAY_MS);
}

/* ---------- session ---------- */

function signOut(message) {
  state.token = null;
  state.user = null;
  saveToken(null);
  show('login');
  showBanner(message || '');
}

async function startSession(token, user) {
  state.token = token;
  state.user = user || (await endpoints.me());
  saveToken(token);
  $('whoami').textContent = `${state.user.fullName} (${state.user.role})`;
  $('whoami').setAttribute('lang', 'bn');
  $('inbox-section').hidden = !isManager();
  show('app');
  await refreshAll();
}

async function restoreSession() {
  const token = loadToken();
  if (!token) return;
  state.token = token;
  try {
    await startSession(token);
  } catch {
    signOut('');
  }
}

function wireLogin() {
  const form = $('login-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    guarded(button, form, async () => {
      state.token = null;
      const result = await endpoints.login(
        form.elements.email.value.trim(),
        form.elements.password.value,
      );
      form.reset();
      await startSession(result.token, result.user);
    });
  });
}

function wireApply() {
  const form = $('apply-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    guarded(form.querySelector('button[type="submit"]'), form, () => submitApplication(form));
  });
  ['apply-type', 'apply-from', 'apply-to'].forEach((id) =>
    $(id).addEventListener('change', schedulePreview),
  );
}

function init() {
  wireLogin();
  wireApply();
  $('logout').addEventListener('click', () => signOut(''));
  show('login');
  restoreSession();
}

init();
