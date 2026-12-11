#!/usr/bin/env node
/**
 * Régénère les captures AMO (1280 × 800) et l'icône PNG de la fiche.
 * Chrome requis (CHROME_PATH ou chemin Windows), comme mister-no-noise.
 *
 * Les captures 2 et 3 montrent la VRAIE page d'ouverture
 * (extension/src/ouvrir/ouvrir.html), chargée dans une fenêtre de navigateur
 * dessinée autour : une API `browser` factice lui donne les messages anglais,
 * les contextes et la réponse de l'hôte natif. La capture 1 explique le
 * parcours d'un lien.
 *
 *   npm run captures
 */
import { chromium } from "playwright-core";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const racine = path.resolve(import.meta.dirname, "..");
const chrome = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const messages = JSON.parse(await readFile(path.join(racine, "extension/_locales/en/messages.json"), "utf8"));
const iconeSvg = await readFile(path.join(racine, "extension/icons/icone.svg"), "utf8");
const icone = `data:image/svg+xml;base64,${Buffer.from(iconeSvg).toString("base64")}`;
const pageOuvrir = pathToFileURL(path.join(racine, "extension/src/ouvrir/ouvrir.html")).href;

/** Un lien tel que ContextLinkRouter l'écrit, puis tel que Firefox le met dans le fragment. */
const lien = (nom, url) => `ext+claudectx:name=${encodeURIComponent(nom)}&url=${encodeURIComponent(url)}`;
const fragment = (texte) => `#${encodeURIComponent(texte)}`;

const URL_CONNEXION =
  "https://login.example.com/oauth2/v2.0/authorize?client_id=claude&redirect_uri=http%3A%2F%2F127.0.0.1%3A53213%2Fcallback";
const CONTEXTES = [{ alias: "Work", container: "Work", color: "green", icon: "briefcase" }];

const FOND = `
html,body{margin:0;height:100%;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#15141a}
.scene{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;box-sizing:border-box;padding:40px;
  background:radial-gradient(1100px 600px at 15% 0%,#fde7dd,transparent),radial-gradient(900px 500px at 95% 100%,#dbe7ff,transparent),#f6f4f1}
.titre{font-size:30px;font-weight:700;margin:0;text-align:center}
.titre small{display:block;font-size:17px;font-weight:400;color:#5b5b66;margin-top:6px}`;

/** Une fenêtre Firefox stylisée : un onglet de conteneur, la barre d'adresse, puis la page. */
function fenetre({ titre, sousTitre, onglet, adresse, conteneur, page }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${FOND}
.fenetre{width:1060px;height:560px;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 22px 60px rgba(40,30,20,.22);display:flex;flex-direction:column}
.onglets{background:#f0f0f4;display:flex;align-items:flex-end;gap:6px;padding:8px 12px 0;height:36px}
.onglet{display:flex;align-items:center;gap:8px;background:#fff;border-radius:8px 8px 0 0;padding:8px 14px;font-size:13px;min-width:220px;position:relative}
.onglet img{width:16px;height:16px}
.onglet.conteneur::after{content:"";position:absolute;left:8px;right:8px;bottom:0;height:3px;border-radius:2px;background:#51cd00}
.onglet.inactif{background:transparent;color:#5b5b66}
.barre{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid #e0e0e6}
.adresse{flex:1;background:#f0f0f4;border-radius:6px;padding:7px 12px;font-size:13px;color:#5b5b66;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.badge{font-size:12px;font-weight:600;color:#2a7a00;background:#e3f7d4;border-radius:5px;padding:3px 8px}
iframe{flex:1;border:0;width:100%}
</style></head><body><div class="scene">
<p class="titre">${titre}<small>${sousTitre}</small></p>
<div class="fenetre">
  <div class="onglets">
    <div class="onglet ${conteneur ? "conteneur" : ""}"><img src="${icone}" alt="">${onglet}</div>
    <div class="onglet inactif">claude.ai</div>
  </div>
  <div class="barre"><div class="adresse">${adresse}</div>${conteneur ? `<span class="badge">${conteneur}</span>` : ""}</div>
  <iframe src="${page}"></iframe>
</div></div></body></html>`;
}

function parcours() {
  const etape = (numero, titre, texte, contenu) => `
  <div class="etape"><div class="numero">${numero}</div><h2>${titre}</h2><p>${texte}</p>${contenu}</div>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${FOND}
.etapes{display:flex;align-items:stretch;gap:18px}
.etape{width:300px;box-sizing:border-box;background:#fff;border-radius:14px;box-shadow:0 18px 50px rgba(40,30,20,.16);padding:22px 22px 24px;position:relative}
.numero{width:30px;height:30px;border-radius:50%;background:#c15f3c;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;margin-bottom:10px}
h2{font-size:18px;margin:0 0 6px}
p{font-size:14px;line-height:1.45;color:#43434d;margin:0 0 16px}
.fleche{align-self:center;font-size:34px;color:#c15f3c}
.app{border:1px solid #e0e0e6;border-radius:10px;padding:14px}
.app .tete{font-size:12px;color:#5b5b66;margin-bottom:10px}
.bouton{background:#15141a;color:#fff;border-radius:8px;padding:9px 12px;font-size:13px;text-align:center}
code{display:block;font:12px/1.5 ui-monospace,Consolas,monospace;background:#f0f0f4;border-radius:8px;padding:10px;word-break:break-all;color:#2b2a33}
.onglet{display:flex;align-items:center;gap:8px;border:1px solid #e0e0e6;border-radius:8px;padding:10px 12px;font-size:13px;position:relative}
.onglet::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:3px;border-radius:2px;background:#51cd00}
.badge{margin-left:auto;font-size:12px;font-weight:600;color:#2a7a00;background:#e3f7d4;border-radius:5px;padding:3px 8px}
</style></head><body><div class="scene">
<p class="titre">Each Claude context keeps its own Firefox container<small>No mixed-up accounts: work links never open with personal cookies</small></p>
<div class="etapes">
${etape(
  1,
  "Claude Desktop",
  "The <strong>Work</strong> context asks to sign in with your organisation.",
  `<div class="app"><div class="tete">Claude — Work</div><div class="bouton">Sign in with your organisation</div></div>`,
)}
<div class="fleche">→</div>
${etape(
  2,
  "ContextLinkRouter",
  "Finds which context opened the link and signs it (HMAC-SHA256, valid 2 minutes).",
  `<code>ext+claudectx:name=Work&amp;url=https%3A%2F%2Flogin…&amp;ts=…&amp;sig=9f2c…</code>`,
)}
<div class="fleche">→</div>
${etape(
  3,
  "No Mix-up",
  "Checks the container and the signature, then opens the page in the <strong>Work</strong> container.",
  `<div class="onglet"><img src="${icone}" width="16" height="16" alt="">login.example.com<span class="badge">Work</span></div>`,
)}
</div></div></body></html>`;
}

/** L'API `browser` factice de la page d'ouverture, posée avant ses scripts. */
function api({ messages, contextes }) {
  if (!location.pathname.endsWith("/ouvrir.html")) return;
  const getMessage = (cle, valeurs = []) => {
    const entree = messages[cle];
    if (!entree) return "";
    let texte = entree.message;
    for (const [nom, ph] of Object.entries(entree.placeholders ?? {})) {
      texte = texte.replaceAll(`$${nom.toUpperCase()}$`, valeurs[Number(ph.content.slice(1)) - 1] ?? "");
    }
    return texte;
  };
  globalThis.browser = {
    i18n: { getMessage, getUILanguage: () => "en" },
    runtime: {
      sendNativeMessage: async (hote, message) =>
        message.cmd === "contexts" ? { ok: true, contexts: contextes } : { ok: false },
    },
    tabs: { getCurrent: async () => ({ id: 1, index: 0 }), create: async () => ({}), remove: async () => {} },
    contextualIdentities: {
      query: async () => [],
      create: async (c) => ({ ...c, cookieStoreId: "firefox-container-1" }),
      update: async () => ({}),
    },
  };
}

const captures = [
  { fichier: "1-parcours.png", html: parcours() },
  {
    fichier: "2-confirmation.png",
    attendre: "#confirmation:not([hidden])",
    html: fenetre({
      titre: "Unsigned or expired links ask first",
      sousTitre: "A link that ContextLinkRouter did not sign in the last 2 minutes never opens silently",
      onglet: "No Mix-up",
      adresse: "moz-extension://…/src/ouvrir/ouvrir.html",
      page: pageOuvrir + fragment(lien("Work", URL_CONNEXION)),
    }),
  },
  {
    fichier: "3-refus.png",
    attendre: "#erreur:not([hidden])",
    html: fenetre({
      titre: "Only the containers of your Claude contexts",
      sousTitre: "A link cannot create or target any other container, nor open javascript:, file: or data: addresses",
      onglet: "No Mix-up",
      adresse: "moz-extension://…/src/ouvrir/ouvrir.html",
      page: pageOuvrir + fragment(lien("Admin", "https://example.com/")),
    }),
  },
];

const temporaire = await mkdtemp(path.join(os.tmpdir(), "mnm-captures-"));
const navigateur = await chromium.launch({
  executablePath: chrome,
  headless: true,
  // Les cadres file:// d'une page file:// : la page d'ouverture est chargée telle quelle.
  args: ["--allow-file-access-from-files"],
});
try {
  await mkdir(path.join(racine, "amo", "captures"), { recursive: true });
  for (const { fichier, html, attendre } of captures) {
    const contexte = await navigateur.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await contexte.addInitScript(api, { messages, contextes: CONTEXTES });
    const page = await contexte.newPage();
    const coquille = path.join(temporaire, fichier.replace(/\.png$/, ".html"));
    await writeFile(coquille, html);
    await page.goto(pathToFileURL(coquille).href, { waitUntil: "load" });
    if (attendre) await page.frameLocator("iframe").locator(attendre).waitFor({ state: "visible" });
    await page.screenshot({ path: path.join(racine, "amo", "captures", fichier), type: "png" });
    console.log("capture", fichier);
    await contexte.close();
  }

  const page = await navigateur.newPage({ viewport: { width: 128, height: 128 } });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:transparent">${iconeSvg.replace("<svg ", '<svg width="128" height="128" ')}</body></html>`,
  );
  await page
    .locator("svg")
    .screenshot({ path: path.join(racine, "extension", "icons", "icone-128.png"), type: "png", omitBackground: true });
  console.log("icône 128");
} finally {
  await navigateur.close();
  await rm(temporaire, { recursive: true, force: true });
}
