# Contributing

Use Node.js 24, Chrome and Orca 1.4.309 or later. Run `npm ci --ignore-scripts` and `npm test` from a terminal where `ORCA_CLI_COMMAND` points to the Orca executable. The checks run local code. Review unfamiliar changes first.

Keep the desktop panel independent of the offline demo. Add regression tests for grouping, search, host calls and empty states as appropriate. Exercise keyboard navigation and both themes. Explain any proposed change to permissions, persistence or navigation.

Use fictional projects and sessions in examples, reports and screenshots. Do not share personal information, installation paths, credentials, runtime logs or agent transcripts. Submit a focused pull request with a test summary. See [Security](SECURITY.md) for private reporting.
