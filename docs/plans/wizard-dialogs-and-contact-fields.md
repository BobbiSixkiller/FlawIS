# Wizard dialogs and contact fields — client image verification

The [client UI conventions](../../client/README.md#ui-conventions) document the wizard layout. The [shared forms guide](../conference-reviews.md#shared-forms) describes email and telephone answers.

Client lint, typechecking, 168 client tests and 86 core tests passed. Three opt-in core integration tests were skipped. The core Docker image built and ran. Chromium checks against the compiled client and synthetic registrations passed at 1440 × 900 in English, 390 × 844 in Slovak and 780 × 360 in English. They exercised wizard geometry, scrolling, keyboard focus, inset confirmations and localized contact validation.

The remaining check is saving and running the client production image. Docker completed the production stages, then reported `no space left on device` while exporting image layers on two attempts. With sufficient Docker storage, run `node scripts/verify.mjs client --build` and remove this follow-up once it succeeds.
