# Web app implementation prompts: Bakayise account connection

These prompts describe the implemented approach for the three product web repositories. Keep each product's current Firebase project, users, Firestore data, roles, and authorization rules. Do not add a manual account-link screen or match users by email alone.

## Examifying

```text
Review the current Examifying web apps and implement automatic Bakayise account connection using the central Firebase project bakayise-company. Preserve the existing Examifying Firebase Auth users, UIDs, Firestore profiles, parent/child relationships, billing, roles, and rules. After a successful existing local email/password sign-in or signup, authenticate the named central Firebase app using the same credentials; for Google, reuse the Google credential. Create the central Auth user only when that credential has no central account. Then call the central linkAuthenticatedProductAccount callable with productId bakayise-examifying and a freshly refreshed product ID token. Require the callable to verify both recent sessions and compare their normalized email addresses; do not merge based on an email match alone. Connection errors must not block successful local login; show a clear warning and do not merge records. Remove manual “link account” flows. Keep the Bakayise callback state-checked, pass a currently signed-in product token to exchangeProductSignIn so the existing UID can be retained, and preserve every portal's local role/profile checks. Carry `intent=signin` versus `intent=signup`; a sign-in with no existing product mapping/session must not create a new local identity. Register these origins: https://examifying.bakayise.com, https://tutors.examifying.bakayise.com, https://teachers.examifying.bakayise.com, https://parents.examifying.bakayise.com, https://admin.examifying.bakayise.com, and the five Hosting origins listed in docs/BAKAYISE-FIREBASE-BROKER.md. Do not deploy or change Firebase Console settings. Run the available builds and report remaining central integration/IAM setup.
```

## Uncedo customer, helper, and admin

```text
Review the current Uncedo customer, Helpers, and Admin web apps. Implement automatic connection to Bakayise central Firebase project bakayise-company after a successful local email/password sign-in or signup. Keep Firebase project bakayise-uncedo-latest, all existing UIDs, Firestore profiles, customer/helper role and onboarding checks, and server-issued admin claims unchanged. Authenticate a named central Firebase app with the same credentials, creating a central Auth user only if that credential has no central account; call linkAuthenticatedProductAccount with the correct surface ID (bakayise-uncedo, bakayise-uncedo-helpers, or bakayise-uncedo-admin) and a fresh product ID token. Connection failure must not block product sign-in. Do not merge by email or add manual Bakayise linking screens. Keep callback state validation and pass an existing signed-in product token to exchangeProductSignIn for UID preservation. Carry `intent=signin` versus `intent=signup`; an unmapped sign-in must not create a new product identity. Maintain role-specific profile/admin permission checks. Register each exact custom and Firebase Hosting origin from docs/BAKAYISE_UNCEDO_BROKER_SETUP.md with the central callable. Do not deploy or edit Firebase Console settings. Run the customer, Helpers, and Admin builds and list remaining central integration/IAM work.
```

## Konnector

```text
Review the current Konnector workspace and admin web apps. Connect existing Konnector email/password or Google sign-ins automatically to the central Bakayise Firebase Auth project bakayise-company. Keep Konnector's project bakayise-konnector, local UIDs, users, workspaces, memberships, roles, records, and rules unchanged. Reuse the same email/password or Google credential in a separate named central Firebase app; only create the central user if the same credential has no central user. Call linkAuthenticatedProductAccount with productId bakayise-konnector and a fresh Konnector ID token. Central connection errors must leave Konnector login working and must never assign workspace roles. Remove the manual account-link path. Keep random state validation on /auth/bakayise/callback and pass a current local product ID token during exchange so a verified existing Konnector UID is retained. Carry `intent=signin` versus `intent=signup`; an unmapped sign-in must not create a new product identity. Include the configured workspace, admin custom domain, and Firebase Hosting domains in the central allowlist. Do not deploy or configure Firebase Console. Run the available build and report remaining central integration record and token-signing IAM setup.
```

## Shared constraints

- Central Firestore stores identity metadata and UID mappings only. Product data and authorization stay in each product.
- Never silently merge two users or overwrite an existing product UID/role. A conflict must stop without changing product data.
- The Bakayise `/account` route contains authentication controls only. Product SSO may redirect there; product access is still checked locally after callback.
- The registered central `productIntegrations` records and cross-project custom-token signing IAM are managed centrally and are not committed to product source.
