# Security Policy

## Scope

This repository contains a standalone frontend demo with a browser-side mock
API and sample data. It has no backend service, real authentication,
real user data, credentials, or production configuration.

Do not test, probe, or attack any external service or production deployment
associated with the project. This repository does not provide support for any
production service.

## Reporting

If you find a security issue in this repository itself—such as accidentally
committed secrets, unsafe HTML rendering, or a dependency concern—please report
it privately using GitHub's private vulnerability reporting / Security
Advisories on the repository rather than opening a public issue with exploit
details.

Please include:

- the affected file or route,
- a clear description of the issue and impact,
- minimal reproduction steps using sample data only, and
- any suggested fix.

Do not include real credentials, personal information, or data from any live
service in reports or test cases.

## Demo-specific notes

- All API requests are intercepted in the browser by `src/demo/mockApi.ts`.
- All names, marks, chats, attendance records, and account details are
  fictional and reset when the page is reloaded.
- Backend code, infrastructure, credentials, staff/admin tooling, and
  account-security screens are not part of this repository.
