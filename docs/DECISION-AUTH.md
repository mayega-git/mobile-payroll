# Decision d'authentification mobile (DECISION-AUTH)

Ce document compare les trois familles d'authentification possibles pour l'application mobile React Native / Android (`mobile/`) a partir des preuves relevees dans le code source de `hrm-frontend` et du backend `/home/mayega/Documents/KSM_Kernel_Layer` (`feature/hrm-payroll`).

Aucun code d'authentification n'est ecrit dans ce lot 0 ; ce document sert a valider l'architecture avant le Lot 2.

---

## 1. Preuves verifiees dans le code existant

### Cote Backend (`KSM_Kernel_Layer`, branche `feature/hrm-payroll`)

1. **Securite d'entree des routes `/api/**` (`KernelSecurityConfiguration.java`, `ApiKeyServerAuthenticationConverter.java`, `ApiKeyReactiveAuthenticationManager.java`)** :
   - La chaine WebFlux `securityWebFilterChain` applique `apiKeyFilter` a toutes les routes `/api/**` (sauf `/api/gateway/forward-auth` et `SALES_CORE_PATH_PREFIXES`).
   - Dans `ApiKeyServerAuthenticationConverter`, l'absence d'en-tete `X-Api-Key` ou `X-Client-Id` retourne `Mono.empty()`, ce qui laisse la requete non authentifiee et declenche le rejet sur `.pathMatchers("/api/**").authenticated()` (incluant `/api/auth/identify`, `/api/auth/discover-contexts`, `/api/auth/select-context`, `/api/auth/login/mfa/confirm`, `/api/auth/refresh`, `/api/auth/logout`, `/api/v1/hrm/**`).
   - Un jeton Bearer invalide ou expire declenche `BadCredentialsException("Invalid or expired access token.")`.
2. **Absence de client public mobile OAuth2 / PKCE (`ClientApplication.java`, `ClientApplicationService.java`, `AuthOidcController.java`)** :
   - `ClientApplicationService` impose un `clientSecret` non nul (`clientSecret is required` lors de la creation d'application cliente). Aucun type de client public sans secret n'existe.
   - `AuthOidcController` (`/oauth2/token`) ne supporte que `grant_type=urn:ietf:params:oauth:grant-type:token-exchange` avec authentification client obligatoire ; il n'existe pas de flux Authorization Code + PKCE pour client public natif.
3. **Duree de vie et rotation des jetons (`SecurityRuntimeProperties.java`, `JwtTokenService.java`, `RefreshTokenProperties.java`, `SessionTokensController.java`, `RefreshTokenService.java`)** :
   - Jeton d'acces JWT (`accessToken`) : TTL par defaut de **15 minutes** (`access-token-ttl: ${IWM_JWT_ACCESS_TOKEN_TTL:15m}`).
   - Jeton de rafraichissement (`refreshToken`) : active (`enabled = true`), prefixe `rt_`, TTL de **14 jours** (`Duration.ofDays(14)`).
   - `SessionTokensController` expose :
     - `POST /api/auth/refresh` (corps `{ refreshToken }`) : rotation atomique via `RefreshTokenService.rotate(...)`, re-resolution des permissions via `permissionResolver.resolvePermissions(...)`, et emission d'une nouvelle paire `accessToken` + `refreshToken` (`RefreshTokenResponse`).
     - `POST /api/auth/logout` : revoque le `jti` du JWT dans `JwtDenyListService`, termine les sessions partagees, revoque tous les refresh tokens de `(tenantId, userId)` et retourne `204 No Content`.

### Cote BFF Web (`hrm-frontend`)

1. **Injection des secrets applicatifs (`hrm-frontend/src/shared/server/ksm/client.ts`)** :
   - `callKsm` lit `KSM_CLIENT_ID` et `KSM_API_KEY` depuis `serverEnv` (`src/shared/env.ts`) et les ajoute dans les en-tetes `X-Client-Id` et `X-Api-Key` sur chaque appel au backend, en plus de `Authorization: Bearer`, `X-Tenant-Id`, `X-Organization-Id`, `X-Agency-Id`, `X-Request-Id` et `Idempotency-Key` (transmis sur toute requete non-`GET`).
   - De meme, `src/app/api/files/[fileId]/route.ts` envoie `X-Client-Id`, `X-Api-Key` et `Authorization: Bearer` au backend pour streamer les PDF/images.
2. **Session BFF actuelle (`hrm-frontend/src/shared/server/session.ts`, `auth-routes.ts`, `auth-flow.ts`, `login-completion.ts`, `modules/auth.ts`)** :
   - `session.ts` stocke un objet `{ sid, expiresAt }` dans un cookie chiffre `iron-session` (`httpOnly`, `sameSite: "lax"`) et la session complete (`accessToken`, `user`, `workspace`, `forcePasswordChange`, `hrmNeedsReconnect`) dans Redis (`hrm:session:{sid}`) avec un TTL par defaut `SESSION_TTL_SECONDS = 3600` (1 heure).
   - Ecart important releve dans `auth-flow.ts` (`buildSession`) et `modules/auth.ts` :
     - `buildSession` ne conserve pas le `refreshToken` recu du backend dans `AppSession`, et le BFF ne possede aucune route `/api/auth/refresh`. Or le JWT KSM expire au bout de **15 minutes**, alors que la session Redis BFF dure **60 minutes** par defaut : entre 15 et 60 minutes, le BFF dispose d'un `accessToken` potentiellement expire vis-a-vis de KSM.
     - `modules/auth.ts` `logout()` est un simple `Promise.resolve()` avec un commentaire obsolete disant que KSM n'a pas de endpoint logout, alors que `SessionTokensController` possede `POST /api/auth/logout`.
3. **Logique metier portee par le BFF (`handlers.ts`, `login-completion.ts`, `orchestration/find-my-employee.ts`, `dashboard/me`, `payroll/mine`, `files/[fileId]`)** :
   - Plusieurs ecrans du perimetre reposent sur des agregations BFF qui n'existent pas cote backend sous cette forme (ex. `findMyEmployee` qui resout `employeeId` a partir de `actorId`, `GET /api/hrm/dashboard/me`, `GET /api/hrm/leaves/mine`, `GET /api/hrm/expenses/mine`, `GET /api/hrm/profile/me`, `GET /api/hrm/notifications`, `POST /api/hrm/employees` via `createEmployeeOrchestrated`).
   - En particulier, en raison de l'ecart E8 documente dans `acteurs-permissions.md`, si `hrm:employee:read` venait a etre retire du role `EMPLOYEE` cote backend, l'appel direct mobile vers `GET /api/v1/hrm/employees` pour retrouver son `employeeId` echouerait, alors que le BFF peut le resoudre cote serveur ou via les endpoints `/mine` dedies.

---

## 2. Comparaison des trois familles d'authentification

| Critere | (i) Appel du BFF existant via cookie `iron-session` | (ii) Appel direct du backend KSM depuis le mobile | (iii) Mode jeton additif (recommande sur BFF, variante backend decrite) |
|---|---|---|---|
| **Protection de `KSM_CLIENT_ID` / `KSM_API_KEY`** | Oui (restent dans le BFF) | **Non** en l'etat : un APK se decompile facilement ; impossible d'embarquer des secrets serveur | Oui si porte par le BFF (secrets jamais exposes sur le mobile) |
| **Modifications backend necessaires** | Aucune | Modification majeure obligatoire dans `RT-comops-kernel-core` et `RT-comops-auth-core` (hors modules autorises par defaut) pour autoriser un client public OAuth2/PKCE ou un profil sans `X-Api-Key` | Aucune si option BFF-Bearer ; ou modification d'infrastructure auth/gateway si option Backend |
| **Reutilisation des routes BFF `/api/hrm/**`** | Totale | Perdue : il faudrait re-implementer sur mobile `findMyEmployee`, toutes les agregations `/mine`, `/dashboard/me`, `profile/me`, `createEmployeeOrchestrated`, plus le proxy `/api/files/[fileId]` | Totale sur les routes `/api/hrm/**`, `/api/files/**`, `/api/admin/organization` |
| **Fiabilite client natif React Native / Android** | **Faible** : `fetch` React Native repose sur OkHttp CookieJar, sensible aux politiques `SameSite`, aux redirects et a la perte de cookies entre redemarrages/changements reseau ; aucune integration standard avec `expo-secure-store` | Elevee cote transport (en-tete `Authorization: Bearer`) | **Elevee** : en-tete explicite `Authorization: Bearer <sessionToken>` stocke dans `expo-secure-store` (Keystore Android), zero dependance au cookie jar |
| **Gestion du JWT 15 min & Refresh 14 jours** | **Incomplete aujourd'hui** : la session Redis dure 3600s mais le JWT KSM expire a 15 min sans rafraichissement | Native avec `POST /api/auth/refresh` (14j) | **Complete** : le BFF stocke `accessToken` + `refreshToken` KSM en Redis et rafraichit silencieusement via `POST /api/auth/refresh` a l'approche des 15 min |
| **Deconnexion fiable** | Cookie detruit cote client/BFF, mais jetons KSM non revoques | `POST /api/auth/logout` | Le BFF appelle `POST /api/auth/logout` sur KSM puis supprime la session Redis |
| **Exposition de surface / complexite** | Simple mais fragile | Tres lourde (changements noyau auth + reecriture client de toutes les agregations BFF) | Moderee et strictement additive |

---

## 3. Recommandation detaillee : Famille (iii) - Mode "jeton Bearer" additif sur le BFF (Option A)

### Architecture recommandee (Option A : BFF avec mode Bearer additif)

Pour ce projet, la solution la plus sure et la plus conforme aux contraintes du prompt est d'**etendre de maniere 100 % additive le BFF `hrm-frontend`** (le web n'est pas casse : les navigateurs continuent d'utiliser le cookie `iron-session` sans changement), afin que le client mobile s'authentifie et appelle le BFF par **jeton Bearer opaque ou signe** :

1. **Pourquoi le BFF plutot que le backend en direct ?**
   - `KSM_CLIENT_ID` et `KSM_API_KEY` restent exclusivement cote serveur.
   - Toute modification de `RT-comops-kernel-core` / `RT-comops-auth-core` est evitee (le prompt n'autorise par defaut que `RT-comops-hrm-core`, `RT-comops-payroll-core` et `RT-comops-bootstrap`).
   - Toutes les routes d'agregation deja testees (`/api/hrm/dashboard/me`, `/api/hrm/leaves/mine`, `/api/hrm/profile/me`, `/api/hrm/payroll/mine`, `/api/files/[fileId]`, `/api/hrm/employees` `POST`) sont immediatement exploitables sans duplication ni ecart fonctionnel avec le web.

2. **Mecanisme exact recommande cote BFF (additif, a valider avant mise en oeuvre)** :
   - **Stockage du `refreshToken` KSM dans Redis** (`session.ts` et `auth-flow.ts` `buildSession`) : ajout optionnel de `refreshToken?: string` et `accessTokenExpiresAt?: number` dans `AppSession` Redis (jamais envoyes au navigateur web ni au mobile).
   - **Mode Bearer additif sur `readSession()` et endpoints auth** (ou routes dediees `/api/mobile/auth/*` + lecture du header `Authorization: Bearer <mobileToken>` dans `readSession(request?)`) :
     - Lorsque le client envoie un en-tete `X-Client-Platform: mobile` (ou appelle `/api/mobile/auth/login`, `/select-context`, `/login/mfa`, `/refresh`, `/logout`), le BFF cree la meme session Redis `hrm:session:{sid}` et retourne `{ accessToken: <mobileSessionToken>, refreshToken: <mobileRefreshToken>, expiresAt, session: ClientSession }` au lieu de reposer uniquement sur `Set-Cookie`.
     - Le `<mobileSessionToken>` est un jeton opaque lie a `sid` (ou JWT signe par `SESSION_SECRET` referencant `sid`), permettant de revoquer immediatement la session cote Redis. Le jeton KSM reel (`accessToken` + `refreshToken` KSM) reste en Redis cote serveur BFF, ou bien une paire mobile dediee permet un TTL long (14 jours cote mobile via `refreshToken` Redis/KSM) tout en conservant le renouvellement du JWT KSM toutes les 15 minutes cote serveur.
     - Dans `readSession()`, avant `callKsm` (ou via un middleware/helper `ensureFreshKsmToken(session)`), si `accessToken` KSM expire bientot (< 2 min) et que `session.refreshToken` est present, le BFF appelle `POST /api/auth/refresh` sur KSM de maniere atomique (verrou par `sid` pour eviter deux rotations paralleles du meme `refreshToken` !) et met a jour Redis.
     - Au logout mobile, le BFF appelle `POST /api/auth/logout` sur KSM puis supprime la session Redis.
   - **Stockage mobile (`mobile/`)** :
     - Seuls le `mobileAccessToken` (< 2048 octets) et le `mobileRefreshToken` (< 2048 octets) et une cle de chiffrement locale 256 bits sont stockes dans `expo-secure-store` (Keystore Android).
     - Les metadonnees de session (`user`, `permissions`, `workspace`) sont stockees chiffrees localement (pas dans `SecureStore` pour ne jamais depasser la limite 2048 octets Android avec 55+ permissions).
     - Un verrou unique cote client mobile (single-flight Promise) garantit qu'un seul appel `refresh` part si plusieurs requetes recoivent `401` simultanement ; sur echec definitif (`401`), suppression des jetons et redirection vers `/(auth)/login`.

### Variante alternative (Option B : Client public mobile natif directement sur KSM)

Si vous souhaitez que le mobile parle directement au backend deploye `KSM_BASE_URL` sans passer par un serveur BFF Next.js en production :
- Il faudrait une evolution backend dans `RT-comops-kernel-core` et `RT-comops-auth-core` pour ajouter soit un vrai flux **OAuth2 Authorization Code + PKCE** sans `clientSecret`, soit un client public mobile authentifie par **App Integrity / Play Integrity** sans `X-Api-Key` statique embarquee.
- Il faudrait egalement verifier ou ajouter cote backend un endpoint `/api/v1/hrm/employees/me` (pour resoudre `employeeId` si `hrm:employee:read` est retire aux employes), car `findMyEmployee` est aujourd'hui une orchestration BFF, et l'app mobile devrait agreger elle-meme `dashboard/me` et `profile/me` au prix d'appels reseau multiples.
- **Recommandation** : conserver **l'Option A (BFF avec mode Bearer additif)** comme choix principal du Lot 2, car elle ne touche pas aux modules backend hors scope, garde les secrets serveur hors de l'APK et aligne strictement la logique metier entre web et mobile.

---

## 4. Risques et mitigations

1. **Dependance reseau au BFF deploye** : le mobile doit pouvoir joindre une instance HTTP(S) du BFF `hrm-frontend` (en prod, URL HTTPS publique du frontend HRM ; en local/emulateur Android pour test et E2E, `http://10.0.2.2:3002` ou `adb reverse tcp:3002 tcp:3002` vers le BFF local sur le port 3002). Il faut confirmer l'URL HTTPS de production du BFF HRM (`non verifie` dans les fichiers consultes).
2. **Concurrence de rotation du `refreshToken` KSM** : `RefreshTokenService.rotate(...)` cote backend est atomique et revoque le token precedemment consomme. Deux requetes mobiles simultanees a 15 min ne doivent donc pas declencher deux appels `POST /api/auth/refresh` paralleles : verrou obligatoire cote client mobile ET cote Redis BFF par `sid`.
3. **Modifications de `hrm-frontend` soumises au reglement Next.js** : toute modification de `hrm-frontend` exige votre validation prealable et la lecture de `hrm-frontend/node_modules/next/dist/docs/` (`hrm-frontend/AGENTS.md`). A noter en particulier dans Next.js 16 : `cookies()` / `headers()` / `params` asynchrones.
4. **Taille du header Bearer / limites `SecureStore` Android** : si un JWT etait stocke directement dans `SecureStore`, un utilisateur `HR_ADMIN` avec 55+ permissions pourrait approcher ou depasser les 2048 octets sous Android Keystore. Un jeton session BFF opaque compact (ex. UUID/token 64 octets) + stockage des permissions hors `SecureStore` elimine ce risque.
5. **Rejet hors ligne et expiration de session** : si le jeton expire pendant une periode hors ligne avec des mutations conges en file d'attente, le rejeu attend la reconnexion et le rafraichissement silencieux avant de vider la file ; un `401` persistant apres echec de refresh met l'outbox en pause et demande une reconnexion sans supprimer les elements locaux.

---

## 5. Fichiers qui seront a modifier (apres votre validation uniquement)

### Cote `hrm-frontend` (100 % additif, sans casser les cookies web)
- `hrm-frontend/src/shared/lib/types/auth.ts` : ajout optionnel `refreshToken?: string` et `accessTokenExpiresAt?: number` dans `AppSession`.
- `hrm-frontend/src/shared/server/auth-flow.ts` : conserver `login.refreshToken` dans `buildSession`, calculer `accessTokenExpiresAt`, supporter l'appel `POST /api/auth/refresh` cote module `auth`.
- `hrm-frontend/src/shared/server/ksm/modules/auth.ts` : ajouter `refreshSession(refreshToken)` (`POST /api/auth/refresh`) et appeler `POST /api/auth/logout` au lieu du no-op actuel.
- `hrm-frontend/src/shared/server/session.ts` : dans `readSession()`, accepter un mode Bearer additif (en plus du cookie `iron-session`), creer/lire une session Redis liee au jeton Bearer mobile, et gerer le rafraichissement atomique KSM via verrou Redis.
- `hrm-frontend/src/shared/server/auth-routes.ts` et routes `hrm-frontend/src/app/api/auth/{login,select-context,login/mfa,logout}/route.ts` + eventuelle nouvelle route `hrm-frontend/src/app/api/auth/refresh/route.ts` (ou `/api/mobile/auth/*`) : retourner `{ token, refreshToken, expiresAt, session }` lorsque le client demande le mode Bearer mobile (ex. en-tete explicite), tout en gardant intact le comportement cookie du navigateur.
- `hrm-frontend/src/app/api/files/[fileId]/route.ts` : accepter `Authorization: Bearer` via `readSession()` afin que le mobile puisse telecharger bulletins PDF et pieces jointes sans cookie.

### Cote `mobile/` (Lot 2, apres validation)
- `mobile/src/features/auth/*` : stockage `expo-secure-store` (jetons + cle locale), client de rafraichissement single-flight, verrouillage biometrique optionnel (`expo-local-authentication`), ecrans login / contexte / MFA / mot de passe oublie / reinitialisation / changement mot de passe.
- `mobile/src/shared/api/client.ts` : client HTTP Bearer, redaction des secrets/jetons dans les logs, gestion 401 -> refresh -> reessai ou deconnexion.
