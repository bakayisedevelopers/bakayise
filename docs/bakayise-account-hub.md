# Bakayise account and web sign-in

Bakayise Authentication in Firebase project `bakayise-company` is the central identity store. The `/account` page contains only authentication controls: email/password sign-in and account creation, Google sign-in, password reset, email verification and resend, and sign-out. It does not manage products, profiles, or account links.

Each product keeps its own Firebase project, Auth user, Firestore data, profile, roles, rules, and onboarding. When a person successfully signs in to a product, the product web app attempts a central Bakayise sign-in using the same credential. Email/password uses the same email and password; Google reuses the Google credential. If the Bakayise account does not exist, the product creates it automatically. The product then sends both freshly authenticated Firebase ID tokens to `linkAuthenticatedProductAccount`. The function records the Bakayise UID ↔ product UID mapping without moving product data or granting product roles.

The central function requires both tokens to be recent and their email addresses to match. It does not match or merge accounts from an email string by itself. If the credentials cannot authenticate to the existing Bakayise identity (for example, the central account has a different password or a different sign-in method), the product login remains usable and the automatic connection reports that it could not complete. The user must authenticate with the correct central method before that identity can be connected. Duplicate product accounts remain separate and need an explicit data migration plan.

## User flows

### New user registering in a product

1. The user signs up to the selected product. The product creates its local Firebase Auth user and profile as it does today.
2. After successful product setup, the browser creates or signs in to the matching Bakayise Auth account with that same email/password or Google credential.
3. The product calls `linkAuthenticatedProductAccount` with its fixed product ID and freshly minted local ID token. The authenticated Bakayise callable receives the central ID token automatically.
4. The function checks both recent authentications and matching emails, then records the two UIDs in `accounts/{bakayiseUid}` and `productAccountLinks/{productId}_{productUid}`.

Creating a Bakayise identity does not create accounts in other products. Only the product the person chose gets a product account.

### Existing product users

On their next successful product login, the app tries the same credential against Bakayise and records the mapping automatically. If the password or provider is different in Bakayise, the local product login is allowed to finish, but the mapping is not guessed from email equality. The user can resolve that credential conflict by signing in with their existing Bakayise method; no product data or UID is rewritten.

### Central Bakayise sign-in to a product

1. A product creates a random `state` in `sessionStorage` and sends the browser to `https://bakayise.com/account` with its product ID, current origin, state, and `intent=signin` or `intent=signup`.
2. Bakayise authenticates the user. The account page returns a short-lived, one-use code to the product callback at `/auth/bakayise/callback`.
3. The product checks `state`, exchanges the code with `exchangeProductSignIn`, and calls `signInWithCustomToken` in its own Firebase project. A mapped local UID is retained. If the product is not mapped yet, a sign-in request must also include a valid existing product session; otherwise the server refuses to create an account. Explicit sign-up can create the first product account.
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
6. The central `linkAuthenticatedProductAccount` callable CORS list includes Bakayise, custom product domains, Firebase Hosting `.web.app` domains, and their `.firebaseapp.com` aliases.

The frontend Firebase settings are public web configuration. Keep deployment tokens and service-account credentials out of source code and browser bundles.

## Scope and data boundaries

Central records store Bakayise Auth identity fields and mappings to product UIDs. They do not store product roles or copy product records. A linked product UID is stable so UID-keyed records continue to work. This phase covers browser apps only; mobile apps remain on their current authentication. A product account that already has duplicate identities needs a separate, auditable, product-specific data migration.
