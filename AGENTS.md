# User preferences

## Snowy Shift releases

- Publish requested changes to the playable game to the existing Snowy Shift production site by default. Push an isolated GitHub branch, merge the verified changes into `main`, and check the live Vercel build before calling the work complete.
- When the user asks to review an asset or design before integration, keep it in review until the user approves putting it in the game. Approval to integrate also authorizes the live release.

## Standard website setup — all projects
- For every production deployment, first verify the intended GitHub repository exists and is writable. Create it if missing and authorized, then push the complete project source and confirm the remote commit before deploying.
- Set the project's authoritative Git remote to GitHub. Remove temporary ChatGPT Sites repository remotes and deployment configuration when migrating to production.
- Use GitHub for the authoritative source repository, Vercel for deployment and hosting, and Cloudflare for DNS for production websites, unless the user explicitly requests an exception.
- ChatGPT Sites and ChatGPT-hosted repositories are temporary options for concepts, prototypes, and temporary previews only.
- When the user asks to deploy a project for real or to their own sites/domains, use the standard GitHub + Vercel + Cloudflare setup. A ChatGPT Sites deployment or repository does not satisfy that request.
- Before treating a production deployment as complete, ensure the source is in the intended GitHub repository, Vercel is connected to that repository, and the intended domain is configured through Cloudflare. Verify each part and clearly report any remaining setup or access blockers.
- Reuse the user's existing accounts, repositories, Vercel projects, and Cloudflare zones where appropriate. Do not ask the user to choose the hosting stack again when this preference applies.

## Figma
- Default to **aklein personal** for new Figma work unless the user explicitly specifies another team.
- Verified plan key: `team::1316499924732832341`. Reuse it when available; verify identity if connection or account changes.
- Do not ask the user to choose among teams again when this preference applies.
- Create a separate Figma file for each project unless the user asks to edit an existing file. A reference file is not automatically the destination.
- A team choice does not identify a project folder. When an exact folder is required, use its verified project ID; never claim drafts are the same folder.
