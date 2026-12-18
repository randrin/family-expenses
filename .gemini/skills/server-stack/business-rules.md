# Règles métier — server family-expenses

L'API est la **source de vérité**. Le client reflète ces règles ; il ne les remplace pas.

## Acteurs

| Acteur | Peut | Ne peut pas |
|--------|------|-------------|
| Anonyme | S'inscrire, se connecter | Lire ou muter un foyer |
| Utilisateur sans foyer | Créer un foyer, rejoindre avec un code | Créer un mouvement ou une catégorie |
| Membre | Créer un mouvement, annuler **ceux qu'il a saisis**, lire le foyer | Modifier le foyer, gérer les catégories, retirer un membre |
| Propriétaire | Tout le membre, plus profil du foyer, catégories, retrait d'un autre membre | Lire ou modifier un autre foyer |

Un utilisateur a **au plus une** adhésion active.

## Authentification

- Email unique, format email. Mot de passe **≥ 8**, stocké hashé (bcrypt).
- `firstName`, `lastName`, `displayName` obligatoires. `displayName` unique. Téléphone optionnel.
- JWT signé (`JWT_SECRET`), payload `{ sub, email }`.
- Login invalide → `UnauthorizedException`, même message dans les deux cas.
- Email ou `displayName` déjà pris → `ConflictException`.
- Jamais renvoyer `password`.
- 401 si le token est absent, expiré ou invalide.

## Foyer et adhésion

1. **Nom** obligatoire après `trim()`, **≥ 5** caractères. **Pays** et **adresse** obligatoires.
2. **Code** : 5 chiffres, unique, généré par l'API (`crypto.randomInt`, bourré de zéros, nouvel essai si conflit). Jamais fourni par le client.
3. Le créateur devient propriétaire. L'adhésion est unique sur `userId` tant qu'elle est active (`leftAt` null).
4. Rejoindre exige un code exact et l'absence d'adhésion active. Sinon 409.
5. **Devise** ISO 4217, obligatoire à la création. `PATCH` refusé (409) dès qu'un mouvement `posted` existe.
6. Le propriétaire ne peut pas quitter s'il est le seul propriétaire (409).
7. Retrait d'un membre : le propriétaire pose `leftAt`. Le membre perd l'accès immédiatement. Ses mouvements restent.
8. Après création, jointure ou départ, la réponse inclut un nouvel `accessToken`.
9. La création du foyer, dans la **même transaction**, insère la catégorie **Salaire ou Revenus**, sens `in`, créée par le propriétaire. Aucune autre catégorie n'est créée.

## Pot commun

`general` est une valeur d'affectataire, pas une ligne `user`.

- Aucun email, aucun mot de passe, aucune adhésion.
- Un mouvement peut pointer vers un `userId` membre actif, ou vers `general` avec `assigneeUserId` null.
- Créer un utilisateur nommé General est interdit.

## Mouvements

```
posted → void
```

`void` est terminal. Pas de `DELETE`. Pas de `PATCH` du montant, de la date, de la catégorie ou de l'affectataire.

| Statut | Dans les totaux | Qui peut le poser |
|--------|-----------------|-------------------|
| `posted` | oui | un membre actif |
| `void` | non | l'auteur du mouvement, ou le propriétaire du même foyer |

1. `amountMinor` entier **> 0**. Colonne entière. Pas de float.
2. `currency` copiée depuis le foyer au moment de l'insert.
3. `spentOn` est une date `YYYY-MM-DD`, obligatoire, **≤ aujourd'hui (UTC)**. L'année et le mois du pointage sont ceux de cette date.
4. Le sens du mouvement est celui de la catégorie (`in` ou `out`). Le DTO ne porte pas un sens libre.
5. `categoryId` obligatoire et appartient au même foyer. Sinon 404.
6. Affectataire : `userId` d'un membre actif du foyer, ou `general`. Toute autre valeur → 400. `familyId` vient de l'adhésion, pas du body.
7. `note` optionnelle, ≤ 500 caractères.
8. `GET /expenses` ne renvoie que le foyer de l'adhésion active. Filtres optionnels : `year`, `month`, `categoryId`, `assignee`, `status`.
9. Les totaux, s'ils sont calculés par l'API, excluent `void`. Les entrées et les sorties ne s'additionnent pas ensemble.
10. Un plafond borne une catégorie de sortie, au mois ou à l'année. Pas de partage, pas de conversion de devise.

## Catégories

- Appartiennent au foyer. Unique `(familyId, name)`.
- `name`, `color` et sens `in | out` obligatoires.
- Sens `in` ou `out`. Pas de membre, pas de groupe. La réponse indique qui l'a créée, ainsi que les dates de création et de modification.
- Création, modification, suppression : propriétaire seulement. Un membre reçoit 403.
- Suppression refusée (409) si un mouvement référence encore la catégorie.
- Seule catégorie créée avec le foyer : **Salaire ou Revenus**, sens `in`. Pas de semence Alimentation, Logement, Transport, Santé, Éducation ou Autre.

## Isolation

- Toute lecture ou écriture métier exige une adhésion active. Sinon 403, avec un code stable `NO_FAMILY` sur la création d'un mouvement.
- Ressource d'un autre foyer → **404**, pas 403.
- Action réservée au propriétaire dans **son** foyer → 403.
- Interdit d'accepter `familyId`, `userId` ou `role` dans le DTO pour choisir le périmètre.

## Erreurs HTTP

| Cas | Code |
|-----|------|
| Token manquant ou invalide | 401 |
| DTO invalide, date future, montant non entier | 400 |
| Membre sur une action propriétaire | 403 |
| Autre foyer, ou id inconnu | 404 |
| Doublon, déjà dans un foyer, devise figée, seul propriétaire | 409 |
