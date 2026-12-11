# Installer « No Mix-up » {{version}}

Extension Firefox qui ouvre les liens de chaque contexte Claude Desktop dans son
propre conteneur Firefox. Firefox 142 ou plus récent, sous Windows, avec
ContextLinkRouter.

| Fichier du paquet                 | À quoi il sert                                                       |
| --------------------------------- | -------------------------------------------------------------------- |
| `mister-no-mixup-{{version}}.xpi` | l’extension **signée par Mozilla** : installation durable (§ 2, § 4) |
| `mister-no-mixup-{{version}}.zip` | l’extension non signée : essai, ou Firefox ESR / Developer (§ 3)     |
| `policies.json`                   | imposer l’extension sur un ordinateur (§ 4)                          |
| `SHA256SUMS`                      | vérifier que les fichiers n’ont pas été altérés (§ 5)                |

Le `.xpi` n’existe que si le paquet a été signé. S’il manque, passer au § 3.

**Le plus simple**, une fois l’extension publiée : ouvrir
<https://addons.mozilla.org/firefox/addon/mister-no-mixup@mister-guiiug/> dans
Firefox, puis **Ajouter à Firefox**.

## 1. Prérequis : ContextLinkRouter

L’extension ne fait rien seule. ContextLinkRouter doit être déclaré comme hôte
native messaging `claude_contexts` : lancer `ContextLinkRouter.exe --install`
(utilisateur courant, sans droits admin), puis redémarrer Firefox.
`ContextLinkRouter.exe --status` vérifie l'ensemble, dont la présence de cette
extension. Détails : <https://github.com/mister-guiiug/mister-no-mixup-router>

Dans `contexts.json`, mettre `"firefoxProtocol": "ext+claudectx"`.

## 2. Installer le fichier signé

1. Dans Firefox, ouvrir **≡ → Extensions et thèmes** (`about:addons`).
2. Cliquer sur la **roue dentée** → **Installer un module depuis un fichier…**
3. Choisir `mister-no-mixup-{{version}}.xpi`, puis **Ajouter**.

Au démarrage suivant, les conteneurs des contextes déclarés apparaissent.

**Mises à jour** : automatiques depuis addons.mozilla.org. Releases :
<https://github.com/mister-guiiug/mister-no-mixup/releases>

## 3. Installer le fichier non signé (.zip)

- **Temporaire** : `about:debugging#/runtime/this-firefox` → **Charger un module
  complémentaire temporaire…** → `mister-no-mixup-{{version}}.zip`.
- **Durablement**, seulement ESR / Developer Edition / Nightly :
  `xpinstall.signatures.required` → `false`, puis installer le `.zip` comme au § 2.

## 4. Imposer l’extension (stratégie d’entreprise)

1. Copier `mister-no-mixup-{{version}}.xpi` dans un dossier stable, renommé
   `C:\Firefox\mister-no-mixup.xpi` (sans numéro de version).
2. Corriger `install_url` dans `policies.json` si besoin.
3. Copier `policies.json` dans `C:\Program Files\Mozilla Firefox\distribution\`.
4. Redémarrer Firefox. `about:policies` doit afficher **Active**.

## 5. Vérifier les empreintes

```powershell
Get-FileHash mister-no-mixup-{{version}}.xpi -Algorithm SHA256
```

Comparer avec la ligne correspondante de `SHA256SUMS`.
