# Bakayise account hub (web phase)

Bakayise Authentication in the `bakayise-company` Firebase project is the central sign-in. The `/account` page supports Firebase email/password and Google sign-in, account creation, email verification, password reset, and connecting both sign-in methods to one Bakayise identity. Firebase Authentication manages credentials; the site does not store or read passwords.

Each product continues to use Firebase Authentication and its own Firestore project. A signed-in Bakayise user is handed to a selected product through a short-lived, one-time code. A trusted Cloud Function exchanges that code for a Firebase custom token for the product project. The product exchanges that token with its own Firebase Auth SDK, so its Firestore rules still see a normal signed-in user in that project.

## User flows

### New account and first product

1. The user creates an account at `https://bakayise.com/account` with email/password or Google. Email/password accounts must verify their email.
2. The user enables a product they choose. This only records that choice in the central account; it does not give a product role or create accounts across the portfolio.
3. The selected product redirects the browser to the account page with its fixed product ID and a random `state` value held by the product in session storage.
4. Bakayise verifies the central session and the product selection, then returns the browser to that product with a five-minute, one-use code and the same state.
5. The product checks the state and exchanges the code by calling `exchangeProductSignIn` in the central project. It calls `signInWithCustomToken` in its own Firebase Auth project. Firebase creates the local Auth user if needed, and the product runs its existing onboarding and role selection. The token carries Bakayise UID, display name, and email as identity claims; the product may use the name/email as defaults, but these claims never grant product roles or permissions.

There is no silent login between unrelated subdomains: the redirect returns to `bakayise.com`, where the central Firebase session lives. A user who already has that session will not need to enter credentials again.

### Existing product account

The user signs in to the product using the old method, completes a fresh reauthentication, and the product calls `startProductLink` with that product's Firebase ID token. The browser then opens `https://bakayise.com/account#linkCode=...`. The user signs in to Bakayise, confirms the link, and reauthenticates the central account. The broker records the existing product UID against the Bakayise UID. Future handoffs use that original product UID, preserving UID-based records and roles.

Email equality is never proof of account ownership. Linking does not combine two accounts or move product data. If one product already has two accounts for a person, its own trusted, auditable data migration must be planned separately.

## Product broker API

All functions run in `us-central1`. The web SDK initializes a Firebase app for `bakayise-company` and uses `getFunctions(centralApp, 'us-central1')`.

| Callable | Caller | Request | Result |
| --- | --- | --- | --- |
| `getAccountSummary` | Signed-in Bakayise user | `{}` | `{ enabledProducts, productUids }` |
| `enableProduct` | Verified Bakayise user | `{ productId }` | Updated account summary |
| `beginProductSignIn` | Verified Bakayise user | `{ productId, state }` | `{ redirectUrl }` |
| `exchangeProductSignIn` | Product callback; no central login needed | `{ productId, code }` | `{ customToken }` for that product project; its ID token includes `bakayiseUid`, `bakayiseDisplayName`, and `bakayiseEmail` claims |
| `startProductLink` | Existing signed-in product user | `{ productId, legacyIdToken }` | `{ linkCode }` |
| `completeProductLink` | Freshly reauthenticated, verified Bakayise user | `{ linkCode }` | `{ productId }` |

Allowed product IDs are `bakayise-konnector`, `bakayise-assistant`, `bakayise-examifying`, and `bakayise-uncedo`. Products use their fixed callback at `/auth/bakayise/callback` on the existing product domain. Never accept a client-supplied callback URL, project ID, UID, or role.

## Firebase setup

1. In the `bakayise-company` Firebase project, **Email/Password** is enabled and `bakayise.com` is now listed under **Authentication → Settings → Authorized domains**. Confirm that **Google** remains enabled under **Authentication → Sign-in method**; the Firebase Console screenshot shared for this project showed it enabled. Google may also ask you to configure its consent screen/branding.
2. Ensure the project has its default Cloud Firestore database in Native mode. The broker keeps central account metadata in `accounts/{bakayiseUid}`; Firestore client rules deny all direct browser access to these server-managed records.
3. Deploy the website, Firestore rules, and Cloud Functions from this repository. Functions require the Firebase project to have billing and the Cloud Functions/Cloud Build services enabled. The daily expired-code cleanup also uses Cloud Scheduler.
4. For each product, confirm the production Firebase project ID from that product's own Firebase app configuration. Create a dedicated service account in that product project for Firebase custom-token signing, and confirm that it is associated with that Firebase Authentication project. Do not download or check in a private key.
5. Before granting cross-project signing access, replace the currently deployed default Compute runtime identity (`102283784397-compute@developer.gserviceaccount.com`, which has the broad `roles/editor` role in this project) with a dedicated Bakayise Functions service account. Grant it the least privilege needed to read/write Firestore and write logs, set that identity in the Functions global options, and redeploy. Do not grant product signing access to the broad Editor identity.
6. In each product project, create a dedicated custom-token signer service account associated with that product's Firebase Auth project. Grant the dedicated Bakayise Functions runtime service account `roles/iam.serviceAccountTokenCreator` on that signer account. This cross-project IAM grant is required for the broker to mint a token addressed to that product project.
7. In the central Firestore console, create one server-controlled `productIntegrations/{productId}` document per product:

   ```json
   {
     "enabled": true,
     "firebaseProjectId": "<verified-product-firebase-project-id>",
     "customTokenSignerServiceAccount": "bakayise-custom-token@<verified-product-firebase-project-id>.iam.gserviceaccount.com"
   }
   ```

   Use the actual signer service-account email you created. The client cannot read or write this collection. Until a product's project and signer are configured, its broker exchange returns a clear setup-required error.

The product Firebase project IDs and IAM grants must be confirmed per product. This repo does not guess those values. Uncedo's previous repository review found a `bakayise-uncedo-latest` deployment target and a separate `bakayise-uncedo` fallback; confirm which project each browser surface actually uses before creating its integration record. If the customer, helper, and admin browser apps use different Firebase projects, each needs its own integration and an explicit product ID/origin/callback mapping before rollout.

## Deployment configuration

The Vite `VITE_FIREBASE_*` values are public Firebase web-app configuration for `bakayise-company`. They are not server credentials. Keep `FIREBASE_TOKEN`, service-account credentials, and any deployment secrets out of `.env.example`, source files, and browser bundles. The Firebase CLI deploy token is supplied by the environment at deploy time.

The account page and central functions can be deployed before product integrations are populated. Email/password and Google must be enabled in the Firebase console for users to sign in. Product sign-in cannot complete until its verified project ID and cross-project token-signing IAM access are configured and the product callback/exchange client is implemented.

## Web-only scope and account data

The central document stores the Bakayise Auth UID, display name, email, verification status, enabled product IDs, and explicitly linked product UIDs. One-use codes are random, stored by hash, invalid after five minutes, deleted when redeemed, and cleaned up daily when unused. Account records are written only by trusted Functions. Each product remains authoritative for product-specific profiles, memberships, roles, permissions, and service records. Mobile authentication is not included in this phase.
