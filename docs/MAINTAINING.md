# Maintaining

[Français](MAINTENANCE.fr.md) · [Back to the README](../README.md)

Releasing and deploying. Same tooling as
[No Noise](https://github.com/mister-guiiug/mister-no-noise): `amo.mjs` and
`paquet.mjs` are twins (only the names differ).

## Releasing a version

Publishing is **automated**: bump `version` in
[`extension/manifest.json`](../extension/manifest.json) and `package.json` (the
tests keep them aligned), push to `main`. A push that does not change the
version publishes nothing.

[`publication.yml`](../.github/workflows/publication.yml), on every push to
`main` and every three hours:

1. checks whether release `v<version>` exists, or whether the secrets are
   missing; either way, stops green;
2. tests, validates (`web-ext lint`), then **submits** the version to
   addons.mozilla.org (“listed” channel), with [`amo/fiche.json`](../amo/fiche.json)
   (description, category, licence, notes for the reviewers);
3. once Mozilla approves it, downloads the signed `.xpi` and publishes release
   `v<version>`. While under review the run ends green; the next scheduled run
   picks it up.

Secrets `AMO_API_KEY` and `AMO_API_SECRET` (addons.mozilla.org → Developer
Hub → Manage API Keys) are only passed to the submitting step. Mozilla accepts
a version number **once** across all channels.

## Deployment package

`npm run paquet` builds `web-ext-artifacts/mister-no-mixup-<version>/`:

| File                            | Purpose                                             |
| ------------------------------- | --------------------------------------------------- |
| `mister-no-mixup-<version>.xpi` | signed by Mozilla — only with API keys              |
| `mister-no-mixup-<version>.zip` | unsigned extension                                  |
| `INSTALLER.md`                  | step-by-step install guide (French)                 |
| `policies.json`                 | enterprise policy that force-installs the extension |
| `SHA256SUMS`                    | checksums                                           |

Templates live in [`deploiement/`](../deploiement/).

> With API keys in the environment or `.env`, `npm run paquet` **submits** the
> version to AMO. Without keys, the package comes out without a `.xpi`.

## The addons.mozilla.org listing

AMO reads the name and summary from the manifest (`extName`,
`extDescription`) when the listing is created, and the description, category
and licence from [`amo/fiche.json`](../amo/fiche.json). Screenshots and later
listing updates are done on the AMO site for now (No Noise syncs them with
`fiche-amo.mjs`).
