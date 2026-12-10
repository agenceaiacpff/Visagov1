# VISASGOV1

Site en français pour une agence indépendante de mobilité. L’accueil oriente vers les visas, l’assurance voyage, les cours de langues, les préparations aux examens, la billetterie et l’hébergement. Tous les formulaires commerciaux enregistrent les demandes dans la base Netlify, sans accepter de paiement ni de justificatif sur le site.

## Développement local

Le projet utilise React, TypeScript, TanStack Start et Vite. Netlify héberge le site et optimise l’image d’accueil avec son CDN. Utilisez la version de Node indiquée dans `.nvmrc`, avec pnpm et la CLI Netlify installés :

```sh
pnpm install
netlify dev --port 8889
```

La CLI sert le site sur le port 8889 et émule le CDN d’images utilisé par le catalogue de visas. Utilisez `pnpm test` pour vérifier le catalogue et les formulaires. Les offres et tarifs visa sont centralisés dans `src/data/services.ts`.

## Tableau de bord VISASGOV1

- La base Netlify applique les migrations de `netlify/database/migrations` au déploiement. Les parcours et tarifs de l’académie sont dans `src/data/language-courses.ts`.
- Dans `/langues/administration`, connectez le compte de l’agence. Pour un nouveau compte, confirmez l’adresse de l’agence via le lien Netlify Identity. Un rôle Identity `language-admin` accorde aussi l’accès, tout comme une vérification antérieure de la boîte de l’agence.
- Le tableau de bord distingue les inscriptions aux cours des demandes de visas et de voyage. Chaque dossier conserve une référence communiquée au candidat, sa date de réception, son statut et l’historique des mises à jour. Les exports CSV contiennent des coordonnées : stockez-les dans un espace réservé à l’agence.
- La base confirme l’enregistrement avant toute transmission. Les e-mails passent par le relais SMTP de l’agence (`LANGUAGE_SMTP_URL` et `LANGUAGE_SMTP_FROM`) ; si l’envoi échoue, le candidat peut ouvrir sa messagerie ou copier son récapitulatif. Une acceptation SMTP ne garantit pas le classement en boîte de réception. WhatsApp ouvre un message prérempli que le candidat doit envoyer lui-même.
- Dans « Comptes étudiants individuels », le propriétaire connecté avec `visasgov1@gmail.com` crée un identifiant unique, un mot de passe initial (12 caractères minimum), un parcours et une expiration facultative. Les autres administrateurs ne peuvent pas créer ces comptes. Les mots de passe sont hachés, les sessions sont vérifiées côté serveur, la progression est individuelle. Les anciens accès partagés sont désactivés par la nouvelle migration ; les anciens comptes individuels d’examen restent compatibles. Voir `GUIDE_COMPTES_ETUDIANTS.md`.
- Dans l’atelier, importez le pilote anglais A1 ou générez des modules par parcours. Les créations automatiques restent en brouillon après leur génération. Relisez les cours et le corrigé avant publication. Pour protéger un document, un audio ou une vidéo, téléversez-le dans l’atelier (4 Mio par fichier maximum), en utilisant le même domaine que les apprenants. Les anciennes URL externes ne sont plus affichées dans l’espace apprenant ; retirez aussi tout original public chez son hébergeur. Le site ne propose pas de téléchargement, mais ne peut pas empêcher une personne autorisée de copier un contenu affiché par son appareil.
