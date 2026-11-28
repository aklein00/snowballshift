# Snowball Shift custom domain

Attached to the existing private Sites project on November 28, 2026. DNS validation and TLS certificate issuance are pending.

In Cloudflare → utilityinfielder.com → DNS, add:

| Type | Name | Value |
|---|---|---|
| CNAME | snowballshift | custom-domains.chatgpt.site |
| TXT | _openai-site-verification.snowballshift | openai-site-verification=G471xce3goLCjEMA0HrkP_zhh06zD9SfPCoWHZk3Ht0 |
| TXT | _cf-custom-hostname.snowballshift | 0dc447e7-ac6c-4c86-bf3a-7d575ce3a42d |

Use DNS only (gray cloud) for the CNAME and Auto TTL. No new Cloudflare account, nameserver changes, or Vercel project is needed. Cloudflare already manages this domain's DNS; Sites hosts the game. No available connector could write the Cloudflare records.

The Site remains private and requires ChatGPT sign-in. Attaching this hostname does not change its audience.

After the records are added, refresh Sites custom-domain status for appgdom_6b0b3598b40c81918b94f51db31ad9d4 in project appgprj_6b0b2823cf248191844ee965d6229c63. The working fallback is https://snowball-shift-christmas.aklein00.chatgpt.site.
