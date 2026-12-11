import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const manifeste = JSON.parse(lire("extension/manifest.json"));

describe("le manifeste", () => {
  it("package.json et le manifeste portent la même version", () => {
    assert.equal(JSON.parse(lire("package.json")).version, manifeste.version);
  });

  it("l'identifiant est mister-claude-contexts@mister-guiiug : celui qu'autorise l'hôte natif", () => {
    assert.equal(manifeste.browser_specific_settings.gecko.id, "mister-claude-contexts@mister-guiiug");
  });

  it("ne collecte aucune donnée", () => {
    assert.deepEqual(manifeste.browser_specific_settings.gecko.data_collection_permissions.required, ["none"]);
  });

  it("ne demande que les permissions utiles, sans accès aux pages", () => {
    assert.deepEqual([...manifeste.permissions].sort(), ["contextualIdentities", "cookies", "nativeMessaging"]);
    assert.equal(manifeste.host_permissions, undefined);
    assert.equal(manifeste.content_scripts, undefined);
  });

  it("gère ext+claudectx avec la page d'ouverture", () => {
    const [gestionnaire, ...autres] = manifeste.protocol_handlers;
    assert.equal(autres.length, 0);
    assert.equal(gestionnaire.protocol, "ext+claudectx");
    assert.equal(gestionnaire.uriTemplate, "/src/ouvrir/ouvrir.html#%s");
    assert.ok(lire("extension/src/ouvrir/ouvrir.html"));
  });

  it("charge le cœur avant le reste, en fond comme dans la page d'ouverture", () => {
    assert.equal(manifeste.background.scripts[0], "src/common/core.js");
    const page = lire("extension/src/ouvrir/ouvrir.html");
    const scripts = [...page.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(scripts, ["../common/core.js", "../common/natif.js", "ouvrir.js"]);
  });

  it("le dépôt est homepage_url", () => {
    assert.equal(manifeste.homepage_url, "https://github.com/mister-guiiug/mister-claude-contexts");
  });
});
