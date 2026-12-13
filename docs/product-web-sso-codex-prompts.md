# Codex prompts: Bakayise Firebase account flow

These prompts are for the product repositories. They cover web only; native/mobile apps stay on their current authentication until a separate rollout. The central sign-in site is `https://bakayise.com/account`, backed by Firebase Authentication in `bakayise-company`. It supports Email/Password and Google. The products keep their own Firebase Authentication projects, Firestore data, security rules, roles, and onboarding.

## Shared broker contract

- Product IDs: `bakayise-konnector`, `bakayise-examifying`, and `bakayise-uncedo`.
- Callback path: `/auth/bakayise/callback` on the existing product origin. The callback path must be reachable by that product's hosting setup.
- For central Firebase callables, initialize a separate Firebase app with Bakayise's public web configuration and call `getFunctions(centralApp, 'us-central1')`. Keep the existing product Firebase app and its Auth instance separate.
- A product starts sign-in with a cryptographically random `state` stored in `sessionStorage`, then redirects the browser to `https://bakayise.com/account?product=<productId>&state=<state>`.
- After the Bakayise user signs in and enables the selected product, the broker redirects to the product callback with a one-use `code` and the same `state`. The callback must compare the state before exchanging anything.
- Call central `exchangeProductSignIn({ productId, code })` with the code. It returns `{ customToken }`. Pass that to the product project's `signInWithCustomToken(productAuth, customToken)`. The token is not put in a URL, local storage, logs, or analytics. The code is one-use and expires after five minutes.
- If the product's existing Auth UID was linked, the token signs in as that original UID. If it is a new product account, the token uses the Bakayise UID; then run the product's existing onboarding and profile creation. Do not create accounts in other products automatically.
- The local Firebase ID token includes `bakayiseUid`, `bakayiseDisplayName`, and `bakayiseEmail` as custom identity claims. Use the display name/email as shared identity defaults where appropriate, while retaining product-specific fields and role data locally. Do not use these claims to authorize product access.
- To link a legacy product account, the user first signs in to that exact existing product account and freshly reauthenticates. Get its product Firebase ID token, call `startProductLink({ productId, legacyIdToken })` through the central Functions app, and navigate to `https://bakayise.com/account#linkCode=<returned-linkCode>`. The user signs in to Bakayise and confirms. The account page freshly reauthenticates the central identity before calling `completeProductLink({ linkCode })`.
- Do not match or merge accounts by email, name, or phone number. Linking preserves a product UID and existing product data. A duplicate account inside one product requires a separate verified server-side migration.
- The central service returns a setup-required error until the parent Firebase project has a server-controlled `productIntegrations/{productId}` record with the verified product Firebase project ID and custom-token signer, and cross-project IAM signing permission is configured. Never make project IDs, callback URLs, UIDs, or roles client-controlled.
- Keep existing product sign-in available during migration. If an existing user may have an old account, give them a clear **I already have an account** link path before the new account path could create a second UID. An email match is not ownership proof.
- Never trust the `bakayiseUid` token claim for product roles or authorization. Product rules must continue to authorize the product-local UID, product profile, and product-specific role.

## Prompt: Konnector web

```text
Implement the Bakayise central Firebase account flow in the Konnector web repository only. The central account page is https://bakayise.com/account, the central Firebase project is bakayise-company, the product ID is bakayise-konnector, and this product's callback path is /auth/bakayise/callback on the existing Konnector origin.

First inspect the current auth, server-side Firebase verification, deployment setup, and Firestore rules. Main entry points include src/lib/firebase.ts, src/components/AuthView.tsx, src/contexts/AppContext.tsx, server/firebaseAuth.ts, and firestore.rules. Preserve Konnector's Firebase project and do not guess or change its project ID. Report the exact production Firebase project ID and origin needed for the central product integration record.

Add a separate central Firebase app using public VITE_BAKAYISE_FIREBASE_* web configuration and getFunctions(centralApp, 'us-central1'). Keep the current Konnector Firebase app and its Auth instance as the product-local app. Do not configure OIDC and do not move Konnector data to the Bakayise project.

Implement /auth/bakayise/callback and the sign-in handoff: save a cryptographically random state in sessionStorage, redirect to https://bakayise.com/account?product=bakayise-konnector&state=<state>, validate the returned state, call central exchangeProductSignIn({productId:'bakayise-konnector', code}), then sign in to Konnector with signInWithCustomToken using the returned token. Keep the code out of logs, URLs after exchange, localStorage, and analytics. Add the product-side redirect when a visitor chooses Bakayise sign-in.

Add an explicit existing-account linking path. A user must authenticate to the exact existing Konnector Firebase user and freshly reauthenticate it. Pass only that user's Firebase ID token to central startProductLink({productId:'bakayise-konnector', legacyIdToken}); place the returned one-use linkCode in the Bakayise account URL fragment, not the query string, then return to Konnector after the link completes. Verify that the original local UID is used on later sign-ins. Never match by email or silently create a second Konnector account when an existing one may be present.

Preserve verified-email checks, server-side token verification, super-admin controls, workspace ownership, and Owner/Administrator/Developer/Agent/Viewer roles. A Bakayise identity or token claim must never grant workspace membership or admin access. Keep Google/email legacy sign-in until migration is complete. On duplicate or conflicting identities, stop safely and leave workspace and UID-keyed data unchanged.

Run the existing build/type-check/lint commands. Report files changed, the confirmed Firebase project ID/origin, any remaining IAM or central integration setup, and the migration risks. Do not deploy or configure Firebase Console as part of this product-repo task.
```

## Prompt: Examifying web

```text
Implement the Bakayise central Firebase account flow for Examifying browser apps in this repository only. The central account page is https://bakayise.com/account, the central Firebase project is bakayise-company, the product ID is bakayise-examifying, and the callback path is /auth/bakayise/callback on the existing Examifying origin. Do not modify mobile apps.

Inspect the actual auth and hosting setup first, including src/services/authService.js, src/hooks/useAuth.jsx, src/pages/auth/LoginPage.jsx, src/pages/auth/SignupPage.jsx, firebase.json, .firebaserc, and firestore.rules. Apply the flow to the web surfaces that share the confirmed production Firebase project. Report any separate student/tutor/admin web project IDs or origins; do not guess or silently point them at one project.

Keep Examifying's current Firebase project, local Auth, Firestore data, and security rules. Add a separate central Firebase app using public VITE_BAKAYISE_FIREBASE_* configuration and getFunctions(centralApp, 'us-central1'). Implement the callback: keep a cryptographically random state in sessionStorage; redirect to https://bakayise.com/account?product=bakayise-examifying&state=<state>; validate state; call central exchangeProductSignIn({productId:'bakayise-examifying', code}); and call signInWithCustomToken in Examifying's own Firebase project.

Implement existing-account linking from an authenticated Examifying account. Require fresh sign-in to the exact existing Firebase user, call central startProductLink({productId:'bakayise-examifying', legacyIdToken}), then send the returned one-use linkCode to https://bakayise.com/account#linkCode=<code>. After Bakayise confirms the link, keep the same Examifying UID and all existing records. Never use email equality to identify or combine accounts. Add an obvious “I already have an account” route before a new-account handoff can create another UID.

Preserve student, parent, tutor, teacher, and admin onboarding and authorization, parent-child relationships, managed-student invitations, terms acceptance, payment checks, and any existing entitlement checks. A managed student record without an Auth user must stay unclaimed until the real user proves control through the existing invitation flow. Central identity does not grant an Examifying role, paid access, or admin rights. Keep existing Google/email sign-in while users migrate. Review and narrow existing profile rules only where required; never broaden access to make sign-in pass.

If the repository allows two local accounts for one person, linking must not merge them or rewrite UID-keyed records. Provide a recovery path and document collections and server-side migration work still needed. Run the existing build/type-check/lint commands. Report changed web surfaces, confirmed Firebase project IDs, callback origins, and remaining central integration/IAM setup. Do not deploy or configure Firebase Console from this repo task.
```

## Prompt: Uncedo web surfaces

```text
Implement the Bakayise central Firebase account flow for Uncedo's browser surfaces only. Leave native/mobile apps untouched. The central account page is https://bakayise.com/account, the central Firebase project is bakayise-company, the initial product ID is bakayise-uncedo, and the callback path is /auth/bakayise/callback on the confirmed existing Uncedo origin.

Before editing, map the customer web, helper web/PWA, and admin web surfaces to their actual Firebase project IDs and origins. Inspect web/src/services/authService.js, web/src/firebase/config.js, helpers-web/src/firebase/config.js, admin/src/firebase/config.js, their auth contexts/routes, firebase.json, and .firebaserc. The prior audit found a mismatch between a bakayise-uncedo-latest deployment target and a bakayise-uncedo fallback. Confirm what each live web app uses; do not guess, unify, or change the Firebase project. If different web surfaces use different Firebase projects or origins, report the exact mapping and add separate explicit broker product IDs/origins only with a documented change to the central product registry contract. Do not send multiple projects through the single bakayise-uncedo integration.

Keep each Uncedo Firebase Auth instance and Firestore project separate from the central Bakayise app. Add a distinct central Firebase app with public VITE_BAKAYISE_FIREBASE_* settings and getFunctions(centralApp, 'us-central1'). Implement the /auth/bakayise/callback handoff: generate and store a random state in sessionStorage; redirect to https://bakayise.com/account?product=bakayise-uncedo&state=<state>; verify returned state; call central exchangeProductSignIn({productId:'bakayise-uncedo', code}); then call signInWithCustomToken using the local Uncedo Firebase Auth instance.

For a legacy customer/helper/admin account, require a fresh sign-in to that exact existing local Auth user before linking. Call central startProductLink({productId:'bakayise-uncedo', legacyIdToken}), put the one-use result in the URL fragment at https://bakayise.com/account#linkCode=<code>, and preserve the original local UID after confirmation. Do not link by email or phone number. Add an “I already have an account” route so old accounts are linked before a new local UID is created.

Preserve customer/helper/admin authorization boundaries, existing profile and service-history records, and WhatsApp identity verification, one-time challenges, and custom-token login. Linking a customer or helper to Bakayise must never make them an admin. A WhatsApp phone number, email, URL parameter, or client-supplied UID alone is not ownership proof. Keep current login methods working during migration; add a verified path that links the appropriate Uncedo account after the user controls it.

Do not merge duplicate Uncedo records or rewrite UIDs in the browser. If a same-product account conflict occurs, stop without changing data and document a server-side, auditable recovery process. Review browser Firestore rules for the changed auth paths without making access broader. Run available browser build/type-check/lint commands. Report the confirmed project/origin for each surface, any central registry changes needed, and IAM setup still required. Do not deploy or configure Firebase Console from this repo task.
```
