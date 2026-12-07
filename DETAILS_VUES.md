# 📋 Document officiel: Vue StudentWorkEditor
> **Version:** 2.1 | **Dernière mise à jour:** 22/04/2026 | **Auteur:** Référence technique

---

## 🎯 Objectif de la vue

`StudentWorkEditor` est le composant **SOURCE DE VÉRITÉ UNIQUE** pour toute la gestion des réponses étudiantes dans le projet.

✅ Rôles et responsabilités:
- ✅ Gestion native de **TOUS** les types de questions
- ✅ Validation automatique et semi-automatique
- ✅ Gestion des états des réponses
- ✅ Gestion du feedback utilisateur
- ✅ Cycle de vie complet des réponses
- ✅ API et évènements pour intégration avec les autres modules

❌ Ce composant **NE FAIT PAS**:
- ❌ Pas de sauvegarde (il émet seulement des évènements)
- ❌ Pas de gestion de la progression globale
- ❌ Pas de logique métier spécifique

---

## 🧩 Types de questions gérés

| Type de question | `correctionType` | Description |
|---|---|---|
| 🔵 Auto | `auto` | Correction 100% automatique (QCM, Select, Réponse courte) |
| 🟡 Semi | `semi` | Correction partiellement automatique |
| 🟠 Manuel | `manuel` | Correction 100% manuelle par le formateur |
| ⚫ Obligatoire | `obligatoire` | Réponse simple pour participation |

---

## 📊 Tableau de vérité officiel définitif

Ce tableau est la **règle absolue** à respecter en toute circonstance. Toute déviation est un bug.

| Type | Condition | Valeur `isCorrect` | Effet |
|---|---|---|---|
| ✅ `auto` | Réponse correcte | `true` | Question verrouillée, feedback vert ✅ |
| ✅ `auto` | Réponse incorrecte | `false` | Feedback rouge ❌, peut réessayer |
| ✅ `semi` + courte | Réponse dans la liste valide | `true` | Question verrouillée, feedback vert ✅ |
| ✅ `semi` + courte | Réponse pas dans la liste | `null` | Feedback jaune ⏳ en attente |
| ✅ `semi` + ouverte | `minLength` défini **ET** `0 < longueur < minLength` | `false` | Feedback rouge ❌ "Réponse trop courte" |
| ✅ `semi` + ouverte | longueur >= minLength | `null` | Feedback jaune ⏳ en attente |
| ✅ `semi` + ouverte | pas de limite définie | `null` | Feedback jaune ⏳ en attente |
| ✅ `manuel` | **TOUS LES CAS, QUEL QUE SOIT LA RÉPONSE** | `null` | Feedback bleu 📝 en attente |
| ✅ `obligatoire` | Réponse saisie | `true` | Points de participation |

---

## 🎚️ Comportement par mode

### 🟢 Mode Normal (défaut)
| Action | Comportement |
|---|---|
| Réponse saisie | Évènement `onAnswerChanged` |
| Clic sur Vérifier | Validation, évènement `onAnswerValidated` |
| `isCorrect = true` | Question verrouillée définitivement |
| `isCorrect = false` | Peut modifier et réessayer |
| `isCorrect = null` | Peut modifier indéfiniment |

### 🔵 Mode Examen
| Action | Comportement |
|---|---|
| Boutons "Vérifier" cachés | ✅ |
| Sauvegarde automatique en temps réel | ✅ |
| Pas de feedback pendant la saisie | ✅ |
| Tout est verrouillé après rendu | ✅ |

### 🥽 Mode Blind
| Action | Comportement |
|---|---|
| Boutons "Vérifier" cachés | ✅ |
| Réponse saisie | Enregistrée **en silence** : `onAnswerValidated` avec `isCorrect = null` et `points = 0` |
| Feedback | Aucun, ni à la saisie ni à la restauration (`restoreAllAnswers` sort avant l'affichage) |
| Rendu | `validateAllQuestions()` puis **bilan min/max** en modale (`ChapterBilan.showBlindBilan`) : la note ou la fourchette, **sans le détail des questions fausses** — rien n'est encore rendu |
| 📤 Rendre définitivement | `_finalizeBlindSubmission` — rendu définitif, tout verrouillé, comme en Examen |
| 🔄 Recommencer | `_resetBlindAttempt` — la tentative rendue est archivée (`tentativesPassees`), `tentative` avance, réponses auto et semi effacées, manuelles conservées ; l'apprenant corrige et rend de nouveau. **Sans limite** de tentatives, chacune pouvant coûter des points (pénalité par tentative) |
| Rendu après rechargement pendant le bilan | Compte comme une nouvelle tentative (`examModeValidated` déjà vrai) : on ne contourne pas « Recommencer » |
| À la correction | L'effet des tentatives est **proposé dans le bonus/pénalité** (avec son explication dans l'appréciation), comme la pénalité de cours ; la formule de la note ne change pas |
| Message sous le chapitre | Aucun : le « Vous ne pouvez plus modifier » d'Examen serait faux tant que « Recommencer » reste possible |

> Le bilan min/max n'est pas une estimation optimiste : une question auto sans réponse ou fausse
> compte 0 dans les **deux** bornes, c'est définitif. Seules les questions manuelles ou semi avec une
> réponse réelle (et le seuil de caractères atteint, s'il y en a un) font monter la borne haute.

### 💰 Mode Millionnaire
| Action | Comportement |
|---|---|
| Boutons "Vérifier" visibles | ✅ — le mode se joue question par question |
| Réponse auto **fausse** | Modale de choix : **Recommencer** ou **Rendre la copie** |
| Recommencer | `_resetAutoQuestions()` — archive la tentative, fait avancer `tentative`, remet à zéro les questions auto **et semi**, conserve les manuelles, puis re-tire l'ordre |
| Rendre puis Annuler | La modale de choix revient : la question ratée ne se corrige pas gratuitement |
| Retour sur le chapitre | **Pas de reprise** : la tentative en cours est effacée et l'ordre re-tiré, y compris après un simple rechargement — seulement si une question auto ou semi avait été répondue ; c'est alors une nouvelle tentative |
| Ordre des questions | Tiré au sort **par défaut** si le chapitre est entièrement auto-corrigé |
| Question par question | Possible ; « Recommencer » relance la pagination (`ChapterPagination.init()`), qui suit le nouvel ordre depuis la première étape à faire |

> Le rechargement compte comme une nouvelle tentative : c'est ce qui empêche de « sauvegarder » une
> bonne série en quittant la page. Un bandeau prévient l'apprenant, sinon il croirait avoir perdu ses
> réponses par accident.

### 🧾 Mode Atelier AR
| Action | Comportement |
|---|---|
| Questions auto, courtes, QCM, sélection | Identique au mode Découverte |
| Question **ouverte + `manuel`**, règle « Texte » ou aucune | Devient une **consigne** validée en main propre |
| Question **ouverte + `manuel`**, règle « Texte non vide » | **Exclue du rituel** : question ordinaire, collé autorisé, aucun AR |
| Décoration du bloc | Ajoutée à l'affichage par `AtelierQuestion.init()`, jamais à la publication |
| Bouton « Vérifier » | Renommé « 💾 Enregistrer mon compte rendu », comportement inchangé |
| Compte rendu | Figé dès que l'apprenant a demandé la validation |
| Attribution des points | Par saisie de l'AR, qui promeut `arPoints` en `teacherScore` |
| Saisie de l'AR | **Reste active même chapitre verrouillé** — seule exception au verrouillage |

> `AtelierQuestion` ne modifie **jamais** le tableau de vérité : une consigne est une question `manuel`,
> donc `isCorrect` reste `null` et les points ne viennent que du formateur. Voir `mode atelier AR.md`.

### 📋 Mode Consigne
| Action | Comportement |
|---|---|
| Toutes les questions, tous les types | **Identique au mode Découverte** — aucun levier propre côté élève |
| Feuille de travail | Bouton « 🖨️ Imprimer fiches apprenants » sur la carte du chapitre (`teacherConsignePrint.js`) : un jeu de pages par apprenant, nominatif, un QRCode par question |
| Rappel du nom | Écrit en vertical à gauche de **chaque** QRCode, un mot par colonne. Sert au récolement (savoir à qui est la feuille sans revenir à la page de garde), dissuade l'échange discret de feuilles, et signifie que la feuille est personnelle. Un mot trop long est tronqué par le CSS, jamais coupé en deux |
| Repérage des feuilles | Chaque question porte son rang **et le total** (« 2 sur 12 »). Pas de numérotation des pages : elle exigerait les boîtes de marge `@page`, que Firefox n'implémente pas, et `counter(pages)` compterait les pages du document (« 7 sur 36 » sur une impression de classe) sans pouvoir repartir de 1 par apprenant — `counter-reset: page` est ignoré. Le rang plus le nom à côté de chaque QRCode suffisent à repérer une feuille détachée ou manquante, sans aucune dépendance |
| QRCodes optionnels | Case « Imprimer les QRCodes », **cochée par défaut**. Décochée : plus de QRCode ni de nom accolé, le reste de la feuille est identique, et la correction se fait par les voies habituelles. Sans QRCode, l'impression n'appelle ni le générateur ni le calcul d'empreinte |
| Contexte requis pour les QRCodes | **Aucun** — l'empreinte passe par `sha256Hex()` (`storage.js`) : `crypto.subtle` en HTTPS ou sur `localhost`, sinon un SHA-256 en JavaScript pur, même empreinte. La case ne se verrouille que si ce calcul n'est pas chargé ; la feuille d'énoncés s'imprime alors quand même |
| Écriture en base à l'impression | **Oui, et c'est le seul moyen** : l'entrée `progress.chapters[id]` est créée par `ProgressManager.initChapter()` pour les apprenants qui n'ont pas ouvert le chapitre. Sans elle, la liste des rendus saute le couple, le modal refuse de s'ouvrir et XSpro n'affiche pas d'onglet. Le QRCode lui-même n'écrit rien — sa charge est autoporteuse |
| Accès à la correction | Ouverte **même sans rendu** : l'apprenant a composé sur papier, pas dans l'application |
| Question sans réponse | Affichée « ⏳ À corriger » et non 0 — le formateur saisit le score depuis la copie papier |
| Pénalité de cours | Défaut à **0** au lieu de −2 : un cours validé sur papier ne passe pas par la validation in-app |

> À ne pas confondre avec les **consignes** de l'Atelier AR, qui se valident en main propre *dans
> l'application*. Ici la copie est physique, et l'application ne sert qu'à la correction.

> La règle « Texte non vide » (`texte(10)`) est le discriminant assumé (`AtelierQuestion.REGLE_HORS_CONSIGNE`) :
> elle existe pour les questions ouvertes passées en correction manuelle dans le seul but d'autoriser le collé.
> L'exclusion est écrite en négatif — sans règle renseignée, la question reste une consigne.

### 🔴 Chapitre rendu / corrigé
| Action | Comportement |
|---|---|
| **TOUS** les champs sont verrouillés | ✅ |
| Aucune modification possible | ✅ |
| Feedback de correction visible | ✅ |
| Exception | Le champ de saisie de l'AR du mode Atelier reste utilisable |

---

## 🎛️ Options d'affichage, indépendantes du mode

Trois réglages de chapitre s'ajoutent au mode, choisis par le formateur dans le tableau de bord. Ils
sont stockés dans `slug:config:chapter_config` et ne touchent ni les réponses ni les scores : **seul
l'affichage change** — son ordre, son découpage, et ce qui est lisible sans clic.

| Option | Modes concernés | Condition | Défaut |
|---|---|---|---|
| 🎲 Ordre aléatoire | Examen, Blind, Millionnaire | Chapitre **entièrement auto-corrigé** | coché en Millionnaire, décoché ailleurs |
| 📄 Question par question | Examen, Blind, Millionnaire | aucune | décoché |
| 🎯 Questions tirées | Examen, Blind, Millionnaire | aucune | 0 = toutes (`nombreQuestions`, tirage figé au premier démarrage) |
| 🤖 Anti-IA | Examen, Blind, Millionnaire | aucune | **actif, « Intitulés temporaires »** (menu à quatre niveaux ; « Désactivé » est enregistré comme `null`) |

Sur la carte du chapitre, elles s'affichent en liste sous le menu du mode, et seulement quand elles
sont proposées : un interrupteur pour une option oui/non, un menu pour une option à niveaux (anti-IA).
Ajouter une option se fait par une entrée dans le tableau `optionsMode` de
`TeacherChapters.render()` : sa clé de config, son libellé, sa condition, et `actif` ou
`choix` + `valeur`. L'enregistrement passe par `basculerOption()`, commune à toutes.

**Ordre aléatoire** (`ChapterOrdre`) — questions déjà répondues d'abord, dans l'ordre où elles l'ont
été, puis les autres mélangées. Rien n'est mémorisé : l'ordre est recalculé à chaque affichage. Les
blocs de cours ne bougent pas. Les vues formateur gardent toujours l'ordre publié.

**Question par question** (`ChapterPagination`) — un écran = un élément, blocs de cours compris,
navigation libre dans les deux sens. À l'ouverture, on se place sur la première étape non faite. La
pagination s'efface dès que le chapitre est rendu ou verrouillé.

**Questions tirées** (`tirerQuestions`, `questionsDuChapitre`, `progressManager.js`) — x questions au
hasard par apprenant, figées dans `questionsTirees` au premier démarrage ; les sections non tirées
sont retirées du DOM avant l'ordre, l'anti-IA et la pagination, les titres renumérotés. Toutes les
vues passent par `questionsDuChapitre`.

**Anti-IA** (`ChapterAntiIA`) — l'intitulé des questions visées (toutes, ou auto et semi) est retiré
du DOM, et le numéro du titre (« Question 3 » → « Question ») avec lui — définitivement, il ne revient
pas à la lecture (`_retirerNumero`). Persistant : un clic l'affiche en place, un clic hors de la question le remasque.
Temporaire : un court arrêt du pointeur (300 ms) l'affiche dans une fenêtre posée par-dessus (rien
ne se décale), retirée dès que le pointeur en sort. Dans les deux cas, tout se remasque quand la
fenêtre du navigateur perd le focus, et avant impression. Initialisé avant la révélation de la
page, pour que l'énoncé ne s'affiche jamais. Reste actif sur une copie rendue. L'énoncé affiché
porte un filigrane au nom de l'apprenant, avec sa classe, daté, et ne se sélectionne pas ; le
presse-papiers est écrasé par le message « contenu protégé » à chaque affichage, à Impr. écran et
au retour du focus après une capture probable (sans pouvoir empêcher la capture, déjà prise).
`teacher_view` ne désactive le masquage qu'avec une session formateur (`Parcours.estVueFormateur`).
Un navigateur piloté (`navigator.webdriver`) n'affiche jamais les énoncés.

> La **source unique de vérité des six modes** est `src/js/core/getExamContext.js`. Le mode effectif
> d'un apprenant est **figé à son premier démarrage** (`frozenChapterMode`) : le formateur qui change
> le mode ensuite n'affecte que ceux qui n'ont pas commencé. Les deux options ci-dessus, elles, sont
> relues à chaque affichage.

---

## 📋 Champs mis en jeu

### 📥 Champs d'entrée
| Attribut HTML | Description |
|---|---|
| `data-question-id` | Identifiant unique de la question |
| `data-correction-type` | Type de correction (`auto`/`semi`/`manuel`) |
| `data-points` | Nombre de points de la question |
| `onclick` | Contient les paramètres de correction |

### 📤 Champs retournés par `checkQuestion()`
| Champ | Type | Valeurs possibles |
|---|---|---|
| `hasAnswer` | `boolean` | `true` si une réponse est saisie |
| `isCorrect` | `boolean|null` | `true` / `false` / `null` |
| `points` | `number` | Points maximum de la question |
| `userAnswer` | `any` | Valeur brute de la réponse |

---

## 🔄 Cycle de vie d'une réponse

```mermaid
flowchart LR
    A[Réponse vide] --> B[Saisie utilisateur]
    B --> C[hasAnswer = true]
    C --> D[Évènement onAnswerChanged]
    D --> E{Click sur Vérifier?}
    E -- Oui --> F[Validation]
    F --> G[Évènement onAnswerValidated]
    G --> H{isCorrect}
    H -- true --> I[🔒 Verrouillée]
    H -- false --> J[❌ Erreur / peut réessayer]
    H -- null --> K[⏳ En attente / peut modifier]
```

---

## 🔌 API publique

### Méthodes
| Méthode | Description |
|---|---|
| `.init()` | Initialiser le composant sur la page |
| `.checkQuestion(questionEl)` | Vérifier l'état d'une question |
| `.handleAnswer(...)` | Valider une réponse standard |
| `.handleOpenAnswer(...)` | Valider une réponse ouverte |
| `.restoreQuestion(id, data)` | Restaurer l'état d'une question |
| `.lockAllQuestions()` | Verrouiller toutes les questions |

### Évènements
| Évènement | Déclenché quand | Paramètres |
|---|---|---|
| `onAnswerChanged` | Chaque modification de champ | `questionId`, `result` |
| `onAnswerValidated` | Clic sur bouton Vérifier | `questionId`, `answer`, `isCorrect`, `points`, `correctionType`, `needsReview` |

---

## 🔒 Protection copier-coller et glisser-déposer

Cette protection **ne vit pas dans `StudentWorkEditor`** : elle est posée par
`src/js/chapterInit.js` (`_applyAntiCopyProtection`) au niveau du `document`, et uniquement en mode
apprenant. Elle ne connaît donc rien du tableau de vérité et ne modifie aucune réponse — elle décide
seulement de laisser passer ou non un évènement du navigateur.

Une seule exemption, identifiée par un sélecteur unique :
`.question-section[data-correction-type="manuel"] textarea`.

| Champ | Copier | Couper | Coller | Menu contextuel | Glisser-déposer |
|---|---|---|---|---|---|
| `textarea` d'une question **ouverte + `manuel`** | ❌ | ❌ | ✅ | ✅ | ❌ |
| `textarea` d'une question ouverte + `semi` | ❌ | ❌ | ❌ | ❌ | ❌ |
| `input` d'une question courte, quel que soit son type de correction | ❌ | ❌ | ❌ | ❌ | ❌ |
| QCM, liste de choix, énoncés, blocs de cours | ❌ | ❌ | ❌ | ❌ | ❌ |

> Ce qui distingue la ligne exemptée n'est **pas** la présence d'un `<textarea>` mais l'attribut
> `data-correction-type="manuel"` **combiné** à un `<textarea>`. Une question `courte` en correction
> manuelle n'a qu'un `<input>` : elle reste bloquée.

Le copier remplace le presse-papiers par un message neutre. Rien n'est journalisé et aucun message ne
prétend qu'une tentative est enregistrée ou signalée — ce serait faux.

---

## 🛡️ Garanties et contrats

✅ **Contrats immuables**:
1.  ✅ `manuel` retourne **JAMAIS** `true` ou `false`
2.  ✅ Seul `auto` retourne `false` systématiquement
3.  ✅ `isCorrect = false` NE VERROUILLE JAMAIS la question
4.  ✅ Seul `isCorrect = true` verrouille une question
5.  ✅ Les questions ouvertes sont **JAMAIS** verrouillées automatiquement

---

> ✅ Ce document est la référence officielle. Tout comportement qui ne correspond pas à ce tableau est un bug à corriger immédiatement.

## ⭐ Barème des questions auto-corrigées

> Source unique : `src/js/core/bareme.js`. Version rédigée pour le formateur : fiche
> « bareme » de `src/js/aide.js`, atteignable par l'icône ⓘ de « Gestion des Chapitres ».

La pénalité d'essais existe pour **dissuader la réponse au hasard**. Sans elle, un apprenant qui
coche n'importe quoi et réessaie finit par tomber juste, et repart avec des points qu'il n'a pas
gagnés.

```
points d'une question réussie = barème − (essais − 1) × pénalité
pénalité par essai raté    = 2 × barème / (options − 1)
plancher                    = −2 × barème
```

**La pénalité dépend du nombre de choix**, et c'est ce qui la rend juste : deviner entre deux
réponses est facile, deviner entre cinq ne l'est pas.

| Options | Pénalité / essai | Sur une question à 5 points | Espérance au hasard |
|---|---|---|---|
| 2 | 2 × barème | +5, −5 | 0 |
| **3** | **barème** | **+5, 0, −5, −10** | 0 |
| 4 | ⅔ barème | +5, +1,67, −1,67, −5 | 0 |
| 5 | ½ barème | +5, +2,5, 0, −2,5, −5 | 0 |

Un apprenant qui répond entièrement au hasard obtient donc **zéro en moyenne**, quel que soit le
nombre de choix. La formule antérieure appliquait la ligne « 3 » à tout : elle était juste sur les
questions à trois choix, et laissait exactement **la moitié des points au hasard sur un vrai/faux**
— le cas le plus courant. Le module actuel généralise, il ne remplace pas : à trois options les
valeurs sont rigoureusement identiques.

Deux réserves assumées : le calcul suppose que l'apprenant ne réessaie pas une réponse déjà
rejetée ; et sur un QCM à réponses multiples, deviner est bien plus difficile que `1/options`, la
pénalité y est donc trop douce — dans le sens qui protège l'apprenant. Une question sans options
(texte court auto ou semi) prend la calibration à trois choix.

### Le plancher du cumul

Une question peut valoir des points négatifs, mais **le total des questions auto ne descend jamais
sous 0**. Un mauvais résultat sur les QCM ne vient pas manger les points gagnés ailleurs. Cette
règle n'appartient pas au barème mais à celui qui somme : `chapterBilan`, `correctionModal` et
`showBlindBilan` l'appliquent chacun chez eux. Quand elle joue, le bilan de l'apprenant l'annonce
(« −5 ramenés à 0 ») — sans quoi le total contredirait le détail affiché juste en dessous.

---

## 📊 Le bilan de chapitre — un intervalle par question

> `src/js/chapter/chapterBilan.js`, fonction `_intervalle()`.

Le bilan répond à une seule question : *entre quelles bornes ma note va-t-elle finir ?* La règle
tient en une phrase — **chaque question apporte un intervalle `[min, max]` de points, et on somme.**

Trois valeurs par question, pas deux : `min` (garanti si tout ce qui reste tourne au pire), `max`
(atteignable si tout tourne au mieux) et `acquis` (déjà en poche). `acquis` diffère de `min` sur une
auto pas encore tentée : elle n'a pas encore coûté ses points, mais elle le peut.

« Chapitre ouvert » = `submissionStatus ∈ {not_submitted, returned_for_revision}`.

| Type | État | min | max | acquis |
|---|---|---|---|---|
| auto | réussie | barème après pénalité | idem | idem |
| auto | ratée | −points | −points | −points |
| auto | à tenter, chapitre ouvert | −points | +points | 0 |
| auto | à tenter, copie rendue | 0 | 0 | 0 |
| semi / manuel | **corrigée par le formateur** | `teacherScore` | idem | idem |
| semi | reconnue automatiquement | points | points | points |
| semi / manuel | **répondue, en attente** | **0** | **points** | 0 |
| semi / manuel | rejetée par la règle | 0 | 0 | 0 |
| semi / manuel | pas répondue, chapitre ouvert | 0 | points | 0 |
| semi / manuel | pas répondue, copie rendue | 0 | 0 | 0 |

**L'ordre de priorité compte** pour les questions non-auto : correction du formateur, puis
`isCorrect === true`, puis `isCorrect === false`, puis répondue, puis non répondue. La correction
passe **avant** la reconnaissance automatique : sur une semi validée d'office, un `teacherScore`
saisi ensuite l'emporte — le dernier mot est au formateur.

**La convergence est automatique.** À mesure que l'apprenant répond et que le formateur corrige, les
intervalles se referment un par un. Quand tout est répondu et corrigé, `min = max` et le bilan
n'affiche plus qu'une note. Aucun cas particulier n'est écrit pour cela.

### La pénalité de cours dans le bilan

−2 sur la note dès qu'un cours **obligatoire** n'est pas validé — même critère que le formateur
(`requiresValidation`), convention de signe alignée sur la sienne. Elle est retranchée des **deux**
bornes ; auparavant elle était affichée sans jamais être comptée, sous un libellé qui prétendait le
contraire.

En revanche, la valeur **discrétionnaire** que le formateur saisit à la correction
(`chapter.coursePenalty`, ±10, bonus compris) **n'est jamais lue par le bilan**. C'est délibéré : ce
que l'apprenant peut déduire de sa fourchette reste une note **théorique**, le geste du formateur
lui appartient et n'est annoncé qu'à la validation.

### Le bilan du mode Blind est un écran de décision, pas un bilan

`showBlindBilan()` n'est pas une variante du bilan ordinaire : il s'affiche **au moment de rendre**,
avec deux boutons — « 📤 Rendre définitivement » et « 🔄 Recommencer ». L'apprenant a avancé sans
aucun retour ; on lui montre la fourchette juste avant qu'il tranche.

Sa règle propre : **en Blind, une question auto ratée ou non répondue vaut 0, jamais −points.** On ne
punit pas une erreur commise sans retour. Il n'y a donc aucun malus, et par conséquent aucun négatif
à absorber : le plancher y est posé **par question**, et il n'y a rien à borner ensuite. Ce n'est pas
un écart avec le bilan ordinaire, c'est ce qui découle de l'absence de malus.

Seules les questions **répondues et en attente de correction manuelle** écartent les deux bornes —
et pour les semi-auto à seuil de caractères, seulement si le seuil est atteint : en dessous, la
réponse est fausse à coup sûr.

La pénalité de cours n'y figure pas, délibérément : l'apprenant connaît les règles, c'est à lui d'y
faire attention.

### Le bilan s'arrête à la validation

Dès qu'un chapitre passe `validated`, les deux points d'entrée (`chapterUI` et `chapterRenderer`)
basculent le bouton sur « 📄 Voir le corrigé » et ouvrent `studentCorrectionModal` — qui affiche la
note du formateur, le détail et les commentaires. **Le bilan sert tout ce qui précède ; le corrigé
prend la main après.**

Après la validation, l'apprenant peut aussi **s'entraîner** (« 🔁 S'entraîner », sur la carte du
chapitre et sur la page corrigée) : la page rouverte avec `?entrainement=1` travaille sur un clone
vidé de la progression (avec un tirage x parmi y, x questions neuves à chaque entraînement), en style examen, et « 🏁 Terminer
l'entraînement » note les questions auto et semi (`chapter/chapterEntrainement.js`). Rien ne s'écrit :
`saveProgress` rend la main tant que `ChapterSession.entrainement` est posé, et la bascule a lieu dans
`initProgression`, avant `restoreSavedAnswers` (qui remettrait la vraie copie dans la page).
Le **mode de chapitre « 🔁 Entraînement »** joue toujours ainsi, sans correction préalable : `initProgression` ne fait
que lire la progression (jamais `getOrCreateStudentProgress`), l'entrée du chapitre n'existe qu'en mémoire,
`unlockNextChapter` n'en crée pas d'avance ; le mode est lu sur la config en direct. Banc : `scripts/test-entrainement.js`.

C'est pour cela qu'il n'y a pas de ligne « Note finale » dans le bilan : elle serait inatteignable.
Il en existait une, conditionnée à `validated` et lisant de surcroît un champ `noteSur20` que rien
n'écrit — elle n'a donc jamais pu s'afficher. Elle a été retirée plutôt que rafistolée.

### Le bandeau du chapitre dit le même nombre que le bilan

Le bloc d'indicateurs en tête de chapitre (`computeChapterUIStats` → `chapterUI`) affiche quatre
choses, dont deux seulement dépendent du barème :

| Indicateur | Source | Sens |
|---|---|---|
| 📈 Avancement | `autoEarnedPoints / autoTotalPoints` | part des questions auto réussies, sans égard aux essais |
| 🥇 1er essai | `firstAttemptSuccessCount / totalSuccessQuestions` | part des réussites obtenues du premier coup |
| 🎯 Précision | `(reussite + 100) / 2`, échelle **centrée sur 50 %** | qualité des réponses, essais compris |
| ⭐ Points obtenus | `max(0, Σ points acquis)` | **exactement le total du bilan** |

« Points obtenus » dérivait auparavant de `note`, la note centrée sur 10/20 : une question réussie
au 2ᵉ essai, qui vaut 0 point, s'affichait « 2,5/5 » au bandeau et « 0 sur 5 » au bilan, à un clic
l'un de l'autre. Deux nombres de points sur le même écran doivent être le même nombre.

L'alignement demande **deux accumulateurs distincts**, et c'est le piège : `penaltySum` compte une
question jamais tentée comme ratée — il mesure une position sur une échelle de qualité, et c'est ce
qu'il faut pour la Précision. `pointsAcquisAuto` la compte à 0 — elle n'a rien coûté, c'est la règle
du bilan. Sommer le premier aurait donné « 0/10 » là où le bilan affiche « 5 sur 10 ».

`reussite` et `note` restent donc l'échelle de qualité, lue par la seule Précision.

> ⚠️ La Précision compte les questions non tentées comme ratées : sur un chapitre à peine commencé
> elle est basse, alors qu'elle prétend juger la qualité des réponses. Comportement d'origine,
> non modifié — mais c'est un mélange de qualité et d'avancement.

### Ce qui reste incohérent ailleurs

`progressManager.recomputeChapterStats` et `computeChapterUIStats` gardent leur propre arithmétique
— la seconde produit même une note **centrée sur 10/20** (`20 × (1 + réussite) / 2`), sans rapport
avec la formule proportionnelle. Seule leur pénalité d'essais est mutualisée. À traiter à part.


## 📤 Le statut de rendu d'un chapitre

> `src/js/progressManager.js` : `setSubmissionStatus()` écrit, `recomputeSubmissionStatus()` relit.

### La règle : les dates font foi, l'étiquette en découle

`chapter.submissionStatus` n'est pas une donnée, c'est un **résumé**. Il est reconstruit à partir de
trois dates par `recomputeSubmissionStatus()`, appelée à la fin de **chaque** `recomputeChapterStats()`
— c'est-à-dire à peu près à chaque action de l'apprenant ou du formateur.

> **Vocabulaire.** L'apprenant **rend** sa copie (bouton « 📤 Rendre la copie », statuts « Rendu »,
> « Rendu en retard », onglet « 📬 Rendus à corriger »). Le formateur **publie la correction**
> (bouton « ✅ Publier la correction », statut « Correction publiée » = `validated`). Entre les deux,
> une copie rendue entièrement corrigée s'affiche « 📝 Corrigé, à publier ». Jamais « rendre » ni
> « valider » pour le geste du formateur : les deux applications (site et XSpro) disent la même chose.

| Date | Posée quand | Statut dérivé |
|---|---|---|
| `validatedAt` | le formateur publie la correction | `validated` |
| `revisionRequestedAt` | le formateur la renvoie pour reprise | `returned_for_revision` |
| `submittedAt` | l'apprenant rend sa copie | `submitted` ou `late_submitted` |
| *aucune* | — | `not_submitted` |

L'ordre du tableau est l'ordre de priorité : une validation l'emporte sur une demande de reprise, qui
l'emporte sur un rendu.

**Conséquence** : écrire `submissionStatus` sans poser la date, c'est écrire quelque chose que le
premier recalcul effacera. Et poser la date ne suffit pas : il faut **effacer celles qui n'ont plus
cours**, sinon rouvrir une copie validée la ramène à « validé » au recalcul suivant.

C'est pourquoi il n'existe **qu'un seul écrivain** : `setSubmissionStatus(chapter, statut)`. Il pose la
bonne date, efface les autres, refuse bruyamment un statut inconnu, et termine par la dérivation. Plus
aucun autre fichier n'affecte `submissionStatus` directement.

### Le bug que cette règle a coûté

La modale de correction posait `submissionStatus = 'validated'` **sans date**. Tant que les seuls
recalculs venaient de l'apprenant — dont l'interface est verrouillée après le rendu — le défaut
dormait. L'outil « Correction en salle » lui a donné un chemin praticable, et même naturel :

1. le formateur valide une copie dans la modale → `validated`, sans date ;
2. plus tard, il retouche une question depuis le téléphone ;
3. `teacherCorrectQuestion` termine par `recomputeChapterStats`, donc par la dérivation ;
4. aucune date de validation → le chapitre **retombe en `submitted`**, et c'est persisté.

L'apprenant perdait alors l'accès à son corrigé — les trois vues basculent sur
`submissionStatus === 'validated'` — pendant que `noteAttribuee`, qui n'est pas recalculée, continuait
d'afficher sa note côté formateur. Rien ne signalait le désaccord, d'aucun côté.

### `approvedAt` était un doublon de `validatedAt`

C'est le dédoublement qui rendait le défaut possible, et il y en avait **deux paires** :

| Doublon supprimé | Conservé | Ce qui clochait |
|---|---|---|
| `approvedAt` | `validatedAt` | Même instant, deux noms. La dérivation ne lisait que `approvedAt` ; l'affichage « Corrigé le… » de l'apprenant ne lisait que `validatedAt`. Une seule fonction écrivait les deux — et elle n'était appelée nulle part. |
| `returnedAt` | `revisionRequestedAt` | Même instant, deux noms. `returnedAt` avait **deux écrivains et zéro lecteur**. |

Deux champs pour une information, chacun lu par une moitié du code : il suffisait qu'un écrivain
n'en connaisse qu'un pour que l'autre moitié ignore l'événement. `validatedAt` a été gardé parce que
son nom correspond au statut `validated` (le geste s'affiche aujourd'hui « Publier la correction ») ; `revisionRequestedAt` parce qu'il
était déjà celui que la dérivation lisait.

### Statuts admis

`not_submitted`, `submitted`, `late_submitted`, `returned_for_revision`, `validated` — et rien d'autre.
Deux valeurs inventées traînaient dans les vues formateur : `'in_progress'` (rouvrir un chapitre
terminé) et `'corrected'` (marquer une copie corrigée). Aucun lecteur ne les connaissait ; elles
« marchaient » par accident, en tombant dans les branches de repli. La première est devenue
`not_submitted`, la seconde a disparu avec sa méthode — « corrigé » relève de `correctionStatus`,
pas du statut de rendu.

`late_submitted` est le seul statut que la dérivation ne peut pas retrouver seule : il se distingue de
`submitted` par la seule étiquette courante. C'est pour cela que `setSubmissionStatus` pose l'étiquette
**avant** de recalculer.
