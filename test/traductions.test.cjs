"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const racine = path.join(__dirname, "..", "extension");
const localesDir = path.join(racine, "_locales");
const attendues = ["ar", "de", "en", "es", "fr", "hi", "it", "ja", "ko", "nl", "pl", "pt", "ru", "tr", "zh_CN"];
const lire = (fichier) => JSON.parse(fs.readFileSync(fichier, "utf8"));

describe("traductions", () => {
  const dossiers = fs.readdirSync(localesDir).filter((n) => fs.statSync(path.join(localesDir, n)).isDirectory());
  const en = lire(path.join(localesDir, "en", "messages.json"));
  const clesEn = Object.keys(en);

  it("couvre les quinze langues", () => {
    assert.deepEqual([...dossiers].sort(), attendues);
  });

  for (const langue of dossiers) {
    it(`${langue} a les mêmes clés que en, et aucune vide`, () => {
      const messages = lire(path.join(localesDir, langue, "messages.json"));
      assert.deepEqual(Object.keys(messages).sort(), [...clesEn].sort());
      for (const cle of clesEn) assert.ok(messages[cle].message?.length > 0, `${langue}.${cle} vide`);
    });

    it(`${langue} déclare chaque placeholder qu'il utilise, comme en`, () => {
      const messages = lire(path.join(localesDir, langue, "messages.json"));
      const ph = (s) => [...s.matchAll(/\$([A-Za-z]+)\$/g)].map((m) => m[1].toLowerCase()).sort();
      for (const cle of clesEn) {
        assert.deepEqual(ph(messages[cle].message), ph(en[cle].message), `${langue}.${cle}`);
        for (const nom of ph(messages[cle].message)) {
          assert.ok(messages[cle].placeholders?.[nom], `${langue}.${cle} : placeholder ${nom} non déclaré`);
        }
      }
    });
  }

  it("chaque clé des pages et du code existe dans en", () => {
    const fichiers = [];
    const parcourir = (d) => {
      for (const n of fs.readdirSync(d)) {
        const p = path.join(d, n);
        if (fs.statSync(p).isDirectory()) parcourir(p);
        else if (/\.(html|js)$/.test(n)) fichiers.push(p);
      }
    };
    parcourir(path.join(racine, "src"));
    const utilisees = new Set();
    for (const f of fichiers) {
      const texte = fs.readFileSync(f, "utf8");
      for (const m of texte.matchAll(/data-i18n="([A-Za-z]+)"/g)) utilisees.add(m[1]);
      for (const m of texte.matchAll(/\bt\("([A-Za-z]+)"/g)) utilisees.add(m[1]);
      for (const m of texte.matchAll(/ErreurLien\("([A-Za-z]+)"/g)) utilisees.add(m[1]);
    }
    assert.ok(utilisees.size >= 10);
    for (const cle of utilisees) assert.ok(en[cle], `clé absente de en : ${cle}`);
  });
});
