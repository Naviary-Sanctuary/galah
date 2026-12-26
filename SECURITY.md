# Security policy

**English** · [한국어](SECURITY.ko.md)

## Reporting a vulnerability

Email [window95pill@gmail.com](mailto:window95pill@gmail.com) with **[Galah security]** in the subject. Keep vulnerability details out of public issues, pull requests, and discussions until a fix is available.

Include what you know about the issue so we can reproduce it safely.

- The affected commit or version, runtime, and operating system.
- The smallest example that shows the problem, using synthetic data.
- The expected behavior, observed impact, and any workaround you have found.
- For database issues, the database and driver versions and a minimal schema.

Remove credentials, connection strings, tokens, and private data from code, logs, and SQL parameters. Please use a disposable database for reproductions.

## Project status

Galah is under development. We welcome reports about the current `main` branch, including its build and package contents. There is no stable release line yet. For general design feedback that does not disclose a vulnerability, use the [contribution guide](CONTRIBUTING.md).
