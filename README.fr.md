<p align="center">
  <img src="extension/icons/icone.svg" alt="" width="112">
</p>

<h1 align="center">Sans mélange</h1>

<p align="center">
  <strong>Une extension Firefox qui ouvre les liens de chaque contexte Claude Desktop<br>
  dans son propre conteneur Firefox — fini les comptes mélangés, entièrement sur ta machine.</strong>
</p>

<p align="center">
  <a href="https://github.com/mister-guiiug/mister-no-mixup/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/mister-guiiug/mister-no-mixup/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Firefox 142+" src="https://img.shields.io/badge/Firefox-142%2B-FF7139?logo=firefoxbrowser&logoColor=white">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4">
  <img alt="15 langues" src="https://img.shields.io/badge/langues-15-d6336c">
  <img alt="Aucune donnée collectée" src="https://img.shields.io/badge/donn%C3%A9es%20collect%C3%A9es-aucune-2ea44f">
  <a href="LICENSE"><img alt="Licence MIT" src="https://img.shields.io/github/license/mister-guiiug/mister-no-mixup?color=blue"></a>
</p>

<p align="center">
  <a href="README.md">Read in English</a>
  · <a href="docs/NATIF.md">Côté natif et format des liens</a>
  · <a href="https://github.com/mister-guiiug/mister-no-noise">Extensions sœurs : No Noise</a>, <a href="https://github.com/mister-guiiug/mister-no-prices">No Prices</a>
</p>

<p align="center">
  <img src="amo/captures/1-parcours.png" alt="Le parcours d'un lien : contexte Claude Desktop, ContextLinkRouter, No Mix-up" width="640">
</p>

<table>
  <tr>
    <td><img src="amo/captures/2-confirmation.png" alt="Page de confirmation d'un lien non signé ou expiré"></td>
    <td><img src="amo/captures/3-refus.png" alt="Refus d'un conteneur qui n'appartient à aucun contexte Claude"></td>
  </tr>
  <tr>
    <td align="center"><sub>Un lien non signé ou expiré demande confirmation</sub></td>
    <td align="center"><sub>Seulement les conteneurs de tes contextes</sub></td>
  </tr>
</table>

## Pourquoi

Claude Desktop peut faire tourner plusieurs **contextes** côte à côte — un par
compte ou par client — chacun dans son profil (`--user-data-dir`). Mais tous
les liens qu'il ouvre arrivent dans la même session du navigateur : connecte-toi
à ton tenant pro depuis le contexte pro, et le navigateur prend tes cookies
perso.

Les conteneurs Firefox règlent la question des cookies. Il manquait le pont :
un lien ouvert par la fenêtre Claude _Travail_ doit s'ouvrir dans le conteneur
_Travail_, sans rien demander, et rien d'autre ne doit pouvoir pousser une page
dans ce conteneur.

## Comment ça marche

1. **ContextLinkRouter**, navigateur par défaut de Windows, trouve le contexte
   qui a ouvert le lien et signe un lien `ext+claudectx:` (HMAC-SHA256, valable
   2 minutes).
2. Firefox confie ce lien à l'extension.
3. L'extension demande à ContextLinkRouter, par native messaging, si le
   conteneur appartient à un contexte déclaré et si la signature est valide.
4. Signé et récent : la page s'ouvre directement dans le conteneur. Non signé
   ou expiré : une confirmation est demandée. Conteneur non déclaré ou adresse
   autre que http(s) : refusé.

## Fonctions

- **Liste blanche** — seuls les conteneurs déclarés dans `contexts.json` sont
  acceptés. Un lien ne peut ni créer ni viser un autre conteneur.
- **Liens signés** — seuls les liens signés par ContextLinkRouter s'ouvrent
  sans confirmation ; la clé ne quitte jamais le côté natif.
- **http(s) uniquement** — les adresses `javascript:`, `file:`, `about:` et
  `data:` sont refusées.
- **Synchronisation des conteneurs** — au démarrage de Firefox, les conteneurs
  des contextes sont créés, et leur couleur et leur icône alignées sur
  `contexts.json`. L'extension ne supprime jamais de conteneur.
- **Aucun accès aux pages** — pas de script de contenu, pas de permission
  d'hôte, aucune requête réseau. Rien ne quitte ta machine.

## Installation

L'extension a besoin de ContextLinkRouter, publié dans
[mister-no-mixup-router](https://github.com/mister-guiiug/mister-no-mixup-router) : l'installer d'abord (son README), puis :

1. Déclarer ContextLinkRouter comme navigateur et hôte natif : lancer
   `ContextLinkRouter.exe --install` (utilisateur courant, sans droits admin),
   puis vérifier avec `ContextLinkRouter.exe --status`.
2. Installer l'extension :
   - **Depuis Modules Firefox** (une fois publiée) :
     [addons.mozilla.org/firefox/addon/mister-no-mixup@mister-guiiug](https://addons.mozilla.org/firefox/addon/mister-no-mixup@mister-guiiug/),
     ou le `.xpi` signé de la
     [dernière release](https://github.com/mister-guiiug/mister-no-mixup/releases/latest),
     installé depuis `about:addons` → roue dentée → _Installer un module depuis
     un fichier…_.
   - **Essai** : `about:debugging` → _Ce Firefox_ → _Charger un module
     temporaire…_ → `extension/manifest.json`. Il disparaît au redémarrage de
     Firefox.
3. Mettre `"firefoxProtocol": "ext+claudectx"` dans `contexts.json`.

## Permissions

| Permission             | Pourquoi                                                                        |
| ---------------------- | ------------------------------------------------------------------------------- |
| `contextualIdentities` | Créer les conteneurs des contextes, mettre à jour leur couleur et leur icône.   |
| `cookies`              | Ouvrir un onglet dans un conteneur donné (`cookieStoreId`).                     |
| `nativeMessaging`      | Demander les contextes à ContextLinkRouter et lui faire vérifier une signature. |

## Développement

```sh
npm ci
npm test            # node --test
npm run lint:js     # ESLint
npm run format:check
npm run lint        # web-ext lint
npm start           # Firefox avec l'extension chargée
npm run paquet      # zip ; avec WEB_EXT_API_KEY / WEB_EXT_API_SECRET (ou .env), SOUMET à addons.mozilla.org
```

La publication est automatique : monter la version et pousser — voir
[docs/MAINTENANCE.fr.md](docs/MAINTENANCE.fr.md).

## Crédits

L'idée d'ouvrir un lien dans un conteneur par un gestionnaire de protocole
`ext+…:` vient de
[Open external links in a container](https://github.com/honsiorovskyi/open-url-in-container)
de Denys Honsiorovskyi (MPL-2.0). Cette extension en est une implémentation
distincte, limitée aux contextes Claude et aux liens signés.

## Licence

[MIT](LICENSE)
