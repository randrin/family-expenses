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

## Suite — décider pendant le mois

Le classeur est remplacé. Ces étapes aident le foyer à décider pendant que l'année est ouverte. Elles se font dans l'ordre, après l'étape 9.

| Étape | Ce que le foyer obtient |
|-------|-------------------------|
| Reste à vivre | Entrées du mois, moins les charges fixes, moins le flexible et l'extra déjà pointés |
| Écarts sur la grille | Une cellule qui s'éloigne du même mois l'an dernier |
| Projection | Fin d'année estimée : réel, récurrences restantes, moyenne du reste |
| Objectifs | Jauge d'épargne ou d'investissement à atteindre sur l'année |
| Clôture du mois | Un mois figé, rouvert seulement par une action du propriétaire |
| Coût d'un enfant | Total d'année des catégories rattachées à un profil enfant |
| Cycle de tontine | Tour en cours, mises reçues, mises manquantes, bénéficiaire |
| Saisie au téléphone | Montant, catégorie, affectataire, aujourd'hui |

## Suite — avec l'IA

Le modèle rédige ou prépare un brouillon. Les centimes, les parts et les statuts viennent des calculs du foyer. Le client envoie la phrase, la photo ou la question à l'API, et la clé du modèle reste dans l'environnement du serveur. Aucune écriture n'est créée sans confirmation. Ces étapes se font dans l'ordre, après l'étape 17.

| Étape | Ce que le foyer obtient |
|-------|-------------------------|
| Lecture du mois | Un paragraphe sur les chiffres déjà calculés |
| Saisie en une phrase | Un brouillon de mouvement à confirmer |
| Photo de ticket | Montant, date et catégorie proposés depuis la photo |
| Question au foyer | Une réponse chiffrée à partir des lectures de l'API |
| Plafond ou objectif suggéré | Un montant proposé, créé seulement si le propriétaire valide |
| Brief avant clôture | La liste de ce qui reste ouvert, puis la clôture par le propriétaire |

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

### 10. Reste à vivre du mois

Calcul sur les mouvements `posted` du mois. Pas de nouvelle table. Épargne, tontine et investissement ne réduisent pas ce chiffre : ils restent à part, comme dans les indicateurs d'année.

- [ ] 10.1 Entrées du mois, moins les charges fixes du mois, moins les charges flexibles et extra déjà pointées. Résultat en centimes, négatif si les sorties retenues dépassent les entrées.
- [ ] 10.2 Mois sans entrée : le reste est l'opposé des sorties retenues. Les mouvements `void` sont exclus.
- [ ] 10.3 Sur Foyer, pour le mois retenu : le reste, puis les trois composantes (entrées, fixes, variable déjà pointé).
- [ ] 10.4 Année en cours : le mois est le mois local, fixé après le premier rendu. Année passée : décembre de cette année.

### 11. Écarts sur la grille

La comparaison lit le pointage déjà chargé et le même filtre catégorie / affectataire. Elle ne modifie aucun mouvement.

- [ ] 11.1 Chaque cellule est comparée au même mois de l'année précédente, même catégorie, même affectataire, mouvements `posted`.
- [ ] 11.2 Sans année précédente, la référence est la moyenne des autres mois de la ligne (total des autres mois / nombre de ces mois). Une cellule à zéro reste comparable.
- [ ] 11.3 Marquer la cellule quand l'écart absolu dépasse 20 % de la référence et 5 000 centimes. En dessous de l'un des deux seuils, pas de marque.
- [ ] 11.4 Au survol : montant de référence et écart. Réinitialiser les filtres ne change que la catégorie et l'affectataire.

### 12. Projection de fin d'année

Année passée : aucun prévu, le réel est l'année entière. Les plafonds restent calculés sur les seuls mouvements `posted`.

- [ ] 12.1 Réel = mouvements `posted` de janvier jusqu'au mois retenu à l'étape 10, inclus.
- [ ] 12.2 Mois restants : chaque récurrence active dont le mois n'a pas encore de mouvement `posted`, plus la moyenne mensuelle des catégories de l'année qui ne sont pas couvertes par une récurrence.
- [ ] 12.3 La courbe de Foyer trace le réel en trait plein et le prévu en pointillé jusqu'à décembre.
- [ ] 12.4 Un total « fin d'année estimée » : entrées, sorties, solde. Le libellé dit que les mois restants sont une estimation.

### 13. Objectifs d'épargne et d'investissement

Un objectif est un montant à atteindre, pas un plafond. Dépasser 100 % laisse la jauge au-dessus de 100 %, sans alerte de dépassement.

- [ ] 13.1 Objectif : foyer, catégorie de groupe épargne ou investissement, année, `amountMinor` > 0. Unique par foyer, catégorie et année.
- [ ] 13.2 Progression : somme `posted` de l'année sur cette catégorie, part atteinte, reste à placer. L'affectataire n'entre pas dans le calcul.
- [ ] 13.3 `GET /goals?year` pour tout membre. `POST`, `PATCH`, `DELETE` pour le propriétaire. Catégorie d'un autre groupe : « Goal is only for savings or investment ». Doublon : « Goal already exists ».
- [ ] 13.4 Écran Objectifs, route `/family/goals` : formulaire propriétaire, liste avec jauge, atteint / objectif, modification et suppression.

### 14. Clôture du mois

La clôture fige les écritures d'un mois. Elle ne supprime rien. L'annulation suit la règle actuelle seulement tant que le mois est ouvert.

- [ ] 14.1 Le propriétaire clôture un mois de l'année affichée. La clôture garde l'auteur et l'instant. Un mois déjà clos répond « Month is already closed ».
- [ ] 14.2 Mois clos : refus de la création, de la génération de récurrence, de l'import et du report qui tomberaient dans ce mois. Message « Month is closed ».
- [ ] 14.3 L'annulation dans un mois clos est refusée avec le même message. Rouvrir est une action explicite du propriétaire.
- [ ] 14.4 Pointage marque les mois clos de l'année et propose Clôturer ou Rouvrir au propriétaire.

### 15. Coût d'un enfant

L'enfant reste un profil sans connexion. Le rattachement porte sur la catégorie, pas sur l'affectataire du mouvement.

- [ ] 15.1 Une catégorie de sortie peut pointer vers un enfant actif du foyer. Au plus un enfant par catégorie. Une catégorie d'entrée ne se rattache pas.
- [ ] 15.2 Le propriétaire pose ou retire le rattachement en modifiant la catégorie. Enfant inconnu ou sans rôle enfant : « Child is invalid ».
- [ ] 15.3 Sur les membres, chaque enfant affiche le total `posted` de l'année de ses catégories, puis le détail par catégorie.
- [ ] 15.4 Retirer l'enfant du foyer retire le rattachement. Les catégories et les mouvements restent.

### 16. Cycle de tontine

La mise reste un mouvement de pointage sur une catégorie de groupe tontine. Le cycle ne crée pas d'entrée pour le bénéficiaire.

- [ ] 16.1 Cycle : nom, mise en centimes > 0, catégorie tontine du foyer, participants membres actifs, ordre de réception, mois de départ. Propriétaire seulement.
- [ ] 16.2 Le tour dure un mois. Le bénéficiaire est le prochain dans l'ordre. Chaque participant doit une mise par tour, y compris le bénéficiaire.
- [ ] 16.3 Une dépense `posted` du mois, sur la catégorie du cycle, dont l'affectataire est un participant, compte pour sa mise. Le pot commun ne compte pas comme participant.
- [ ] 16.4 Écran Tontine : tour en cours, bénéficiaire, mises reçues, mises manquantes. Tout membre lit. Le propriétaire crée le cycle, règle l'ordre et retire un participant des tours futurs. Les tours passés restent.

### 17. Saisie au téléphone

Même `POST /expenses` que le pointage. La date est le jour local, déjà contraint par « pas dans le futur ».

- [ ] 17.1 Route `/family/capture` : montant, catégorie, affectataire. Enregistrement, puis formulaire vidé.
- [ ] 17.2 Un mois clos renvoie « Month is closed ». Le reste à vivre du mois se met à jour après l'enregistrement.
- [ ] 17.3 Sous 640 px de large, la navigation ouvre cette saisie. Pointage garde la grille des douze mois.

### 18. Lecture du mois

Le serveur assemble la fiche. Le modèle la met en phrases, dans la langue de l'interface. Chaque montant du paragraphe est un montant de la fiche.

- [ ] 18.1 Fiche du mois retenu : reste à vivre et ses trois composantes, plafonds proches ou dépassés, cellules marquées à l'étape 11, récurrences non générées, fin d'année estimée si l'année est ouverte.
- [ ] 18.2 `POST /assistant/month` pour tout membre. Le corps ne transporte pas de montants : l'année et le mois suffisent. La réponse est le paragraphe.
- [ ] 18.3 Foyer affiche le paragraphe sous les chiffres du mois. Le relancer redemande un paragraphe sur la même fiche.
- [ ] 18.4 Modèle indisponible : « Model is unavailable ». Les chiffres du mois restent affichés.

### 19. Saisie en une phrase

Le brouillon n'est pas un mouvement. La catégorie proposée est une catégorie du foyer, ou elle reste vide.

- [ ] 19.1 `POST /assistant/draft` avec la phrase. Réponse : `amountMinor`, catégorie du foyer, affectataire (membre actif ou pot commun), `spentOn`. Date absente de la phrase : le jour local. Date future : refus « Date is in the future ».
- [ ] 19.2 Deux catégories possibles, ou aucune : la catégorie reste vide. Le montant reconnu est conservé. Le brouillon ne crée pas de catégorie.
- [ ] 19.3 Le formulaire de saisie, y compris `/family/capture`, affiche le brouillon. Confirmer appelle `POST /expenses`. Mois clos : « Month is closed ».
- [ ] 19.4 Fermer le formulaire sans confirmer ne laisse aucune écriture.

### 20. Photo de ticket

La photo sert à proposer le brouillon. Elle n'est pas conservée après la réponse.

- [ ] 20.1 `POST /assistant/receipt` reçoit l'image dans le JSON, comme l'import. Réponse : le même brouillon que l'étape 19, avec la date lue sur le ticket si elle n'est pas future.
- [ ] 20.2 Ticket illisible : « Receipt is unreadable », formulaire vide, aucun mouvement.
- [ ] 20.3 Confirmer suit `POST /expenses`. Mois clos : « Month is closed ».

### 21. Question au foyer

La réponse s'appuie sur les lectures du foyer de la session. Une question sur un autre foyer ne reçoit aucun chiffre.

- [ ] 21.1 `POST /assistant/ask` avec la question. Le serveur interroge les lectures déjà prévues : pointage, plafonds, objectifs, coût des enfants, tontine. Le modèle reçoit ces résultats, pas les lignes d'un autre foyer.
- [ ] 21.2 Chaque montant de la réponse provient d'une de ces lectures. Un membre reçoit les mêmes lectures que sur les écrans de son rôle.
- [ ] 21.3 Aucune ligne ne correspond : la réponse le dit, sans montant estimé.
- [ ] 21.4 Modèle indisponible : « Model is unavailable ».

### 22. Plafond ou objectif suggéré

La suggestion est une médiane, pas une création. Le propriétaire la reprend dans le formulaire existant.

- [ ] 22.1 Catégorie de sortie : médiane des douze derniers mois `posted`, arrondie à l'euro le plus proche. Cette médiane est un plafond mensuel. Son produit par 12 est un plafond annuel.
- [ ] 22.2 Catégorie épargne ou investissement : le produit par 12 est un objectif d'année. Un autre groupe ne reçoit pas d'objectif.
- [ ] 22.3 L'écran montre la médiane, le nombre de mois retenus, et le montant proposé. Valider appelle `POST /limits` ou `POST /goals`.
- [ ] 22.4 Catégorie sans mouvement `posted` : pas de suggestion.

### 23. Brief avant clôture

Le brief prépare la décision. Clôturer reste l'action du propriétaire décrite à l'étape 14.

- [ ] 23.1 Avant la clôture, la fiche liste les récurrences non générées, les cellules marquées, les plafonds proches ou dépassés, et les mises de tontine manquantes du tour.
- [ ] 23.2 Le modèle rédige cette fiche en un court texte, dans la langue de l'interface. Le propriétaire clôture ensuite avec l'action déjà prévue.
- [ ] 23.3 Le brief ne clôture pas, ne rouvre pas et n'annule rien.

## Hors de cette version

Partage d'une dépense au centime près, conversion de devises. Le fichier est en euros et la devise du foyer est figée après la première écriture.
