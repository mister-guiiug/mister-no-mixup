"use strict";
/*
 * Le cœur de l'extension, sans API du navigateur : lecture des liens
 * `ext+claudectx:`, choix des couleurs et icônes des conteneurs. Chargé en
 * premier par le manifeste, il pose l'espace de noms commun `MNM` ; sous Node,
 * les tests le lisent par `require`.
 *
 * Le format des liens, écrit par ContextLinkRouter (voir docs/NATIF.md) :
 *
 *   ext+claudectx:name=<conteneur>&url=<adresse>&ts=<secondes unix>&sig=<hmac>
 *
 * Firefox remet ce lien, encodé une fois, dans le fragment de la page
 * d'ouverture (`uriTemplate` du manifeste : `ouvrir.html#%s`).
 */
(function (root) {
  const MNM = root.MNM || {};

  const PREFIXE = "ext+claudectx:";

  /** Les couleurs et icônes que l'API contextualIdentities accepte. */
  const COULEURS = ["blue", "turquoise", "green", "yellow", "orange", "red", "pink", "purple", "toolbar"];
  const ICONES = [
    "fingerprint",
    "briefcase",
    "dollar",
    "cart",
    "circle",
    "gift",
    "vacation",
    "food",
    "fruit",
    "pet",
    "tree",
    "chill",
    "fence",
  ];
  const COULEUR_DEFAUT = "blue";
  const ICONE_DEFAUT = "briefcase";

  /**
   * Une erreur à montrer : `cle` désigne le message traduit, `valeurs` ses
   * substitutions. La page d'ouverture la traduit, les tests lisent la clé.
   */
  class ErreurLien extends Error {
    constructor(cle, ...valeurs) {
      super(cle);
      this.name = "ErreurLien";
      this.cle = cle;
      this.valeurs = valeurs;
    }
  }

  /**
   * Lit le fragment de la page d'ouverture et rend `{ nom, url, ts, sig }`.
   * N'accepte que les adresses http(s) : un lien ne doit jamais ouvrir
   * `javascript:`, `file:` ou une page interne dans un conteneur.
   */
  function lireLien(fragment) {
    let texte = String(fragment ?? "");
    if (texte.startsWith("#")) texte = texte.slice(1);
    try {
      texte = decodeURIComponent(texte);
    } catch {
      throw new ErreurLien("errUnreadable");
    }
    if (!texte.startsWith(PREFIXE)) throw new ErreurLien("errUnreadable");

    const q = new URLSearchParams(texte.slice(PREFIXE.length));
    const lien = { nom: q.get("name"), url: q.get("url"), ts: q.get("ts"), sig: q.get("sig") };
    if (!lien.nom) throw new ErreurLien("errMissing", "name");
    if (!lien.url) throw new ErreurLien("errMissing", "url");

    let adresse;
    try {
      adresse = new URL(lien.url);
    } catch {
      throw new ErreurLien("errBadUrl");
    }
    if (adresse.protocol !== "https:" && adresse.protocol !== "http:") {
      throw new ErreurLien("errScheme", adresse.protocol);
    }
    return lien;
  }

  /** Un lien qui porte de quoi être vérifié : horodatage entier et signature hexadécimale. */
  function estSigne(lien) {
    return /^\d{1,12}$/.test(lien.ts ?? "") && /^[0-9a-f]{64}$/i.test(lien.sig ?? "");
  }

  /** Le contexte dont le conteneur porte exactement ce nom, casse comprise. */
  function trouverContexte(contextes, nom) {
    return (contextes ?? []).find((c) => c.container === nom) ?? null;
  }

  const choisir = (valeur, permises, defaut) => (permises.includes(valeur) ? valeur : defaut);

  /** Ce qu'il faut pour créer le conteneur d'un contexte. */
  function nouveauConteneur(ctx) {
    return {
      name: ctx.container,
      color: choisir(ctx.color, COULEURS, COULEUR_DEFAUT),
      icon: choisir(ctx.icon, ICONES, ICONE_DEFAUT),
    };
  }

  /**
   * Ce qu'il faut changer sur un conteneur existant : seulement la couleur et
   * l'icône que contexts.json précise, et qui diffèrent. Jamais le nom.
   */
  function changements(existant, ctx) {
    const modifs = {};
    if (COULEURS.includes(ctx.color) && existant.color !== ctx.color) modifs.color = ctx.color;
    if (ICONES.includes(ctx.icon) && existant.icon !== ctx.icon) modifs.icon = ctx.icon;
    return modifs;
  }

  /** Remplit les éléments `data-i18n` d'une page avec les messages traduits. */
  function traduirePage(document, traduire) {
    for (const el of document.querySelectorAll("[data-i18n]")) {
      const texte = traduire(el.dataset.i18n);
      if (texte) el.textContent = texte;
    }
  }

  Object.assign(MNM, {
    PREFIXE,
    COULEURS,
    ICONES,
    ErreurLien,
    lireLien,
    estSigne,
    trouverContexte,
    nouveauConteneur,
    changements,
    traduirePage,
  });
  root.MNM = MNM;
  if (typeof module !== "undefined" && module.exports) module.exports = MNM;
})(typeof globalThis !== "undefined" ? globalThis : this);
