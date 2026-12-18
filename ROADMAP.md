# Roadmap — family-expenses

Remplacer `Family_Expenses_Income_Euro.xlsx` par une application de suivi des entrées et des sorties d'un foyer.

Référence lue dans le classeur : feuilles `Parametres`, `2024`, `2025` et `2026`. Montants en euros. La feuille `2023` n'a pas de valeurs numériques en cache. Plusieurs totaux de `2026` valent `#REF!`.

| Année | Entrées | Sorties | Solde |
|-------|---------|---------|-------|
| 2024 | 63 557 € | 37 887 € | 25 669 € |
| 2025 | 51 552 € | 45 173 € | 6 378 € |
| 2026 | 44 054 € | 41 057 € | 2 996 € (année partielle, jusqu'en octobre) |

## Ce que le fichier fait

- Une feuille par année, colonnes January à December, total annuel et moyenne mensuelle.
- Chaque ligne est une catégorie affectée à **Daddy**, **Mommy** ou **General**.
- Groupes de `Parametres` : entrées, charges fixes, charges flexibles, charges extra, épargnes, tontines, investissements.
- Bilan : dépenses annuelles, part des dépenses, épargnes annuelles, utile, part restante.
- Deux graphiques par année, un par responsable, découpent les sorties par groupe.

**General** est un pot commun, pas une personne. Les enfants apparaissent aujourd'hui comme des catégories (école, activités), pas comme des comptes.

## Stack

- **client/** — Next.js 16, React 19, TypeScript strict, Tailwind v4, Shadcn/UI, Zustand, TanStack Query, Axios, Zod, NextAuth v5, Vitest, Playwright.
- **server/** — NestJS, TypeScript, PostgreSQL, TypeORM, JWT, class-validator + class-transformer. Port 3001.

L'API est la source de vérité. Les montants sont des centimes entiers. Une correction annule le mouvement (`posted` → `void`), elle ne l'efface pas.

## Base — remplacer la saisie

1. **Compte.** Le premier membre s'inscrit, crée le foyer et se connecte.
2. **Membres.** Il invite le conjoint, un enfant ou une autre personne. Tout le monde appartient au même foyer. Un utilisateur n'a qu'une adhésion active.
3. **Catégorie initiale.** La création du foyer crée uniquement **Salaire ou Revenus**. Les autres catégories se créent à la main.
4. **Pointage.** Chaque mouvement a un sens (entrée ou sortie), une année, un mois, une catégorie, un montant et un affectataire (membre ou General).
5. **Lecture.** Vue année sur douze mois, filtre par catégorie et par membre.

## Base — indicateurs

Ces écrans remplacent le sommaire du classeur, sans formules `#REF!`.

- Entrées de l'année, sorties de l'année, solde.
- Moyenne mensuelle (total / 12, mois à zéro inclus).
- Part des dépenses et part restante.
- Courbe mensuelle entrées / sorties.
- Répartition des sorties par groupe de catégories.

## Avancé — au-delà du remplacement

| Fonction | Référence Excel |
|----------|-----------------|
| Groupes : dépense, épargne, tontine, investissement | Sept colonnes de `Parametres` |
| Graphiques par membre et pot commun | Deux camemberts par année |
| Opérations récurrentes (loyer, assurances) | Montants répétés chaque mois |
| Import 2024, 2025 et 2026 | Feuilles annuelles |
| Report du déficit de l'année précédente | Catégorie `Deficit Annee Precedent` |
| Export Excel | Ressortir une grille annuelle |
| Profil enfant sans login, ou accès limité | Les enfants ne sont pas des comptes dans le fichier |

## Sous-tâches

Les étapes se font dans l'ordre. Une étape suivante peut démarrer quand les cases de la précédente sont cochées.

### 0. Aligner les skills

Les skills client et serveur décrivent le mouvement, le pot commun, les groupes et la catégorie initiale.

- [x] 0.1 Décrire un mouvement : sens entrée ou sortie, année, mois, catégorie, centimes, affectataire (membre ou General).
- [x] 0.2 Décrire le pot commun General, distinct d'un compte.
- [x] 0.3 Décrire les groupes : dépense, épargne, tontine, investissement.
- [x] 0.4 Poser la catégorie automatique **Salaire ou Revenus** à la création du foyer.
- [x] 0.5 Recopier le même texte dans `.cursor`, `.agents`, `.claude` et `.gemini`.

### 1. Socle technique

- [x] 1.1 PostgreSQL, `DATABASE_URL`, TypeORM, `synchronize: false`.
- [x] 1.2 `ValidationPipe` global : whitelist, forbidNonWhitelisted, transform.
- [x] 1.3 JWT, guard, `@CurrentUser()`, bcrypt. Routes publiques : register et login.
- [x] 1.4 Déplacer le client vers `src/app/`. Alias `@/*` vers `./src/*`.
- [x] 1.5 shadcn, Zustand, TanStack Query, Axios, Zod, NextAuth v5 branché sur l'API.
- [x] 1.6 Client sur le port 3000, API sur le port 3001. CORS limité au client.

### 2. Compte et foyer

- [x] 2.1 `POST /auth/register` — prénom, nom, displayName unique, email unique, mot de passe ≥ 8.
- [x] 2.2 `POST /auth/login` et `GET /auth/me`. Mauvais identifiants : un seul message. Jamais renvoyer le mot de passe.
- [x] 2.3 `POST /auth/refresh` — resign le JWT après création, jointure ou départ.
- [x] 2.4 `POST /families` — nom ≥ 5, pays, adresse, devise ISO 4217. Le créateur devient propriétaire.
- [x] 2.5 Code foyer à 5 chiffres, `crypto.randomInt`, unique. Jamais fourni par le client.
- [x] 2.6 Créer la catégorie **Salaire ou Revenus** dans la même transaction que le foyer.
- [x] 2.7 `POST /families/join` avec le code. Refuser si l'utilisateur a déjà une adhésion active.
- [x] 2.8 `GET /families/current` et `PATCH /families/current` (propriétaire). Devise figée dès la première écriture `posted`.
- [x] 2.9 Écrans inscription, connexion, création du foyer, rejoindre avec le code.
- [x] 2.10 Session NextAuth. Sans foyer : uniquement création ou jointure.

### 3. Membres

- [x] 3.1 `GET /families/current/members` — adhésions actives et rôle.
- [x] 3.2 Invitation : l'administrateur saisit nom, prénom, email et téléphone facultatif. La personne rejoint le foyer en validant l'invitation.
- [x] 3.3 `DELETE /families/current/members/:userId` — propriétaire seulement. Pose `leftAt`. Les mouvements restent.
- [x] 3.4 Départ du foyer. Le seul propriétaire ne peut pas partir (409).
- [x] 3.5 Écran membres : liste, code à partager, retrait.
- [x] 3.6 Pot commun **General** disponible comme affectataire, sans compte utilisateur.

### 4. Catégories

- [x] 4.1 Entité catégorie : foyer, nom unique dans le foyer, couleur, sens entrée ou sortie.
- [x] 4.2 `GET /categories` pour tout membre.
- [x] 4.3 `POST`, `PATCH`, `DELETE /categories/:id` réservés au propriétaire.
- [x] 4.4 Suppression refusée (409) si un mouvement référence encore la catégorie.
- [x] 4.5 Écran catégories : liste, création, modification. **Salaire ou Revenus** visible dès l'arrivée dans le foyer.

### 5. Mouvements

- [x] 5.1 Entité : `amountMinor` entier > 0, devise copiée du foyer, `spentOn` en `YYYY-MM-DD` ≤ aujourd'hui (UTC), catégorie du même foyer, affectataire, statut `posted` ou `void`.
- [x] 5.2 `POST /expenses` — le sens vient de la catégorie. `familyId` et l'auteur viennent de la session, pas du body.
- [x] 5.3 `GET /expenses` filtré par année, mois, catégorie, affectataire, statut. Un autre foyer répond 404.
- [x] 5.4 `POST /expenses/:id/void` — auteur ou propriétaire. `void` est terminal. Pas de DELETE, pas de modification du montant.
- [x] 5.5 Formulaire : euros saisis, conversion en centimes, Zod, toast. Erreurs de champ à côté du champ.
- [x] 5.6 Liste des mouvements du mois, avec annulation.

### 6. Vue année et indicateurs

- [x] 6.1 Grille janvier–décembre : une ligne par catégorie, colonnes des mois, total annuel, moyenne mensuelle (total / 12).
- [x] 6.2 Filtres année, catégorie et affectataire. Le filtre change la clé de query.
- [x] 6.3 KPI : entrées, sorties, solde, moyenne mensuelle, part des dépenses, part restante. Les mouvements `void` sont exclus.
- [x] 6.4 Courbe mensuelle entrées et sorties.
- [x] 6.5 Répartition des sorties par groupe, une fois les groupes de l'étape 7 disponibles. Avant ça, répartition par catégorie.
- [x] 6.6 Mois vide affiché à zéro. Pas d'état « aucune donnée » pendant le chargement.

### 7. Groupes, récurrence, graphiques par membre

- [x] 7.1 Groupe sur la catégorie : charge fixe, charge flexible, charge extra, épargne, tontine, investissement, entrée.
- [x] 7.2 Les KPI séparent les dépenses de consommation de l'épargne, de la tontine et de l'investissement.
- [x] 7.3 Graphique des sorties par membre et pour le pot commun.
- [x] 7.4 Opération récurrente : catégorie, montant, affectataire, jour, du mois A au mois B.
- [x] 7.5 Génération des mouvements `posted` du mois, sans doublon si le mois existe déjà.

### 8. Import, report, export, enfants

- [x] 8.1 Import des feuilles 2024, 2025 et 2026 : catégorie, affectataire, mois, montant. Ignorer les cellules `#REF!`.
- [x] 8.2 Créer les catégories manquantes du classeur dans le foyer pendant l'import.
- [x] 8.3 Mapper Daddy, Mommy et General vers des membres ou le pot commun.
- [x] 8.4 Report du solde négatif de l'année précédente sur une catégorie de déficit.
- [x] 8.5 Export d'une année : grille 12 mois, totaux, moyenne.
- [x] 8.6 Profil enfant : soit sans login, soit compte à accès limité. Il n'est pas seulement une catégorie.

### 9. Plafonds de sortie

- [x] 9.1 Plafond sur une catégorie de sortie, pour le mois ou pour l'année. Montant en centimes. Seuil d'alerte, 80 % par défaut.
- [x] 9.2 Progression : somme des mouvements `posted` de la période, part utilisée, reste ou dépassement.
- [x] 9.3 Alerte visible dans le foyer à l'approche du plafond, puis au dépassement. Un toast signale le passage du seuil.

## Hors de cette version

Partage d'une dépense au centime près, conversion de devises. Le fichier est en euros et la devise du foyer est figée après la première écriture.
