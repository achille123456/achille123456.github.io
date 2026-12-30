# Tellurion

Le monde en direct sur un globe : actualités, télévisions, caméras, cyberattaques, avions, séismes, incendies, tempêtes, volcans, aurores, satellites. Français et anglais, 27 pages statiques, aucun compte, aucun traceur.

## Lancer

```bash
npm install
```

```bash
npm run dev
```

`npm run build` télécharge l'état du monde puis génère `dist/`. `npm test` lance les tests.

## Mettre en ligne (Vercel, gratuit)

1. Mettez ce dossier dans un dépôt GitHub.
2. Sur vercel.com, connectez-vous avec GitHub (offre Hobby), puis Add New → Project → Import.
3. Cliquez sur Deploy. Tout est déjà réglé dans `vercel.json`, et l'adresse `….vercel.app` est reprise toute seule pour le référencement.
4. Domaine personnel : Settings → Domains, puis relancez un déploiement.

L'offre Hobby est réservée à un usage non commercial et comprend 100 Go de transfert par mois.

Cloudflare Pages fonctionne aussi (commande `npm run build`, dossier `dist`, variables `NODE_VERSION` = `22` et `SITE_URL`). Attention : son offre gratuite limite chaque appel à 10 ms de calcul, et la liste des avions en demande 25 à 60. Prévoyez l'offre Workers payante. Un hébergement purement statique affiche le globe, mais les actualités et les cyberattaques datent alors du dernier build et les avions n'apparaissent pas.

## Réglages utiles

| Variable | Effet |
| --- | --- |
| `SITE_URL` | Adresse publique (référencement et code d'intégration). Mettez uniquement un domaine qui vous appartient ; sur Vercel, elle est reprise toute seule |
| `CLOUDFLARE_RADAR_TOKEN` | Active les arcs « pays d'origine → pays visé ». Jeton gratuit avec la permission *Radar: Read* |

Secret GitHub `DEPLOY_HOOK` : adresse de reconstruction donnée par l'hébergeur. Les pages lues par Google sont alors refaites toutes les trois heures.

## Sécurité

- Politique de sécurité stricte (`vercel.json` et `public/_headers`, un test vérifie qu'elles restent identiques) : aucun script intégré, seuls les services utilisés sont autorisés. Une nouvelle source doit y être ajoutée.
- `src/lib/guard.mjs` protège les trois points d'accès : taille et durée limitées, une seule lecture des sources quel que soit le nombre de visiteurs.
- `test/security.test.mjs` rejoue les attaques connues. Lancez `npm test` et `npm audit` avant chaque mise en ligne.
- Le jeton Radar se met dans les variables de l'hébergeur, jamais dans le code. Donnez-lui la seule permission *Radar: Read*.
- En cas d'afflux malveillant sur Vercel : Firewall → Attack Challenge Mode.

## Être trouvé

1. Google Search Console et Bing Webmaster Tools : ajoutez le domaine, envoyez `/sitemap.xml`.
2. Proposez le code d'intégration (bas de la page d'accueil) à des médias, écoles et blogs : chaque intégration est un lien.

## Où est quoi

| Fichier | Rôle |
| --- | --- |
| `src/client/globe.ts` | Moteur WebGL du globe |
| `src/client/app.ts` | Interactions, listes, fiches, frise |
| `src/client/video.ts` | Lecteur commun à toutes les caméras |
| `src/lib/lives.ts` | Chaînes et webcams YouTube, satellites, Soleil : la liste à compléter |
| `src/lib/cams.mjs` | Caméras routières publiques (Londres, Californie, Finlande) |
| `src/lib/news.mjs`, `cyber.mjs`, `flights.mjs` | Actualités, cyberattaques et avions, partagés entre le build et l'API |
| `functions/api`, `api` | Points d'accès en direct pour Cloudflare et Vercel |
| `src/i18n` | Textes français et anglais |
| `scripts/snapshot.mjs` | Copie de l'état du monde faite à chaque build |
| `scripts/earth.mjs` | Photo de la planète de la veille (NASA) et lumières des villes |
| `scripts/make-atlas.mjs` | Fabrique la carte, les villes et la table IP → pays (`npm run assets`) |
| `scripts/share-images.mjs` | Refait les images de partage de `public/og` (demande Playwright) |

## Limites à connaître

- Le pays d'une cyberattaque est celui de la machine, pas forcément celui de l'attaquant.
- La liste d'incendies de la NASA couvre surtout l'Amérique du Nord.
- CelesTrak et Open-Meteo sont gratuits pour un usage non commercial ou modéré : vérifiez leurs conditions avant de monétiser.
- Un direct YouTube peut s'arrêter ou interdire l'intégration : le lecteur passe alors au suivant. Vérifiez la liste de temps en temps.
- Les clips de Londres ont quelques minutes, les photos de Finlande une dizaine : chaque image porte sa mention.
- adsb.lol (avions) est bénévole, sous licence ODbL, et couvre mal les océans.
- Ce n'est pas un service d'alerte officiel.
