# Security Policy

## Scope

This repository contains the public frontend source for PESU Pulse. It does not include the backend service, database, real authentication server, credentials, production secrets, or real student data.

Do not test, probe, attack or scan any live production or staging service. Report issues in this repository's code (for example accidentally committed secrets, unsafe HTML rendering, a dependency concern, or a frontend data-handling bug) privately using GitHub's private vulnerability reporting / Security Advisories on this repository.

## Reporting a vulnerability

Use **Security → Report a vulnerability** on this repository if available, or email `mandeeparora132@gmail.com` with the subject `[SECURITY] PESU Pulse Web`.

Include:

- affected file/route and impact,
- minimal reproduction steps using fictional/sample data only,
- any suggested fix.

Never include real credentials, tokens, personal information, or data from any live service. Do not test against third-party services. We cannot authorize testing of systems outside this repository.

## Dependency and disclosure expectations

Please give maintainers reasonable time to investigate and release a fix before public disclosure. Good-faith reports for issues in this repository are welcome.
