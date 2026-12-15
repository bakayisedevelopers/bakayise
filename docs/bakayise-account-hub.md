# Bakayise account and web sign-in

Bakayise Authentication in Firebase project `bakayise-company` is the central identity store. The `/account` page contains only authentication controls: email/password sign-in and account creation, Google sign-in, password reset, email verification and resend, and sign-out. It does not manage products, profiles, or account links.

Each product keeps its own Firebase project, Auth user, Firestore data, profile, roles, rules, and onboarding. When a verified product session is restored or created, the app sends a refreshed product ID token to `connectAuthenticatedProductSession`; product passwords and provider credentials never leave that project. The central function verifies the token against a fixed product project ID and requires a verified email.

If a central Auth user already exists for that verified email, the function records the mapping to the existing product UID. If one does not exist, a verified legacy product session creates a central Auth user with the same UID when available, then records the link. No product password or provider credential is copied. The broker signs the browser into both projects with short-lived custom tokens; the existing product profile and UID remain in place. Previously queued server-only records in `pendingProductAccounts` can still be consumed by `beginProductSignIn`. Firestore rules deny browser access to pending records. A product mapping does not copy data or grant roles.

This handles users with different legacy product passwords without changing any of them. Once linked, the central account supplies each product with a custom token for its existing UID. Different verified email addresses or conflicting UID mappings still require explicit recovery; the system does not merge accounts on an unverified email alone.

## User flows

### New user registering in a product

1. The user signs in or creates the shared account at `bakayise.com/account`, using the central project's enabled providers.
2. The browser returns to the selected product through a state-checked callback.
3. The product receives a custom token in its own Firebase project and creates only that product's account/profile if needed.
4. The central mapping records the existing product UID; product profile, role, and entitlement checks still run locally.

Creating a Bakayise identity does not create accounts in other products. Only the product the person chose gets a product account.

### Existing product users

On a restored or fresh verified product session, the app sends the product ID token to the central callable in the background. If there is not yet a central Auth identity, the function creates one from the verified product email and profile fields, then links the existing product UID. The user sees no connection prompt, their product session stays active, and the browser also receives a Bakayise session. Existing central identities link directly when their verified email matches. The password stays in the old product Auth project until its owner chooses a central password; it is never readable or copied by the broker.

### Shared account handoff to a product

1. A product creates a random `state` in `sessionStorage` and sends the browser to `https://bakayise.com/account` with its product ID, current origin, state, and `intent=signin` or `intent=signup`.
2. Bakayise authenticates the user. The account page returns a short-lived, one-use code to the product callback at `/auth/bakayise/callback`.
3. The product checks `state`, exchanges the code with `exchangeProductSignIn`, and signs into both Bakayise and its own Firebase project. A mapped local UID is retained. If the selected role-specific portal has no account yet, it creates that product's Auth identity using the central UID and continues into the portal's own profile setup. Existing unmapped accounts should use the recovery sign-in once so their existing UID and data are connected rather than creating a second profile.
4. The product still performs its normal role, profile, entitlement, and onboarding checks. Bakayise claims do not grant product permissions.

`beginProductSignIn` marks the requested product as enabled automatically. The account page has no product enablement interface.

## Confirmed Firebase projects and web origins

| Product | Product Firebase project | Main origin | Firebase Hosting origins |
| --- | --- | --- | --- |
| Konnector | `bakayise-konnector` | `https://konnector.bakayise.com`, `https://admin.konnector.bakayise.com` | `https://bakayise-konnector.web.app`, `https://bakayise-konnector-admin.web.app` |
| Examifying | `examifying` | `https://examifying.bakayise.com` | `https://examifying.web.app`, `https://examifying-tutors.web.app`, `https://examifying-parents.web.app`, `https://examifying-admin.web.app`, `https://examifying-teachers.web.app` |
| Uncedo | `bakayise-uncedo-latest` | `https://uncedo.bakayise.com`, `https://helpers.bakayise.com`, `https://admin.uncedo.bakayise.com` | `https://bakayise-uncedo-latest.web.app`, `https://bakayise-uncedo-latest-helpers.web.app`, `https://bakayise-uncedo-latest-admin.web.app` |

Examifying's five Hosting targets share one Firebase project. Uncedo's customer, helper, and admin Hosting sites share one Firebase project. Konnector's workspace/admin domains and two Hosting sites use the `bakayise-konnector` project. Origins above are confirmed from the repositories' `.firebaserc` / `firebase.json` configuration and the user-provided product implementation reports. Firebase Hosting also provides `*.firebaseapp.com` aliases for these sites; those aliases are included in the callable CORS list.

## Central callable API

All callables run in `us-central1`.

| Callable | Purpose |
| --- | --- |
| `getAccountSummary` | Returns server-managed product mapping metadata for a signed-in central user. |
| `enableProduct` | Marks a product available for the later account portal; not shown on `/account`. |
| `connectAuthenticatedProductSession` | Verifies a product ID token; links it to an existing central account or stores a server-only pending mapping by verified email. |
| `linkAuthenticatedProductAccount` | Verifies the product ID token for a fixed, confirmed project and records the UID mapping for a freshly signed-in Bakayise user. |
| `beginProductSignIn` | Creates a one-use product handoff code, records sign-in versus sign-up intent, and enables the requested product. |
| `exchangeProductSignIn` | Exchanges that code for a custom token signed for the product's own Firebase Auth project. |

Product IDs are `bakayise-konnector`, `bakayise-examifying`, `bakayise-uncedo`, `bakayise-uncedo-helpers`, and `bakayise-uncedo-admin`. `bakayise-assistant` remains listed in the portfolio but its Firebase project has not been confirmed for this broker implementation. Never accept a callback URL, project ID, UID, or role from the client.

## Firebase setup and deployment notes

1. In Firebase project `bakayise-company`, Email/Password and Google sign-in must be enabled. The Bakayise site and each product origin used for central sign-in must be listed under Authentication → Settings → Authorized domains.
2. The central project uses its default Firestore database in Native mode. Browser rules deny direct access to server-managed account and product integration records.
3. The central `productIntegrations/{productId}` document used for custom-token exchange must contain `enabled: true`, the exact confirmed `firebaseProjectId` above, and a `customTokenSignerServiceAccount` belonging to that product Firebase project.
4. Token signing requires a dedicated Bakayise Functions runtime service account and `roles/iam.serviceAccountTokenCreator` on each dedicated product signer. The currently deployed default Compute runtime identity has broad Editor access; replace it before granting product signing rights.
5. Token verification for automatic account connection uses the fixed project IDs above and freshly authenticated product tokens. It does not require accepting a client-selected project ID.
6. The central callable CORS list includes Bakayise, custom product domains, Firebase Hosting `.web.app` domains, and their `.firebaseapp.com` aliases.

The frontend Firebase settings are public web configuration. Keep deployment tokens and service-account credentials out of source code and browser bundles.

## Scope and data boundaries

Central records store Bakayise Auth identity fields and mappings to product UIDs. They do not store product roles or copy product records. A linked product UID is stable so UID-keyed records continue to work. This phase covers browser apps only; mobile apps remain on their current authentication. A product account that already has duplicate identities needs a separate, auditable, product-specific data migration.
