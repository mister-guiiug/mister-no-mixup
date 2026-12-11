import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const manifeste = JSON.parse(lire("extension/manifest.json"));

describe("le manifeste", () => {
  it("package.json et le manifeste portent la même version", () => {
    assert.equal(JSON.parse(lire("package.json")).version, manifeste.version);
  });

  it("l'identifiant est mister-no-mixup@mister-guiiug : celui qu'autorise l'hôte natif", () => {
    assert.equal(manifeste.browser_specific_settings.gecko.id, "mister-no-mixup@mister-guiiug");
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
    assert.equal(manifeste.homepage_url, "https://github.com/mister-guiiug/mister-no-mixup");
  });
});

const remplir = (texte) =>
  texte.replaceAll("{{version}}", manifeste.version).replaceAll("{{id}}", manifeste.browser_specific_settings.gecko.id);

describe("le paquet de déploiement", () => {
  it("policies.json reste du JSON une fois rempli, et vise l'extension", () => {
    const { policies } = JSON.parse(remplir(lire("deploiement/policies.json")));
    const reglage = policies.ExtensionSettings[manifeste.browser_specific_settings.gecko.id];
    assert.equal(reglage.installation_mode, "force_installed");
    assert.match(reglage.install_url, /^file:\/\/\/.+\.xpi$/);
    assert.equal(reglage.private_browsing, true);
  });

  it("le guide ne laisse aucun gabarit non rempli", () => {
    assert.doesNotMatch(remplir(lire("deploiement/INSTALLER.md")), /\{\{/);
  });
});

describe("la publication", () => {
  it("n'a pas d'update_url : publiée sur addons.mozilla.org", () => {
    assert.equal(manifeste.browser_specific_settings.gecko.update_url, undefined);
  });

  it("soumet au canal listed, avec la fiche", () => {
    const paquet = lire("scripts/paquet.mjs");
    assert.match(paquet, /channel: "listed"/);
    assert.match(paquet, /amoMetadata: path\.join\(racine, "amo", "fiche\.json"\)/);
    assert.doesNotMatch(paquet, /writeFile\([^)]*updates\.json/u);
  });

  it("le workflow ne soumet rien sans les secrets, et ne les affiche jamais", () => {
    const flux = lire(".github/workflows/publication.yml");
    assert.match(flux, /CLES_PRESENTES: \$\{\{ secrets\.AMO_API_KEY != '' && secrets\.AMO_API_SECRET != '' \}\}/);
    assert.doesNotMatch(flux, /echo[^\n]*secrets\./);
    assert.match(flux, /EXIGER_SIGNATURE: "1"/);
  });

  it("chaque résumé tient dans les 250 caractères d'addons.mozilla.org", () => {
    const langues = readdirSync(new URL("../extension/_locales/", import.meta.url), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    assert.equal(langues.length, 15);
    for (const langue of langues) {
      const messages = JSON.parse(lire(`extension/_locales/${langue}/messages.json`));
      assert.ok([...messages.extDescription.message].length <= 250, langue);
      assert.ok([...messages.extName.message].length <= 50, langue);
    }
  });
});

describe("la fiche d'addons.mozilla.org", async () => {
  const fiche = JSON.parse(lire("amo/fiche.json"));
  const { etatDe, jeton } = await import("../scripts/amo.mjs");
  const { languesDeFiche } = await import("../scripts/fiche-amo.mjs");
  const CATEGORIES = [
    "alerts-updates",
    "appearance",
    "bookmarks",
    "download-management",
    "feeds-news-blogging",
    "games-entertainment",
    "language-support",
    "photos-music-videos",
    "privacy-security",
    "search-tools",
    "shopping",
    "social-communication",
    "tabs",
    "web-development",
    "other",
  ];

  it("a des catégories connues et la licence du dépôt", () => {
    assert.ok(fiche.categories.length >= 1 && fiche.categories.length <= 2);
    for (const c of fiche.categories) assert.ok(CATEGORIES.includes(c), c);
    assert.equal(fiche.version.license, JSON.parse(lire("package.json")).license);
  });

  it("décrit l'extension dans chaque langue de la fiche, avec le dépôt et le prérequis", () => {
    assert.deepEqual(Object.keys(fiche.description).sort(), [...languesDeFiche()].sort());
    for (const langue of Object.keys(fiche.description)) {
      const texte = fiche.description[langue];
      assert.ok(texte.length > 200, langue);
      assert.match(texte, /ContextLinkRouter/, langue);
      // Les liens sont lus comme des URL, hôte et chemin comparés à l'égal (CodeQL :
      // js/regex/missing-regexp-anchor, js/incomplete-url-substring-sanitization).
      const liens = (texte.match(/https:\/\/[^\s)\]]+/g) ?? []).map((lien) => new URL(lien));
      assert.ok(
        liens.some((url) => url.hostname === "github.com" && url.pathname === "/mister-guiiug/mister-no-mixup"),
        langue,
      );
      // Le prérequis se télécharge : le lecteur doit trouver le routeur depuis la fiche.
      assert.ok(
        liens.some(
          (url) => url.hostname === "github.com" && url.pathname.startsWith("/mister-guiiug/mister-no-mixup-router"),
        ),
        langue,
      );
      // AMO retire les accents graves : la fiche synchronisée différerait à chaque passage.
      assert.ok(!texte.includes("`"), `${langue} : accent grave`);
    }
  });

  it("explique aux relecteurs de Mozilla le rôle de l'hôte natif", () => {
    assert.match(fiche.version.approval_notes, /native messaging host/);
    assert.match(fiche.version.approval_notes, /claude_contexts/);
  });

  it("lit l'état d'une version d'après son fichier", () => {
    assert.equal(etatDe({ file: { status: "public" } }), "publiee");
    assert.equal(etatDe({ file: { status: "disabled" } }), "refusee");
    assert.equal(etatDe({ file: { status: "unreviewed" } }), "en-relecture");
  });

  it("signe un jeton HS256 d'une minute, au nom de la clé", () => {
    const [entete, corps, signature] = jeton("user:1:2", "secret", 1000).split(".");
    assert.deepEqual(JSON.parse(Buffer.from(entete, "base64url")), { alg: "HS256", typ: "JWT" });
    const { iss, iat, exp, jti } = JSON.parse(Buffer.from(corps, "base64url"));
    assert.deepEqual([iss, iat, exp], ["user:1:2", 1000, 1060]);
    assert.ok(jti);
    assert.match(signature, /^[A-Za-z0-9_-]{43}$/);
  });
});

describe("le client d'addons.mozilla.org", async () => {
  const { client, estDebitLimite } = await import("../scripts/amo.mjs");
  const json = (corps) => ({
    ok: true,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => corps,
  });

  it("cherche la version sur toutes les pages, tous canaux, avec un jeton", async () => {
    const vues = [];
    const fetch = async (url, { headers }) => {
      vues.push(String(url));
      assert.match(headers.Authorization, /^JWT [\w-]+\.[\w-]+\.[\w-]+$/);
      return String(url).includes("page=2")
        ? json({ results: [{ version: "1.0.0", channel: "listed", file: { status: "public" } }], next: null })
        : json({ results: [{ version: "0.9.0" }], next: "https://addons.mozilla.org/api/v5/x/?page=2" });
    };
    const amo = client({ cle: "k", secret: "s", fetch });
    assert.equal((await amo.version("a@b", "1.0.0")).channel, "listed");
    assert.match(vues[0], /addons\/addon\/a%40b\/versions\/\?filter=all_with_unlisted/);
    assert.equal(await amo.version("a@b", "9.9.9"), null);
  });

  it("tient une extension jamais soumise (404) pour sans version, et laisse échouer le reste", async () => {
    const echec = (status) => async () => ({
      ok: false,
      status,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => '{"detail":"Not found."}',
    });
    assert.equal(await client({ cle: "k", secret: "s", fetch: echec(404) }).version("a@b", "1.0.0"), null);
    await assert.rejects(client({ cle: "k", secret: "s", fetch: echec(500) }).version("a@b", "1.0.0"), /AMO 500/);
  });

  it("attend la fin de la relecture, sans dépasser le délai", async () => {
    let appels = 0;
    const fetch = async () => {
      appels += 1;
      return json({
        results: [{ version: "1.0.0", file: { status: appels < 3 ? "unreviewed" : "public" } }],
        next: null,
      });
    };
    const amo = client({ cle: "k", secret: "s", fetch });
    const dormir = async () => {};
    assert.equal((await amo.attendre("a@b", "1.0.0", { delai: 60_000, intervalle: 1, dormir })).file.status, "public");
  });

  it("reconnaît un débit limité (429), et laisse échouer le reste", () => {
    assert.equal(estDebitLimite(new Error("Submission failed (2): 429")), true);
    assert.equal(estDebitLimite(new Error("Request was throttled. Expected available in 40287 seconds.")), true);
    assert.equal(estDebitLimite(new Error("Submission failed (1): 400")), false);
    assert.equal(estDebitLimite(undefined), false);
  });
});

describe("la fiche tenue par le dépôt (fiche-amo.mjs)", async () => {
  const { chargerCaptures, planifier, languesDeFiche, etendre, ficheVoulue, ficheAbsente } =
    await import("../scripts/fiche-amo.mjs");

  it("range ses textes dans treize langues, copiés vers les variantes régionales", () => {
    assert.deepEqual(languesDeFiche(), [
      "fr",
      "en-US",
      "es-ES",
      "de",
      "it",
      "pt-PT",
      "nl",
      "pl",
      "zh-CN",
      "ja",
      "ko",
      "tr",
      "ru",
    ]);
    assert.deepEqual(etendre({ fr: "a", "en-US": "b", "es-ES": "c", "pt-PT": "d", ja: "e" }), {
      fr: "a",
      "en-US": "b",
      "en-GB": "b",
      "en-CA": "b",
      "es-ES": "c",
      "es-MX": "c",
      "es-AR": "c",
      "es-CL": "c",
      "pt-PT": "d",
      "pt-BR": "d",
      ja: "e",
    });
  });

  it("des captures PNG de 1280 × 800, légendées dans chaque langue de la fiche", async () => {
    const captures = await chargerCaptures();
    assert.ok(captures.length >= 1);
    assert.deepEqual(
      captures.map((c) => c.position),
      captures.map((_, i) => i),
    );
    for (const c of captures) assert.ok(c.legende.fr && c.legende["en-US"] && c.legende["en-GB"], c.fichier);
  });

  it("tire nom, résumé, description et page d'accueil du dépôt", async () => {
    const voulue = await ficheVoulue();
    assert.equal(voulue.name.fr, "Sans mélange");
    assert.equal(voulue.name["en-US"], "No Mix-up");
    assert.equal(voulue.homepage["en-US"], manifeste.homepage_url);
    assert.deepEqual(voulue.categories, JSON.parse(lire("amo/fiche.json")).categories);
  });

  it("ajoute ce qui manque et ne touche pas aux captures étrangères", () => {
    const voulues = [
      { fichier: "a.png", legende: { fr: "A", "en-US": "A en" }, position: 0 },
      { fichier: "b.png", legende: { fr: "B", "en-US": "B en" }, position: 1 },
    ];
    const { ajouter, modifier, etrangeres } = planifier(voulues, [
      { id: 7, caption: { fr: "B", "en-US": "vieux" }, position: 1 },
      { id: 9, caption: { fr: "Faite à la main" }, position: 2 },
    ]);
    assert.deepEqual(
      ajouter.map((c) => c.fichier),
      ["a.png"],
    );
    assert.equal(modifier[0].id, 7);
    assert.equal(etrangeres.length, 1);
  });

  it("reconnaît une fiche pas encore créée, et elle seule", () => {
    const id = "mister-no-mixup@mister-guiiug";
    const fiche = "https://addons.mozilla.org/api/v5/addons/addon/mister-no-mixup%40mister-guiiug/";
    assert.equal(ficheAbsente(new Error(`AMO 404 sur GET ${fiche} : {"detail":"Not found."}`), id), true);
    assert.equal(ficheAbsente(new Error(`AMO 404 sur GET ${fiche}previews/12/`), id), false);
    assert.equal(ficheAbsente(new Error(`AMO 401 sur GET ${fiche}`), id), false);
    assert.equal(ficheAbsente(undefined, id), false);
  });
});
