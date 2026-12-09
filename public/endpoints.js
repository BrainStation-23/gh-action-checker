'use strict';

/*
 * The one table of API calls the page makes. Paths are relative to /api/v1 and written the way
 * the OpenAPI document writes them ({id} placeholders). test/web.e2e-spec.ts checks every entry
 * against /api/docs-json, so a renamed route fails a test instead of breaking the page.
 */
const LM_ENDPOINTS = {
  login: { method: 'POST', path: '/auth/login' },
  me: { method: 'GET', path: '/auth/me' },
  types: { method: 'GET', path: '/leave-types' },
  balances: { method: 'GET', path: '/balances' },
  preview: { method: 'POST', path: '/leave-requests/preview' },
  apply: { method: 'POST', path: '/leave-requests' },
  mine: { method: 'GET', path: '/leave-requests' },
  inbox: { method: 'GET', path: '/leave-requests/inbox' },
  cancel: { method: 'POST', path: '/leave-requests/{id}/cancel' },
  approve: { method: 'POST', path: '/leave-requests/{id}/approve' },
  reject: { method: 'POST', path: '/leave-requests/{id}/reject' },
  letter: { method: 'GET', path: '/leave-requests/{id}/letter' },
};
