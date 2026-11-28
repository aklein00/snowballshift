# Snowball Shift — Vercel custom domain

Updated November 28, 2026. Vercel is the requested hosting target. The previous Sites DNS instructions are superseded.

## Completed

- Created/selected Vercel project `snowball-shift` (`prj_VOvIXRbAQiR6LQbv62iPFDLZjAwh`).
- Team: `aklein00s-projects` (`team_WyrF2cQNmodT8XmJufbt5ApA`).
- Attached `snowballshift.utilityinfielder.com` to this project.
- Vercel reports domain ownership `verified: true`; no additional ownership TXT challenge is required.

## Required Cloudflare DNS action

In the existing Cloudflare account, open **utilityinfielder.com → DNS → Records** and add:

| Type | Name | Target | Proxy status | TTL |
|---|---|---|---|---|
| CNAME | `snowballshift` | `e73d7f60a78735eb.vercel-dns-017.com` | DNS only (gray cloud) | Auto |

This is the rank-1 CNAME returned by Vercel for this project/domain. Do not use the old `custom-domains.chatgpt.site` target. If a `snowballshift` CNAME was added using the earlier instructions, replace its target with the Vercel target above; do not create a second CNAME with the same name. No A record is needed for this subdomain. The earlier `_openai-site-verification.snowballshift` and `_cf-custom-hostname.snowballshift` TXT values are not required for Vercel.

Cloudflare already hosts the authoritative DNS zone (`mario.ns.cloudflare.com`, `carlane.ns.cloudflare.com`). No new Cloudflare account, registrar transfer, or nameserver change is required. No available connector could write Cloudflare DNS records.

## Current verification state

- Public DNS for `snowballshift.utilityinfielder.com` returned NXDOMAIN before the Vercel attachment: no CNAME or A record exists yet.
- Vercel reports `verified: true` for ownership but `misconfigured: true` for routing, with empty `cnames` and `aValues`.
- The custom URL is not live until the DNS record propagates and HTTPS provisioning completes. Check Vercel → snowball-shift → Settings → Domains after adding the record.
- The pending custom-domain assignment on ChatGPT Sites has been removed. GitHub is the authoritative source and Vercel is the intended hosting target.

## Source and automatic deployment

- Repository: https://github.com/aklein00/snowballshift (main).
- Local origin points only to this GitHub repository; the complete source and development history have been pushed.
- Removed .openai/hosting.json to prevent accidental Sites deployments.
- Existing Vercel project: snowball-shift. Its Git connection is still pending. Open Vercel → snowball-shift → Settings → Git and connect aklein00/snowballshift, with main as the production branch.
- The Vercel connector cannot reconnect an existing unlinked project, and no Vercel CLI credentials are configured. The dashboard connection page currently requires sign-in. No replacement Vercel project was created.
