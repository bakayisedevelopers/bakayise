# Bakayise account flow for Konnector

## Confirmed configuration

- Product ID: `bakayise-konnector`
- Product Firebase project: `bakayise-konnector`
- Workspace site: `https://konnector.bakayise.com`
- Admin site: `https://admin.konnector.bakayise.com`
- Firebase Hosting sites: `bakayise-konnector` and `bakayise-konnector-admin`
- Product callback route: `/auth/bakayise/callback`

The site IDs are confirmed by the Konnector repository and its Firebase Hosting configuration. Both domains are registered as callback origins in the Bakayise central function allowlist.

## Automatic connection after local sign-in

Konnector keeps its existing Firebase project, Auth users, Firestore records, workspace roles, and authorization rules. After a user signs in with Konnector email/password or Google, Konnector signs into the central `bakayise-company` Firebase Auth project using that same credential. If no central identity exists for that credential, it creates one. Konnector then sends its freshly authenticated Firebase ID token to `linkAuthenticatedProductAccount`; the central function verifies both sessions and the matching email before recording a UID mapping.

The connection attempt is non-blocking. If the central account uses another password or provider, Konnector remains signed in and reports that the identities were not connected. The app never claims an account from matching email alone and never merges product records or changes workspace roles.

## Bakayise sign-in from Konnector

1. Konnector saves a random state and sends the browser to `/account` with its product ID, state, and current site origin.
2. Bakayise authenticates the user and returns a short-lived, one-use code to Konnector's callback route.
3. Konnector validates state, removes callback parameters from the address bar, and exchanges the code for a Konnector custom token.
4. If a Konnector user is already signed in, the callback also sends that user's product ID token. The central function can retain that local UID after verifying the product token and email; it does not merge user data.
5. Konnector signs into its local Firebase Auth project and checks its existing profile and workspace permissions. Bakayise claims do not grant membership or administrator access.

## Central setup still required

- Add the public `VITE_BAKAYISE_FIREBASE_*` config for project `bakayise-company` to Konnector's build environment.
- In the central Firebase Authentication settings, authorize Konnector's workspace and admin domains.
- Create the server-controlled `productIntegrations/bakayise-konnector` record with `enabled: true`, `firebaseProjectId: bakayise-konnector`, and the Konnector custom-token signer service account.
- Configure the cross-project token-signing permission for the central Functions runtime identity.

Until those records and permissions are configured, cross-project sign-in can return a setup-required error. Konnector email/password and Google sign-in remain available.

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
