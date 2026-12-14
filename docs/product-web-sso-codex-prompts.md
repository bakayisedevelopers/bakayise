# Shared account deployment prompts

Deploy the central callable before deploying product web clients. Each product keeps its Firebase Auth users, UIDs, Firestore data, profiles, roles, and authorization rules.

## Central Bakayise functions

```text
Pull the latest bakayisedevelopers/bakayise main branch first. Deploy only the updated central Firebase functions to project bakayise-company, including connectAuthenticatedProductSession, beginProductSignIn, and exchangeProductSignIn. Do not deploy Hosting, Firestore rules, or unrelated functions. Verify the deployment and inspect recent function logs for errors. Confirm that Firestore client rules still deny reads and writes to pendingProductAccounts. Report the deployed function version and any setup error; do not claim full SSO works until a live callback has been tested.
```

## Examifying

```text
Pull the latest bakayisedevelopers/examifying main branch first. Review the current diff and preserve all existing Examifying UIDs, profiles, role checks, parent/child links, billing data, and authorization rules. Confirm that restored and newly authenticated verified Examifying sessions call connectAuthenticatedProductSession in the background using a refreshed Examifying ID token and no password or provider credential. Confirm that account entry sends the user to https://bakayise.com/account and returns through the state-checked callback, preserving the mapped Examifying UID. Verify that an unmapped sign-in does not create a product account, explicit signup creates only the selected product profile, and local roles remain authoritative. Build and deploy only the five Examifying Hosting sites and their callback rewrites; do not deploy Functions or rules. Verify all five custom and Firebase Hosting home and callback URLs over HTTPS, then report the Hosting releases and any central setup/runtime errors.
```

## Uncedo

```text
Pull the latest bakayisedevelopers/uncedo main branch first. Review the current diff. Confirm that restored and newly authenticated verified customer, helper, and admin sessions call connectAuthenticatedProductSession in the background using a refreshed token and no password or provider credential. Preserve the shared Firebase project bakayise-uncedo-latest, all existing UIDs and users/{uid} profiles, customer/helper role checks, helper onboarding, and server-issued admin claims. Confirm that the customer and helper account-entry buttons route to https://bakayise.com/account; admin access continues to require its existing Uncedo admin credentials and claim. Build and deploy Hosting only for the customer, helpers, and admin sites. Verify each production and Firebase Hosting home and /auth/bakayise/callback URL over HTTPS, then report release IDs and any central setup/runtime errors.
```

## Konnector

```text
Pull the latest bakayisedevelopers/konnector main branch first. Review the current diff. Confirm that restored and newly authenticated verified Konnector sessions call connectAuthenticatedProductSession in the background using a refreshed Konnector ID token and no password or provider credential. Preserve Konnector's existing UIDs, Firestore data, workspaces, memberships, roles, and rules. Confirm that account entry routes through https://bakayise.com/account and the state-checked callback preserves the mapped Konnector UID. Keep workspace authorization product-specific. Build and deploy Hosting only for the workspace and admin sites; do not deploy Functions or Firestore rules. Verify the custom and Firebase Hosting home and /auth/bakayise/callback URLs over HTTPS, then report release IDs and any central setup/runtime errors.
```

## Shared behavior

- A verified product ID token either links directly to an existing central Auth user or records a server-only pending product UID by hashed verified email. The next central account handoff consumes that pending mapping.
- Product passwords and provider credentials never cross project boundaries. Different legacy product passwords remain unchanged; after mapping, the shared account obtains product-scoped custom tokens for the original UIDs.
- Product data, profiles, roles, and permissions stay in their product projects. Different verified email addresses or conflicting UID mappings require explicit recovery.
