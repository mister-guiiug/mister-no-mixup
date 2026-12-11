"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const MCC = require("../extension/src/common/core.js");

/** Ce que Firefox met dans le fragment : le lien de ContextLinkRouter, encodé une fois. */
const fragment = (lien) => `#${encodeURIComponent(lien)}`;
/** Le lien tel que ContextLinkRouter l'écrit (Uri.EscapeDataString sur chaque valeur). */
const lienRouteur = (nom, url, ts = "1796914688", sig = "a".repeat(64)) =>
  `ext+claudectx:name=${encodeURIComponent(nom)}&url=${encodeURIComponent(url)}&ts=${ts}&sig=${sig}`;

const refus = (fragmentTexte, cle) =>
  assert.throws(
    () => MCC.lireLien(fragmentTexte),
    (e) => e instanceof MCC.ErreurLien && e.cle === cle,
  );

describe("lireLien", () => {
  it("rend l'adresse intacte, & + % et espaces compris", () => {
    const url = "https://example.com/a b?x=1&y=2+3&z=%2F";
    const lien = MCC.lireLien(fragment(lienRouteur("Limagrain", url)));
    assert.deepEqual(lien, { nom: "Limagrain", url, ts: "1796914688", sig: "a".repeat(64) });
  });

  it("garde une URL de connexion OAuth, redirect_uri encodé compris", () => {
    const url =
      "https://login.microsoftonline.com/t/oauth2/v2.0/authorize?redirect_uri=http%3A%2F%2F127.0.0.1%3A53213%2Fcallback&scope=openid+offline_access";
    assert.equal(MCC.lireLien(fragment(lienRouteur("Limagrain", url))).url, url);
  });

  it("accepte un fragment sans #", () => {
    assert.equal(MCC.lireLien(encodeURIComponent(lienRouteur("A", "https://a.test/"))).nom, "A");
  });

  it("garde un nom de conteneur accentué ou avec espaces", () => {
    assert.equal(MCC.lireLien(fragment(lienRouteur("Équipe R&D", "https://a.test/"))).nom, "Équipe R&D");
  });

  it("refuse un autre protocole", () =>
    refus(fragment("ext+container:name=A&url=https%3A%2F%2Fa.test"), "errUnreadable"));
  it("refuse un fragment mal encodé", () => refus("#%E0%A4%A", "errUnreadable"));
  it("refuse un lien sans nom", () => refus(fragment("ext+claudectx:url=https%3A%2F%2Fa.test"), "errMissing"));
  it("refuse un lien sans adresse", () => refus(fragment("ext+claudectx:name=A"), "errMissing"));
  it("refuse une adresse invalide", () => refus(fragment(lienRouteur("A", "pas une url")), "errBadUrl"));

  for (const url of ["javascript:alert(1)", "file:///C:/Windows/win.ini", "about:config", "data:text/html,x"]) {
    it(`refuse ${url.split(":")[0]}:`, () => refus(fragment(lienRouteur("A", url)), "errScheme"));
  }
});

describe("estSigne", () => {
  it("exige un horodatage entier et 64 chiffres hexadécimaux", () => {
    assert.equal(MCC.estSigne({ ts: "1796914688", sig: "0f".repeat(32) }), true);
    assert.equal(MCC.estSigne({ ts: null, sig: "0f".repeat(32) }), false);
    assert.equal(MCC.estSigne({ ts: "12a", sig: "0f".repeat(32) }), false);
    assert.equal(MCC.estSigne({ ts: "1", sig: "0f" }), false);
    assert.equal(MCC.estSigne({ ts: "1", sig: "zz".repeat(32) }), false);
  });
});

describe("trouverContexte", () => {
  const contextes = [{ alias: "Limagrain", container: "Limagrain" }];

  it("trouve le contexte par le nom exact de son conteneur", () => {
    assert.equal(MCC.trouverContexte(contextes, "Limagrain").alias, "Limagrain");
  });

  it("ne trouve rien pour une autre casse ou un conteneur inconnu", () => {
    assert.equal(MCC.trouverContexte(contextes, "limagrain"), null);
    assert.equal(MCC.trouverContexte(contextes, "Admin"), null);
    assert.equal(MCC.trouverContexte(undefined, "Admin"), null);
  });
});

describe("conteneurs", () => {
  it("crée avec les valeurs du contexte, ou bleu et mallette", () => {
    assert.deepEqual(MCC.nouveauConteneur({ container: "A", color: "green", icon: "tree" }), {
      name: "A",
      color: "green",
      icon: "tree",
    });
    assert.deepEqual(MCC.nouveauConteneur({ container: "A", color: "fuchsia" }), {
      name: "A",
      color: "blue",
      icon: "briefcase",
    });
  });

  it("ne change que ce que contexts.json précise et qui diffère", () => {
    const existant = { name: "A", color: "blue", icon: "briefcase" };
    assert.deepEqual(MCC.changements(existant, { color: "green", icon: "briefcase" }), { color: "green" });
    assert.deepEqual(MCC.changements(existant, { color: "fuchsia", icon: "" }), {});
    assert.deepEqual(MCC.changements(existant, {}), {});
  });
});

describe("traduirePage", () => {
  it("remplit le texte des éléments data-i18n, sans HTML", () => {
    const els = [
      { dataset: { i18n: "a" }, textContent: "défaut" },
      { dataset: { i18n: "inconnue" }, textContent: "défaut" },
    ];
    MCC.traduirePage({ querySelectorAll: () => els }, (cle) => (cle === "a" ? "<b>A</b>" : ""));
    assert.equal(els[0].textContent, "<b>A</b>");
    assert.equal(els[1].textContent, "défaut");
  });
});
