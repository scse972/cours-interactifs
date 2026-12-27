
## 📁 Organisation physique des dossiers (arborescence réelle)

```
cours-interactifs/                         # Racine du dépôt (servie sur GitHub Pages)
│
├── index.html                             # Router technique SPA → parcours/src/{slug}/
├── 404.html                               # Fallback GitHub Pages pour les routes SPA
├── package.json                           # npm run deploy → GitHub Pages
│
├── src/                                   # ★ Code source partagé (tous parcours, écrit à la main)
│   ├── js/
│   │   ├── storage.js                     #   Module central : storage (cache+sync) + staticJson
│   │   ├── cours-loader.js                #   Couche métier au-dessus de staticJson
│   │   ├── parcours.js                    #   Module multi-parcours (chargé en premier)
│   │   ├── dataStorage.js                 #   Auth, progression, UserManager
│   │   ├── main.js                        #   Utilitaires DOM, APP_BASE_URL
│   │   ├── config.js                      #   Configuration globale
│   │   ├── index.js                       #   Grille des chapitres (page d'accueil du parcours)
│   │   ├── chapitre.js                    #   Logique page chapitre
│   │   ├── chapterInit.js                 #   Init page chapitre (auth, vue formateur,
│   │   │                                  #   protection copier-coller et glisser-déposer)
│   │   ├── correctionModal.js             #   Modale de correction formateur
│   │   ├── studentCorrectionModal.js      #   Modale de correction élève
│   │   ├── studentWorkEditor.js           #   Éditeur de travail élève
│   │   ├── progressManager.js             #   Gestionnaire de progression
│   │   ├── aide.js                        #   Fiches d'aide formateur — version rédigée des
│   │   │                                  #   règles de barème et de notation
│   │   ├── qrCharge.js                    #   Format de la charge du QRCode de question —
│   │   │                                  #   source unique, partagée apprenant/formateur
│   │   ├── qrQuestion.js                  #   QRCode + nom de l'apprenant dans le bandeau
│   │   │                                  #   de question (voir "qrcode question.md")
│   │   ├── getChapterBadgeState.js        #   État des badges chapitre
│   │   ├── simulation.js                  #   Simulation apprenant (identité isolée + purge)
│   │   ├── teacherDashboard.js            #   Tableau de bord formateur
│   │   ├── teacherChapters.js             #   Gestion des chapitres (formateur)
│   │   ├── teacherStats.js                #   Statistiques (formateur)
│   │   ├── teacherStudents.js             #   Gestion des élèves (formateur)
│   │   ├── teacherSubmissions.js          #   Soumissions (formateur)
│   │   ├── teacherUsers.js                #   Utilisateurs (formateur)
│   │   ├── atelier/                       #   Mode Atelier AR (voir "mode atelier AR.md")
│   │   │   ├── atelierCodes.js            #     Codes de validation et AR (partagé apprenant/formateur)
│   │   │   ├── atelierQuestion.js         #     Vue apprenant de la consigne
│   │   │   └── suiviAtelier.js            #     Logique de l'outil de validation
│   │   ├── chapter/
│   │   │   ├── chapterBilan.js            #   Bilan de chapitre
│   │   │   ├── chapterOrdre.js            #   Ordre d'affichage des questions (option aléatoire)
│   │   │   ├── chapterPagination.js       #   Affichage question par question (Examen, Blind, Millionnaire)
│   │   │   ├── chapterSubmission.js       #   Soumission de chapitre
│   │   │   └── chapterUI.js               #   UI chapitre
│   │   ├── vendor/                        #   Bibliothèques tierces embarquées (jamais de CDN :
│   │   │   │                              #   le site doit tourner hors-ligne et en Electron)
│   │   │   ├── qrcode-generator.js        #     Générateur de QRCode (K. Arase, MIT)
│   │   │   ├── sql-asm.js                 #     Lecteur SQLite (sql.js 1.13.0, MIT), chargé à la demande
│   │   │   │                              #     par « Mes apprenants » (src/html/mesApprenants.html)
│   │   │   └── jsqr.js                      #     Lecteur de QRCode (jsQR, Apache-2.0),
│   │   │                                  #     chargé à la demande par l'outil formateur
│   │   └── core/
│   │       ├── chapterRepository.js       #   Accès données chapitre
│   │       ├── chapterRenderer.js         #   Rendu chapitre
│   │       ├── chapterSession.js          #   Session chapitre
│   │       ├── chapterState.js            #   État chapitre
│   │       ├── bareme.js                  #   Barème des questions auto (pénalité d'essais)
│   │       ├── getExamContext.js          #   Contexte examen
│   │       └── utils.js                   #   Utilitaires
│   │
│   ├── assets/css/
│   │   ├── style.css
│   │   ├── index.css
│   │   ├── chapitre.css
│   │   ├── teacher.css
│   │   ├── chapter-bilan.css
│   │   └── correction-modal.css
│   │
│   └── html/
│       ├── login.html                     #   Connexion apprenant
│       ├── teacher-login.html             #   Connexion formateur
│       ├── teacher.html                   #   Gestion parcours (formateur)
│       ├── suiviAtelier.html              #   Outil de validation en main propre (mobile, autonome)
│       └── user.html                      #   Profil utilisateur
│
├── parcours/                              # ★ Données pédagogiques (publiées par XSpro)
│   ├── cours.json                         #   Registre JSON complet de TOUS les parcours
│   │                                      #   (contient la totalité des données : chapitres,
│   │                                      #    questions, réponses, feedbacks, html incorporé)
│   │                                      #   Chargé via staticJson.get('/parcours/cours.json')
│   └── src/
│       └── chapter_template.html          #   Page unique de chapitre (?parcours=&chapitre=)
│
├── storage/                               # ★ Configuration du backend de stockage
│   ├── config.json                        #   Provider actif (copie locale de .supabase ou .local)
│   ├── config.local.json                  #   Configuration SQLite (développement local)
│   ├── config.supabase.json               #   Identifiants Supabase (production)
│   ├── provider.sqlite.js                 #   Client HTTP vers le backend SQLite local
│   ├── provider.supabase.js               #   Client HTTP vers Supabase
│   └── MIGRATION.md                       #   Notes de migration
│
├── backend/                               # ★ Serveur local (Node.js / SQLite, développement)
│   ├── server.js                          #   Serveur Express (API REST /api/data/*)
│   ├── data.db                            #   Fichier SQLite
│   ├── sync_supabase_to_sqlite.js         #   Sync Supabase → SQLite
│   └── sync_sqlite_to_supabase.js         #   Sync SQLite → Supabase
│
├── tools/                                 # ★ Outils de développement (non déployés)
│   └── generer-cours-demo.js              #   Export XSpro → parcours/cours.json (démo/secours)
│
├── tools_xlsx/                            # ★ Vestige de la chaîne Excel (non déployé)
│   └── SUPABASE_SETUP.sql                 #   Schéma SQL pour les tables app_data / parcours_data
│
├── deploiement.md                         # Documentation déploiement
├── DETAILS_VUES.md                        # Documentation vues
├── principe flux.md                       # Documentation flux de données
├── mode atelier AR.md                     # Mode Atelier AR : intention, codes, modèle de données
├── qrcode question.md                     # QRCode de question : intention, format figé de la charge utile
│
└── .gitignore
```

# 🎓 Cours Interactifs — Résumé complet de l’architecture

## Présentation générale

**Cours Interactifs** est une plateforme pédagogique web conçue pour diffuser plusieurs parcours de formation indépendants, avec :

* suivi individuel des apprenants,
* QCM interactifs,
* gestion de progression,
* tableau de bord formateur,
* fonctionnement hors-ligne,
* compatibilité GitHub Pages,
* backend interchangeable (Supabase ou SQLite).

L’application repose sur une architecture hybride :

* un **frontend statique** servi comme un simple site web,
* un **système de stockage abstrait**,
* et une **couche de données pédagogiques centralisée**.

---

# Philosophie du projet

Le projet cherche à combiner :


* simplicité de déploiement,
* faible dépendance serveur,
* fonctionnement hors-ligne,
* séparation claire entre contenu et données utilisateur,
* possibilité de fonctionner aussi bien :

  * sur GitHub Pages,
  * avec Supabase,
  * ou entièrement en local avec SQLite.

L’objectif est d’obtenir une plateforme LMS légère, portable et robuste.

---

# Architecture générale

Le projet est organisé autour de cinq grands blocs.

---

# 1. `src/` — Le moteur de l’application

Le dossier `src/` contient tout le code applicatif écrit à la main :

* authentification,
* affichage des chapitres,
* moteur de QCM,
* gestion de progression,
* dashboard formateur,
* synchronisation hors-ligne,
* gestion du stockage,
* rendu de l’interface.

C’est le cœur fonctionnel de l’application.

Le code est mutualisé pour tous les parcours.

---

# 2. `parcours/` — Les données pédagogiques

Le dossier `parcours/` contient les ressources pédagogiques statiques :

* liste des parcours,
* chapitres,
* questions,
* réponses,
* feedbacks,
* contenu HTML.

La totalité du contenu pédagogique est centralisée dans :

```text id="7v50m2"
/parcours/cours.json
```

Ce fichier agit comme un registre global des parcours.

Il est produit par **XSpro** (`publishParcours.js`), seule source de vérité du format. Le fichier
statique versionné ici sert de jeu de démonstration et de secours ; voir « Génération du contenu
pédagogique » plus bas pour le régénérer.

---

# 3. `storage/` — Couche d’abstraction du stockage

Le projet ne dépend pas directement d’un backend spécifique.

Le stockage passe par une couche d’abstraction capable d’utiliser :

* Supabase,
* ou SQLite.

Le provider actif est choisi dynamiquement via :

```text id="j7xyul"
storage/config.json
```

Le reste de l’application ne sait jamais quel backend est utilisé.

---

# 4. `backend/` — Serveur local Node.js

Le backend local sert principalement au développement.

Il fournit :

* une API REST,
* une base SQLite,
* des routes de lecture/écriture,
* des scripts de synchronisation avec Supabase.

Cette partie n’est pas déployée sur GitHub Pages.

---

# 5. Génération du contenu pédagogique

Le contenu est créé et publié depuis **XSpro**, qui écrit `cours.json` dans `parcours_data`
(voir `publishParcours.js` côté XSpro — source de vérité unique du format).

`parcours/cours.json` reste la source **prioritaire** lue par `staticJson` : il sert de jeu de
démonstration et de secours quand la base est vide. Pour le régénérer à partir d'un export XSpro :

```bash
node tools/generer-cours-demo.js "chemin/vers/export.json"
```

Le script appelle `buildParcours()` de XSpro plutôt que de réimplémenter le format — il exige donc
un dépôt XSpro accessible (`--xspro <chemin>`, défaut `../XSpro`). C'est un outil de développement,
jamais utilisé au déploiement.

L'ancienne chaîne Excel est démantelée : le générateur Python (`tools_xlsx/generate_chapters.py`), les
fichiers `.xlsx` source et la copie legacy du template de chapitre ont été supprimés. Le générateur
produisait un format antérieur au tableau `items`, que le template de chapitre ne sait plus afficher.
`tools_xlsx/` ne conserve que le schéma SQL.

Le contrat d'autorat pour l'IA (`parcours/model/modelChapitre.json`) a également été retiré : la
définition des types, règles et corrections vit désormais uniquement dans `manifest_parcours.js` côté
XSpro, seule source de vérité.

---

# Isolation des parcours

Chaque parcours est totalement indépendant :

* progression,
* utilisateurs,
* statistiques,
* configuration,
* chapitres.

Un élève connecté à un parcours :

* ne voit jamais les autres,
* ne partage aucune donnée avec eux.

Le système fonctionne avec des tokens isolés par parcours :

```text id="p7ktvw"
nsi-term:STU001
math-2de:STU001
```

sont deux utilisateurs distincts.

---

# Fonctionnalités principales

## 👨‍🎓 Côté élève

* connexion par token,
* progression sauvegardée,
* QCM interactifs,
* validation des chapitres,
* feedback immédiat,
* travail hors-ligne,
* reprise automatique,
* consultation des corrections.

---

## 👨‍🏫 Côté formateur

Le tableau de bord permet :

* suivi individuel,
* statistiques globales,
* correction des réponses ouvertes,
* verrouillage des chapitres,
* mode du chapitre (Découverte, Examen, Blind, Millionnaire, Atelier AR, Consigne),
* dates limites,
* gestion des utilisateurs,
* import/export CSV.

---

# ⭐ Barème et bilan

La **pénalité d'essais** dissuade la réponse au hasard : une bonne réponse du premier coup rapporte
tout le barème, chaque tentative ratée en retire une part — d'autant plus grande qu'il y avait peu de
choix. La pénalité vaut `2 × barème / (options − 1)`, ce qui ramène à **zéro l'espérance d'un
apprenant qui répond entièrement au hasard**, quel que soit le nombre de choix. Une question peut
donc valoir des points négatifs, mais **le total des questions auto ne descend jamais sous zéro** :
un mauvais résultat sur les QCM ne vient pas manger les points gagnés ailleurs. Source unique :
`src/js/core/bareme.js`.

Le **bilan** répond à une seule question : entre quelles bornes la note va-t-elle finir ? Chaque
question apporte un intervalle de points — une question corrigée apporte une valeur fixe, une
question en attente apporte « entre zéro et son barème » — et on somme. Les bornes **se resserrent
d'elles-mêmes** à mesure que l'apprenant répond et que le formateur corrige ; quand tout est corrigé,
elles se rejoignent et le bilan n'affiche plus qu'une note.

La fourchette intègre la pénalité automatique de cours non lu, mais **jamais le bonus ou le malus que
le formateur saisit lui-même** : ce que l'apprenant peut déduire reste une note théorique.

Ces règles sont rédigées en français dans `src/js/aide.js`, atteignables par les icônes ⓘ du tableau
de bord — c'est là qu'il faut aller avant de lire le code. **Documentation technique complète :
`DETAILS_VUES.md`**, sections « Barème des questions auto-corrigées » et « Le bilan de chapitre ».

---

# Modes de chapitre

Un mode est une **politique de chapitre** choisie par le formateur, indépendante du contenu : le même
chapitre peut être joué dans un mode différent d'une classe à l'autre. Il est stocké dans
`slug:config:chapter_config` (`chapterMode`), figé par apprenant au premier démarrage
(`frozenChapterMode`), et résolu par la source unique de vérité `src/js/core/getExamContext.js`.

| Mode | Icône | Principe |
|---|---|---|
| Découverte | 📖 | Feedback immédiat, l'apprenant peut réessayer |
| Examen | 📝 | Pas de feedback, enregistrement en temps réel, tout se verrouille au rendu |
| Blind | 🥽 | Aucun retour pendant la saisie. Au rendu, l'apprenant voit sa note — ou une fourchette, tant que des réponses rédigées attendent la correction — **sans savoir où il s'est trompé**, puis valide définitivement ou recommence, **autant de fois qu'il veut** — chaque tentative pouvant coûter des points (voir « Pénalité par tentative »). Une erreur vaut 0, jamais de points négatifs |
| Millionnaire | 💰 | Une réponse fausse vaut 0 (elle n'est pas enregistrée, aucun point retiré) et ouvre un choix : **recommencer** (questions auto et semi-automatiques remises à zéro, manuelles conservées) ou **rendre la copie**. **Pas de reprise** : revenir sur le chapitre, même par un simple rechargement, repart d'une tentative neuve |
| Atelier AR | 🧾 | Les questions ouvertes se valident **en main propre**, par échange de codes — dans l'application |
| Consigne | 📋 | Travail **sur papier** : feuille nominative imprimable avec un QRCode par question. Côté élève, rien ne change (comportement Découverte) ; côté formateur la correction est accessible **même sans rendu**, les champs vides étant normaux |
| Entraînement | 🔁 | Se rejoue à volonté, à blanc, en style examen ; « Terminer » donne la note, le corrigé et des étoiles (★ 14, ★★ 16, ★★★ 18, ★★★★ 20 sur 20) ; seul le meilleur résultat est gardé, dans `student_<jeton>_entrainement` ; avec un tirage, x questions neuves à chaque fois. **Aucune écriture** dans les progressions (`chapter/chapterEntrainement.js`) ; le mode est lu sur la config en direct, jamais figé. Pas de date limite. Dans les suivis, « Entraînement » au lieu de « Non commencé » |

## 📋 Le mode Consigne et sa feuille imprimable

Chapitre travaillé **sur papier**. Côté élève, rien ne change : comme Atelier AR, le mode
obtient le comportement Découverte par absence des autres drapeaux, et aucun fichier de la
vue élève ne le teste. Tout se joue côté formateur, en trois points.

**La correction est accessible sans rendu.** L'apprenant n'a pas composé dans
l'application, donc il ne rend rien. Le filtre de « 📬 Rendus à corriger » s'ouvre au mode,
et ces copies sont regroupées dans le filtre dédié « 📋 Consignes (papier) » — elles ne
comptent pas dans le badge de l'onglet, sans quoi elles y figureraient en permanence.

**Les champs vides sont normaux.** Une question sans réponse vaut `null` (« ⏳ À corriger »)
au lieu de 0, quel que soit son type ; chaque question reçoit une case « Traité », décochée
tant que rien n'a été relevé ; et la pénalité de cours part de **0** au lieu de −2, puisque
le cours a été validé sur papier. Le formateur garde la main via le champ Bonus/Pénalité.

**La feuille est nominative et imprimable** (`src/js/teacherConsignePrint.js`) : un jeu de
pages par apprenant, un QRCode par question, à scanner depuis « ✍️ Correction en salle ».
Le nom est rappelé **en vertical à gauche de chaque QRCode**, un mot par colonne : le
formateur sait à qui est la feuille sans revenir à la page de garde, deux apprenants ne
peuvent plus échanger discrètement, et la feuille se lit comme personnelle.
Deux choses à savoir :

* **Les QRCodes sont optionnels** : la case « Imprimer les QRCodes » est cochée par défaut
  et se décoche. Sans eux, la feuille reste nominative par sa page de garde, le nom accolé
  disparaît avec les QRCodes, et la correction passe par les voies habituelles. Le mode
  garde donc tout son intérêt pour qui ne veut pas du scan.
* **Depuis n'importe quelle adresse** : l'empreinte des QRCodes passe par `sha256Hex()`
  (`storage.js`), qui retombe sur un SHA-256 en JavaScript pur là où `crypto.subtle` manque
  (adresse locale en `http://192.168.…`). Même empreinte, donc mêmes QRCodes. Seul le scan
  par **caméra** exige encore HTTPS.
* **Imprimer crée le suivi** des apprenants qui n'ont pas ouvert le chapitre, via
  `ProgressManager.initChapter()` — donc avec `frozenAt` et `frozenChapterMode` posés
  ensemble. C'est indispensable : sans cette entrée, la copie papier n'est visible d'aucune
  des deux applications. Le QRCode, lui, n'écrit rien : sa charge est autoporteuse.

## 🎲 Option « ordre aléatoire »

Proposée aux modes **Examen, Blind et Millionnaire**, et seulement pour les chapitres **entièrement
auto-corrigés** : mélanger des questions dont certaines attendent une correction manuelle n'apporte rien
et brouillerait la lecture du formateur. Cochée par défaut en Millionnaire, où l'ordre fait partie du
jeu ; à activer soi-même dans les deux autres. Stockée dans `chapter_config` (`ordreAleatoire`).

Une seule règle d'ordonnancement, pour les trois modes : **les questions déjà répondues d'abord**, dans
l'ordre où elles l'ont été, **puis les autres tirées au sort**. Rien n'est mémorisé — l'ordre est
recalculé à chaque affichage. Ce qui est fait reste devant, ce qui reste à faire change de place ; et
comme le tirage est propre à chaque apprenant, la copie sur l'écran du voisin devient malcommode.

Les blocs de cours ne bougent pas : seules les questions permutent entre elles. Les vues formateur
(modale de correction, bilan) conservent toujours l'ordre publié — le formateur a besoin d'une référence
stable, pas de l'ordre vu par tel apprenant. Voir `src/js/chapter/chapterOrdre.js`.

## 📄 Option « question par question »

Proposée aux modes **Examen, Blind et Millionnaire**, sans condition sur le type de correction — afficher une question
ouverte seule à l'écran ne pose aucun problème. Décochée par défaut : elle change toute l'expérience.
Stockée dans `chapter_config` (`questionParQuestion`).

Un écran = un élément, **blocs de cours compris** : sans cela un long cours resterait affiché au-dessus
de chaque question. Navigation libre **dans les deux sens** (boutons, et flèches gauche/droite du
clavier hors champ de saisie) : aucune étape ne verrouille la suivante.

Rien n'est mémorisé là non plus. À l'ouverture on se place sur la **première étape non faite** —
question sans réponse, ou cours à valider non validé — ce qui est déduit des réponses déjà
enregistrées, pas d'un avancement stocké. Sans cela l'apprenant devrait recliquer autant de fois qu'il
a déjà répondu de questions.

Dès que la copie est rendue, ou le chapitre verrouillé, la pagination s'efface : la relecture se fait
d'un seul tenant. Voir `src/js/chapter/chapterPagination.js`.

## 🔁 Pénalité par tentative (Blind, Millionnaire)

Trois réglages de `chapter_config`, figés sur la progression au premier démarrage comme le mode
(`frozenPenaliteTentative`, `frozenNotePlancher`, `frozenNoteRetenue`) — c'est aussi ce qui les rend
lisibles par le modal de correction et par XSpro, qui ne voient pas `chapter_config` :

| Clé | Défaut | Effet |
|---|---|---|
| `penaliteTentative` | 1 | points sur 20 retirés par nouvelle tentative |
| `notePlancher` | 10 | filet **conditionnel** : acquis seulement si une tentative de rang inférieur a atteint cette note (brute) ; alors toute tentative suivante vaut au moins le plancher. Sinon, règle pure de `noteRetenue`. 0 : pas de filet |
| `noteRetenue` | `derniere` | ou `meilleure` : la meilleure tentative, pénalité comprise |

`chapter.tentative` est le numéro de la tentative en cours (absent = 1). Il avance à chaque
« Recommencer », au rechargement d'un Millionnaire commencé (réponse auto ou semi), et au nouveau
rendu d'un Blind dont le bilan a déjà été montré. Chaque tentative close est archivée dans
`chapter.tentativesPassees` (questions auto et semi ; les manuelles, conservées, sont communes à
toutes) — c'est ce qui permet de retenir la meilleure.

**À la correction, la formule de la note ne change pas** (points → /20 → arrondi → bonus/pénalité
→ borne 0..20) : l'effet des tentatives est **proposé dans le bonus/pénalité**, comme la pénalité de
cours, et c'est par là seulement qu'il compte. Tant que le formateur n'a rien saisi,
`correctionModal.penaliteAutomatique()` propose −2 (cours obligatoire non lu) + l'ajustement des
tentatives (`ajustementTentatives()` : note de la tentative retenue, pénalisée et relevée au
plancher s'il est acquis, moins la note de la copie affichée — un **bonus** en mode meilleure note
quand une tentative passée valait mieux, ou quand le filet relève), et remplit l'appréciation (« 🔁 4 tentatives — retenue dernière :
n°4 (1 pt par tentative, plancher 10/20) : −3 pt »). La valeur suit la copie tant que le formateur
n'y touche pas (`data-auto`), puis sa saisie fait foi ; l'enregistrement la fige dans
`coursePenalty` / `coursePenaltyComment`. XSpro en porte une copie (`penaliteProposeeXS`), qui
pré-remplit sa barre Bonus/Pénalité. L'**historique des tentatives** (date, note, note après
pénalité, tentative retenue) reste affiché en lecture seule, indépendamment de l'appréciation :
bloc 🔁 de la section Bonus / Pénalité du modal (`historiqueTentatives`), badge 🔁 avec infobulle
dans XSpro (`majBadgeTentativesXS`). Avant correction, les bilans de l'apprenant appliquent la même
règle théorique (`core/bareme.js` : `reglesTentatives`, `penaliserTentative`, `noterTentatives`,
`retenirTentative`, `plancherAcquis`, `meilleurePossible`) — le filet se décide dans
`noterTentatives`, qui parcourt les tentatives par rang (les archives sont donc notées dans les deux
modes). L'apprenant voit, au moment de choisir, ce qu'il garde s'il s'arrête et la
meilleure note encore possible (`ChapterBilan.encadreTentatives`). Limite : en mode meilleure note,
une semi d'une tentative close restée en attente de correction compte 0.

**Remettre le compteur plus bas** : le menu ✏️ du suivi des apprenants
(`TeacherStudents.resetAttemptCounter`) propose « 🔁 Réinitialiser le compteur d'essais » quand
`chapter.tentative > 1`. Le formateur choisit un numéro N inférieur ; `chapter.tentative` devient N
(absent si N = 1), les archives de rang ≥ N et `tentativeRetenue` sont supprimées. Ni `updatedAt`
(il appartient à l'apprenant), ni `frozen*`, ni le statut de rendu ne bougent ; une correction déjà
enregistrée n'est pas recalculée.

## 🎯 Option « questions tirées » (20/10/2026)

Proposée aux modes **Examen, Blind et Millionnaire** : `chapter_config.nombreQuestions` = x. Chaque
apprenant reçoit x questions tirées au hasard parmi les questions **valides** du chapitre
(`isQuestionValid`), à son **premier démarrage** ; la liste est figée dans son chapitre
(`questionsTirees`, à côté des `frozen*`) et sa progression ne contient que ces questions. x ≥ y, 0,
vide, ou un autre mode : `null` = toutes. Tirage Fisher-Yates sur `crypto.getRandomValues`, liste
remise dans l'ordre publié (l'ordre aléatoire, s'il est coché, mélange ensuite).

**Une seule source** : `questionsDuChapitre(chapterConfig, chapitre)` (`progressManager.js`) remplace
`chapterConfig.questions` partout — page (les sections non tirées sont retirées du DOM et les titres
renumérotés 1..x, `retirerQuestionsNonTirees`, `chapitre.js`), bandeau, bilans, corrigé, modale de
correction, rendus, correction en salle, et XPro. La note sur 20, `maxPoints`, `questionCount` et
`progressItemCount` portent sur les questions tirées ; l'avancement atteint donc 100 %.

Gel : `initChapter` tire ; `gelerContexteChapitre` tire pour une entrée créée d'avance et retire les
questions non tirées ; `degelerContexteChapitre` remet `questionsTirees` à `null` ;
`ensureChapterInitialized` ne rajoute que les questions de l'apprenant. Recommencer (Blind,
Millionnaire) garde le tirage : les tentatives se comparent sur les mêmes questions. Réinitialiser
(tableau de bord, XPro) refait le tirage. Une question tirée puis retirée de la publication est
ignorée ; une question ajoutée après le tirage n'est jamais proposée à cet apprenant. En vue
formateur, un apprenant qui n'a pas démarré n'a pas de tirage : toutes les questions s'affichent.
Banc : `scripts/test-tirageQuestions.js`.

### Entraînement sur un chapitre corrigé (21/10/2026)

Correction publiée, mode Découverte, Examen, Blind ou Millionnaire : « 🔁 S'entraîner » (carte du
chapitre, page corrigée) rouvre la page avec `?entrainement=1`. Le chapitre est refait à blanc, en
style examen ; avec un tirage x parmi y, x questions **neuves** à chaque entraînement (pas
forcément celles de la copie), sinon toutes ; « 🏁 Terminer
l'entraînement » donne la note sur 20 des questions auto et semi, juste/faux, bonne réponse et
explication. **Rien n'est écrit** — ni progression, ni `cours.json`, ni `chapter_config` : la page
travaille sur un clone vidé de la progression et `saveProgress` rend la main
(`ChapterSession.entrainement`). Module `src/js/chapter/chapterEntrainement.js`, banc
`scripts/test-entrainement.js`.

### Les étoiles du mode Entraînement (27/11/2026)

En mode de chapitre « 🔁 Entraînement » seulement (pas sur un corrigé rejoué), « 🏁 Terminer
l'entraînement » donne des étoiles selon la note sur 20 de l'essai : 20 → ★★★★, 18 ou plus → ★★★,
16 ou plus → ★★, 14 ou plus → ★, en dessous aucune. Le chapitre n'a pas de note : seul le
**meilleur** résultat est gardé (note, étoiles, nombre d'essais, dernière note), jamais en baisse,
dans une clé à part de l'élève, `<slug>:<jeton>:student_<jeton>_entrainement` —
`{ version: 1, chapitres: { <id>: { meilleureNote, etoiles, essais, derniereNote, majLe } } }`.
La progression, le mode figé et `cours.json` restent intacts. La carte du chapitre montre les
meilleures étoiles à côté du badge. XPro les lit (progression de l'apprenant) et peut les reporter
dans le suivi des évaluations, en texte, sans toucher à la note auto. Fonctions pures
`etoilesPourNote`, `etoilesTexte`, `fusionnerEssai` de `chapterEntrainement.js`.

## 🤖 Option « anti-IA »

Proposée aux modes **Examen, Blind et Millionnaire**, et **active par défaut** en « Intitulés
temporaires » : un chapitre dont la clé est absente est protégé, « Désactivé » s'enregistre comme
`null` — un choix explicite. Le défaut se décide à un seul endroit, `niveauAntiIA()`
(`core/utils.js`), lu par la page apprenant comme par la carte formateur. Stockée dans
`chapter_config` (`antiIA`), avec quatre niveaux choisis par un menu sur la carte du chapitre :

| Valeur | Libellé | Questions masquées | Lecture de l'énoncé |
|---|---|---|---|
| `tous-persistant` | Intitulés persistants | toutes | clic → affiché **en place**, remasqué au clic hors de la question |
| `tous-temporaire` | Intitulés temporaires | toutes | survol → **fenêtre** posée par-dessus, fermée dès que le pointeur en sort |
| `auto-persistant` | Auto-corrigés persistants | auto et semi | comme `tous-persistant` |
| `auto-temporaire` | Auto-corrigés temporaires | auto et semi | comme `tous-temporaire` |

Une seule question est lisible à la fois, et quitter la fenêtre ou l'onglet remasque tout. La
fenêtre du niveau temporaire ne décale rien : la mise en page reste celle du voile, la fenêtre
recouvre ce qui suit. Elle ne s'ouvre qu'après un court arrêt du pointeur (`DELAI_SURVOL_MS`,
300 ms) : un balayage de la souris — vidéo de l'écran, agent qui déplace le pointeur — ne révèle
rien. Sans survol possible (tactile), un toucher l'ouvre et un toucher ailleurs la
ferme ; au clavier, elle suit le focus du voile. L'indication n'y figure que si l'apprenant l'a
ouverte. Les blocs de cours ne sont jamais masqués. Le but : priver
un agent IA intégré au navigateur, ou une capture d'écran, de l'énoncé complet du chapitre.

**Masquer, c'est retirer du DOM** : l'intitulé et l'indication partent dans une `WeakMap` indexée
par la section, **privée** (fermeture du module, rien sur `window` ne la rend), et ne reviennent
dans la page que révélés — un simple flou laisserait le texte à la portée d'un agent. Le voile est
un `div role="button"`, pas un `<button>`, pour survivre au verrouillage qui désactive tous les
boutons au rendu : la relecture d'une copie rendue reste masquée. L'énoncé affiché ne se
sélectionne pas (`user-select: none`). Rien n'est figé par apprenant ; ni la vue formateur ni les
modales de correction ne sont concernées.

**Vue formateur et simulation** : `teacher_view=true` et `simulation=true` ne valent qu'avec une
session formateur dans l'onglet (`sessionStorage.teacher_authenticated`, posé par
`teacher-login.html`) — seul juge `Parcours.estVueFormateur()` / `identiteParUrl()`
(`parcours.js`), relayé par `chapterInit.js`, `chapitre.js`, `chapterAntiIA.js`, `choixOrdre.js`,
`qrQuestion.js`, `progressManager.js` et `Simulation.active()`. Sans session, le paramètre est
ignoré et la page se comporte en élève. Avant le 19/10/2026, un élève qui ajoutait le paramètre à
l'URL avec son jeton obtenait sa copie en clair sur le site personnel (où `users_list` se lit sans
session).

**Captures d'écran** : une page web ne peut pas les empêcher — Windows prend l'image avant de
prévenir le navigateur. Trois parades, dans `chapterAntiIA.js` :
- l'énoncé affiché (fenêtre ou affichage en place) porte un **filigrane nominatif et daté** (tuile
  SVG en fond : nom et classe lus dans `.student-name` / `.student-class`), qui fait d'une capture
  diffusée une capture signée ;
- le **presse-papiers est écrasé** par le message du blocage copier (`window.ANTI_COPY_MSG`,
  `chapterInit.js`) à chaque affichage d'un énoncé, au relâchement d'Impr. écran (la capture y est
  déjà : perdue) et au retour du focus quand la page l'a perdu pendant qu'un énoncé était affiché,
  ou dans les 1,5 s qui suivent sa fermeture (Win+Shift+S et l'Outil Capture volent le focus avant
  de remplir le presse-papiers). Chrome et Edge acceptent l'écriture dès que la page a le focus ;
  Firefox et Safari exigent un geste, l'écriture refusée est rejouée au prochain clic ou touche.
  Coût assumé : un texte copié ailleurs se colle avant de relire un énoncé. Jamais en simulation ;
- tout se remasque à la perte du focus, à l'onglet caché et avant impression (`beforeprint`,
  `@media print`).
Un navigateur piloté (`navigator.webdriver`) n'affiche jamais les énoncés.
**Limites** : la photo au téléphone, l'enregistrement vidéo (le délai de survol en limite le
rendement), le fichier que l'Outil Capture enregistre de lui-même, les bonnes réponses
(`data-correct-answers`) dans la page, et `cours.json`, public et en clair — un script a tout.
Voir `src/js/chapter/chapterAntiIA.js`.

## 🚪 Option « sortie de page pénalisée »

Décision de l'utilisateur (17/11/2026). Proposée aux modes **Examen, Blind et Millionnaire**,
**désactivée par défaut** (sortir est permis) : interrupteur « 🚪 Sortie de page pénalisée » de la
carte du chapitre (`sortiePage` dans `chapter_config`), réglable aussi dans XPro (colonne 23 de
« Gestion des chapitres », choix « Pénalisée » / « Permise », « — » = permise ; publiée et
reprise par Rafraîchir). Les libellés disent l'effet : « Oui / Non » était ambigu (sortir permis ?
ou surveillé ?). Figée pour chaque apprenant à son premier démarrage (`frozenSortiePage`,
`progressManager.js`) : qui a commencé sans être prévenu n'est pas pris en cours de route.

- **Une sortie** = la page cachée (`document.hidden`) ou sans le focus (`document.hasFocus()`)
  **plus de 3 s** (`Bareme.SEUIL_SORTIE_PAGE_MS`, strict ; 5 s jusqu'au 18/11/2026). En dessous,
  rien : c'est le filtre des pertes de focus accidentelles. Ce seuil n'est **jamais annoncé**, ni à
  l'apprenant ni au formateur (décision du 18/11/2026) : aucun texte du site ni de XPro ne le cite,
  la ligne 🚪 non plus, et le message au retour ne dit pas la durée de la sortie. Les événements `blur` / `focus` / `visibilitychange` réagissent
  tout de suite, un relevé chaque seconde rattrape le reste (quitter l'application depuis une
  `<iframe>` de la page, que seule l'iframe apprend).
- **Enregistrée** dans la progression : `chapter.sortiesPage = [{ le, dureeS, tentative }]`, champ
  de l'apprenant (pas dans `CHAMPS_CHAPITRE_FORMATEUR`). Elle s'écrit dès la confirmation, même si
  l'onglet est fermé ensuite ; au retour, sa durée est complétée. Page gelée (téléphone) :
  confirmée au retour par l'écart d'horloge, sans doublon.
- **Sanction** : **3 points sur 20 par sortie, valeur par défaut** (`Bareme.PENALITE_SORTIE_PAGE`),
  **cumulés sur toutes les tentatives**. Comme les tentatives, le retrait est **proposé** dans le
  bonus/pénalité (`correctionModal.penaliteAutomatique`), avec une ligne `🚪 n sorties de la page
  (jj/mm hh:mm, durée ; …) : -x pt` dans le bloc `⟦Auto : …⟧` — à côté des lignes 📚 et
  🔁, le texte du formateur épargné (`Bareme.fusionnerAuto`) ; le formateur fixe la sanction. La case
  bonus/pénalité descend désormais à −20.
- **Prévenu, sans montant** (décision du 17/11/2026) : bandeau et fenêtre à l'ouverture (après la
  fenêtre Millionnaire), fenêtre au retour de chaque sortie. L'apprenant lit que sortir est
  **interdit**, enregistré, signalé et **sanctionné**, jamais un chiffre : les 3 points ne sont
  qu'une proposition. Pour la même raison, ses bilans ne retirent rien de leurs estimations et le
  disent (« la sanction sera appliquée à la correction »). Une fenêtre déjà ouverte (confirmation de rendu) n'est jamais remplacée : le
  message attend sa fermeture.
- **Pas une sortie** : le focus dans une `<iframe>` de la page, le sélecteur de fichier natif (pause
  d'une minute au plus depuis le clic sur un `input[type=file]`), quitter le chapitre par un lien.
- **Inerte** : vue formateur, simulation, entraînement, progression illisible, copie rendue, validée
  ou verrouillée.
- **Limites** : un second écran, un téléphone, une fenêtre posée par-dessus sans clic ne font pas
  perdre le focus à la page.

Module `src/js/chapter/chapterSortiePage.js`, banc `scripts/test-chapterSortiePage.js`. XPro porte
une copie de la règle (`commentaireAuto.js`, `sortiesPage`) : `scripts/test-commentaireAuto.js` passe
la même table aux deux.

## 🧾 Le mode Atelier AR

C'est un mode Découverte dans lequel les questions **ouvertes à correction manuelle** deviennent des
consignes : un travail réalisé hors écran, que l'apprenant vient faire valider auprès de son formateur.

1. L'apprenant rédige son compte rendu, se positionne sur une échelle à trois niveaux, puis se déclare
   prêt — ce qui produit un **code de validation** de 6 caractères.
2. Le formateur ouvre `src/html/suiviAtelier.html` (page mobile autonome), saisit ce code, voit le
   travail, attribue des points et une appréciation, et obtient un **AR** de 8 caractères qu'il dicte.
3. L'apprenant saisit l'AR : les points s'inscrivent alors dans sa progression.

L'objectif est pédagogique — rendre l'échange obligatoire — et c'est ce qui explique la mécanique :
l'outil de validation n'écrit pas `teacherScore` mais des champs d'attente (`arPoints`,
`arAppreciation`), et **c'est la saisie de l'AR qui les promeut** dans le calcul. Aucun masquage de note
n'est donc nécessaire : les points ne sont pas cachés, ils ne sont simplement pas encore dans le champ
que le calcul regarde. Au moment de rendre sa copie, l'apprenant est averti nommément des consignes qui
partiront à 0 point faute d'AR.

**Sortir une question du rituel — la règle « Texte non vide ».** Comme le coller n'est autorisé que dans
les questions ouvertes à correction manuelle (voir plus bas), on passe parfois une question en correction
manuelle *uniquement* pour permettre le collé, sans vouloir d'AR. La règle **« Texte non vide »**
(`texte(10)`) dit exactement cela : la question reste ouverte, corrigée à la main, le collé y est
autorisé, mais elle n'affiche **aucun bloc de validation** et ne figure pas dans l'avertissement des
0 points. La règle **« Texte »** (ou aucune règle) reste celle des consignes. Le choix est cohérent :
une consigne se juge en présence, pas au compteur de caractères. Attention, « Texte non vide » impose un
**minimum de 10 caractères** pour enregistrer la réponse.

**Documentation complète : `mode atelier AR.md`** (intention, format des codes, modèle de données,
limites assumées). À lire avant toute modification : plusieurs choix y sont contre-intuitifs et
protègent la fonction du dispositif.

---

# 🔳 QRCode de question

Le bandeau de **chaque question**, dans tous les modes, porte une petite vignette QRCode et le **nom
de l'apprenant**. Le nom identifie de visu l'écran devant lequel on se trouve ; le QRCode, scanné
depuis l'outil formateur, désignera exactement une question d'un apprenant et y ouvrira la saisie
d'un commentaire de question, d'un commentaire général de chapitre et de points.

C'est le même service que le mode Atelier AR, **sans son rituel** : là-bas la dictée d'un code à
6 caractères est lente à dessein, ici on veut aller au plus court.

La charge utile est **autoporteuse** — rien n'est écrit en base, contrairement aux tickets Atelier :

```text
XSQ1|{slug}|{empreinte}|{chapitreId}|{questionId}
```

L'`empreinte` est un SHA-256 de `slug:token` tronqué à 12 caractères, **et non le token** : celui-ci
est l'identifiant de connexion de l'apprenant, on ne le publie pas en lisible-machine sur tous les
écrans de la salle. L'outil formateur le résout via `{slug}:teacher:users_list`.

La vignette fait la hauteur exacte de la pastille de points — **le bandeau ne grandit pas** — et
n'est donc pas scannable à cette taille : c'est une affordance, un clic ouvre le QRCode en grand et
c'est celui-là qu'on scanne. Le QRCode est masqué en vue formateur, à l'impression, et dès que
l'apprenant n'est pas identifiable ; il est affiché en simulation apprenant.

La bibliothèque de génération est **embarquée** dans `src/js/vendor/` : pas de CDN, le site doit
tourner hors-ligne et en Electron sur `file:`.

### Le pendant formateur

L'outil qui lit cette charge est **« ✍️ Correction en salle »** (`src/html/suiviAtelier.html`), la
page mobile du mode Atelier AR, enrichie plutôt que doublée — l'ancien libellé « Suivi Atelier »
décrivait ce qu'elle faisait, pas ce qu'elle fait. Le fichier garde son nom : `XSpro/main.js` teste
cette URL pour accorder l'accès au stockage à la popup.

On y entre de trois façons :

- **le code de validation** dicté par l'apprenant, comme avant ;
- **la charge d'un QRCode**, lue par la caméra (hors XSpro) ou collée — la modale d'agrandissement
  affiche la chaîne en clair avec un bouton « 📋 Copier », sans quoi le champ de saisie réclamerait
  un texte que personne ne peut lire ;
- **la liste** : apprenant → chapitre → question, lue depuis `cours.json`, avec une pastille d'état
  par question. C'est le seul chemin sans QRCode ni caractères à saisir — celui qu'on prend devant
  un écran en veille, ou depuis son bureau.

L'écran d'évaluation porte **deux boutons**, jamais un bouton qui change de sens :

| Bouton | Quand | Ce qu'il écrit |
|---|---|---|
| `Valider et générer l'AR` | seulement sur une consigne d'un chapitre joué en Atelier | les champs d'attente du rituel, inchangé |
| `Enregistrer la correction` | toujours | `teacherScore`, `teacherComment`, comme depuis le tableau de bord |

S'y ajoute le **commentaire général du chapitre**, avec son propre bouton : on doit pouvoir commenter
l'activité sans toucher à la note d'une question.

**Rien de tout cela ne change ce que voit l'apprenant.** Les règles de visibilité existantes
s'appliquent inchangées, et aucune mise à jour n'est poussée sous ses yeux : s'il rouvre son
chapitre, il retrouve l'état qu'il aurait eu si le formateur avait commencé à corriger sa copie
depuis le tableau de bord. C'est vrai par construction — corriger une question ne peut pas faire
basculer un chapitre en `validated`, seul état qui lui ouvre le corrigé.

Deux ajustements ont malgré tout été nécessaires, internes au mode Atelier : un **4ᵉ état de
consigne** (`corrigee`) pour les consignes notées hors rituel, et le **bilan** qui compte désormais
les points manuels quand l'apprenant les connaît déjà — il annonçait « ⏳ En attente, +0 » une
consigne dont le bloc affichait « 8 / 10 » deux écrans plus haut.

**Documentation complète : `qrcode question.md`** (intention, format figé de la charge utile, règles
d'affichage, outil formateur, ce qui reste à faire). Le format de la charge utile est imprimé sur
tous les écrans : à lire avant d'y toucher.

---

# 👁 Simulation apprenant

Dans la vue **Gestion des chapitres**, une icône 👁 placée après la pastille de statut ouvre le chapitre
**dans un nouvel onglet, tel qu'un apprenant le verra** : le mode et ses règles, l'ordre des questions,
la pagination, les consignes, la protection copier-coller. L'interface est **vivante** — on répond, on
valide, on rend la copie, on voit le bilan. Un bandeau le rappelle en permanence.

## Enregistrer puis purger, plutôt que neutraliser

La persistance ne passe pas par un point unique : les écritures vont par paires (`saveProgress` **et**
un `storage.set` explicite sur la même clé, en cinq endroits), une simple lecture alimente le cache
localStorage, et la file hors-ligne rejoue plus tard ce qui n'a pas pu partir. Neutraliser tout cela
ferait tourner le code dans des conditions qu'il ne rencontre jamais en vrai — et un simulateur qui
simule mal ne sert à rien.

La simulation laisse donc le code **écrire normalement**, sous une identité isolée, et purge.

| Aspect | Choix |
|---|---|
| Identité | `SIMU001`, « Simulation formateur », `type: 'student'` + indicateur `simulation: true` |
| Transport de l'identité | Par l'URL (`?simulation=true&student_id=SIMU001`), comme l'aperçu formateur — **la session de l'onglet n'est jamais écrite** |
| Moment de la purge | **À l'entrée**, jamais à la sortie : un onglet fermé brutalement n'exécute aucun nettoyage |
| Portée de la purge | Progression, clés annexes de l'apprenant, AR et **tickets** du mode Atelier, opérations encore en file de synchronisation |
| Visibilité | L'apprenant de simulation n'apparaît dans les vues formateur que s'il a une **activité** — pas seulement une progression, qui est recréée vide à chaque ouverture |

La purge est **déterministe d'abord** : elle vise des clés connues d'avance, et lit la progression pour
retrouver les tickets Atelier dont le code est aléatoire. L'énumération des clés (`storage.keys()`) ne
sert que de balayage complémentaire — elle n'est pas garantie par tous les backends, et une purge qui en
dépendrait échouerait en silence.

**Hypothèse assumée :** un seul formateur simule à la fois sur un parcours donné. L'authentification
formateur étant un mot de passe partagé, deux personnes simulant le même parcours écriraient dans les
mêmes clés.

L'aperçu formateur existant (`?teacher_view=true&student_id=…`) est conservé : il sert à consulter la
copie d'un apprenant réel, en lecture seule. La simulation, elle, ne touche jamais aux données d'un
apprenant.

---

# 🛡️ Protection copier-coller et glisser-déposer

Portée par `src/js/chapterInit.js` (`_applyAntiCopyProtection`), **active uniquement en mode
apprenant** : la vue formateur (`?teacher_view=true`) reste entièrement manipulable.

Il n'y a **qu'une exemption, et elle est étroite** : le *coller* dans la zone de texte d'une question
**ouverte à correction manuelle**. Un apprenant doit pouvoir y déposer un travail rédigé ailleurs —
c'est le seul endroit où ça a un sens pédagogique.

| Action | Zone de texte `ouverte` + `manuel` | Partout ailleurs |
|---|---|---|
| Copier | ❌ presse-papiers remplacé par un message | ❌ idem |
| Couper | ❌ | ❌ |
| Coller (Ctrl+V ou menu contextuel) | ✅ **autorisé** | ❌ |
| Menu contextuel | ✅ autorisé, sans quoi le « Coller » serait inaccessible | ❌ |
| Glisser-déposer, dans les deux sens | ❌ | ❌ |

Trois points qui expliquent la forme de ce tableau :

**Le sens sortant est fermé même dans la zone exemptée.** Sans cela, l'énoncé et les réponses des
autres questions s'exfiltreraient en passant par le seul champ ouvert.

**Les questions ouvertes en correction `semi` ont aussi une zone de texte, et ne sont pas exemptées.**
La règle porte sur `data-correction-type="manuel"`, pas sur la présence d'un `<textarea>` — et une
question `courte` en correction manuelle, qui n'a qu'un `<input>`, n'est pas exemptée non plus.

> Conséquence côté conception du parcours : pour qu'une question ouverte accepte le collé, il faut la
> passer en correction **manuelle**. En mode Atelier AR, cela en ferait une consigne à valider en main
> propre — ce qui n'est pas toujours voulu. La règle **« Texte non vide »** sert de porte de sortie :
> collé autorisé, aucun AR. Voir le mode Atelier AR ci-dessus.

**Le glisser-déposer est bloqué partout**, y compris dans la zone exemptée : c'est un contournement
complet du presse-papiers, dans un sens comme dans l'autre. Les écouteurs sont posés en capture pour
qu'aucun composant ne puisse rétablir le dépôt. La sélection de texte, elle, reste possible : la
bloquer casserait l'édition dans les zones de saisie, et elle ne suffit pas à exporter quoi que ce soit
puisque le copier est neutralisé.

**Aucune journalisation, aucune menace.** L'ancien message affirmait que la tentative « a été
enregistrée » et « sera signalée à votre formateur » : c'était faux, rien n'était enregistré. Le
message se contente maintenant de constater que le contenu est protégé.

---

# Architecture du stockage

Le fichier central :

```text id="0y5dl5"
src/js/storage.js
```

regroupe désormais trois systèmes distincts.

---

# 1. `storage` — Données applicatives dynamiques

Cette couche gère :

* progression,
* utilisateurs,
* réponses,
* statistiques,
* sessions.

API :

```js id="w9kqsr"
storage.get()
storage.set()
storage.remove()
storage.keys()
```

Fonctionnalités :

* cache localStorage,
* synchronisation automatique,
* queue hors-ligne,
* provider abstrait.

---

# 2. `SyncManager` — Synchronisation hors-ligne

Le système enregistre les opérations locales dans une queue :

```text id="mdnd6i"
_sync_queue
```

Lorsque la connexion revient :

* les opérations sont rejouées automatiquement,
* les données sont synchronisées avec le backend.

Cela permet un fonctionnement semi hors-ligne robuste.

---

# 2 bis. Le chemin des données de l'élève, et la session qui se rafraîchit (19/10/2026)

**Direct ou pont, constaté, jamais réglé.** La fonction serveur `student-progress` (le « pont »,
`studentProgressBridge.js`) coûte 5 s à froid et 0,6 s à chaud ; une page de chapitre l'appelait
sept fois. Elle n'est indispensable qu'en Web **multi-formateur**, où les lignes portent un
`owner_id` et sont fermées aux anonymes. `Parcours.utiliserPont()` (`parcours.js`) est le seul juge,
et il constate : si la page a pu lire la ligne `cours.json` de `parcours_data` sans session
(`staticJson.getWithInfo`, source `provider`), les autres lignes se lisent et s'écrivent de même
(mêmes permissions de table) : **mono-formateur, accès direct**, identité par `users_list` et
progression par `storage.get/set` (serveur d'abord, file hors ligne, bandeau). Si cette lecture a
échoué (repli statique, ou rien) : **pont**, comme avant. En local ou avec une session formateur :
direct, sans même consulter. `Parcours.cheminDonnees()` le dit (`'direct'` | `'pont'`), et la console
l'écrit au chargement. `dataStorage.js`, `chapterRepository.js` et `user.html` s'en remettent à lui.

**L'identité, une fois par session.** `DataStorage.findUserByToken` mémorise l'identité trouvée
dans `sessionStorage` (`parcours:{slug}:identite`, 30 min, `IDENTITE_TTL_MS`) et partage une promesse
entre appels simultanés ; un jeton inconnu n'est jamais mémorisé ; `logout` et `checkAuth` l'effacent.

**La progression, lue sûrement, écrite si nécessaire.** Le pont distingue la panne de l'absence
(`lire`/`ecrire` rendent `{ ok, value | erreur }`, délai 15 s) ; `getOrCreateStudentProgress` lit en
mode strict et **ne crée rien sur une panne** — avant, une progression vide s'enregistrait par-dessus
celle du serveur. La page de chapitre s'ouvre alors en lecture seule (`ChapterSession.ecritureBloquee`,
refusé par `saveProgress`), avec un bandeau. À l'ouverture, `saveProgress` n'est appelé que si
l'initialisation a changé quelque chose (chapitre figé, progression créée). L'accueil lit
`chapter_config` une fois et le transmet au rendu.

**La session se rafraîchit d'elle-même** (`core/rafraichissementSession.js`, pages `user.html` et
`chapter_template.html`) : une page revue après plus de **6 h** cachée ou gelée se recharge
(`location.reload()`) — scripts revalidés par ETag sur Pages, données relues sur le serveur,
identité revérifiée si son mémo a plus de 30 min. Elle ne se recharge pas, et propose un bandeau
« Recharger », si des écritures attendent dans `_sync_queue` ou si une saisie est en cours (champ
texte actif, réponse rédigée non validée). Ce n'est **pas** un service worker : rien n'est mis en
cache, rien n'est à vider. Bancs : `scripts/test-cheminDonnees.js`, `test-identiteSession.js`,
`test-progressionOuverture.js`, `test-rafraichissementSession.js`.

---

# 3. `staticJson` — Abstraction des ressources JSON statiques

Le dernier refactor introduit une nouvelle couche centrale :

```js id="lly4rq"
staticJson.get('/parcours/cours.json')
```

Cette couche remplace tous les anciens :

```js id="o7mymd"
fetch('/parcours/cours.json')
```

dispersés dans le projet.

---

# Objectif du refactor `staticJson`

Avant le refactor :

* chaque module faisait son propre `fetch`,
* sans cache partagé,
* avec sa propre gestion d’erreur,
* et une dépendance directe aux fichiers physiques.

Le chargement des ressources était dupliqué dans tout le code.

Le refactor introduit une abstraction centralisée :

* unique,
* mutualisée,
* indépendante du support réel des données.

---

# Principe d’abstraction mis en place

Le reste de l’application ne sait plus :

* si les données viennent d’un fichier,
* d’un cache mémoire,
* ou d’une base de données.

Tous les modules utilisent simplement :

```js id="o2sq2n"
await staticJson.get('/parcours/cours.json')
```

La source réelle est résolue automatiquement.

---

# Stratégie de résolution des données

Lorsqu’une ressource JSON est demandée, `staticJson` applique trois niveaux de résolution.

| Priorité | Source                            | Rôle                     |
| -------- | --------------------------------- | ------------------------ |
| 1        | Cache mémoire                     | Retour immédiat sans I/O |
| 2        | Fichier statique HTTP             | Cas nominal              |
| 3        | Base de données (`parcours_data`) | Fallback automatique     |

---

# Cas normal : fichier statique présent

En production GitHub Pages, le fichier :

```text id="9aeh6r"
/parcours/cours.json
```

existe physiquement.

Dans ce cas :

* le fichier statique est utilisé directement,
* aucune requête base de données n’est faite,
* les performances restent celles d’un site statique classique.

Le fichier statique reste donc la source prioritaire et nominale.

---

# Cas fallback : absence du fichier statique

Si le fichier n’existe pas :

* environnement de développement,
* backend seul,
* génération non exportée,
* mode Supabase-only,

alors `staticJson` bascule automatiquement vers :

```text id="ovh0yf"
parcours_data
```

dans :

* Supabase,
* ou SQLite.

L’application continue donc de fonctionner sans dépendre obligatoirement des fichiers statiques.

---

# Nouvelle séparation des données

Le refactor introduit deux tables distinctes.

---

## `app_data`

Contient les données dynamiques utilisateur :

* progression,
* réponses,
* utilisateurs,
* statistiques,
* configuration applicative.

Familles de clés, toutes préfixées par le slug du parcours :

| Clé | Contenu |
|---|---|
| `slug:teacher:users_list` | Liste des jetons du parcours |
| `slug:config:chapter_config` | Verrous, mode, options d'affichage (ordre aléatoire, questions par questions), dates limites par chapitre |
| `slug:token:student_<token>_progress` | Progression complète d'un apprenant |
| `slug:atelier:code_<CODE>` | Mode Atelier AR — ticket écrit par l'apprenant à sa demande de validation, résolu par l'outil de suivi puis supprimé à la saisie de l'AR |
| `slug:atelier:ar_<token>_<chap>_<question>` | Mode Atelier AR — l'AR en clair, pour les surfaces formateur (réémission, vérification d'un code recopié sur un carnet) |

Une clé par ticket et par AR, jamais de liste partagée : deux appareils qui écrivent en même temps ne
peuvent pas s'écraser mutuellement, ce qui compte avec la file de synchronisation hors-ligne.

Routes API :

```text id="jhz8jh"
/api/app_data
```

---

## `parcours_data`

Nouvelle table dédiée au contenu pédagogique :

* `cours.json`,
* structure des parcours,
* chapitres,
* référentiels statiques.

Routes API :

```text id="9qughr"
/api/parcours_data
```

---

# Intérêt de cette séparation

Cette architecture apporte plusieurs avantages importants.

## Isolation claire des responsabilités

Le contenu pédagogique est séparé des données utilisateur.

---

## Compatibilité avec un outil externe

Un outil d’administration ou d’édition peut :

* publier du contenu,
* modifier les parcours,
* mettre à jour `cours.json`,

sans toucher aux données applicatives.

---

## Architecture plus évolutive

Le contenu pédagogique devient :

* versionnable,
* synchronisable,
* exportable,
* administrable séparément.

---

# Uniformisation backend

Les routes et providers ont été harmonisés :

| Table           | Route                |
| --------------- | -------------------- |
| `app_data`      | `/api/app_data`      |
| `parcours_data` | `/api/parcours_data` |

SQLite et Supabase suivent désormais exactement la même logique.

---

# Synchronisation SQLite ↔ Supabase

Les scripts de synchronisation couvrent maintenant :

* `app_data`,
* `parcours_data`.

Cela garantit :

* un développement local cohérent,
* une migration complète,
* une compatibilité totale entre environnements.

---

# Déploiement

Le projet reste pensé pour un déploiement très léger.

Commande :

```bash id="c4t0w8"
npm run deploy
```

Cette commande :

* active automatiquement le provider Supabase,
* pousse le dépôt sur GitHub Pages,
* sert les ressources pédagogiques statiquement.

---

# Résultat global

L’architecture actuelle transforme **Cours Interactifs** en une plateforme pédagogique :

* modulaire,
* découplée,
* portable,
* extensible,
* capable de fonctionner :

  * comme un simple site statique,
  * avec backend distant,
  * ou entièrement en local.

Le refactor `staticJson` apporte une véritable abstraction des ressources pédagogiques et une séparation nette entre :

* contenu,
* stockage,
* et données utilisateur.

Le système privilégie toujours les fichiers statiques lorsqu’ils existent, mais peut basculer automatiquement sur la base de données sans modification du reste de l’application.
