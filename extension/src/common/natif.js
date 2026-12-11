"use strict";
/*
 * Les échanges avec ContextLinkRouter, l'hôte native messaging
 * `claude_contexts` (protocole : docs/NATIF.md), et les conteneurs Firefox
 * des contextes qu'il déclare. Rien ne quitte la machine : l'hôte est un
 * programme local, lancé par Firefox le temps d'une réponse.
 */
(function (root) {
  const MCC = root.MCC;
  const HOTE = "claude_contexts";

  /** Envoie un message à l'hôte ; une réponse `{ ok: false, error }` devient une erreur. */
  async function demander(message) {
    let reponse;
    try {
      reponse = await browser.runtime.sendNativeMessage(HOTE, message);
    } catch (e) {
      throw new MCC.ErreurLien("errHost", String(e?.message ?? e));
    }
    if (!reponse) throw new MCC.ErreurLien("errHostReply", "—");
    if (reponse.ok !== true && reponse.error) throw new MCC.ErreurLien("errHostReply", String(reponse.error));
    return reponse;
  }

  /** `[{ alias, container, color, icon }]` : les contextes qui ont un conteneur. */
  async function contextes() {
    return (await demander({ cmd: "contexts" })).contexts ?? [];
  }

  /** Le lien est-il signé par ContextLinkRouter, pour ce conteneur, il y a moins de 2 minutes ? */
  async function verifier(lien) {
    if (!MCC.estSigne(lien)) return false;
    const reponse = await demander({
      cmd: "verify",
      name: lien.nom,
      url: lien.url,
      ts: Number(lien.ts),
      sig: lien.sig,
    });
    return reponse.ok === true;
  }

  /** Crée le conteneur s'il manque, aligne couleur et icône. Ne supprime jamais rien. */
  async function assurerConteneur(ctx) {
    const [existant] = await browser.contextualIdentities.query({ name: ctx.container });
    if (!existant) return browser.contextualIdentities.create(MCC.nouveauConteneur(ctx));
    const modifs = MCC.changements(existant, ctx);
    if (Object.keys(modifs).length === 0) return existant;
    return browser.contextualIdentities.update(existant.cookieStoreId, modifs);
  }

  async function synchroniser() {
    for (const ctx of await contextes()) await assurerConteneur(ctx);
  }

  MCC.natif = { HOTE, demander, contextes, verifier, assurerConteneur, synchroniser };
})(globalThis);
