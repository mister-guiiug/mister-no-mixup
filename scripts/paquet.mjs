#!/usr/bin/env node
/**
 * Le paquet : le zip de l'extension, et le .xpi signé par Mozilla si les clés
 * d'API sont là, plus SHA256SUMS.
 *
 * Signature HORS CATALOGUE (canal `unlisted`) : l'extension ne sert qu'avec
 * ContextLinkRouter, un programme Windows local ; elle n'a pas sa place dans
 * le catalogue d'addons.mozilla.org. Le .xpi signé s'installe dans n'importe
 * quel Firefox, sans toucher à `xpinstall.signatures.required`.
 *
 *   node scripts/paquet.mjs
 *
 * Secrets : WEB_EXT_API_KEY, WEB_EXT_API_SECRET (ou `.env`).
 * EXIGER_SIGNATURE=1 échoue sans clés.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import webExt from "web-ext";

const racine = path.resolve(import.meta.dirname, "..");
const source = path.join(racine, "extension");

try {
  process.loadEnvFile(path.join(racine, ".env"));
} catch (erreur) {
  if (erreur.code !== "ENOENT") throw erreur;
}
const lireJson = async (fichier) => JSON.parse(await readFile(fichier, "utf8"));

const { version } = await lireJson(path.join(source, "manifest.json"));
const { version: versionPaquet } = await lireJson(path.join(racine, "package.json"));
if (versionPaquet !== version) {
  throw new Error(`package.json (${versionPaquet}) et manifest.json (${version}) divergent`);
}

const nom = `mister-claude-contexts-${version}`;
const dossier = path.join(racine, "web-ext-artifacts", nom);
await rm(dossier, { recursive: true, force: true });
await mkdir(dossier, { recursive: true });

await webExt.cmd.build(
  { sourceDir: source, artifactsDir: dossier, filename: `${nom}.zip`, overwriteDest: true },
  { shouldExitProgram: false },
);
const fichiers = [`${nom}.zip`];

const { WEB_EXT_API_KEY: apiKey, WEB_EXT_API_SECRET: apiSecret } = process.env;
if (apiKey && apiSecret) {
  const telechargement = path.join(dossier, ".signature");
  await webExt.cmd.sign(
    { sourceDir: source, artifactsDir: telechargement, apiKey, apiSecret, channel: "unlisted" },
    { shouldExitProgram: false },
  );
  const [xpi] = (await readdir(telechargement)).filter((f) => f.endsWith(".xpi"));
  if (!xpi) throw new Error("addons.mozilla.org n'a rendu aucun .xpi signé");
  await rename(path.join(telechargement, xpi), path.join(dossier, `${nom}.xpi`));
  await rm(telechargement, { recursive: true, force: true });
  fichiers.push(`${nom}.xpi`);
} else if (process.env.EXIGER_SIGNATURE) {
  throw new Error("EXIGER_SIGNATURE : WEB_EXT_API_KEY et WEB_EXT_API_SECRET manquent");
} else {
  console.warn("Sans clés d'API Mozilla : paquet SANS .xpi signé.");
}

const empreintes = [];
for (const fichier of fichiers) {
  const hash = createHash("sha256")
    .update(await readFile(path.join(dossier, fichier)))
    .digest("hex");
  empreintes.push(`${hash}  ${fichier}\n`);
}
await writeFile(path.join(dossier, "SHA256SUMS"), empreintes.join(""));

console.log(`\nPaquet ${nom} : ${path.relative(racine, dossier)}`);
for (const fichier of [...fichiers, "SHA256SUMS"]) console.log(`  ${fichier}`);
