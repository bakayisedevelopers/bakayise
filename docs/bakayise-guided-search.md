# Bakayise guided search

The Central homepage provides account-scoped guided search for services, jobs, opportunities, and information. Calls are made through authenticated Central callable Functions. Search threads and messages are stored under `accounts/{uid}/assistantThreads/{threadId}`; billing is stored under `accounts/{uid}/assistantBilling/current`. Browser Firestore access remains denied by the existing rules.

## AI runtime

`sendBakayiseAssistantMessage` uses `@google/genai` with Vertex AI and the Cloud Functions runtime identity. The model is `gemini-3.5-flash-lite` in the `global` location, with Google Search grounding. It does not use a Gemini API key. Firebase AI Logic’s web SDK is client-side; Vertex AI is the server-side route used here so prompts, attached CVs, and billing enforcement stay behind the authenticated function.

Before deploying the callable, the Central Google Cloud project must have the Vertex AI API enabled and the function runtime service account must have `roles/aiplatform.user`. This prerequisite is not granted by this implementation.

## Paystack runtime

The Functions read `PAYSTACK_SECRET_KEY` from `functions/.env`. Use the test key for test work and never commit a real `.env` file. Checkout uses Paystack’s card channel, charges R20, verifies the transaction on the server, and stores only a reusable authorization reference and safe card summary for monthly renewals. The frontend never receives the secret or authorization reference. Cancellation is scheduled for the end of the active paid period.

## Limits and privacy

The free plan allows two search threads per account and twenty user-sent messages per thread. The backend checks both limits in Firestore transactions. Approximate location is accepted for one search and is not persisted. PDF and text CVs are limited to five megabytes and passed inline to the AI request; only a marker that a CV was attached is retained in the conversation. Search text and generated answers remain in the user’s Central account until deletion.

## Deployment prerequisites

- Configure the Functions `.env` for Paystack.
- Enable the Vertex AI API and grant the runtime service account access as described above.
- Confirm Paystack test mode and the public callback URL before testing checkout.
- Run the root typecheck/build and `npm run lint` in `functions` before deployment.
