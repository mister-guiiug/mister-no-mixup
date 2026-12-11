<p align="center">
  <img src="extension/icons/icone.svg" alt="" width="112">
</p>

<h1 align="center">No Mix-up</h1>

<p align="center">
  <strong>A Firefox extension that opens each Claude Desktop context's links<br>
  in its own Firefox container — no more mixed-up accounts, entirely on your machine.</strong>
</p>

<p align="center">
  <a href="https://github.com/mister-guiiug/mister-no-mixup/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/mister-guiiug/mister-no-mixup/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Firefox 142+" src="https://img.shields.io/badge/Firefox-142%2B-FF7139?logo=firefoxbrowser&logoColor=white">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4">
  <img alt="15 languages" src="https://img.shields.io/badge/languages-15-d6336c">
  <img alt="No data collected" src="https://img.shields.io/badge/data%20collected-none-2ea44f">
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/github/license/mister-guiiug/mister-no-mixup?color=blue"></a>
</p>

<p align="center">
  <a href="README.fr.md">Lire en français</a>
  · <a href="docs/NATIF.md">Native side and link format</a>
  · <a href="https://github.com/mister-guiiug/mister-no-noise">Sister extensions: No Noise</a>, <a href="https://github.com/mister-guiiug/mister-no-prices">No Prices</a>
</p>

<p align="center">
  <img src="amo/captures/1-parcours.png" alt="How a link travels: Claude Desktop context, ContextLinkRouter, No Mix-up" width="640">
</p>

<table>
  <tr>
    <td><img src="amo/captures/2-confirmation.png" alt="Confirmation page for an unsigned or expired link"></td>
    <td><img src="amo/captures/3-refus.png" alt="Refusal of a container that belongs to no Claude context"></td>
  </tr>
  <tr>
    <td align="center"><sub>Unsigned or expired links ask first</sub></td>
    <td align="center"><sub>Only the containers of your contexts</sub></td>
  </tr>
</table>

## Why

Claude Desktop can run several **contexts** side by side — one per account or
client — each in its own profile (`--user-data-dir`). But every link it opens
lands in the same browser session: sign in to your work tenant from the work
context, and the browser happily uses your personal cookies.

Firefox containers solve the cookie side. What was missing is the bridge: a
link opened by the _Work_ Claude window should open in the _Work_ container,
without asking, and nothing else should be able to push a page into that
container.

## How it works

```
Claude Desktop (Work)  ──link──▶  ContextLinkRouter  ──ext+claudectx:…&sig=…──▶  this extension  ──▶  Work container
                                  (default browser)                               │
                                                                                  └─ native messaging: is this
                                                                                     container declared? is the
                                                                                     signature valid?
```

1. **ContextLinkRouter**, set as the Windows default browser, finds which
   context opened the link and signs an `ext+claudectx:` link (HMAC-SHA256,
   valid 2 minutes).
2. Firefox hands that link to this extension.
3. The extension asks ContextLinkRouter, over native messaging, whether the
   container belongs to a declared context and whether the signature is valid.
4. Signed and fresh: the page opens in the container straight away.
   Unsigned or expired: you are asked first. Undeclared container or a
   non-http(s) address: refused.

## Features

- **Whitelist** — only the containers declared in `contexts.json` are
  accepted. A link can never create or target any other container.
- **Signed links** — only links signed by ContextLinkRouter open without
  confirmation; the key never leaves the native side.
- **http(s) only** — `javascript:`, `file:`, `about:` and `data:` addresses
  are refused.
- **Container sync** — at Firefox start-up, the containers of every context
  are created, and their colour and icon aligned with `contexts.json`. The
  extension never deletes a container.
- **No page access** — no content script, no host permission, no network
  request. Nothing leaves your machine.

## Install

The extension needs ContextLinkRouter, published in
[mister-no-mixup-router](https://github.com/mister-guiiug/mister-no-mixup-router): install it first (its README), then:

1. Register ContextLinkRouter as browser and native host: run
   `ContextLinkRouter.exe --install` (current user, no admin rights), then
   check with `ContextLinkRouter.exe --status`.
2. Install the extension:
   - **From Firefox Add-ons** (once published):
     [addons.mozilla.org/firefox/addon/mister-no-mixup@mister-guiiug](https://addons.mozilla.org/firefox/addon/mister-no-mixup@mister-guiiug/),
     or the signed `.xpi` of the
     [latest release](https://github.com/mister-guiiug/mister-no-mixup/releases/latest),
     installed from `about:addons` → gear → _Install Add-on From File…_.
   - **Trial**: `about:debugging` → _This Firefox_ → _Load Temporary
     Add-on…_ → `extension/manifest.json`. It is removed when Firefox
     restarts.
3. Set `"firefoxProtocol": "ext+claudectx"` in `contexts.json`.

## Permissions

| Permission             | Why                                                                     |
| ---------------------- | ----------------------------------------------------------------------- |
| `contextualIdentities` | Create the containers of the contexts and update their colour and icon. |
| `cookies`              | Open a tab in a given container (`cookieStoreId`).                      |
| `nativeMessaging`      | Ask ContextLinkRouter for the contexts and to check a signature.        |

## Development

```sh
npm ci
npm test            # node --test
npm run lint:js     # ESLint
npm run format:check
npm run lint        # web-ext lint
npm start           # Firefox with the extension loaded
npm run paquet      # zip; with WEB_EXT_API_KEY / WEB_EXT_API_SECRET (or .env), SUBMITS to addons.mozilla.org
```

Releases are automated: bump the version and push — see
[docs/MAINTAINING.md](docs/MAINTAINING.md).

## Credits

The idea of opening a link in a container through an `ext+…:` protocol
handler comes from
[Open external links in a container](https://github.com/honsiorovskyi/open-url-in-container)
by Denys Honsiorovskyi (MPL-2.0). This extension is a separate
implementation, restricted to Claude contexts and signed links.

## Licence

[MIT](LICENSE)
