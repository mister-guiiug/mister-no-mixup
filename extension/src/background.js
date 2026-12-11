"use strict";
/*
 * Au démarrage de Firefox et à l'installation : crée ou met à jour les
 * conteneurs des contextes déclarés dans contexts.json. Les écouteurs sont
 * posés au premier tour, comme l'exige une page de fond non persistante.
 */
function synchroniser() {
  MCC.natif.synchroniser().catch((e) => console.warn("Contexts for Claude :", e?.cle ?? e, ...(e?.valeurs ?? [])));
}

browser.runtime.onStartup.addListener(synchroniser);
browser.runtime.onInstalled.addListener(synchroniser);
