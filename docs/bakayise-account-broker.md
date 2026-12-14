# Bakayise account flow for Konnector

## Confirmed configuration

- Product ID: `bakayise-konnector`
- Product Firebase project: `bakayise-konnector`
- Workspace site: `https://konnector.bakayise.com`
- Admin site: `https://admin.konnector.bakayise.com`
- Firebase Hosting sites: `bakayise-konnector` and `bakayise-konnector-admin`
- Product callback route: `/auth/bakayise/callback`

The site IDs are confirmed by the Konnector repository and its Firebase Hosting configuration. Both domains are registered as callback origins in the Bakayise central function allowlist.

## Automatic background account connection

Konnector keeps its existing Firebase project, Auth users, Firestore records, workspace roles, and authorization rules. When a verified Konnector session is restored or created, Konnector sends a refreshed product ID token to `connectAuthenticatedProductSession`. Product passwords and provider credentials never leave Konnector.

The central function verifies the token against the fixed Konnector Firebase project and requires a verified email. If that email already has a central Auth user, it records the mapping to the existing Konnector UID. If no central Auth user exists, it stores a server-only pending mapping in `pendingProductAccounts`, keyed by a hash of the verified email. When the person later creates or opens the shared account, `beginProductSignIn` consumes the pending mapping and preserves that Konnector UID. Client Firestore rules deny access to pending mappings.

Connection is non-blocking and silent. Different legacy product passwords remain unchanged; after the UID mapping exists, central sign-in issues a Konnector-scoped custom token. No product records or workspace roles are merged or rewritten. Different verified email addresses or conflicting UIDs require explicit recovery.

## Bakayise sign-in from Konnector

1. Konnector saves a random state and sends the browser to `/account` with its product ID, state, current site origin, and sign-in or sign-up intent.
2. Bakayise authenticates the shared account, consumes any pending mapping for Konnector, and returns a short-lived, one-use code to Konnector's callback route.
3. Konnector validates state, removes callback parameters from the address bar, and exchanges the code for a Konnector custom token.
4. If a Konnector user is already signed in, the callback passes its refreshed product ID token so the central function can preserve that local UID.
5. Konnector checks its existing profile and workspace permissions. Bakayise claims do not grant membership or administrator access.

## Central setup still required

- Add the public `VITE_BAKAYISE_FIREBASE_*` config for project `bakayise-company` to Konnector's build environment.
- In the central Firebase Authentication settings, authorize Konnector's workspace and admin domains.
- Create the server-controlled `productIntegrations/bakayise-konnector` record with `enabled: true`, `firebaseProjectId: bakayise-konnector`, and the Konnector custom-token signer service account.
- Configure the cross-project token-signing permission for the central Functions runtime identity.

Deploy central `connectAuthenticatedProductSession`, `beginProductSignIn`, and `exchangeProductSignIn` before deploying Konnector clients that use this flow. The enabled integration record and cross-project token-signing permission must remain configured for Konnector.

## Local build variables

```dotenv
VITE_BAKAYISE_FIREBASE_API_KEY=
VITE_BAKAYISE_FIREBASE_AUTH_DOMAIN=
VITE_BAKAYISE_FIREBASE_PROJECT_ID=bakayise-company
VITE_BAKAYISE_FIREBASE_APP_ID=
VITE_BAKAYISE_FIREBASE_MESSAGING_SENDER_ID=
VITE_BAKAYISE_FIREBASE_STORAGE_BUCKET=
```

These are public Firebase web settings. Never put service-account credentials or token-signing material in frontend environment variables.
