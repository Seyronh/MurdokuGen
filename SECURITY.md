# Security Policy

## Supported Versions

Security fixes are released for the latest published version of MurdokuGen. Older major versions are not supported.

## Reporting a Vulnerability

Do not open a public issue for a security vulnerability. Use GitHub's private vulnerability reporting:

https://github.com/Seyronh/MurdokuGen/security/advisories/new

Include the affected version, a minimal reproduction, and the impact you observed. We aim to acknowledge reports within 5 business days.

## Scope

MurdokuGen generates board data and plain-text hints. Reports about dependency vulnerabilities, prototype pollution or validation bypasses in the hint API, or the release workflow are in scope. `formatHint` returns unescaped plain text by design; callers are responsible for escaping it before inserting it into HTML.
