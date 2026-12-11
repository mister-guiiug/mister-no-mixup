# The native side: ContextLinkRouter

The extension does nothing on its own. It relies on **ContextLinkRouter**, a
small Windows program that runs two roles:

1. **Default browser for Windows.** When a Claude Desktop window opens a link,
   ContextLinkRouter finds which context the window belongs to (first from
   the `CLAUDE_CONFIG_DIR` it inherits from that Claude Desktop, otherwise from
   the `--user-data-dir` of its `claude.exe` process) and rewrites the link
   for this extension.
2. **Native messaging host** `claude_contexts`. Firefox starts it to answer
   the extension, one message at a time.

ContextLinkRouter is published in
[mister-no-mixup-router](https://github.com/mister-guiiug/mister-no-mixup-router): source,
tests, install and releases. Its `contexts.json`, which declares the contexts,
lives in `%LOCALAPPDATA%\NoMixup` (or next to the exe, in portable mode).

## Link format

```
ext+claudectx:name=<container>&url=<address>&ts=<unix seconds>&sig=<hex HMAC>
```

- `name` and `url` are percent-encoded (`Uri.EscapeDataString`).
- `sig` is `HMAC-SHA256(key, name + "\n" + url + "\n" + ts)` in lowercase hex.
  The key (`state\router.key`, 32 random bytes) is readable only by the
  Windows user. The extension never sees it.
- A link is valid for **120 seconds**.

Firefox hands the whole link, encoded once, to
`/src/ouvrir/ouvrir.html#<link>` (the `protocol_handlers` entry of the
manifest).

## Native messages

Standard Firefox native messaging: a 32-bit little-endian length, then UTF-8
JSON. Messages over 1 MB are refused.

| Request                                           | Answer                                                                                                                             |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `{ "cmd": "contexts" }`                           | `{ "ok": true, "contexts": [{ "alias", "container", "color", "icon" }] }` — only contexts that have a container                    |
| `{ "cmd": "verify", "name", "url", "ts", "sig" }` | `{ "ok": true }` if the container is declared, the signature matches and `ts` is less than 120 s away; otherwise `{ "ok": false }` |
| anything else                                     | `{ "ok": false, "error": "…" }`                                                                                                    |

## Host registration

`ContextLinkRouter.exe --install` writes the host manifest (in
`%LOCALAPPDATA%\NoMixup\native-host\`) and its key, for the current user only;
`--uninstall` removes them and `--status` checks them:

```
HKCU\Software\Mozilla\NativeMessagingHosts\claude_contexts
```

The host manifest lists the extension id in `allowed_extensions`:

```json
{
  "name": "claude_contexts",
  "type": "stdio",
  "path": "C:\\Program Files\\No Mix-up Router\\ContextLinkRouter.exe",
  "allowed_extensions": ["mister-no-mixup@mister-guiiug"]
}
```

## contexts.json

```json
{
  "browser": "C:\\Program Files\\Mozilla Firefox\\firefox.exe",
  "firefoxProtocol": "ext+claudectx",
  "contexts": [
    {
      "alias": "Work",
      "profileDir": "…",
      "claudeConfigDir": "…",
      "firefoxContainer": "Work",
      "firefoxColor": "green",
      "firefoxIcon": "briefcase"
    }
  ]
}
```

`firefoxProtocol` set to `ext+claudectx` switches ContextLinkRouter to signed
links for this extension. `firefoxColor` and `firefoxIcon` are optional; the
extension applies them to the container when Firefox starts.
