"use strict";
/*
 * La page d'ouverture : Firefox l'ouvre pour chaque lien `ext+claudectx:`.
 *
 *   1. Le lien doit être lisible et viser une adresse http(s).
 *   2. Son conteneur doit être celui d'un contexte de contexts.json.
 *   3. Signé par ContextLinkRouter il y a moins de 2 minutes, il s'ouvre
 *      directement ; sinon une confirmation est demandée.
 *   4. L'adresse s'ouvre dans un nouvel onglet du conteneur, et cette page se
 *      ferme.
 */
const t = (cle, ...valeurs) => browser.i18n.getMessage(cle, valeurs.map(String)) || cle;

function montrer(id) {
  for (const section of ["attente", "erreur", "confirmation"]) {
    document.getElementById(section).hidden = section !== id;
  }
}

function erreur(e) {
  console.error(e);
  document.getElementById("erreurDetail").textContent =
    e instanceof MCC.ErreurLien ? t(e.cle, ...e.valeurs) : t("errOpen", e?.message ?? e);
  montrer("erreur");
}

function confirmer(ctx, url) {
  document.getElementById("confirmationTitre").textContent = t("confirmTitle", ctx.container);
  document.getElementById("confirmationUrl").textContent = url;
  montrer("confirmation");
  document.getElementById("annuler").focus();
  return new Promise((resoudre) => {
    document.getElementById("ouvrir").addEventListener("click", () => resoudre(true), { once: true });
    document.getElementById("annuler").addEventListener("click", () => resoudre(false), { once: true });
  });
}

async function fermer() {
  const onglet = await browser.tabs.getCurrent();
  await browser.tabs.remove(onglet.id);
}

async function principal() {
  document.documentElement.lang = browser.i18n.getUILanguage();
  document.title = t("extName");
  MCC.traduirePage(document, (cle) => browser.i18n.getMessage(cle));

  const lien = MCC.lireLien(window.location.hash);
  const ctx = MCC.trouverContexte(await MCC.natif.contextes(), lien.nom);
  if (!ctx) throw new MCC.ErreurLien("errUnknownContainer", lien.nom);

  let signe = false;
  try {
    signe = await MCC.natif.verifier(lien);
  } catch (e) {
    console.warn(e);
  }
  if (!signe && !(await confirmer(ctx, lien.url))) {
    await fermer();
    return;
  }

  const conteneur = await MCC.natif.assurerConteneur(ctx);
  const onglet = await browser.tabs.getCurrent();
  await browser.tabs.create({ cookieStoreId: conteneur.cookieStoreId, url: lien.url, index: onglet.index + 1 });
  await browser.tabs.remove(onglet.id);
}

principal().catch(erreur);
