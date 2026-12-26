# Inventaire technique Mobile HRM (Android - Employe et Admin RH)

Ce document recense ce qui est reutilisable depuis `hrm-frontend`, ce qui doit etre reecrit ou adapte pour React Native / Expo (Android uniquement), les justifications architecturales appuyees sur la documentation officielle et le code du depot, ainsi que la cartographie exacte des endpoints du perimetre.

Constat prealable sur l'arborescence partagee : dans l'etat actuel du depot, `apps/` et `packages/` n'existent pas ; l'alias `@ksm/shared/*` pointe vers `hrm-frontend/src/shared/*` (via `hrm-frontend/tsconfig.json`). Le dossier `mobile/` ne doit pas creer de dependance workspace vers `hrm-frontend` ; le code de domaine retenu sera porte proprement dans `mobile/src/shared/`.

---

## (a) Elements reutilisables tels quels (ou portage TypeScript pur)

Ces modules de `hrm-frontend/src/shared/` ne contiennent ni `server-only`, ni API DOM/navigateur (`window`, `navigator`, `document`, `IndexedDB`), ni dependances Next.js (`next/*`, `next-intl`, `iron-session`, `ioredis`), ni `lucide-react` :

1. **Logique de roles, espaces et permissions (`hrm-frontend/src/shared/lib/roles.ts` et tests associes)**
   - Contenu reutilisable : type `RoleSlug`, constantes `ROLE_CODE_TO_SLUG`, `MANAGEMENT_FUNCTION_CODES`, `SINGLE_HOLDER_FUNCTION_CODES`, `MIGRATED_ROLES`, fonctions `normalizeRoleCode`, `isEmployeeAccount`, `canSelfServicePassword`, `roleSlug`, `inferRoleSlugFromPermissions`, `entitledSlugs`, `defaultSlug`, `activeSlugFromPath`, `hasPayrollWorkspaceAccess`, `roleHomePath`.
   - Adaptation mineure requise : en mobile, `roleHomePath` / le routage d'atterrissage ciblera les groupes `expo-router` (ex. `/(employee)` et `/(hr-admin)`), et non des URL web `/employee/dashboard` ou `/hr-admin/dashboard`. Les espaces hors perimetre (`admin`, `manager`, `hr-director`, `payroll-manager`, `doctor`, `controller`) restent representables dans la table pour preparer l'extensibilite sans refonte.

2. **Types TypeScript et contrats DTO (`hrm-frontend/src/shared/lib/types/` et types de `src/shared/server/ksm/modules/*.ts`)**
   - `hrm-frontend/src/shared/lib/types/auth.ts` (`AppSession`, utilisateur, workspace, contextes) : reutilisable comme base de typage cote client en retirant les champs purement serveur si le BFF gere le jeton KSM (selon le choix valide dans `DECISION-AUTH.md`).
   - `hrm-frontend/src/shared/lib/types/api.ts` et `src/shared/lib/types/ksm-openapi.ts` : contrats de reponse et enveloppe `{ ok, data, status, errorCode, message }`.
   - Types purement TypeScript exportes par les modules `src/shared/server/ksm/modules/{employees,leaves,loans,expenses,timesheets,missions,trainings,reviews,skills,medical,payroll,recruitment,employee-profile,organization}.ts` (ex. `LeaveBalanceResponse`, `ContractResponse`, `EmployeeResponse`, `TimesheetResponse`, `MissionOrderResponse`, `MyPayslipSummaryResponse`, `PayslipLineResponse`) : extractibles sans importer `callKsm` ni `server-only`.

3. **Schemas de validation Zod et helpers de dates (`hrm-frontend/src/shared/lib/validation/`)**
   - `validation/auth.ts` et `validation/date-helpers.ts` : TypeScript pur + `zod` (note : `hrm-frontend` utilise `zod` ^4.4.3 ; registre npm verifie `zod` 4.6.7). Reutilisables directement avec `react-hook-form` + `@hookform/resolvers`.

4. **Regles metier, statuts, formatage et tables locales**
   - Statuts et tonalites metier : `leave-status.ts`, `employee-status.ts`, `expense-status.ts`, `mission-status.ts`, `timesheet-status.ts`, `training-status.ts`, `medical-status.ts`, `contract-alerts.ts` (et `payroll-status.ts` utile uniquement pour `formatPeriodFr` dans les bulletins).
   - Agregation competences : `skill-aggregates.ts` (pure TS).
   - Jours feries Cameroun : `holidays-cm.ts` (pure TS).
   - Formatage dates/devises XAF : `format.ts` (a verifier sous Hermes sur Android selon la disponibilite `Intl` locale ; prevoir polyfill ou verification au Lot 1).
   - Mapping erreurs : `error-codes.ts` et `login-errors.ts` (pure TS).

5. **Fichiers de traduction FR/EN (`hrm-frontend/src/shared/i18n/messages/{fr,en}/*.json`)**
   - 31 namespaces identiques en `fr` et `en`.
   - Independants de Next.js au niveau JSON, utilisables cote mobile pour le perimetre retenu (`auth`, `common`, `contracts`, `dashboard`, `employees`, `errors`, `expenses`, `leaves`, `loans`, `medical`, `missions`, `payslips`, `profile`, `recruitment`, `reviews`, `shell`, `skills`, `timesheets`, `trainings`, `validation`), en excluant les pages web/marketing hors perimetre (`hrmLanding`, `paieLanding`, `marketing`, `marketingPaie`, `budget`, `declarations`, `kpi`, `manager`, `payroll`, `admin`, `design`).
   - Point technique critique verifie : ces JSON utilisent la syntaxe **ICU MessageFormat** avec accolades simples (ex. `{n}`, `{year}`, `{count, plural, =0 {...} =1 {...} other {...}}` dans `missions.json`, `trainings.json`, `validation.json`, `expenses.json`). Un moteur i18n standard comme `i18next` seul attend `{{var}}` et ne resout pas `{count, plural, ...}`. Il faut donc associer `i18next` (`^27.2.16`) + `react-i18next` (`^18.0.4`) + **`i18next-icu`** (`^2.7.1`) + **`intl-messageformat`** (`^12.2.2`, requis par la peerDependency `>=10.3.3 <13.0.0` de `i18next-icu`), et verifier `Intl.PluralRules` sous Hermes Android.

6. **Verification de permissions et navigation metier (constantes uniquement)**
   - Logique `use-can.ts` (`useCan`) : reutilisable dans son principe en la branchant sur le store/contexte de session mobile et la meme semantique que `permissions.ts`.
   - `sidebar.ts` (`EMPLOYEE_SECTIONS`, `HR_ADMIN_SECTIONS`, permissions associees par ecran) : reutilisable comme source d'inspiration pour la matrice routes/permissions, mais pas directement exploitable tel quel a cause des imports `lucide-react` et des chemins web Next.js.

---

## (b) Elements a reecrire pour React Native / Expo et justification des ecarts

Tout module contenant `server-only`, `next/*`, `iron-session`, `ioredis`, `idb-keyval`, `lucide-react`, `recharts`, `window`, `navigator` ou `document` doit etre reecrit ou remplace.

### Modules web non portables a reecrire

| Fichier web source | Cause d'incompatibilite mobile | Remplacement prevu cote `mobile/` |
|---|---|---|
| `shared/server/session.ts` | `server-only`, `iron-session` (cookies httpOnly), `ioredis` | Session client stockee sur mobile : jetons + cle de chiffrement dans `expo-secure-store`, metadonnées/cache chiffres en stockage local |
| `shared/server/auth-routes.ts`, `auth-flow.ts`, `login-completion.ts` | Cote serveur BFF (`readSession`, cookies, Redis) | Appels HTTP client mobile vers les endpoints d'authentification retenus (`DECISION-AUTH.md`), sans secret embarque |
| `shared/server/ksm/client.ts` | Injecte `X-Client-Id` et `X-Api-Key` (`serverEnv`) | Supprime cote mobile : un APK se decompile. En mode BFF, le BFF conserve ces en-tetes cote serveur |
| `shared/env.ts` | Variables serveur privees + `process.env` Next | Variables publiques Expo (`EXPO_PUBLIC_*`) uniquement pour URL BFF/config non sensible |
| `shared/lib/api-client.ts` | `fetch` relatif navigateur + gestion cookies + redirect `/login` | Client HTTP mobile (`fetch` avec base URL, en-tete `Authorization: Bearer` ou protocole valide, rafraichissement unique sur `401`, redaction logs) |
| `shared/lib/outbox.ts` + `hooks/use-offline-mutation.ts` | `idb-keyval` (IndexedDB web), `window.addEventListener("online")`, `navigator.onLine` | File persistante chiffree sur Android (cle AES dans `expo-secure-store`) + ecoute `@react-native-community/netinfo` + rejeu ordonne avec `Idempotency-Key` |
| `shared/lib/local-crypto.ts` | WebCrypto `crypto.subtle` / IndexedDB | Chiffrement local natif / `expo-crypto` + `react-native-mmkv` chiffre (cle dans `expo-secure-store`, build dev/prod) ou wrapper crypto dedie |
| `shared/lib/query-persistence.ts` | `idb-keyval` + persister Async web | `@tanstack/react-query-persist-client` (`5.108.9`) + persister stockage mobile chiffre (`MMKV` ou `AsyncStorage` chiffre) |
| `shared/lib/sidebar.ts` et `shared/components/**` | `lucide-react`, HTML/Tailwind CSS, `DataTable`, `recharts`, `URL.createObjectURL` | Composants natifs React Native (`View`, `Text`, `Pressable`, `FlashList`/`FlatList`), `@expo/vector-icons` ou `lucide-react-native` (version npm non verifiee hors ligne), visualisation/partage PDF via `expo-file-system` + `expo-sharing` |
| `shared/i18n/request.ts` et `routing.ts` | `next-intl` (routing URL `[locale]`, cookies serveur) | `expo-localization` (`58.0.5`) pour detection langue appareil (repli `fr`) + `i18next` (`27.2.16`) + `react-i18next` (`18.0.4`) + `i18next-icu` (`2.7.1`) |
| `shared/lib/utils.ts` (`cn`, `fileSrc`) | `clsx`/`tailwind-merge` web, URL relative `/api/files/...` | Helpers RN / NativeWind si retenu + resolution URL absolue ou telechargement authentifie vers cache local |

### Comparaison architecturale web vs mobile (alignement / ecarts justifies)

1. **Navigation et routes** :
   - Web : App Router Next.js `src/app/[locale]/(app)/{employee,hr-admin}/...` + layouts serveur.
   - Mobile (**ecart justifie**) : `expo-router` (`58.1.1`) avec navigation fichier par groupes `(auth)`, `(employee)`, `(hr-admin)` sans prefixe `[locale]` dans l'URL, et garde d'authentification/permissions cote client avant affichage des onglets/ecrans. Raison (doc officielle Expo Router) : sur mobile, la navigation repose sur des piles natives et onglets (`Stack`, `Tabs`), la locale vient du systeme (`expo-localization`) ou d'un choix utilisateur persiste, et l'historique natif exige une redirection declaratives/imperative compatible avec le montage du navigateur racine.
2. **Couche reseau et authentification** :
   - Web : appels relatifs `/api/*` authentifies par cookie httpOnly `iron-session`.
   - Mobile (**ecart justifie**) : URL de base configurable (`EXPO_PUBLIC_BFF_URL`), jeton d'acces en memoire/stockage securise systeme, envoi explicite en en-tete HTTP (sans cookie jar natif fragile) et verrou de rafraichissement concurrent unique. Raison (doc React Native Networking & OWASP MASVS / Expo SecureStore) : la gestion des cookies `Set-Cookie`/`SameSite` sur `fetch`/OkHttp Android est sujette aux pertes inter-redemarrages et ne protege pas contre le decalage de duree entre session web (3600s) et JWT KSM (15 min). De plus, `expo-secure-store` (`58.0.4`) limite chaque entree a **2048 octets** sur Android Keystore : seuls les jetons / cles cryptographiques doivent y resider, jamais la session complete contenant 55+ permissions.
3. **Gestion d'etat serveur et persistance hors ligne** :
   - Web (**alignement sur le principe, ecart sur l'adaptateur**) : TanStack Query v5 (`^5.100.14` web -> `5.108.9` mobile) + `zustand` (`^5.0.13` web -> `5.1.0` mobile) + persistance locale.
   - Adaptation mobile : remplacement d'`idb-keyval` par un stockage adapte a React Native (`react-native-mmkv` `4.3.2` avec chiffrement natif ou `@react-native-async-storage/async-storage` `3.2.1` + couche chiffree, cle maitresse dans `expo-secure-store`) et suivi reseau via `@react-native-community/netinfo` (`12.1.2`) plutot que `window`/`navigator.onLine` (doc Expo/RN sur le cycle de vie et `NetInfo`).
4. **Hors ligne et mutations** :
   - Alignement sur la semantique metier de `outbox.ts` : file ordonnee FIFO, cle `Idempotency-Key` generee a la creation de l'item, statut `pending` / `rejected`, rejet definitif sur `4xx` autre que `409`, maintien en `pending` sur `409` (`IDEMPOTENCY_IN_PROGRESS` cote backend `IdempotencyWebFilter.java`) et sur erreur reseau.
   - **Ecart volontaire de securite metier par rapport au web** : cote web, `leaves-queue.tsx`, `loans-queue.tsx`, `expenses-queue.tsx`, `missions-queue.tsx`, `new-review-form.tsx` et `new-training-form.tsx` utilisent `useOfflineMutation`, mais cote backend `IdempotencyWebFilter.java` rejoue uniquement la reponse 2xx capturee pendant 24h (`IdempotencyStore.TTL = 24h`, max 512 KB) sans empecher qu'une decision RH prise hors ligne s'appuie sur un solde ou un statut modifie entre-temps. Sur mobile (Lots 3 et 5), seul le cas demande de conge (et eventuellement mutations employe eligibles apres verification) est mis en file hors ligne ; les decisions Admin RH (`approve`, `reject`, `validate`, `reimburse`, `terminate`) et orchestrations multi-etapes (`POST /api/hrm/employees`) seront **bloquees hors ligne** avec message explicite.
5. **Formulaires et listes** :
   - Formulaires (**alignement + adaptation mobile**) : `zod` + `react-hook-form` (`7.94.0` + `@hookform/resolvers` `7.0.24`) avec gestion `KeyboardAvoidingView`, champs natifs et selecteurs dates mobiles.
   - Listes (**ecart justifie**) : remplacement des `DataTable` / tableaux HTML web par `FlatList` ou `@shopify/flash-list` (`2.3.3`) avec fiches empilees, pull-to-refresh et recherche/filtre mobile, et remplacement des graphiques `recharts` (DOM/SVG web) par des indicateurs synthese natifs accessibles (doc React Native `FlatList` / performance listes).
6. **Telechargement / visualisation PDF et pieces jointes** :
   - Web : `URL.createObjectURL(blob)` + `<a download>`.
   - Mobile (**ecart justifie**) : telechargement authentifie vers un repertoire cache prive (`expo-file-system` `58.0.18`) puis ouverture/partage via `expo-sharing` (`58.0.24`) ou intent Android.
7. **Biometrie et tests E2E** :
   - Biometrie : `expo-local-authentication` (`58.0.3`, optionnelle au retour au premier plan), necessitant un Development/Production Build (`expo-dev-client` `58.0.23`), car non completement disponible dans Expo Go (et `MMKV` natif impose egalement un dev build).
   - E2E : **Maestro** recommande par la documentation officielle Expo plutot que Detox pour les apps Expo modernes (a verifier sur l'environnement Android local au Lot 6).

### Implementation Lot 1 et ecarts concrets avec le web

Pour le Lot 1 (`mobile/src/`), les modules domaine et fondations suivants ont ete ecrits pour React Native / Expo avec ces ecarts assumes vis-a-vis de `hrm-frontend` :

1. **Routage par groupes Expo Router (`src/shared/lib/roles.ts`, `src/app/`)** :
   - Web : chemins prefixables par locale (`/[locale]/employee/...`, `/[locale]/hr-admin/...`) et helper `activeSlugFromPath`.
   - Mobile : `roleHomePath` et `resolveLandingSpace` ciblent les groupes `/(employee)` et `/(hr-admin)` sans segment de langue dans l'URL, car Expo Router gere des piles/onglets natifs et `expo-localization` detecte la locale appareil au demarrage. Les roles hors perimetre (`admin`, `payroll-manager`, etc.) restent representes dans `RoleSlug` / `entitledSlugs` et marques `supported: false` dans `resolveLandingSpace` afin de pouvoir ajouter un espace ulterieurement sans refonte.
2. **Constantes de permissions et contexte session (`src/shared/lib/permissions.ts`, `src/features/auth/session-context.tsx`)** :
   - Meme semantique de comparaison sans portee (`stripScopeSuffix` sur `#ORGANIZATION:...`), mais decouplee du `server-only` Next.js et centralisee dans `HRM_PERMISSIONS` + `useCan` / `useCanAll` / `useHasRole`.
3. **Unification des statuts (`src/shared/lib/status.ts`)** :
   - Web : 7 fichiers separes (`leave-status.ts`, `employee-status.ts`, `expense-status.ts`, `mission-status.ts`, `timesheet-status.ts`, `training-status.ts`, `medical-status.ts`) dupliquant `BadgeTone`.
   - Mobile : regroupement parametre dans `status.ts` via des tables de correspondance et `toneFromMap` (aucune logique metier perdue, maintenance allegee).
4. **Session & HTTP sans cookies (`src/shared/types/{auth,api}.ts`, `src/shared/api/client.ts`, `src/shared/lib/env.ts`)** :
   - Suppression de `csrfToken`, `NEXT_PUBLIC_APP_VARIANT` (`paie`), et de toute variable privee dans `env.ts`. Remplacement de `BffApiError` par `HttpError` et ajout de `redactSensitive` des le socle.
5. **i18n JSON et ICU (`src/shared/i18n/index.ts`, `messages/{fr,en}/`)** :
   - Reprise telle quelle des 20 fichiers JSON purement applicatifs depuis `hrm-frontend/src/shared/i18n/messages/{fr,en}/` (avec `i18next` + `i18next-icu` + `intl-messageformat`), plus un namespace `mobile.json` distinct pour les chaines specifiques au shell mobile afin de faciliter les futures synchronisations depuis le web.
   - `expo-localization` (`getLocales()`) selectionne `en` si le systeme commence par `en`, sinon `fr` par defaut.
6. **Navigation initiale Employee / HR Admin (`src/features/{employee,admin}/navigation.ts`)** :
   - `EMPLOYEE_NAV_ITEMS` : exclut l'annuaire employe (ecart E8) et laisse de cote pointage et notifications ; marque medical et onboarding en lecture seule (`readOnly: true`).
   - `HR_ADMIN_MODULES` : suit strictement l'ordre 1 a 8 et marque le module employes `excludesCreateFlow: true` (creation UC-01 exclue pour l'instant).

---

## (c) Endpoints exacts du perimetre

### Constat verifie : absence d'ecran ni d'endpoint de "pointage" (arrivee / depart)

Verification effectuee sur le depot backend `/home/mayega/Documents/KSM_Kernel_Layer` (branche `feature/hrm-payroll`, module `RT-comops-hrm-core`) et sur `hrm-frontend` :
- **Aucun endpoint de pointage (entree/sortie, badgeuse, horodatage journalier)** n'existe cote backend ni cote BFF web.
- Seules les feuilles de temps periodiques existent via `TimesheetController` (`/api/v1/hrm/timesheets`).
- Piege repere dans `hrm-frontend/src/app/api/hrm/dashboard/me/route.ts` : l'agregation du tableau de bord employe genere le libelle texte `"Pointage ${ts.periode}"` pour une feuille de temps au statut `DRAFT`, mais le lien pointe vers `/timesheets/${ts.id}`. Aucun ecran de pointage entree/sortie ne sera donc invente sur mobile.

### 1. Authentification, session, organisation et fichiers

| Fonctionnalite / Ecran | Methode & chemin BFF web | Methode & chemin Backend KSM | Controle / Permission | Source web / backend |
|---|---|---|---|---|
| Login etape 1-2 (identification & contextes) | `POST /api/auth/login` | `POST /api/auth/identify`, `POST /api/auth/discover-contexts` | Public (BFF) ; `X-Client-Id`+`X-Api-Key` (KSM) | `app/api/auth/login/route.ts`, `auth-routes.ts`, `modules/auth.ts` |
| Selection contexte / organisation | `POST /api/auth/select-context` | `POST /api/auth/select-context` | Public + jeton de selection | `app/api/auth/select-context/route.ts`, `modules/auth.ts` |
| Confirmation second facteur (MFA) | `POST /api/auth/login/mfa` | `POST /api/auth/login/mfa/confirm` | Public + jeton MFA | `app/api/auth/login/mfa/route.ts`, `modules/auth.ts` |
| Session courante | `GET /api/auth/me` | `GET /api/users/me` | Session authentifiee | `app/api/auth/me/route.ts`, `modules/auth.ts` |
| Rafraichissement jeton (gap BFF) | Absent sur BFF actuel | `POST /api/auth/refresh` | `refreshToken` (14j) + client auth | `SessionTokensController.java` (KSM), absent de `hrm-frontend` |
| Deconnexion | `POST /api/auth/logout` | `POST /api/auth/logout` (non appele par BFF) | Session / Bearer | `app/api/auth/logout/route.ts`, `modules/auth.ts`, `SessionTokensController.java` |
| Mot de passe oublie / reinit | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` | `POST /api/auth/forgot-password`, `/api/auth/password-reset/issue`, `/api/auth/reset-password` | Public | `app/api/auth/{forgot,reset}-password/route.ts`, `modules/auth.ts` |
| Changement mot de passe | `POST /api/auth/change-password` | `POST /api/auth/change-password` | Session authentifiee | `app/api/auth/change-password/route.ts`, `modules/auth.ts` |
| Informations organisation | `GET /api/admin/organization` | `GET /api/organizations/${organizationId}` | `authenticatedRoute` | `app/api/admin/organization/route.ts`, `modules/organization.ts` |
| Upload et lecture fichiers | `POST /api/files/upload`, `GET /api/files/${fileId}` | File-core via `filesApi.uploadFile`, `GET /api/files/${fileId}` | `authenticatedRoute` / session requise | `app/api/files/upload/route.ts`, `app/api/files/[fileId]/route.ts`, `modules/files.ts` |

### 2. Espace Employe (libre-service et permissions employe)

Note : sauf mention explicite d'une permission `hrm:*`, les routes `/mine` et `/me` utilisent `authenticatedRoute` sur le BFF (controle par `session.actorId` -> `findMyEmployee`). Les mutations creees via les routes generiques (`/api/hrm/leaves`, `/api/hrm/expenses`, `/api/hrm/timesheets`, `/api/hrm/trainings/requests`, `/api/hrm/mission-orders/...`) exigent les permissions `hrm:*` listees ci-dessous.

| Ecran / Action | BFF Web | Backend KSM | Permission BFF | Idempotence hors ligne | Sources |
|---|---|---|---|---|---|
| Accueil employe (agrege) | `GET /api/hrm/dashboard/me` | Agrege soldes, conges, frais, feuilles de temps, missions, formations, evaluations, paie, medical | `authenticatedRoute` | Lecture (cache persistant) | `app/api/hrm/dashboard/me/route.ts`, `employee/dashboard/page.tsx` |
| Mes conges + soldes | `GET /api/hrm/leaves/mine?year=` | `GET /api/v1/hrm/leaves/employee/${empId}` + `GET /api/v1/hrm/employees/${empId}/leave-balances?annee=` | `authenticatedRoute` | Lecture (cache persistant) | `app/api/hrm/leaves/mine/route.ts`, `components/leaves/my-leaves.tsx` |
| Detail demande conge | `GET /api/hrm/leaves/${leaveRequestId}` | `GET /api/v1/hrm/leaves/${leaveRequestId}` | `hrm:leave:read` | Lecture | `app/api/hrm/leaves/[leaveRequestId]/route.ts`, `leave-detail.tsx` |
| Demander un conge (UC-09) | `POST /api/hrm/leaves` | `POST /api/v1/hrm/leaves` | `hrm:leave:create` | **Oui** (`IdempotencyWebFilter`, 24h) | `app/api/hrm/leaves/route.ts`, `new-leave-form.tsx` |
| Annuler mon conge | `POST /api/hrm/leaves/${id}/cancel` | `PUT /api/v1/hrm/leaves/${id}/cancel` | `hrm:leave:create` | Non prioritaire (mutation d'etat online) | `app/api/hrm/leaves/[leaveRequestId]/cancel/route.ts`, `my-leaves.tsx` |
| Mes avances & prets (UC-11) | `GET /api/hrm/loans/mine` | `GET /api/v1/hrm/loan-advances/mine` + `GET /api/v1/hrm/employees/${empId}/contracts` | `authenticatedRoute` | Lecture | `app/api/hrm/loans/mine/route.ts`, `my-loans.tsx` |
| Echeancier d'une avance | `GET /api/hrm/loans/${loanId}/repayments` | `GET /api/v1/hrm/loan-advances/mine/${loanId}/repayments` | `authenticatedRoute` | Lecture | `app/api/hrm/loans/[loanId]/repayments/route.ts` |
| Demander avance/pret (UC-11) | `POST /api/hrm/loans/mine` | `POST /api/v1/hrm/loan-advances/mine` | `authenticatedRoute` | Idempotent 24h (web utilise `useOfflineMutation` ; Lot 4 online ou outbox selon validation) | `app/api/hrm/loans/mine/route.ts`, `my-loans.tsx` |
| Mes formations + demandes (UC-14) | `GET /api/hrm/trainings/mine` | `GET /api/v1/hrm/trainings/enrollments/employee/${empId}`, `/api/v1/hrm/trainings/requests`, `/api/v1/hrm/trainings` | `authenticatedRoute` | Lecture | `app/api/hrm/trainings/mine/route.ts`, `my-trainings.tsx` |
| Catalogue & detail formation | `GET /api/hrm/trainings`, `GET /api/hrm/trainings/${id}` | `GET /api/v1/hrm/trainings`, `GET /api/v1/hrm/trainings/${id}` | `hrm:training:read` | Lecture | `app/api/hrm/trainings/route.ts`, `trainings-catalog.tsx`, `training-detail.tsx` |
| Demander / annuler formation | `POST /api/hrm/trainings/requests`, `POST .../requests/${id}/cancel` | `POST /api/v1/hrm/trainings/requests`, `PUT .../requests/${id}/cancel` | `hrm:training:request` | Online | `app/api/hrm/trainings/requests/...`, `my-trainings.tsx` |
| Mes bulletins de paie (liste) | `GET /api/hrm/payroll/mine` | `GET /api/v1/payroll/my-entries` | `authenticatedRoute` | Lecture | `app/api/hrm/payroll/mine/route.ts`, `my-payslips.tsx` |
| Lignes du bulletin | `GET /api/hrm/payroll/mine/${entryId}/payslip` | `GET /api/v1/payroll/my-entries/${entryId}/payslip` | `authenticatedRoute` | Lecture | `app/api/hrm/payroll/mine/[entryId]/payslip/route.ts` |
| Generer PDF bulletin signe + download | `POST /api/hrm/payroll/mine/${entryId}/document` puis `GET /api/files/${fileId}` | `POST /api/v1/payroll/my-entries/${entryId}/payslip` puis `GET /api/files/${fileId}` | `authenticatedRoute` | Online (PDF binaire non cache en idempotency) | `app/api/hrm/payroll/mine/[entryId]/document/route.ts`, `modules/payroll.ts`, `my-payslips.tsx` |
| Mes notes de frais | `GET /api/hrm/expenses/mine`, `GET /api/hrm/expenses/${id}`, `GET /api/hrm/expenses/${id}/lines` | `GET /api/v1/hrm/expenses`, `GET /api/v1/hrm/expenses/${id}`, `.../lines` | `authenticatedRoute` (`/mine`), `hrm:expense:read` (detail) | Lecture | `app/api/hrm/expenses/mine/route.ts`, `my-expenses.tsx`, `expense-detail.tsx` |
| Creer / completer / soumettre frais | `POST /api/hrm/expenses`, `POST .../expenses/${id}/lines`, `POST .../expenses/${id}/submit` | `POST /api/v1/hrm/expenses`, `POST .../lines`, `PUT .../submit` | `hrm:expense:create` | Online (sequence multi-etapes + upload justificatif) | `app/api/hrm/expenses/...`, `new-expense-form.tsx`, `my-expenses.tsx` |
| Mes feuilles de temps (6 mois) | `GET /api/hrm/timesheets/mine?periode=YYYY-MM`, `GET /api/hrm/timesheets/${id}` | `GET /api/v1/hrm/timesheets/employee/${empId}?periode=`, `GET /api/v1/hrm/timesheets/${id}` | `authenticatedRoute` (`/mine`), `hrm:timesheet:read` (detail) | Lecture | `app/api/hrm/timesheets/mine/route.ts`, `my-timesheets.tsx`, `timesheet-detail.tsx` |
| Saisir / soumettre feuille de temps | `POST /api/hrm/timesheets`, `POST /api/hrm/timesheets/${id}/submit` | `POST /api/v1/hrm/timesheets`, `PUT /api/v1/hrm/timesheets/${id}/submit` | `hrm:timesheet:create` | Online | `app/api/hrm/timesheets/...`, `new-timesheet-form.tsx` |
| Mes ordres de mission + rapprochement | `GET /api/hrm/mission-orders/mine`, `GET /api/hrm/mission-orders/${id}` | `GET /api/v1/hrm/mission-orders`, `GET /api/v1/hrm/expenses`, `GET /api/v1/hrm/mission-orders/${id}` | `authenticatedRoute` (`/mine`), `hrm:mission:read` (detail) | Lecture | `app/api/hrm/mission-orders/mine/route.ts`, `missions-inbox.tsx`, `mission-detail.tsx` |
| Accepter / refuser ordre de mission | `POST /api/hrm/mission-orders/${id}/accept`, `POST .../decline` | `PUT /api/v1/hrm/mission-orders/${id}/accept`, `PUT .../decline` | `hrm:mission:accept` | Online (decision utilisateur) | `app/api/hrm/mission-orders/[missionOrderId]/{accept,decline}/route.ts` |
| Mes evaluations + accuser reception | `GET /api/hrm/reviews/mine`, `GET /api/hrm/reviews/${id}`, `POST /api/hrm/reviews/${id}/acknowledge-mine` | `GET /api/v1/hrm/reviews/employee/${empId}`, `.../objectives`, `PUT /api/v1/hrm/reviews/me/${id}/acknowledge` | `authenticatedRoute` (`/mine`, `/acknowledge-mine`), `hrm:review:read` (`/reviews/[id]`) | Online | `app/api/hrm/reviews/{mine,[id]/acknowledge-mine}/route.ts`, `my-reviews.tsx`, `review-detail.tsx` |
| Mes competences | `GET /api/hrm/skills/mine`, `GET /api/hrm/skills/${id}` | `GET /api/v1/hrm/skills/employees/${empId}/skills`, `GET /api/v1/hrm/skills`, `GET /api/v1/hrm/skills/${id}` | `authenticatedRoute` (`/mine`), `hrm:skill:read` (detail) | Lecture | `app/api/hrm/skills/mine/route.ts`, `my-skills.tsx`, `skill-detail.tsx` |
| Mon dossier medical (lecture uniquement validee) | `GET /api/hrm/medical/mine` | `GET /api/v1/hrm/medical/employees/${empId}/{visits,certificates}` | `authenticatedRoute` | Lecture (`POST` certificat non porte en Lot 4 selon consigne) | `app/api/hrm/medical/mine/route.ts`, `my-medical.tsx`, `employee/medical/page.tsx` |
| Mon onboarding / integration (lecture validee) | `GET /api/hrm/onboarding-tasks/mine` | `GET /api/v1/hrm/onboarding-tasks/employee/${empId}` | `authenticatedRoute` | Lecture | `app/api/hrm/onboarding-tasks/mine/route.ts`, `my-onboarding.tsx` |
| Mon profil personnel + contrat + photo | `GET /api/hrm/profile/me`, `PUT /api/hrm/profile/me/personal-info`, `GET/POST/PATCH/DELETE .../emergency-contacts...`, `PUT /api/hrm/employees/me/photo`, `GET /api/hrm/employees/${empId}/contracts/${contractId}` | `/api/v1/hrm/employees/${empId}/{profile,timeline}`, `/me/personal-info`, `/me/emergency-contacts`, `/me/photo`, `.../contracts/${contractId}` | `authenticatedRoute` (`profile/me`, `me/photo`), `hrm:contract:read` (detail contrat) | Online | `app/api/hrm/profile/me/**`, `app/api/hrm/employees/me/photo/route.ts`, `my-profile.tsx` |
| Compteurs notifications (mis de cote) | `GET /api/hrm/notifications` | Agrege `missions` (`pendingAcceptance`, `declined`) et `expenses` (`SUBMITTED`) | `authenticatedRoute` (compteurs filtres par permissions) | Mis de cote pour un lot ulterieur sur decision utilisateur | `app/api/hrm/notifications/route.ts` |
| Annuaire employe (masque - ecart E8) | `GET /api/hrm/employees`, `GET /api/hrm/employees/${employeeId}` | `GET /api/v1/hrm/employees`, `GET /api/v1/hrm/employees/${employeeId}` | Page verifie `hrm:employee:read` (omise de `EMPLOYEE_SECTIONS`) | Masque cote Employe (confirme utilisateur) | `employee/employees/page.tsx`, `acteurs-permissions.md` |

### 3. Espace Admin RH (`HR_ADMIN`, priorites 1 a 8)

Toutes les routes `hr-admin` sont protegees par l'appartenance a l'espace `hr-admin` (`entitledSlugs` incluant `"hr-admin"`), par les gardes UI (`useCan`), et cote BFF par `requirePermissionRoute(...)`.

| Priorite / Module | BFF Web | Backend KSM | Permission requise | Rejeu hors ligne Lot 5 | Sources |
|---|---|---|---|---|---|
| 1. Tableau de bord RH | `GET /api/hrm/dashboard`, `GET /api/hrm/employees` | Agregation conditionnelle par permissions (`employees`, `leaves`, `missions`, `expenses`, etc.) | `authenticatedRoute` + permissions par carte (`hrm:employee:read`, `hrm:leave:approve`, `hrm:expense:read`, ...) | Lecture | `app/api/hrm/dashboard/route.ts`, `hr-admin-dashboard.tsx` |
| 2. Conges Admin (liste, attente, detail, creation) | `GET /api/hrm/leaves`, `GET /api/hrm/leaves/pending`, `GET /api/hrm/leaves/${id}`, `POST /api/hrm/leaves` | `GET /api/v1/hrm/leaves`, `/pending`, `/${id}`, `POST /api/v1/hrm/leaves` | Page `hrm:leave:approve` ; BFF `hrm:leave:approve` / `read` / `create` | Lecture ; `POST /leaves` hors ligne si creation | `hr-admin/leaves/page.tsx`, `app/api/hrm/leaves/**`, `leaves-queue.tsx` |
| 2. Conges Admin (approbation / rejet, UC-10) | `POST /api/hrm/leaves/${id}/approve`, `POST .../reject` | `PUT /api/v1/hrm/leaves/${id}/approve`, `PUT .../reject` | `hrm:leave:approve` | **Interdit hors ligne** (decision metier) | `app/api/hrm/leaves/[leaveRequestId]/{approve,reject}/route.ts`, `leaves-queue.tsx` |
| 3. Employes Admin (liste & fiche complete) | `GET /api/hrm/employees`, `GET /api/hrm/employees/${id}`, `.../profile`, `.../personal-info`, `.../dependents`, `.../leave-balances`, `.../leaves`, `.../timeline`, `.../documents` | `/api/v1/hrm/employees...`, `/api/document-hub/targets/...` | `hrm:employee:read` (+ `hrm:payroll:read` sur `/employees`), `hrm:dependent:read`, `hrm:leave:read` | Lecture | `app/api/hrm/employees/**`, `employees-list.tsx`, `employee-detail.tsx` |
| 3. Employes Admin (creation UC-01 **exclue pour l'instant** sur decision utilisateur ; modif UC-02 incluse) | `PUT /api/hrm/employees/${id}`, `PUT .../personal-info`, `PUT .../photo`, `POST .../dependents` (`POST /employees` et `check-cnps` exclus de ce lot) | `PUT /api/v1/hrm/employees/${id}...` | `hrm:employee:update`, `hrm:dependent:create` | **Interdit hors ligne** | `app/api/hrm/employees/[employeeId]/route.ts`, `employee-edit-form.tsx` |
| 3. Employes Admin (statut : suspendre / resilier / reactiver) | `POST /api/hrm/employees/${id}/{suspend,terminate,reactivate}` | `PUT /api/v1/hrm/employees/${id}/{suspend,terminate,reactivate}` | `hrm:employee:{suspend,terminate,reactivate}` | **Interdit hors ligne** + confirmation explicite pour `terminate`/`suspend` | `app/api/hrm/employees/[employeeId]/{suspend,terminate,reactivate}/route.ts` |
| 4. Contrats Admin (UC-04, CDD expirants) | `GET /api/hrm/contracts`, `GET/POST /api/hrm/employees/${id}/contracts`, `GET/PUT .../contracts/${cId}`, `POST .../renew`, `PUT .../terminate` | `/api/v1/hrm/employees/${id}/contracts...` | `hrm:contract:read`, `create`, `update` | **Interdit hors ligne** pour creation/maj/renouvellement/resiliation (+ confirmation `terminate`) | `app/api/hrm/contracts/route.ts`, `app/api/hrm/employees/[employeeId]/contracts/**`, `contracts-list.tsx` |
| 5. Feuilles de temps Admin (liste, detail, validation/rejet) | `GET /api/hrm/timesheets`, `GET .../timesheets/${id}`, `POST .../{validate,reject}` | `GET /api/v1/hrm/timesheets`, `GET .../timesheets/${id}`, `PUT .../{validate,reject}` | `hrm:timesheet:read`, `hrm:timesheet:validate` | **Interdit hors ligne** (decision validation/rejet) | `app/api/hrm/timesheets/**`, `timesheets-admin.tsx` |
| 6. Notes de frais Admin (liste, detail, decisions) | `GET /api/hrm/expenses`, `GET .../expenses/${id}`, `GET .../lines`, `POST .../{approve,reject,reimburse}` | `GET /api/v1/hrm/expenses`, `.../lines`, `PUT .../{approve,reject,reimburse}` | `hrm:expense:read`, `hrm:expense:manage` | **Interdit hors ligne** (decision financiere) | `app/api/hrm/expenses/**`, `expenses-queue.tsx` |
| 7. Avances Admin (liste, approbation/rejet) | `GET /api/hrm/loans`, `PUT /api/hrm/loans/${id}/{approve,reject}` | `GET /api/v1/hrm/loan-advances`, `PUT .../{approve,reject}` | `hrm:loan:read`, `hrm:loan:approve` | **Interdit hors ligne** (decision financiere) | `app/api/hrm/loans/**`, `loans-queue.tsx` |
| 8. Ordres de mission Admin | `GET/POST /api/hrm/mission-orders`, `GET .../declined`, `GET .../pending-acceptance`, `GET .../${id}`, `POST .../{issue,amend,start,complete,cancel}` | `/api/v1/hrm/mission-orders...` (`PUT` sauf `POST` creation et `amend`) | `hrm:mission:read`, `create`, `manage` | **Interdit hors ligne** (decisions et transitions de cycle de vie ; confirmation pour `cancel`) | `app/api/hrm/mission-orders/**`, `missions-queue.tsx` |

### 4. Modules Admin RH reportes a un lot ulterieur

Non portes dans les lots 1 a 6 prioritaires (routes deja documentees cote web mais hors perimetre immediat) :
- `declarations` (`hr-admin/declarations`, `hrm:declaration:*`)
- `payroll` (`hr-admin/payroll`, `hrm:payroll:*`)
- `medical` admin (`hr-admin/medical`, `hrm:medical:*`)
- `recruitment` et `onboarding` admin (`hr-admin/recruitment`, `hrm:recruitment:*`, `hrm:onboarding:*`)
- `kpi` et `analytics` (`hr-admin/kpi`, `hr-admin/analytics`, `hrm:kpi:*`)
- `trainings` gestion et `training-budgets` (`hr-admin/trainings`, `hr-admin/training-budgets`, `hrm:training:*`, `hrm:budget:*`)
- `reviews` gestion (`hr-admin/reviews`, `hrm:review:*`)
- `skills` gestion (`hr-admin/skills`, `hrm:skill:*`)
