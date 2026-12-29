# Questions ouvertes et points a trancher (Lot 0)

Ce document rassemble toutes les questions bloquees ou necessitant votre validation explicite avant le passage au Lot 1 (et aux lots suivants).

---

## 1. Choix de l'architecture d'authentification (DECISION-AUTH - a trancher avant le Lot 2)

1. **Choix entre BFF serveur et cles locales POC** : vous avez evoque initialement d'embarquer les cles dans l'app avec un BFF pour la preuve de concept, puis demande de mettre ces points de cote pendant l'initialisation. Avant le **Lot 2 (Authentification)**, merci de trancher entre :
   - **Option 1A (BFF `hrm-frontend` avec mode Bearer additif - recommandee)** : les cles `KSM_CLIENT_ID` et `KSM_API_KEY` restent cote serveur BFF, aucun secret n'entre dans le mobile.
   - **Option 1B (POC direct backend avec adaptateur BFF cote client mobile)** : necessite explicitement de lever l'interdiction initiale du prompt concernant `KSM_CLIENT_ID`/`KSM_API_KEY` dans `.env` local (jamais dans `.env.example` ni en build public) et de reecrire cote client les agregations BFF (`/mine`, `/dashboard/me`, `findMyEmployee`).
   - **Option 1C (mini-BFF serveur dedie separe)** : serveur leger local/deploye portant les cles serveur et les agregations mobiles.
2. **Quelle est l'URL publique HTTPS du BFF `hrm-frontend` deploye** (`non verifie` dans les fichiers consultes) ? Pour les tests locaux et E2E sur emulateur Android contre le backend deploye, confirmez-vous l'usage du port `3002` (`http://10.0.2.2:3002`) ?

---

## 2. Perimetre fonctionnel (decisions actées et points mis de cote)

1. **Pointage ("entree / sortie") [MIS DE COTE]** : confirme absent cote backend et mis de cote pour l'instant sur votre instruction.
2. **Notifications (`GET /api/hrm/notifications`) [MIS DE COTE]** : mis de cote pour l'instant sur votre instruction (le Lot 4 traitera ce point uniquement apres clarification).
3. **Dossier medical employe (`/employee/medical`) [CONFIRME EN LECTURE SEULE / A CONFIRMER SI DEPOT SOUHAITE]** : suite a votre reponse `3. oui`, le module est configure en **lecture seule** (consultation des visites et certificats) pour s'aligner sur la section 3 ; confirmez-nous avant le Lot 4 si le formulaire d'envoi de certificat doit rester exclu.
4. **Onboarding / Integration [VALIDE]** : affiche en lecture seule dans l'espace Employe.
5. **Annuaire employe cote Employe (ecart E8) [VALIDE]** : masque de l'espace Employe.
6. **Creation d'employe (`POST /api/hrm/employees`, UC-01) [EXCLUS POUR L'INSTANT]** : confirme exclu jusqu'a evolution ulterieure du comportement.
7. **Priorites Admin RH 1 a 8 + signalement `H-UC-09` [VALIDE]** : ordre confirme, avec avertissement visuel si demandeur == valideur sans masquer la demande.

---

## 3. Regles hors ligne et idempotence

1. **Perimetre exact de la file hors ligne (Lots 3 a 5)** :
   - Cote backend, `IdempotencyWebFilter` couvre toutes les requetes `POST/PUT/PATCH/DELETE` sur `/api/**` portant `Idempotency-Key` pendant 24h (`MAX_BODY_BYTES = 512 KB`, rejeu des `2xx` JSON uniquement, `409` si requete en cours).
   - Malgre cette couverture technique, certaines routes BFF orchestrent plusieurs appels backend (`POST /api/hrm/employees`, creation note de frais + lignes + upload) et les decisions RH (`approve`, `reject`, `validate`, `reimburse`, `terminate`) comportent un risque de conflit metier sur etat obsolete (note : le web autorise a tort `approve`/`reject` dans `useOfflineMutation` pour `leaves`, `loans`, `expenses`, `missions`).
   - Confirmez-vous la regle suivante pour le mobile :
     - Hors ligne autorise en Lot 3 pour : soumission demande de conge (`POST /api/hrm/leaves`).
     - Hors ligne a confirmer pour Lot 4 : soumission demande d'avance (`POST /api/hrm/loans/mine`), sinon online uniquement pour eviter les incoherences multi-etapes.
     - Hors ligne strictement desactive en Lot 5 pour toutes les decisions RH, creations multi-etapes (`POST /api/hrm/employees`) et actions destructrices (`terminate`, `suspend`, `cancel`).

---

## 4. Skills et outillage manquants ou non verifies (Section 1)

Inventaire des skills presents dans l'environnement vs les 10 domaines demandes en Section 1 :
- Couverts :
  1. React Native & Expo : `react-native-patterns` (ecc) et `react-native-expert` (fullstack-dev-skills) + 8 regles `ecc/rules/react-native/`.
  2. TypeScript strict : `typescript-pro`, `react-patterns`.
  3. Stockage / securite generale : `security-review`, `security-reviewer`, `secure-code-guardian`, `security-scan`.
  6. i18n : `i18n-sync`.
  7. Accessibilite : `accessibility`.
  8. Tests unitaires / composants : `tdd-workflow`, `test-master` (`e2e-testing` / `playwright-expert` sont orientes web).
- **Manques ou couverture partielle releves** (non installes dans les plugins actifs ; je ne devine pas leur installation dans Antigravity CLI) :
  - **Mobile securite specifique OWASP MASVS / Keystore / biometrie RN** (domaines 3 & 9) : aucun skill dedie mobile/MASVS installe.
  - **Mobile offline-first / outbox / TanStack Query Persist RN** (domaines 4 & 5) : aucun skill dedie offline-first mobile installe.
  - **Accessibilite specifique React Native** (`accessibilityRole`, `accessibilityState`, TalkBack) : le skill `accessibility` est oriente web/HTML, complete seulement par `ecc/rules/react-native/`.
  - **E2E mobile Maestro / Detox** (domaine 8) : aucun skill Maestro ou Detox installe ; Maestro n'a pas ete verifie sur la machine locale (`non verifie`).
  - **Documentation officielle a jour (domaine 10)** : `documentation-lookup` repose sur Context7 MCP, absent de la session (`non verifie` ; documentation Expo consultee via recherche web lors du Lot 0).
  Souhaitez-vous installer des skills dedies (si vous me donnez la methode d'installation dans Antigravity CLI) ou que nous poursuivions avec les skills presents + verification systematique sur `docs.expo.dev`, `reactnative.dev` et le registre npm ?

---

## 5. Depot Git et structure `mobile/`

1. Le `.gitignore` place a la racine de `/home/mayega/Documents/hrm-payroll` contient `/*` (ce qui ignore `mobile/` a la racine du depot parent, comme `hrm-frontend` et `payroll-frontend` qui possedent chacun leur propre `.git`).
2. Confirmez-vous si `mobile/` doit rester un dossier non suivi dans ce repertoire avec son propre `mobile/.gitignore` (comme demande au Lot 1), ou recevoir plus tard un `git init` separe sur votre demande ?

---

## 6. Statut des outils verifies au Lot 1

- `eslint-config-expo` (`~58.0.4`), `@expo/vector-icons` (`^15.0.2`), `jest-expo` (`~58.0.17`), `@testing-library/react-native` (`^14.1.1`) et `npx expo-doctor` ont ete installes et verifies au Lot 1.
- Disponibilite d'un emulateur Android (`adb devices` / AVD) et du binaire Maestro pour le Lot 6 (`non verifie`).
