# Security policy

The latest version on the default branch receives security fixes.

Please [report a vulnerability privately on GitHub](https://github.com/dellanio/orca-projetct-explorer/security/advisories/new). If private reporting is unavailable, request a private channel in an issue without sharing the finding. Include the version, expected behavior, impact and a minimal reproduction using synthetic data. Do not include access tokens, terminal output, real session titles, workspace paths or screenshots of private projects.

The plugin runs a trusted Node worker under the user's account. The host bundles workspace navigation with broader write capabilities. Review the manifest and worker code before approval. Development folders reload changed code automatically. Use a trusted copy and remove the development folder when finished.
