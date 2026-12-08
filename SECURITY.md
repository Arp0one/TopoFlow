# Security policy

## Report a vulnerability

If you think you have found a security vulnerability in TopoFlow (topoflow.fr), **do not publish it in an issue**.

Report it privately: **Security** tab of this repository, then **Report a vulnerability** ([direct link](../../security/advisories/new)). Only the maintainer can see your report.

Please include:

- what you observed and its possible impact;
- the steps to reproduce it (browser, version, actions);
- if possible, a suggested fix.

Do not include any real data (project, IP addresses, plans): a fictitious example is enough.

## Scope

- the application published at **https://topoflow.fr**;
- the way it handles imported files (JSON projects, logos, PDF or image plan backgrounds);
- its security headers (CSP, HTTPS).

Out of scope: copies of TopoFlow published at another address (they are not official), the host itself, and attacks requiring access already obtained to the victim's computer.

## Rules

- Test only with your own data, in your own browser.
- No denial of service, mass requests or social engineering.
- Allow time for a fix before any publication.

## Response

TopoFlow is maintained by one person, with no bounty programme. Every report is read and handled on a best-effort basis. An important fix is published as soon as possible, then the report can be made public with your agreement, crediting you if you wish.
