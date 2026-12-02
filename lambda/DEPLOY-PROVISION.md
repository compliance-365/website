# Deploy the Self-Serve Provisioning Lambda

This is the one-time setup that makes trial/subscription signups on
`/start` fully automatic — the customer signs in with Microsoft, and
Checkpoint activates itself, no CLI, no emailed file, no manual owner
console entry.

> **⚠️ Deploying is manual, so git and production drift silently.**
> Nothing connects a merged commit to a running function. On
> 2026-09-15 a sandbox smoke test found this Lambda still running
> pre-`84431721` code — no caller-tenant auth gate, and still
> disclosing the revocation reason — two weeks after both fixes
> merged. Every test passed and `npm run check:cors` passed the whole
> time; neither asks what code is actually running.
>
> **`npm run check:deploy`** does ask. Run it after every paste-and-save
> here, and before trusting any release that depends on this function.

## What you need
- Paddle account with the framework prices already created (done)
- Your existing `entitlement-private.json` and `tools/module-keys.json`
- Access to AWS Console
- Access to Azure Portal (App registrations) for Compliance365's own tenant


> **Sign-in proof (Checkpoint 1.215.0).** The browser now sends its Entra
> **ID token** instead of its Graph access token. This function checks the
> token's signature against Microsoft's published keys, that it was issued
> to Checkpoint's app (`CHECKPOINT_CLIENT_ID`, optional, defaults to the
> client id in `public/checkpoint/config.js`), and that it is in date. An
> older browser tab that still sends an access token keeps working. Until
> this version of the function is deployed, the browser falls back to the
> access token automatically, so deploy order does not matter, but the
> access token stops leaving the client's browser only once it is live.

## 1. Create the Lambda function
1. AWS Console → Lambda → Create function
2. Name: `compliance365-provision`
3. Runtime: **Node.js 20.x**
4. Create function

## 2. Upload the code
1. Upload `provision.js` from this folder as `index.mjs` (or zip and upload)
2. Runtime settings → Handler: `index.handler`

## 3. Set environment variables
Lambda → Configuration → Environment variables → Edit. Add all of:

| Key | Value |
|---|---|
| `PADDLE_API_KEY` | Paddle → Developer Tools → Authentication → **API keys** (not the client-side token) |
| `PADDLE_ENV` | `sandbox` while testing, `production` once live |
| `ENTITLEMENT_PRIVATE_KEY_JWK` | The exact contents of `entitlement-private.json`, as one line |
| `MODULE_KEYS_JSON` | The exact contents of `tools/module-keys.json`, as one line — **must be the same key set as the `MODULE_KEYS_JSON` GitHub Actions secret**, see the warning below |
| `OWNER_TENANT_ID` | Compliance365's own Entra tenant id or verified domain |
| `OWNER_APP_CLIENT_ID` | See step 4 below |
| `OWNER_APP_CLIENT_SECRET` | See step 4 below |

> **⚠️ `MODULE_KEYS_JSON` lives in two places and they must match exactly.**
>
> These are the same keys used two different ways, and premium content only
> works when both sides agree:
>
> - **This Lambda's env var** — embedded into every activation file the Lambda
>   signs (`buildSignedActivation()`), so the browser has the key to *decrypt*
>   premium content packs with.
> - **The `MODULE_KEYS_JSON` GitHub Actions secret** — written to
>   `tools/module-keys.json` during the deploy build, where
>   `scripts/build-content-packs.mjs` uses it to *encrypt* those same packs.
>
> Encrypt with one set, decrypt with another, and every premium module fails
> to load with *"this activation's content key does not match the published
> pack"* — even though the activation is validly signed, unexpired, and the
> pack file itself is intact and hash-verified. Nothing else in the app looks
> broken, which makes this genuinely hard to spot without knowing to check.
>
> So: **generate the key set once**
> (`node tools/issue-entitlement.mjs keygen-modules`), then paste that same
> value into both places. If you ever rotate them, rotate both together **and**
> re-issue every activation file already in the field — an existing activation
> carries the old keys baked in, and will stop decrypting the moment the packs
> are rebuilt with new ones (see ISSUANCE.md's rotation section).

## 4. Azure app registration (writes to OUR OWN roster only)

This is a **separate, new** app registration from the Checkpoint app's own
client id — this one authenticates as itself (client-credentials/app-only),
not as a signed-in user, because the Lambda runs unattended.

1. Azure Portal → Entra ID → App registrations → New registration.
   Name: "Compliance365 Provisioning Service". Single tenant.
2. API permissions → Add a permission → Microsoft Graph → **Application
   permissions** → `Sites.Selected` (recommended — least privilege, see
   below) or `Sites.ReadWrite.All` (simpler, but tenant-wide). Grant admin
   consent.
3. If you used `Sites.Selected`: you still need to explicitly grant this
   app access to the specific SharePoint site the owner console's lists
   live in. From another authenticated context (e.g. Graph Explorer as a
   site admin), `POST /sites/{site-id}/permissions` with this app's id
   and `write` role. This confines the Lambda to that one site instead of
   every SharePoint site in your tenant.
4. Certificates & secrets → New client secret. Copy the **value**
   immediately (shown once) → `OWNER_APP_CLIENT_SECRET`.
5. Overview page → Application (client) ID → `OWNER_APP_CLIENT_ID`.
   Directory (tenant) ID → `OWNER_TENANT_ID`.

## 5. Add an API Gateway trigger
1. Lambda → Add trigger → API Gateway → **HTTP API**
2. Security: Open — but "CORS handled in code" only holds until CORS is
   enabled on the gateway, which then overrides the Lambda's headers
   entirely. See [CORS.md](CORS.md) and step 6 below.
3. Route: `POST /provision`
4. **Configuration → General configuration → Edit → Timeout: 15 sec.**

> **⚠️ Do not skip the timeout.** AWS defaults every new function to
> **3 seconds**. This one makes five sequential outbound calls on a
> single invocation — a Paddle API read, an Entra token for our own
> tenant, then the roster writes to SharePoint — and three seconds is
> not reliably enough for that chain, especially on a cold start.
>
> The failure mode is nastier than a normal error: the function is
> killed mid-flight with `Task timed out after 3.00 seconds` and no
> application error at all, so CloudWatch points at nothing and the
> customer has been charged with no entitlement issued. The identical
> problem bit the Marketplace Lambda (`DEPLOY-MARKETPLACE.md` §3) on its
> first deploy and took a session to find, because a timeout looks
> nothing like the auth and configuration errors you go looking for
> first.
>
> If self-serve provisioning has ever silently failed for a real Paddle
> customer, check this setting before anything else.

## 6. Enable CORS on the route

> **Before this step, read [CORS.md](CORS.md).** These Lambdas set their own
> CORS headers, but the gateway strips them once CORS is enabled there — a
> misconfigured gateway returns 200 with real data and the browser silently
> discards it. `npm run check:cors` verifies it.

1. API Gateway → your API → Routes → the POST route → CORS
2. Allow origin: `https://www.compliance365.com.au`
3. Allow headers: `content-type`, `authorization` — **both**. app.js sends the
   caller's bearer token on this endpoint, so a preflight asking for
   `authorization` is rejected if only `content-type` is listed, and the POST
   never happens. This exact omission left self-serve activation broken in
   production while the Lambda itself was working perfectly.
4. Allow methods: `POST, OPTIONS`
5. Max age: `300` — the console defaults to 0, which re-preflights every call.
6. Verify with `npm run check:cors` before calling this done.

## 7. Wire the front end
Copy the invoke URL (looks like
`https://xxxxxxxxxx.execute-api.ap-southeast-2.amazonaws.com/provision`)
into **`public/checkpoint/config.js`**:

```js
selfServeActivateUrl: 'https://xxxxxxxxxx.execute-api.ap-southeast-2.amazonaws.com/provision',
```

That's the only front-end change needed — `app.js`'s
`attemptSelfServeActivation()` is already wired to call it whenever
`selfServeActivateUrl` is non-empty and a customer arrives at
`/checkpoint/?activate=1` with Paddle's own `?_ptxn=...` transaction id.

## 8. Test end to end (sandbox)
1. Go to `/pricing`, build a plan, go to `/start`, click "Start free
   trial with a card," complete Paddle's **sandbox** checkout with a
   Paddle test card.
2. You should land on `/checkpoint/?activate=1&_ptxn=...`, be prompted to
   sign in with Microsoft, and see "Confirming your purchase…" — then
   either move straight past the activation step, or show a clear error
   if something's misconfigured.
3. **Confirm the Paddle response shape parses.** The fields that matter
   are `current_billing_period`, `next_billed_at`, `items[].price.id` and
   the `status` values, read by `resolveSubscription()` (NOT
   `resolvePurchase()`, which this step named for a long time and which
   has never existed).

   > **The owner console answers this without a sandbox run at all, and
   > with better evidence.** `SubscriptionId` and `PaddleStatus` on a
   > PartnerEntitlements row are written *only* by this Lambda —
   > `tools/issue-entitlement.mjs` never sets them, so a manually-issued
   > client cannot produce them. Any row with a `sub_…` SubscriptionId is
   > therefore proof the full chain ran, and each column verifies one of
   > the fields above: `Modules` proves `items[].price.id` resolved
   > through PRICE_TO_MODULE, `Expiry` proves the billing-period parsing,
   > and `PaddleStatus`/`Type` prove the `status` handling. Against
   > PRODUCTION Paddle, which a sandbox call cannot match for
   > authority. **Check the roster before setting any of this up.**

   Only if no such row exists has the path genuinely never run. Log the
   raw `sub` object temporarily if anything doesn't line up.

### Running a sandbox checkout

Both Lambdas now carry the sandbox AND production price catalogues
permanently (see PRICE_TO_MODULE's own comment), so a sandbox run no
longer needs a code edit. Two things move, and both revert in seconds:

| # | change | where | revert |
|---|---|---|---|
| 1 | sandbox token + sandbox price ids | `src/data/pricing.js`, **locally only — never commit** | `git checkout src/data/pricing.js` |
| 2 | `PADDLE_ENV` → `sandbox` | Lambda console env vars | set it back to `production` |

Restore the sandbox block from git history — `git show d8ca0058^:src/data/pricing.js`
has the exact token and ids — then:

```
npm run dev          # serves on http://localhost:4321
```

`http://localhost:4321` is already in this Lambda's allowed CORS
origins, so the local site talks to the real (sandbox-mode) Lambda with
nothing else to configure. Walk /pricing → /start → checkout with a
Paddle test card, and confirm a PartnerEntitlements row appears with a
`sub_...` SubscriptionId.

> **⚠️ Signing in with the partner tenant was a permanent lockout until
> the precedence fix shipped. Confirm the fix is LIVE before you do it.**
>
> It used to overwrite the partner licence that unlocks the owner
> console, in both stores at once:
>
> - `/checkpoint/` and `/owner/` compute the SAME localStorage key
>   (`'cpActivation:v1:' + tenantStorageKey()`, identical in `app.js`
>   and `owner.js`), and localStorage is per-ORIGIN, not per-path.
> - `mirrorActivationStores()` does not merely read the winning
>   activation, it WRITES it into both localStorage and the tenant
>   Settings list, over whatever each held.
> - `reconcileActivationSources()` used to rank on `issuedAt` alone, so
>   a `demo` activation issued today beat a partner licence issued
>   earlier — and `owner.js` only unlocks when the winner's type is
>   `partner`.
>
> A $0 trial signup therefore cost the partner their console, with no
> way back but re-importing the partner activation file.
>
> **Now fixed**: that ranking prefers a live partner licence over any
> client/demo grant (and still prefers a live grant over a lapsed one,
> so a lapsed partner licence cannot outrank a paid subscription). The
> partner's self-serve activation is simply discarded on the next load
> — they already hold every framework — while the Paddle subscription
> and its roster row are untouched.
>
> **The fix is client-side, so it only protects you once deployed.**
> Before any checkout on the partner tenant, confirm the live site has
> it: the GitHub Pages deploy for the commit carrying it must have run.
> Until then the old behaviour still applies in the browser, whatever
> the repository says. Keeping the partner activation file to hand
> remains cheap insurance.

> **⚠️ While `PADDLE_ENV` is `sandbox`, real customers' activation and
> refresh fail.** They call `api.paddle.com`-issued subscription ids
> against the sandbox host, which 404s. Revocation checks are
> unaffected — they never call Paddle. Keep the window short, and check
> the roster afterwards for any real signup that landed during it.
>
> The blast radius depends entirely on whether self-serve has live
> customers. **Check PartnerEntitlements for any row with a `sub_...`
> SubscriptionId before you start** — if there are none, nobody has ever
> completed a self-serve checkout and this window costs nothing.
4. Check the owner console's roster/Dashboard — the new client should
   have appeared automatically.
5. **Confirm the caller-tenant check actually gates the request.** The
   Lambda now verifies `tenantId` against Microsoft Graph's own
   `/organization` endpoint using the caller's own bearer token, rather
   than trusting the JSON body — see `resolveCallerTenantId()` in
   `provision.js`. Two quick checks:
   - Open your browser's Network tab during step 2 above and confirm
     the `POST` to this Lambda carries an `Authorization: Bearer …`
     header. If it's missing, the request will 401 and step 2's
     "Confirming your purchase…" will show that error instead of
     completing.
   - Then deliberately try to defeat it: replay the same request with
     `curl`, keeping the real `Authorization` header but changing
     `tenantId` in the body to a different (even fictitious, but
     GUID-shaped) tenant id. It must come back `403` — if it instead
     signs successfully, the fix isn't wired up correctly and this must
     not go to production. (A request with the header stripped
     entirely should 401, not fall through to the old behaviour.)

6. **Confirm the running function is this file.** Steps 5's two checks
   prove the gate by hand; `npm run check:deploy` probes the same
   behaviour automatically and names the missing commit if the console
   still holds an older paste. It sends only requests the current code
   refuses — nothing is signed, charged or written — and exits 1 on
   drift, so it works as a release gate. This is the check that would
   have caught the two-week gap described at the top of this file.

## 9. Go live
Once sandbox testing looks right: switch `PADDLE_ENV` to `production`,
swap `SELF_SERVE.paddleToken`/`paddleEnv` in `src/data/pricing.js` to your
live Paddle credentials and price ids (Paddle sandbox and production
catalogues are entirely separate — you'll need to recreate the 12+
prices there too), and you're taking real self-serve signups.

## Cost estimate
Same ballpark as the chat/subscribe Lambdas — Lambda and API Gateway's
free tiers cover any realistic trial-signup volume for a while; the only
real cost driver is Paddle's own transaction fee on actual charges.
