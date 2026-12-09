# Web page smoke checklist (LM-FR-08)

Start the app, open `http://localhost:3000/`, sign in with the seed password `ChangeMe!123`. Repeat the layout checks at 375 px width.

## Sign in
- [ ] Wrong password shows a readable message, no crash.
- [ ] Empty or malformed email shows the 422 message under the Email field.
- [ ] Reload keeps you signed in (sessionStorage); Sign out returns to the form.

## Employee
- [ ] My balances shows one card per leave type with days available.
- [ ] Choosing type, From and To shows working days (weekend days not counted) and available balance before submit.
- [ ] To before From shows the field error next to the date field.
- [ ] Submit creates a Pending request in My requests and the balance cards update.
- [ ] Cancel on a Pending request marks it Cancelled; Approved requests show Download letter instead.
- [ ] A reason written in Bangla is saved and displays correctly.

## Manager
- [ ] Team inbox is visible only for a manager and lists pending requests of direct reports.
- [ ] Reject without a comment shows an error; with a comment it succeeds and the item leaves the inbox.
- [ ] Approve works; the employee then sees Approved and can download the letter.

## Contract
- [ ] `test/web.e2e-spec.ts` passes: every path in `public/endpoints.js` exists in `/api/docs-json`.
- [ ] Download letter on an Approved request opens the letter (fetched with the bearer token, shown from a blob).
- [ ] Preview warns "Not enough balance" when `sufficient` is false; submit then shows the 422 message.
- [ ] Roles are only `employee` and `manager` (from the login response); there is no director role in the API.

## Quality
- [ ] No console errors or CSP violations in the browser console.
- [ ] Keyboard only: every control reachable, visible focus ring, labels read by a screen reader.
- [ ] No horizontal scrolling at 375 px.
- [ ] Empty states are shown ("You have no leave requests yet.") and a stopped server shows a readable error.
