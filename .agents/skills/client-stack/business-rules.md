# Règles métier — client family-expenses

Le client applique ces règles **avant** l'appel API. L'API reste la source de vérité (isolation par famille, validation serveur).

## Acteurs

| Acteur | Peut | Ne peut pas |
|--------|------|-------------|
| Visiteur | Voir `/`, s'inscrire, se connecter | Voir un foyer ou des mouvements |
| Utilisateur sans foyer | Créer un foyer ou le rejoindre avec un code | Saisir un mouvement |
| Membre | Créer un mouvement, annuler ceux qu'il a saisis, lire le foyer | Modifier le foyer, gérer les catégories, retirer un membre |
| Propriétaire | Tout le membre, plus profil du foyer, catégories, retrait d'un membre | Voir ou modifier un autre foyer |
| Client | Valider, afficher, muter via API | Calculer un code foyer, convertir une devise, effacer un mouvement, créer un compte General |

Un utilisateur appartient à **un seul** foyer.

## Authentification

- Email valide et unique. Mot de passe **≥ 8** caractères.
- `firstName`, `lastName` obligatoires. `displayName` unique, obligatoire.
- Téléphone optionnel.
- Session NextAuth v5 obligatoire hors `/` et `/auth/*`.
- `userId`, `familyId` et `role` viennent de la session. Jamais d'un champ libre.
- Déconnexion : `signOut` + `queryClient.clear()`.

## Foyer

1. **Nom** obligatoire après `trim()`, **≥ 5** caractères. Le client envoie le nom tel que saisi ; la casse d'affichage suit la réponse API.
2. **Pays** et **adresse** obligatoires à la création.
3. **Code** : 5 chiffres, **créé par l'API**. Le client l'affiche et le saisit pour rejoindre un foyer. Il ne le génère pas.
4. **Devise** : code ISO 4217 choisi à la création. Plus modifiable dès qu'un mouvement `posted` existe.
5. Rejoindre = code exact à 5 chiffres + session. Un utilisateur qui a déjà un `familyId` ne peut pas rejoindre un second foyer.
6. Le propriétaire ne peut pas quitter le foyer s'il est le seul propriétaire.
7. Un membre retiré perd l'accès tout de suite. Ses mouvements restent dans le foyer.

## Pot commun

**General** est un affectataire du foyer, pas une personne.

- Pas d'inscription, pas d'email, pas de rôle, pas d'adhésion.
- On peut lui affecter une entrée ou une sortie, comme à Daddy ou Mommy dans le classeur.
- Il n'apparaît pas dans la liste des comptes qui se connectent.

## Mouvements

### Cycle de vie

```
posted → void
```

`void` est terminal. Pas de suppression physique. Pas de réouverture.

| Statut | Dans les totaux | Qui peut le poser |
|--------|-----------------|-------------------|
| `posted` | oui | un membre, pour le foyer |
| `void` | non | l'auteur du mouvement, ou le propriétaire |

### Invariants

1. **Montant** = entier de centimes `amountMinor` **> 0**. L'UI formate avec `Intl.NumberFormat` et la devise du foyer. Jamais de `number` en euros additionné dans un composant.
2. **Date** `spentOn` = jour calendaire `YYYY-MM-DD`, obligatoire, **pas dans le futur**. L'année et le mois du pointage sont ceux de cette date.
3. **Sens** = celui de la catégorie (`in` ou `out`). Le formulaire ne le contredit pas.
4. **Catégorie** obligatoire, et elle appartient au foyer courant.
5. **Affectataire** = membre actif du foyer, ou `general`. Défaut : le membre de la session. `familyId` ne vient pas du formulaire.
6. **Note** optionnelle, ≤ 500 caractères.
7. Un mouvement `void` reste visible dans une vue « annulées », hors KPI et hors graphiques.
8. Le client n'affiche que les mouvements renvoyés par l'API. Pas de filtre `familyId` local pour « sécuriser » l'écran.
9. Un plafond borne une catégorie de sortie, au mois ou à l'année. Pas de partage au centime près, pas de conversion de devise.

### Forme cible

```ts
type MovementStatus = "posted" | "void";
type Assignee = { kind: "member"; userId: string } | { kind: "general" };

interface Movement {
  id: string;
  amountMinor: number;
  currency: string;
  spentOn: string;
  categoryId: string;
  assignee: Assignee;
  note?: string;
  status: MovementStatus;
  voidedAt?: string;
}
```

## Catégories

- Appartiennent au **foyer**. Nom unique dans le foyer.
- `name` et `color` obligatoires. Le sens est `in` ou `out`.
- Une catégorie porte un sens entrée ou sortie. Elle n'a ni membre, ni groupe.
- Gestion réservée au propriétaire. Un membre choisit une catégorie existante.
- La création du foyer ajoute **uniquement** **Salaire ou Revenus**, sens `in`. Pas de liste Alimentation, Logement, Transport, Santé, Éducation, Autre.
- Supprimer une catégorie qui a des mouvements est refusé par l'API. L'UI affiche l'erreur, elle ne réassigne pas en silence.

## Dashboard

- Période par défaut : mois calendaire en cours. Le changement de période change le `queryKey`.
- Filtres Zustand : période, catégorie, membre, recherche dans la note.
- KPI et graphiques = mouvements `posted` de la période uniquement. Les entrées et les sorties restent séparées.
- Création / annulation : Sheet shadcn, Zod, puis mutation Query.
- Feedback : toast sonner. Pas d'`alert()`.

## Formulaires

| Formulaire | Règles Zod |
|------------|------------|
| Sign in | email + password non vides |
| Sign up | prénom, nom, displayName, email, password ≥ 8, confirmation identique |
| Créer un foyer | nom ≥ 5, pays, adresse, devise ISO 4217 |
| Rejoindre | code `/^\d{5}$/` |
| Mouvement | centimes > 0, date ≤ aujourd'hui, catégorie, affectataire membre ou `general`, note ≤ 500 |
| Catégorie | nom non vide, couleur — propriétaire seulement |

## Erreurs UX

- 401 → `signOut` + redirect `/auth/signin`.
- 403 / 404 → toast, la page reste debout.
- Erreur réseau Query → état `isError` visible, pas un spinner infini.
- Erreurs Zod à côté du champ. Toasts réservés à l'API.
