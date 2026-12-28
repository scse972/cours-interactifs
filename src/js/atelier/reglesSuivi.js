// Fichier produit par scripts/assembler-regles-suivi.js (XSpro) depuis src/ (vuesOngletsClasses, courrielBrouillon, ipcMail). Ne pas modifier ici.
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // src/vuesOnglets/vuesOngletsClasses/resteACorriger.js
  var require_resteACorriger = __commonJS({
    "src/vuesOnglets/vuesOngletsClasses/resteACorriger.js"(exports, module) {
      function nonNecessaireParLeSite(q) {
        return q?.manualCorrectionStatus === "not_needed" && (q.needsManualCorrection !== true || Boolean(q.answered));
      }
      function scoreTheoriqueConnu(qConfig, q, isConsigne = false) {
        if (!q) return !isConsigne;
        const correctionType = qConfig?.correctionType || "auto";
        if (correctionType === "semi" || correctionType === "manuel") {
          if (!q.answered || q.answer === null || q.answer === void 0 || q.answer === "") return !isConsigne;
          if (correctionType === "semi" && q.isCorrect === null) return false;
          return q.score !== null && q.score !== void 0;
        }
        const repondu = q.answered === true || typeof q.answer === "string" && q.answer.trim() !== "" || Array.isArray(q.answer) && q.answer.length > 0 || q.answer !== null && q.answer !== void 0 && q.answer !== "";
        if (isConsigne && !repondu && (q.attempts || 0) === 0) return false;
        return true;
      }
      function questionCorrigee(q, qConfig, isConsigne = false) {
        if (q?.manualCorrectionStatus === "corrected") return true;
        if (q?.manualCorrectionStatus === "pending") return false;
        if (q?.manualCorrectionStatus === "not_needed" && !nonNecessaireParLeSite(q) && typeof q.teacherScore === "number" && !isNaN(q.teacherScore)) return true;
        if (!isConsigne && qConfig?.correctionType === "auto") return true;
        if (isConsigne) {
          if (qConfig?.correctionType !== "manuel" && scoreTheoriqueConnu(qConfig, q, true)) return true;
        } else if (qConfig?.correctionType === "semi") {
          if (scoreTheoriqueConnu(qConfig, q, false)) return true;
        }
        if (typeof q?.teacherScore === "number" && !isNaN(q.teacherScore)) return true;
        return false;
      }
      function copiePapierCorrigee(chapitre, questions) {
        const qs = (questions || []).filter((q) => q && q.id != null && !String(q.id).startsWith("course_"));
        if (!qs.length) return false;
        const pq = chapitre && chapitre.questions || {};
        return qs.every((q) => questionCorrigee(pq[q.id], { correctionType: q.correctionType || "auto" }, true));
      }
      var BLOC_RETRANSCRIT_PAPIER = /\n?⟦Retranscrit de la copie papier : [^⟧]*⟧/g;
      function reponseSaisie(q) {
        if (!q) return false;
        if (typeof q.answer === "string" && q.answer.includes("⟦Retranscrit de la copie papier : ")) {
          return q.answer.replace(BLOC_RETRANSCRIT_PAPIER, "").trim() !== "";
        }
        return q.answered === true || typeof q.answer === "string" && q.answer.trim() !== "" || Array.isArray(q.answer) && q.answer.length > 0;
      }
      function reponseNonReconnue(q, qConfig, type = "") {
        return qConfig?.correctionType === "semi" && !/ouverte/i.test(String(type || qConfig?.type || "")) && reponseSaisie(q) && q.isCorrect !== true;
      }
      module.exports = { questionCorrigee, nonNecessaireParLeSite, scoreTheoriqueConnu, copiePapierCorrigee, reponseSaisie, reponseNonReconnue };
    }
  });

  // src/vuesOnglets/vuesOngletsClasses/periodesChapitres.js
  var require_periodesChapitres = __commonJS({
    "src/vuesOnglets/vuesOngletsClasses/periodesChapitres.js"(exports, module) {
      function lire(valeur) {
        if (valeur === null || valeur === void 0 || valeur === "") return null;
        let v = valeur;
        if (typeof v === "string") {
          try {
            v = JSON.parse(v);
          } catch (e) {
            return null;
          }
        }
        if (!Array.isArray(v)) return null;
        const vus = /* @__PURE__ */ new Set();
        for (const x of v) {
          const id = String(x ?? "").trim();
          if (id) vus.add(id);
        }
        return [...vus];
      }
      function ecrire(liste) {
        return Array.isArray(liste) ? JSON.stringify(liste.map(String)) : null;
      }
      var cle = (ligne) => String(ligne && ligne.idJournal);
      var periodeDe = (ligne) => Number(ligne && ligne.periode) || 0;
      function chapitresDesLignes(lignes, idsParcours) {
        const ids = (idsParcours || []).map(String);
        const resultat = /* @__PURE__ */ new Map();
        const liste = lignes || [];
        if (!liste.length) return resultat;
        const listes = liste.map((l) => lire(l.chapitresParcours));
        const listes_ = /* @__PURE__ */ new Set();
        listes.forEach((l) => {
          if (l) l.forEach((id) => listes_.add(id));
        });
        const reste = ids.filter((id) => !listes_.has(id));
        const auReste = liste.filter((l, i) => listes[i] === null);
        let derniere = null;
        if (!auReste.length && reste.length) {
          derniere = liste.reduce((m, l) => !m || periodeDe(l) >= periodeDe(m) ? l : m, null);
        }
        liste.forEach((l, i) => {
          let mes;
          if (listes[i] === null) mes = reste.slice();
          else {
            const s = new Set(listes[i]);
            mes = ids.filter((id) => s.has(id));
            if (l === derniere) mes = ids.filter((id) => s.has(id) || reste.includes(id));
          }
          resultat.set(cle(l), mes);
        });
        return resultat;
      }
      function chapitresDeLaLigne(lignes, idJournal, idsParcours) {
        return chapitresDesLignes(lignes, idsParcours).get(String(idJournal)) || [];
      }
      function periodeDuChapitre(lignes, idChapitre, idsParcours) {
        const r = chapitresDesLignes(lignes, idsParcours);
        for (const l of lignes || []) {
          if ((r.get(cle(l)) || []).includes(String(idChapitre))) return periodeDe(l);
        }
        return null;
      }
      function periodesParChapitre(lignes, idsParcours) {
        const r = chapitresDesLignes(lignes, idsParcours);
        const m = /* @__PURE__ */ new Map();
        for (const l of lignes || []) for (const id of r.get(cle(l)) || []) if (!m.has(id)) m.set(id, periodeDe(l));
        return m;
      }
      function idsPourLigne(lignesEleve, idJournal, idsParcours) {
        if (!lignesEleve || lignesEleve.length <= 1) return null;
        return chapitresDeLaLigne(lignesEleve, idJournal, idsParcours);
      }
      function estReparti(lignes) {
        return new Set((lignes || []).map(periodeDe)).size > 1;
      }
      function deplacer(lignes, idsChapitres, periodeCible, idsParcours) {
        const cible = Number(periodeCible) || 0;
        const liste = lignes || [];
        const avant = chapitresDesLignes(liste, idsParcours);
        const ligneCible = liste.find((l) => periodeDe(l) === cible) || null;
        const aBouger = new Set((idsChapitres || []).map(String).filter((id) => !(ligneCible && (avant.get(cle(ligneCible)) || []).includes(id))));
        const vide = { maj: [], creer: null, videes: [] };
        if (!aBouger.size || !cible) return vide;
        const ordre = (idsParcours || []).map(String);
        const trier = (ids) => ordre.filter((id) => ids.includes(id)).concat(ids.filter((id) => !ordre.includes(id)));
        const apres = /* @__PURE__ */ new Map();
        for (const l of liste) apres.set(cle(l), (avant.get(cle(l)) || []).filter((id) => !aBouger.has(id)));
        let creer = null;
        if (ligneCible) apres.set(cle(ligneCible), trier(apres.get(cle(ligneCible)).concat([...aBouger])));
        else creer = { periode: cible, chapitres: trier([...aBouger]) };
        const maj = [];
        for (const l of liste) {
          const a = avant.get(cle(l)) || [], b = apres.get(cle(l)) || [];
          const change = a.length !== b.length || a.some((id, i) => id !== b[i]);
          if (change) maj.push({ idJournal: l.idJournal, chapitres: b });
        }
        const videes = liste.filter((l) => l !== ligneCible && !(apres.get(cle(l)) || []).length && (avant.get(cle(l)) || []).length).map((l) => l.idJournal);
        return { maj, creer, videes };
      }
      function nonRendusAPasser(suiviChapitres, idsLigne) {
        const s = new Set((idsLigne || []).map(String));
        return (suiviChapitres || []).filter((c) => s.has(String(c.id))).filter((c) => !c.rendu && !c.nonRendu && !c.correction).map((c) => String(c.id));
      }
      function periodesDeDepart(lignesVisees) {
        const compte = /* @__PURE__ */ new Map();
        for (const l of lignesVisees || []) {
          const p = Number(l.periode) || 0;
          compte.set(p, (compte.get(p) || 0) + 1);
        }
        return [...compte].map(([periode, nb]) => ({ periode, nb })).sort((a, b) => b.nb - a.nb || a.periode - b.periode);
      }
      function planChangementPeriode({ lignesVisees, lignesParEleve, suivis, idsParcours, source, chapitresRetenus = null }) {
        const retenus = Array.isArray(chapitresRetenus) ? new Set(chapitresRetenus.map(String)) : null;
        const plan = [], vides = [], parChapitre = /* @__PURE__ */ new Map(), vus = /* @__PURE__ */ new Set();
        for (const l of lignesVisees || []) {
          if ((Number(l.periode) || 0) !== (Number(source) || 0) || vus.has(l.idEleve)) continue;
          vus.add(l.idEleve);
          const lignes = lignesParEleve && lignesParEleve.get(l.idEleve) || [];
          const ligneSource = lignes.find((x) => String(x.idJournal) === String(l.idJournal));
          if (!ligneSource) continue;
          const ids = chapitresDeLaLigne(lignes, ligneSource.idJournal, idsParcours);
          const tous = nonRendusAPasser(suivis && suivis.get(l.idEleve) || [], ids);
          tous.forEach((id) => parChapitre.set(id, (parChapitre.get(id) || 0) + 1));
          const aPasser = retenus ? tous.filter((id) => retenus.has(id)) : tous;
          if (aPasser.length) plan.push({ idEleve: l.idEleve, nom: l.nom, lignes, aPasser });
          else if (!ids.length && lignes.length > 1) vides.push({ idEleve: l.idEleve, nom: l.nom, lignes });
        }
        return { plan, vides, parChapitre };
      }
      function filtrerSuivi(suiviChapitres, idsLigne) {
        if (!Array.isArray(idsLigne)) return suiviChapitres || [];
        const s = new Set(idsLigne.map(String));
        return (suiviChapitres || []).filter((c) => s.has(String(c.id)));
      }
      function ligneSupprimable(ligne, { commentaireActivite = null } = {}) {
        if (!ligne) return false;
        const texte = (v) => v === null || v === void 0 ? "" : String(v).trim();
        if (Number(ligne.evaluation) > 0) return false;
        if (["note", "appreciation", "noteAuto", "suiviEvaluations"].some((c) => texte(ligne[c]) !== "")) return false;
        const commentaire = texte(ligne.commentaire);
        return commentaire === "" || commentaireActivite !== null && commentaire === texte(commentaireActivite);
      }
      function contenuDesChapitres(chapitres, ids) {
        const s = new Set((ids || []).map(String));
        return (chapitres || []).filter((c) => s.has(String(c.id))).map((c) => `${c.numero ?? ""}-${c.titre ?? ""}`).join("\n");
      }
      var LONGUEUR_LIBELLE_SUIVI = 26;
      var ICONE_BLOC_SUIVI = "🔗";
      var LONGUEUR_SUIVI = 2e3;
      var LONGUEUR_BLOC_SUIVI = 1500;
      function libelleSuivi(titre) {
        const brut = String(titre ?? "").trim();
        return brut.length <= LONGUEUR_LIBELLE_SUIVI ? brut : brut.slice(0, LONGUEUR_LIBELLE_SUIVI - 1).trimEnd() + "…";
      }
      function libelleSuiviExamen(titre, mot = "EXAMEN") {
        const brut = String(titre ?? "").trim().replace(/^exam(?:en)?\s*[:–—-]\s*/i, "");
        return `📝 ${mot} — ${brut.length <= 60 ? brut : brut.slice(0, 59).trimEnd() + "…"}`;
      }
      function publiesAbsentsDuBloc(suivi, publies) {
        const bloc = String(suivi ?? "").replace(/\r/g, "").match(/🔗([\s\S]*?)🔗/);
        if (!bloc) return [];
        const notes = [...bloc[1].matchAll(/^(\d+(?:[.,]\d+)?)\/20 \(.*\)$/gm)].map((m) => Number(m[1].replace(",", ".")));
        if (notes.length >= publies.length) return [];
        return publies.filter((p) => {
          const i = p.note == null || p.note === "" ? -1 : notes.indexOf(Math.round(Number(p.note) * 10) / 10);
          if (i >= 0) notes.splice(i, 1);
          return i < 0;
        });
      }
      function etoilesNonReportees(suivi, entrainements) {
        const bloc = String(suivi ?? "").replace(/\r/g, "").match(/🔗[\s\S]*?🔗/);
        const lignes = bloc ? bloc[0].split("\n") : [];
        const reportes = lignes.map((l, i) => /^[★☆]{4} \(.*\)$/.test(lignes[i + 1] || "") ? `${l}
${lignes[i + 1].slice(0, 4)}` : null);
        return entrainements.filter((e) => {
          if (!(Math.round(Number(e.etoiles) || 0) > 0)) return false;
          const i = reportes.indexOf(`🔁 ${e.libelle}
${dessinEtoiles(e.etoiles)}`);
          if (i >= 0) reportes[i] = null;
          return i < 0;
        });
      }
      function dessinEtoiles(n) {
        const pleines = Math.max(0, Math.min(4, Math.round(Number(n) || 0)));
        return "★".repeat(pleines) + "☆".repeat(4 - pleines);
      }
      function figerEtoilesDansSuivi(suivi, { libelle, etoiles, date, mot = "Entraînement", au = "au" }) {
        const tete = `🔁 ${libelle}`;
        let texte = String(suivi ?? "").replace(/\r/g, "");
        const debut = texte.indexOf(ICONE_BLOC_SUIVI);
        const fin = debut >= 0 ? texte.indexOf(ICONE_BLOC_SUIVI, debut + ICONE_BLOC_SUIVI.length) : -1;
        if (debut >= 0 && fin > debut) {
          const corps = texte.slice(debut + ICONE_BLOC_SUIVI.length, fin).replace(/^\n+|\n+$/g, "");
          const fiches = corps.split(/\n\s*\n/).filter((f) => f.trim() && f.split("\n")[0].trim() !== tete);
          const bloc = fiches.length ? `${ICONE_BLOC_SUIVI}
${fiches.join("\n\n")}
${ICONE_BLOC_SUIVI}` : "";
          texte = (texte.slice(0, debut) + bloc + texte.slice(fin + ICONE_BLOC_SUIVI.length)).replace(/\n{3,}/g, "\n\n");
        }
        const figee = `${tete} ${dessinEtoiles(etoiles)} (${mot}, ${au} ${date})`;
        texte = texte.split("\n").filter((l) => !(l.startsWith(`${tete} `) && /[★☆]{4} \(/.test(l))).join("\n").replace(/\n{3,}/g, "\n\n").trim();
        if (!texte) return figee.slice(0, LONGUEUR_SUIVI);
        const place = LONGUEUR_SUIVI - figee.length - 2;
        if (texte.length > place) texte = place > 1 ? texte.slice(0, place - 1).trimEnd() + "…" : "";
        return texte ? `${texte}

${figee}` : figee.slice(0, LONGUEUR_SUIVI);
      }
      module.exports = {
        libelleSuiviExamen,
        publiesAbsentsDuBloc,
        etoilesNonReportees,
        LONGUEUR_SUIVI,
        LONGUEUR_BLOC_SUIVI,
        lire,
        ecrire,
        chapitresDesLignes,
        chapitresDeLaLigne,
        idsPourLigne,
        periodeDuChapitre,
        periodesParChapitre,
        estReparti,
        deplacer,
        nonRendusAPasser,
        periodesDeDepart,
        planChangementPeriode,
        filtrerSuivi,
        ligneSupprimable,
        contenuDesChapitres,
        libelleSuivi,
        dessinEtoiles,
        figerEtoilesDansSuivi
      };
    }
  });

  // src/vuesOnglets/vuesOngletsClasses/datesLimitesParcours.js
  var require_datesLimitesParcours = __commonJS({
    "src/vuesOnglets/vuesOngletsClasses/datesLimitesParcours.js"(exports, module) {
      var STATUTS_RENDUS = /* @__PURE__ */ new Set(["submitted", "late_submitted", "validated"]);
      var ResteACorriger = require_resteACorriger();
      var HEURE_PAR_DEFAUT = 19;
      var aCle = (objet, jeton) => !!(jeton && objet && Object.prototype.hasOwnProperty.call(objet, jeton));
      function dateEffective(progressionChapitre, config, jeton) {
        if (progressionChapitre && progressionChapitre.frozenAt != null) {
          return progressionChapitre.frozenDateLimitEnabled && progressionChapitre.frozenEndDate ? progressionChapitre.frozenEndDate : null;
        }
        if (aCle(config && config.datesEleves, jeton)) return config.datesEleves[jeton] || null;
        return config && config.dateLimitEnabled === true && config.endDate ? config.endDate : null;
      }
      function verrouPourEleve(config, jeton) {
        if (aCle(config && config.verrousEleves, jeton)) return config.verrousEleves[jeton] === true;
        return !!config && (config.locked === true || config.verrouille === true);
      }
      function exceptionVerrou(config, jeton) {
        return aCle(config && config.verrousEleves, jeton) ? config.verrousEleves[jeton] === true : null;
      }
      function estNonAttribue(config, jeton) {
        return aCle(config && config.nonAttribuesEleves, jeton) && config.nonAttribuesEleves[jeton] === true;
      }
      function estNonSuivi(config, jeton) {
        if (aCle(config && config.nonSuivisEleves, jeton)) return config.nonSuivisEleves[jeton] === true;
        return !!config && config.nonSuivi === true;
      }
      function exceptionNonSuivi(config, jeton) {
        return aCle(config && config.nonSuivisEleves, jeton) ? config.nonSuivisEleves[jeton] === true : null;
      }
      function exceptionDuree(config, jeton) {
        return aCle(config && config.dureesEleves, jeton) ? Number(config.dureesEleves[jeton]) || 0 : null;
      }
      function horsSuivi(c) {
        return !!(c.entrainement || c.nonAttribue || c.nonSuivi && !c.correction);
      }
      function estEntrainement(progressionChapitre, config) {
        if (!config || config.chapterMode !== "entrainement") return false;
        const pc = progressionChapitre;
        return !(pc && pc.frozenAt != null && pc.frozenChapterMode && pc.frozenChapterMode !== "entrainement");
      }
      function estRendu(progressionChapitre) {
        return STATUTS_RENDUS.has(progressionChapitre && progressionChapitre.submissionStatus);
      }
      function renduEffectif(progressionChapitre, config, jeton) {
        const reel = estRendu(progressionChapitre) ? progressionChapitre.submittedAt || progressionChapitre.validatedAt || null : null;
        if (aCle(config && config.rendusEleves, jeton)) {
          return { date: config.rendusEleves[jeton] || null, manuel: true, reel };
        }
        return { date: reel, manuel: false, reel };
      }
      function etatCorrection(progressionChapitre, papier = null) {
        const pc = progressionChapitre;
        if (!pc) return null;
        const statut = pc.validatedAt ? "validated" : pc.revisionRequestedAt ? "returned_for_revision" : pc.submittedAt ? "submitted" : pc.submissionStatus || "not_submitted";
        const rendu = statut === "submitted" || statut === "late_submitted";
        if (papier) {
          if (statut === "validated" || statut === "returned_for_revision") return null;
          if (papier.corrigee) return "aPublier";
          return rendu || papier.rendu ? "aCorriger" : null;
        }
        if (!rendu) return null;
        return pc.correctionStatus === "corrected" || pc.correctionStatus === "validated" ? "aPublier" : "aCorriger";
      }
      function copiePapier(progressionChapitre, config, jeton, versions) {
        const pc = progressionChapitre;
        const mode = pc && pc.frozenAt != null ? pc.frozenChapterMode || "normal" : config && config.chapterMode;
        if (mode !== "consigne") return null;
        return {
          corrigee: ResteACorriger.copiePapierCorrigee(pc, questionsDeLaCopie(pc, config, versions)),
          rendu: !!(aCle(config && config.rendusEleves, jeton) && config.rendusEleves[jeton])
        };
      }
      function questionsRecues(questions, pc) {
        const entrees = pc && pc.questions || {};
        if (!estRendu(pc) || pc.versionRelue || !(questions || []).some((q) => entrees[q.id])) return questions || [];
        const rendu = pc.submittedAt || null;
        return questions.filter((q) => {
          const e = entrees[q.id];
          if (!e) return false;
          return !(rendu && e.createdAt && e.createdAt > rendu && !e.answered && !e.correctedAt && typeof e.teacherScore !== "number");
        });
      }
      function questionsDeLaCopie(pc, config, versions) {
        const e = pc && pc.versionChapitre;
        const version = e && config && e !== config.version && versions ? versions.get(e) : null;
        const source = version && Array.isArray(version.questions) ? version.questions.filter((q) => q && q.id != null).map((q) => ({ id: String(q.id), correctionType: q.correctionType || "auto" })) : config && config.questions || [];
        const tirees = pc && Array.isArray(pc.questionsTirees) ? new Set(pc.questionsTirees.map(String)) : null;
        return tirees ? source.filter((q) => tirees.has(String(q.id))) : source;
      }
      var versionsLues = /* @__PURE__ */ new Map();
      var versionsEnLecture = /* @__PURE__ */ new Map();
      async function versionsDesCopiesPapier(ipc, chapitres, progression) {
        const parId = new Map((chapitres || []).map((ch) => [String(ch.id), ch]));
        const attentes = [];
        for (const [id, pc] of Object.entries(progression && progression.chapters || {})) {
          const ch = parId.get(String(id));
          const e = pc && pc.versionChapitre;
          if (!ch || !/^[0-9a-f]{32}$/.test(String(e || "")) || e === ch.version || versionsLues.has(e)) continue;
          if (!(pc.frozenAt != null ? pc.frozenChapterMode === "consigne" : ch.chapterMode === "consigne")) continue;
          if (!versionsEnLecture.has(e)) {
            versionsEnLecture.set(e, (async () => {
              try {
                let contenu = await ipc.invoke("storage:parcoursGet", "chapitre:" + e);
                if (typeof contenu === "string") contenu = JSON.parse(contenu);
                if (contenu && Array.isArray(contenu.questions)) versionsLues.set(e, contenu);
              } catch (_) {
              } finally {
                versionsEnLecture.delete(e);
              }
            })());
          }
          attentes.push(versionsEnLecture.get(e));
        }
        await Promise.all(attentes);
        return versionsLues;
      }
      var CLES_EN_SUSPENS = ["aCorriger", "aPublier", "aReporter", "nonSuivi", "rienARendre", "etoiles"];
      function formaterEnSuspens(compte) {
        const c = compte || {};
        return CLES_EN_SUSPENS.filter((k) => c[k] > 0).map((k) => `${k}:${c[k]}`).join(",");
      }
      function lireEnSuspens(texte) {
        const compte = { aCorriger: 0, aPublier: 0, aReporter: 0, nonSuivi: 0, rienARendre: 0, etoiles: 0 };
        String(texte || "").split(",").forEach((morceau) => {
          const [cle, n] = morceau.split(":");
          if (cle in compte) compte[cle] = Number(n) || 0;
        });
        return compte;
      }
      function compterAReporter(publies, noteAuto) {
        const r = rapprocherReport(publies, noteAuto);
        if (r.illisible) return publies.length ? 1 : 0;
        return r.nonReportes.length + r.enTrop;
      }
      function rapprocherReport(publies, noteAuto) {
        const liste = Array.isArray(publies) ? publies : [];
        const arrondi = (n) => Math.round(Number(n) * 10) / 10;
        const texte = String(noteAuto ?? "").trim();
        const formule = /^\((.+)\)\/\d+$/.exec(texte);
        const termes = (formule ? formule[1].split("+") : texte ? [texte] : []).map((t) => Number(String(t).trim().replace(",", ".")));
        if (termes.some(isNaN)) return { nonReportes: [...liste], enTrop: 0, illisible: true };
        const restants = termes.map(arrondi);
        const nonReportes = [];
        const sansNote = [];
        for (const p of liste) {
          if (p.note === null || p.note === void 0 || p.note === "") {
            sansNote.push(p);
            continue;
          }
          const i = restants.indexOf(arrondi(p.note));
          if (i < 0) nonReportes.push(p);
          else restants.splice(i, 1);
        }
        for (const p of sansNote) {
          if (restants.length) restants.shift();
          else nonReportes.push(p);
        }
        const ecart = nonReportes.length + restants.length;
        if (ecart && !formule && termes.length === 1 && liste.length > 1 && !sansNote.length) {
          const moyenne = liste.reduce((s, p) => s + Number(p.note), 0) / liste.length;
          if (arrondi(moyenne) === arrondi(termes[0])) return { nonReportes: [], enTrop: 0, illisible: false };
        }
        return { nonReportes, enTrop: restants.length, illisible: false };
      }
      function noteResteeSansChapitre(noteAuto) {
        const r = rapprocherReport([], noteAuto);
        return !r.illisible && r.enTrop > 0;
      }
      function notePublieeEcart(noteAttribuee, noteActuelle) {
        const vide = (v) => v === null || v === void 0 || v === "" || isNaN(Number(v));
        if (vide(noteAttribuee) || vide(noteActuelle)) return false;
        const arrondi = (n) => Math.round(Number(n) * 10) / 10;
        return arrondi(noteAttribuee) !== arrondi(noteActuelle);
      }
      function nonRenduEffectif(config, jeton, renduDate = null) {
        if (renduDate) return false;
        return !!(config && config.nonRendusEleves && config.nonRendusEleves[jeton] === true);
      }
      var valide = (d) => d && !isNaN(new Date(d));
      var parDate = (a, b) => new Date(a) - new Date(b);
      function etatEcheance(progressionChapitre, config, jeton, maintenant = Date.now()) {
        const limite = dateEffective(progressionChapitre, config, jeton);
        const rendu = renduEffectif(progressionChapitre, config, jeton);
        const rendue = estRendu(progressionChapitre);
        const enRetard = rendue && (progressionChapitre && progressionChapitre.submissionStatus === "late_submitted" || valide(limite) && valide(rendu.reel) && new Date(rendu.reel) > new Date(limite));
        return {
          limite,
          rendu: rendu.date,
          renduReel: rendu.reel,
          renduManuel: rendu.manuel,
          nonRendu: !rendue && nonRenduEffectif(config, jeton, rendu.date),
          estRendu: rendue,
          enRetard,
          depassee: !rendue && valide(limite) && new Date(limite).getTime() < maintenant
        };
      }
      function formaterEcheance(iso, locale = "fr-FR", avecHeure = true) {
        if (!valide(iso)) return "";
        const d = new Date(iso);
        const jour = d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
        if (!avecHeure) return jour;
        const heure = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
        return locale.startsWith("fr") ? `${jour} à ${heure}` : `${jour} ${heure}`;
      }
      function agregerLigne(chapitres, noteAuto, suiviEvaluations) {
        const tous = (chapitres || []).filter((c) => !horsSuivi(c) && !(c.verrouille && !c.rendu && !c.nonRendu && !c.correction));
        const dates = tous.filter((c) => valide(c.limite));
        const concernes = dates.length ? dates : tous;
        const ouverts = dates.filter((c) => !c.rendu && !c.nonRendu).map((c) => c.limite).sort(parDate);
        const dateLimite = ouverts.length ? ouverts[0] : dates.length ? dates.map((c) => c.limite).sort(parDate)[dates.length - 1] : null;
        const complet = concernes.length > 0 && concernes.every((c) => c.rendu || c.nonRendu);
        const rendus = concernes.filter((c) => valide(c.rendu)).map((c) => c.rendu).sort(parDate);
        const enSuspens = { aCorriger: 0, aPublier: 0, aReporter: 0, nonSuivi: 0, rienARendre: 0, etoiles: 0 };
        tous.forEach((c) => {
          if (c.correction) enSuspens[c.correction] += 1;
        });
        if (noteAuto !== void 0) {
          const publies = (chapitres || []).filter((c) => c.publie && !horsSuivi(c));
          enSuspens.aReporter = compterAReporter(publies, noteAuto);
        }
        const etoiles = suiviEvaluations === void 0 ? [] : (chapitres || []).filter((c) => c.entrainement && !c.nonAttribue && c.etoiles > 0);
        if (etoiles.length) {
          const PeriodesChapitres = require_periodesChapitres();
          enSuspens.etoiles = PeriodesChapitres.etoilesNonReportees(
            suiviEvaluations,
            etoiles.map((c) => ({ libelle: PeriodesChapitres.libelleSuivi(c.titre || c.numero || c.id), etoiles: c.etoiles }))
          ).length;
        }
        if (!tous.length && (chapitres || []).some((c) => c.nonSuivi && !c.entrainement && !c.nonAttribue)) enSuspens.nonSuivi = 1;
        else if (!tous.length && (chapitres || []).length) enSuspens.rienARendre = 1;
        return {
          dateLimite,
          dateRendu: complet && rendus.length ? rendus[rendus.length - 1] : null,
          nonRendu: tous.some((c) => c.nonRendu) ? 1 : 0,
          enSuspens: formaterEnSuspens(enSuspens),
          chapitresARendre: formaterChapitresARendre(chapitres)
        };
      }
      function agregerPourLigne(suiviChapitres, ligne, lignesEleve, noteAuto) {
        const PeriodesChapitres = require_periodesChapitres();
        const ids = ligne ? PeriodesChapitres.idsPourLigne(lignesEleve, ligne.idJournal, (suiviChapitres || []).map((c) => c.id)) : null;
        return agregerLigne(
          PeriodesChapitres.filtrerSuivi(suiviChapitres, ids),
          noteAuto,
          ligne && "suiviEvaluations" in ligne ? ligne.suiviEvaluations ?? "" : void 0
        );
      }
      function prochaineEcheance(echeances) {
        return agregerLigne((echeances || []).map((e) => ({ limite: e.date, rendu: e.rendu ? "x" : null }))).dateLimite;
      }
      var deuxChiffres = (n) => String(n).padStart(2, "0");
      function versDateJournal(iso) {
        if (!iso) return "";
        const d = new Date(iso);
        if (isNaN(d)) return "";
        return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())} 00:00:00`;
      }
      function versJour(iso) {
        return versDateJournal(iso).slice(0, 10);
      }
      function versIsoDepuisJour(jour, modeleIso, heureParDefaut = HEURE_PAR_DEFAUT) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(jour || ""));
        if (!m) return null;
        const modele = modeleIso ? new Date(modeleIso) : null;
        const heure = modele && !isNaN(modele) ? modele.getHours() : heureParDefaut;
        const minute = modele && !isNaN(modele) ? modele.getMinutes() : 0;
        return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), heure, minute, 0, 0).toISOString();
      }
      function chapitresOuverts(chapitres, dateDuJour, avantLe, options = {}) {
        const jour = String(dateDuJour || "").slice(0, 10);
        const borne = String(avantLe || "").slice(0, 10);
        const avecBorne = /^\d{4}-\d{2}-\d{2}$/.test(borne);
        const tous = (chapitres || []).filter((c) => !horsSuivi(c) && !(c.verrouille && !c.rendu && !c.nonRendu && !c.correction));
        const dates = tous.filter((c) => valide(c.limite));
        const concernes = dates.length ? dates : tous;
        return concernes.filter((c) => !c.rendu && !c.nonRendu && !c.correction).map((c) => {
          const j = valide(c.limite) ? versJour(c.limite) : "";
          return {
            numero: String(c.numero ?? "").trim(),
            titre: String(c.titre ?? "").trim(),
            limite: j ? `${j} 00:00:00` : "",
            etat: !j ? "aRendre" : j < jour ? "enRetard" : j === jour ? "aRendreCeJour" : "aRendre"
          };
        }).filter((c) => c.etat === "enRetard" || !avecBorne || !!c.limite && c.limite.slice(0, 10) <= borne).concat(options.inclureNonSuivis ? (chapitres || []).filter((c) => c.nonSuivi && !c.entrainement && !c.nonAttribue && !c.rendu && !c.nonRendu && !c.correction).map((c) => ({ numero: String(c.numero ?? "").trim(), titre: String(c.titre ?? "").trim(), limite: "", etat: "nonSuivi" })) : []).sort((a, b) => (a.limite || "9999").localeCompare(b.limite || "9999"));
      }
      function formaterChapitresARendre(chapitres) {
        return JSON.stringify(chapitresOuverts(chapitres, "").map((c) => ({
          numero: c.numero,
          titre: c.titre,
          ...c.limite ? { limite: c.limite.slice(0, 10) } : {}
        })));
      }
      function lireChapitresARendre(texte, dateDuJour, avantLe) {
        let liste;
        try {
          liste = JSON.parse(texte || "null");
        } catch (_) {
          return null;
        }
        if (!Array.isArray(liste)) return null;
        return chapitresOuverts(liste.filter((c) => c && typeof c === "object").map((c) => ({ numero: c.numero, titre: c.titre, limite: c.limite ? `${c.limite}T12:00:00` : null })), dateDuJour, avantLe);
      }
      var cleConfig = (slug) => `${slug}:config:chapter_config`;
      var cleProgression = (slug, jeton) => `${slug}:${jeton}:student_${jeton}_progress`;
      var memoireFenetre = /* @__PURE__ */ new Map();
      var enCoursFenetre = /* @__PURE__ */ new WeakMap();
      async function lireSiChangeFenetre(ipc, magasin, cle) {
        let parIpc = enCoursFenetre.get(ipc);
        if (!parIpc) {
          parIpc = /* @__PURE__ */ new Map();
          enCoursFenetre.set(ipc, parIpc);
        }
        const id = magasin + "|" + cle;
        if (parIpc.has(id)) return parIpc.get(id);
        const promesse = lireSiChangeFenetreSeule(ipc, magasin, cle);
        parIpc.set(id, promesse);
        try {
          return await promesse;
        } finally {
          if (parIpc.get(id) === promesse) parIpc.delete(id);
        }
      }
      async function lireSiChangeFenetreSeule(ipc, magasin, cle) {
        const connue = memoireFenetre.get(magasin + "|" + cle);
        let r;
        try {
          r = await ipc.invoke("storage:getSiChange", magasin, cle, connue ? connue.jeton : null);
        } catch (_) {
          r = null;
        }
        if (!r || typeof r !== "object") {
          return ipc.invoke(magasin === "parcours" ? "storage:parcoursGet" : "storage:get", cle);
        }
        if (r.inchange && connue) return connue.valeur;
        if (r.jeton) memoireFenetre.set(magasin + "|" + cle, { jeton: r.jeton, valeur: r.valeur });
        else memoireFenetre.delete(magasin + "|" + cle);
        return r.valeur;
      }
      function lireCoursJson(ipc) {
        return lireSiChangeFenetre(ipc, "parcours", "cours.json");
      }
      async function lireChapitresParcours(ipc, slug, { coursJson: coursDejaDemande, config: configDejaDemandee } = {}) {
        const [coursJson, configLue] = await Promise.all([
          coursDejaDemande !== void 0 ? coursDejaDemande : lireCoursJson(ipc),
          Promise.resolve(configDejaDemandee).then((c) => c !== void 0 ? c : lireSiChangeFenetre(ipc, "donnees", cleConfig(slug)))
        ]);
        const parcours = (coursJson && Array.isArray(coursJson.parcours) ? coursJson.parcours : []).find((p) => p && p.slug === slug);
        const config = configLue || {};
        return (parcours && Array.isArray(parcours.chapitres) ? parcours.chapitres : []).map((ch) => {
          const vivant = config[ch.id] || {};
          return {
            id: ch.id,
            numero: ch.numero || "",
            titre: ch.title || ch.sheetName || "",
            dateLimitEnabled: (vivant.dateLimitEnabled ?? ch.dateLimitEnabled) === true,
            endDate: vivant.endDate ?? ch.endDate ?? null,
            verrouille: vivant.locked === true,
            // « 🔒 Verrouiller » du formateur : le réglage par défaut
            verrousEleves: vivant.verrousEleves || {},
            // ses exceptions, élève par élève (verrouPourEleve)
            nonAttribuesEleves: vivant.nonAttribuesEleves || {},
            // ⊘ hors du parcours de ces élèves (estNonAttribue)
            nonSuivi: vivant.nonSuivi === true,
            // 📚 pas encore suivi : le réglage par défaut
            nonSuivisEleves: vivant.nonSuivisEleves || {},
            // ses exceptions, élève par élève (estNonSuivi)
            dureeQuestion: Number(vivant.dureeQuestion) || 0,
            // ⏱️ secondes par question ; 0 : pas de chronomètre
            dureesEleves: vivant.dureesEleves || {},
            // ses exceptions, élève par élève (exceptionDuree)
            chapterMode: vivant.chapterMode ?? ch.chapterMode ?? null,
            // 📋 Pour une copie papier (copiePapier) : la version publiée du chapitre et ses questions, avec leur type de
            // correction — c'est sur elles que se juge « corrigée en entier ».
            version: ch.version || null,
            questions: (Array.isArray(ch.questions) ? ch.questions : []).filter((q) => q && q.id != null).map((q) => ({ id: String(q.id), correctionType: q.correctionType || "auto" })),
            datesEleves: vivant.datesEleves || {},
            rendusEleves: vivant.rendusEleves || {},
            nonRendusEleves: vivant.nonRendusEleves || {}
          };
        });
      }
      var SUFFIXE_CONFIG = ":config:chapter_config";
      async function lireConfigsParcours(ipc, slugs) {
        const uniques = [...new Set(slugs || [])].filter(Boolean);
        if (uniques.length < 2) return null;
        try {
          const r = await ipc.invoke("storage:lireSiChange", "", uniques.map(cleConfig), { suffixe: SUFFIXE_CONFIG });
          if (!r || !r.valeurs || typeof r.valeurs !== "object") return null;
          return new Map(uniques.map((slug) => [slug, r.valeurs[cleConfig(slug)] ?? null]));
        } catch (_) {
          return null;
        }
      }
      function lireChapitresDesParcours(ipc, slugs) {
        const uniques = [...new Set(slugs || [])].filter(Boolean);
        const parSlug = /* @__PURE__ */ new Map();
        if (!uniques.length) return parSlug;
        const coursJson = lireCoursJson(ipc);
        const configs = lireConfigsParcours(ipc, uniques);
        for (const slug of uniques) {
          const config = configs.then((m) => m && m.has(slug) ? m.get(slug) : void 0);
          const chapitres = lireChapitresParcours(ipc, slug, { coursJson, config });
          chapitres.catch(() => {
          });
          parSlug.set(slug, chapitres);
        }
        return parSlug;
      }
      async function lireProgression(ipc, slug, jeton) {
        const p = await ipc.invoke("storage:get", cleProgression(slug, jeton));
        return p && typeof p === "object" ? p : null;
      }
      async function lireProgressionsSiChange(ipc, slug, jetons) {
        if (!jetons || !jetons.length) return null;
        try {
          const r = await ipc.invoke(
            "storage:lireSiChange",
            slug + ":",
            jetons.map((j) => cleProgression(slug, j)),
            { suffixe: "_progress" }
          );
          return r && r.valeurs && typeof r.valeurs === "object" ? r.valeurs : null;
        } catch (e) {
          return null;
        }
      }
      async function enParallele(elements, simultanes, faire) {
        let suivant = 0;
        const ouvrier = async () => {
          while (suivant < elements.length) {
            const i = suivant++;
            await faire(elements[i], i);
          }
        };
        await Promise.all(Array.from({ length: Math.min(simultanes, elements.length) }, ouvrier));
      }
      async function progressionsDeLaClasse(ipc, slug, jetons) {
        const uniques = [...new Set((jetons || []).map((j) => String(j || "").trim()).filter(Boolean))];
        const progressions = /* @__PURE__ */ new Map();
        if (!slug || !uniques.length) return progressions;
        const lues = await lireProgressionsSiChange(ipc, slug, uniques);
        if (lues) {
          for (const j of uniques) {
            const p = lues[cleProgression(slug, j)];
            progressions.set(j, p && typeof p === "object" ? p : null);
          }
          progressions.enLot = true;
          return progressions;
        }
        await enParallele(uniques, 4, async (j) => progressions.set(j, await lireProgression(ipc, slug, j)));
        return progressions;
      }
      async function entrainementsDesEleves(ipc, slug, jetons, chapitres) {
        const entrainements = /* @__PURE__ */ new Map();
        const uniques = [...new Set((jetons || []).map((j) => String(j || "").trim()).filter(Boolean))];
        if (!slug || !uniques.length || !(chapitres || []).some((c) => c.chapterMode === "entrainement")) return entrainements;
        const cle = (j) => `${slug}:${j}:student_${j}_entrainement`;
        let lues = null;
        try {
          const r = await ipc.invoke(
            "storage:lireSiChange",
            uniques.length === 1 ? `${slug}:${uniques[0]}:` : slug + ":",
            uniques.map(cle),
            { suffixe: "_entrainement" }
          );
          if (r && r.valeurs && typeof r.valeurs === "object") lues = r.valeurs;
        } catch (_) {
          lues = null;
        }
        if (lues) {
          for (const j of uniques) if (lues[cle(j)]) entrainements.set(j, lues[cle(j)]);
          return entrainements;
        }
        await enParallele(uniques, 4, async (j) => {
          try {
            const v = await ipc.invoke("storage:get", cle(j));
            if (v) entrainements.set(j, v);
          } catch (_) {
          }
        });
        return entrainements;
      }
      function etoilesDuChapitre(entrainement, idChapitre) {
        const r = entrainement && entrainement.chapitres ? entrainement.chapitres[idChapitre] : null;
        return r && Number.isFinite(Number(r.meilleureNote)) ? Number(r.etoiles) || 0 : null;
      }
      async function progressionDeLEleve(ipc, slug, jeton) {
        const cle = cleProgression(slug, jeton);
        if (String(slug || "").trim() && String(jeton || "").trim()) {
          let r = null;
          try {
            r = await ipc.invoke("storage:lireSiChange", `${slug}:${jeton}:`, [cle]);
          } catch (_) {
            r = null;
          }
          if (r && r.valeurs && typeof r.valeurs === "object" && Object.prototype.hasOwnProperty.call(r.valeurs, cle)) {
            const p = r.valeurs[cle];
            return p && typeof p === "object" ? p : null;
          }
        }
        return lireProgression(ipc, slug, jeton);
      }
      async function copieEtEtoilesDeLEleve(ipc, slug, jeton) {
        const s = String(slug || "").trim(), j = String(jeton || "").trim();
        if (!s || !j) return null;
        const cleCopie = cleProgression(s, j);
        const cleAncienne = `${s}:${j}:course_progress`;
        const cleEtoiles = `${s}:${j}:student_${j}_entrainement`;
        let r;
        try {
          r = await ipc.invoke("storage:lireSiChange", `${s}:${j}:`, [cleCopie, cleAncienne, cleEtoiles]);
        } catch (_) {
          return null;
        }
        const valeurs = r && r.valeurs && typeof r.valeurs === "object" ? r.valeurs : null;
        if (!valeurs) return null;
        const estCopie = (v) => !!v && typeof v === "object" && !Array.isArray(v);
        const [progress, cle] = estCopie(valeurs[cleCopie]) ? [valeurs[cleCopie], cleCopie] : estCopie(valeurs[cleAncienne]) ? [valeurs[cleAncienne], cleAncienne] : [null, cleCopie];
        const etoiles = valeurs[cleEtoiles];
        const entrainement = etoiles && typeof etoiles === "object" && etoiles.chapitres && typeof etoiles.chapitres === "object" ? etoiles : null;
        return { progress, cle, entrainement };
      }
      async function suivisDeLaClasse(ipc, slug, jetons, chapitres, notesAuto) {
        const liste = chapitres || await lireChapitresParcours(ipc, slug);
        const [progressions, entrainements] = await Promise.all([
          progressionsDeLaClasse(ipc, slug, jetons),
          entrainementsDesEleves(ipc, slug, jetons, liste)
        ]);
        const note = (j) => notesAuto instanceof Map ? notesAuto.get(j) : (notesAuto || {})[j];
        const suivis = /* @__PURE__ */ new Map();
        for (const [j, progression] of progressions) {
          const versions = await versionsDesCopiesPapier(ipc, liste, progression);
          suivis.set(j, suiviDepuisProgression(liste, progression, j, note(j), versions, entrainements.get(j)));
        }
        return suivis;
      }
      async function suiviEleve(ipc, slug, jeton, chapitres, noteAuto) {
        const liste = chapitres || await lireChapitresParcours(ipc, slug);
        const [progression, entrainements] = await Promise.all([
          progressionDeLEleve(ipc, slug, jeton),
          entrainementsDesEleves(ipc, slug, [jeton], liste)
        ]);
        return suiviDepuisProgression(
          liste,
          progression,
          jeton,
          noteAuto,
          await versionsDesCopiesPapier(ipc, liste, progression),
          entrainements.get(String(jeton || "").trim())
        );
      }
      function suiviDepuisProgression(chapitres, progression, jeton, noteAuto, versions, entrainement) {
        const suivi = (chapitres || []).map((ch) => {
          const pc = progression && progression.chapters ? progression.chapters[ch.id] : null;
          const rendu = renduEffectif(pc, ch, jeton);
          return {
            id: ch.id,
            numero: ch.numero,
            titre: ch.titre,
            modele: ch.endDate,
            limite: dateEffective(pc, ch, jeton),
            rendu: rendu.date,
            renduManuel: rendu.manuel,
            renduReel: rendu.reel,
            nonRendu: nonRenduEffectif(ch, jeton, rendu.date),
            verrouille: verrouPourEleve(ch, jeton),
            // pour CET élève (exception, sinon le chapitre)
            verrouException: exceptionVerrou(ch, jeton),
            entrainement: estEntrainement(pc, ch),
            nonAttribue: estNonAttribue(ch, jeton),
            nonSuivi: estNonSuivi(ch, jeton),
            nonSuiviException: exceptionNonSuivi(ch, jeton),
            dureeException: exceptionDuree(ch, jeton),
            dureeFigee: pc && pc.frozenAt != null ? Number(pc.frozenDureeQuestion) || 0 : null,
            // null : pas commencé
            statutReel: pc && pc.submissionStatus || "not_started",
            correction: etatCorrection(pc, copiePapier(pc, ch, jeton, versions)),
            publie: !!(pc && pc.validatedAt),
            note: pc && pc.noteAttribuee !== void 0 ? pc.noteAttribuee : null,
            ...entrainement ? { etoiles: etoilesDuChapitre(entrainement, ch.id) } : {}
          };
        });
        return { chapitres: suivi, ligne: agregerLigne(suivi, noteAuto), progressionLue: !!progression };
      }
      function changementsEcheancesLigne(ligne, valeurs, { forcer = false, progressionLue = false } = {}) {
        const l = ligne || {};
        const v = valeurs || {};
        const cibles = {
          dateLimite: versDateJournal(v.dateLimite),
          dateRendu: versDateJournal(v.dateRendu),
          nonRendu: v.nonRendu ? 1 : 0
        };
        const changements = {};
        for (const [champ, valeur] of Object.entries(cibles)) {
          const effacable = forcer || progressionLue;
          if (!valeur && !effacable) continue;
          const actuelle = champ === "nonRendu" ? Number(l.nonRendu) ? 1 : 0 : l[champ] || "";
          if (actuelle !== valeur) changements[champ] = valeur;
        }
        return changements;
      }
      async function echeancesEleve(ipc, slug, jeton, chapitres) {
        const s = await suiviEleve(ipc, slug, jeton, chapitres);
        return {
          chapitres: s.chapitres.map((c) => ({ id: c.id, numero: c.numero, titre: c.titre, date: c.limite, rendu: !!c.rendu })),
          prochaine: s.ligne.dateLimite
        };
      }
      async function ecrire(ipc, cle, valeur) {
        const res = await ipc.invoke("storage:set", cle, valeur);
        if (res && res.success === false) throw new Error(res.error || "écriture refusée (" + cle + ")");
      }
      function rejugerRetard(progressionChapitre, date) {
        const pc = progressionChapitre;
        if (!pc || !valide(pc.submittedAt) || pc.validatedAt || pc.revisionRequestedAt) return false;
        if (pc.submissionStatus !== "submitted" && pc.submissionStatus !== "late_submitted") return false;
        const statut = valide(date) && new Date(pc.submittedAt) > new Date(date) ? "late_submitted" : "submitted";
        if (statut === pc.submissionStatus) return false;
        pc.submissionStatus = statut;
        return true;
      }
      async function fixerSuiviEleves(ipc, slug, jetons, reglages) {
        const cibles = (jetons || []).map((j) => String(j || "").trim()).filter(Boolean);
        const ids = Object.keys(reglages || {});
        if (!slug || !cibles.length || !ids.length) return { ok: true };
        const a = (r, k) => r && Object.prototype.hasOwnProperty.call(r, k);
        const ecartes = [];
        try {
          const config = await ipc.invoke("storage:getStrict", cleConfig(slug)) || {};
          const progressions = {};
          if (ids.some((id) => reglages[id] && reglages[id].nonRendu === true)) {
            for (const [jeton, p] of await progressionsDeLaClasse(ipc, slug, cibles)) progressions[jeton] = p;
          }
          const aRendu = (id, ch, jeton) => {
            const pc = progressions[jeton] && progressions[jeton].chapters ? progressions[jeton].chapters[id] : null;
            return !!renduEffectif(pc, ch, jeton).date;
          };
          for (const id of ids) {
            const r = reglages[id] || {};
            const ch = config[id] = { ...config[id] || {} };
            if (a(r, "dateLimite")) ch.datesEleves = { ...ch.datesEleves || {} };
            if (a(r, "dateRendu")) ch.rendusEleves = { ...ch.rendusEleves || {} };
            if (a(r, "nonRendu")) ch.nonRendusEleves = { ...ch.nonRendusEleves || {} };
            const attribution = r.attribue === true || r.attribue === false;
            if (a(r, "verrou") || attribution) ch.verrousEleves = { ...ch.verrousEleves || {} };
            if (attribution) ch.nonAttribuesEleves = { ...ch.nonAttribuesEleves || {} };
            if (a(r, "nonSuivi")) ch.nonSuivisEleves = { ...ch.nonSuivisEleves || {} };
            if (a(r, "dureeQuestion")) ch.dureesEleves = { ...ch.dureesEleves || {} };
            for (const jeton of cibles) {
              if (r.attribue === true) {
                delete ch.nonAttribuesEleves[jeton];
                delete ch.verrousEleves[jeton];
              }
              if (a(r, "verrou")) {
                if (r.verrou === true || r.verrou === false) ch.verrousEleves[jeton] = r.verrou;
                else delete ch.verrousEleves[jeton];
              }
              if (r.attribue === false) {
                ch.nonAttribuesEleves[jeton] = true;
                ch.verrousEleves[jeton] = true;
              }
              if (a(r, "dateLimite")) ch.datesEleves[jeton] = r.dateLimite || null;
              if (a(r, "nonSuivi")) {
                if (r.nonSuivi === true || r.nonSuivi === false) ch.nonSuivisEleves[jeton] = r.nonSuivi;
                else delete ch.nonSuivisEleves[jeton];
              }
              if (a(r, "dureeQuestion")) {
                if (r.dureeQuestion === null) delete ch.dureesEleves[jeton];
                else ch.dureesEleves[jeton] = r.dureeQuestion;
              }
              if (a(r, "dateRendu")) {
                if (r.dateRendu) ch.rendusEleves[jeton] = r.dateRendu;
                else delete ch.rendusEleves[jeton];
              }
              if (a(r, "nonRendu")) {
                if (!r.nonRendu) delete ch.nonRendusEleves[jeton];
                else if (aRendu(id, ch, jeton)) {
                  delete ch.nonRendusEleves[jeton];
                  ecartes.push({ chapitre: id, jeton });
                } else ch.nonRendusEleves[jeton] = true;
              }
            }
          }
          await ecrire(ipc, cleConfig(slug), config);
          const idsDates = ids.filter((id) => a(reglages[id], "dateLimite"));
          if (idsDates.length) {
            const aJour = await progressionsDeLaClasse(ipc, slug, cibles);
            await enParallele(cibles, 4, async (jeton) => {
              const progression = aJour.get(jeton);
              if (!progression || !progression.chapters) return;
              let modifiee = false;
              for (const id of idsDates) {
                const pc = progression.chapters[id];
                if (!pc) continue;
                const date = reglages[id].dateLimite || null;
                if (pc.frozenAt != null) {
                  pc.frozenDateLimitEnabled = !!date;
                  pc.frozenEndDate = date;
                  modifiee = true;
                }
                if (rejugerRetard(pc, date)) modifiee = true;
              }
              if (modifiee) await ecrire(ipc, cleProgression(slug, jeton), progression);
            });
          }
          return { ok: true, ecartes };
        } catch (err) {
          return { ok: false, erreur: err.message };
        }
      }
      function fixerDatesEleves(ipc, slug, jetons, datesParChapitre) {
        const reglages = {};
        for (const [id, date] of Object.entries(datesParChapitre || {})) reglages[id] = { dateLimite: date || null };
        return fixerSuiviEleves(ipc, slug, jetons, reglages);
      }
      async function rafraichirEnSuspens(ipc, eleves, estCaduc = () => false) {
        const jetonsEleves = new Map((eleves || []).map((e) => [String(e.id), String(e.token || "").trim()]).filter(([, jeton]) => !!jeton));
        if (!jetonsEleves.size) return false;
        const ids = [...jetonsEleves.keys()];
        const response = await ipc.invoke(
          "db-query",
          `SELECT j.idJournal, j.idEleve, j.idActivite, j.periode, j.chapitresParcours, j.enSuspens, j.chapitresARendre, j.noteAuto, j.suiviEvaluations, j.dateLimite, j.dateRendu, j.nonRendu, a.lienParcours
           FROM journalEleve j JOIN listeActivites a ON a.idActivite = j.idActivite
          WHERE a.lienParcours IS NOT NULL AND a.lienParcours <> ''
            AND j.idEleve IN (${ids.map(() => "?").join(",")})`,
          ids
        );
        if (!response.success) throw new Error(response.error);
        let modifie = false;
        const lignesLues = response.result || [];
        const lignesParEleveActivite = /* @__PURE__ */ new Map();
        for (const l of lignesLues) {
          const cle = `${l.idEleve}|${l.idActivite}`;
          if (!lignesParEleveActivite.has(cle)) lignesParEleveActivite.set(cle, []);
          lignesParEleveActivite.get(cle).push(l);
        }
        const jetonsParSlug = /* @__PURE__ */ new Map();
        for (const l of lignesLues) {
          const jetonEleve = jetonsEleves.get(String(l.idEleve));
          if (!jetonEleve) continue;
          if (!jetonsParSlug.has(l.lienParcours)) jetonsParSlug.set(l.lienParcours, /* @__PURE__ */ new Set());
          jetonsParSlug.get(l.lienParcours).add(jetonEleve);
        }
        let chapitresParSlug = /* @__PURE__ */ new Map();
        const progressionsParSlug = /* @__PURE__ */ new Map();
        const entrainementsParSlug = /* @__PURE__ */ new Map();
        if (jetonsParSlug.size && !estCaduc()) {
          chapitresParSlug = lireChapitresDesParcours(ipc, [...jetonsParSlug.keys()]);
          for (const [slug, jetons] of jetonsParSlug) {
            const progressions = chapitresParSlug.get(slug).then((ch) => ch.length && !estCaduc() ? lireProgressionsSiChange(ipc, slug, [...jetons]) : null);
            progressions.catch(() => {
            });
            progressionsParSlug.set(slug, progressions);
            const entrainements = chapitresParSlug.get(slug).then((ch) => estCaduc() ? /* @__PURE__ */ new Map() : entrainementsDesEleves(ipc, slug, [...jetons], ch));
            entrainements.catch(() => {
            });
            entrainementsParSlug.set(slug, entrainements);
          }
        }
        const traiterLigne = async (ligne) => {
          if (estCaduc()) return;
          const jetonEleve = jetonsEleves.get(String(ligne.idEleve));
          if (!jetonEleve || !chapitresParSlug.has(ligne.lienParcours)) return;
          const chapitres = await chapitresParSlug.get(ligne.lienParcours);
          if (!chapitres.length || estCaduc()) return;
          const lues = await progressionsParSlug.get(ligne.lienParcours);
          if (estCaduc()) return;
          const cle = cleProgression(ligne.lienParcours, jetonEleve);
          const brute = lues && Object.prototype.hasOwnProperty.call(lues, cle) ? lues[cle] : await lireProgression(ipc, ligne.lienParcours, jetonEleve);
          const progression = brute && typeof brute === "object" ? brute : null;
          const versions = await versionsDesCopiesPapier(ipc, chapitres, progression);
          const entrainements = await entrainementsParSlug.get(ligne.lienParcours);
          if (estCaduc()) return;
          const suivi = suiviDepuisProgression(chapitres, progression, jetonEleve, void 0, versions, entrainements.get(jetonEleve));
          const progressionLue = suivi.progressionLue;
          const valeurs = agregerPourLigne(suivi.chapitres, ligne, lignesParEleveActivite.get(`${ligne.idEleve}|${ligne.idActivite}`), ligne.noteAuto ?? "");
          const changements = changementsEcheancesLigne(ligne, valeurs, { progressionLue });
          if ((ligne.enSuspens || "") !== valeurs.enSuspens) changements.enSuspens = valeurs.enSuspens;
          if ((ligne.chapitresARendre || "") !== valeurs.chapitresARendre) changements.chapitresARendre = valeurs.chapitresARendre;
          const champs = Object.keys(changements);
          if (!champs.length) return;
          const maj = await ipc.invoke(
            "db-query",
            `UPDATE journalEleve SET ${champs.map((c) => c + " = ?").join(", ")} WHERE idJournal = ?`,
            [...champs.map((c) => changements[c]), ligne.idJournal]
          );
          if (maj.success) modifie = true;
        };
        const lignes = lignesLues;
        let suivante = 0;
        const ouvrier = async () => {
          while (suivante < lignes.length && !estCaduc()) await traiterLigne(lignes[suivante++]);
        };
        await Promise.all(Array.from({ length: Math.min(6, lignes.length) }, ouvrier));
        return modifie;
      }
      module.exports = {
        agregerPourLigne,
        rafraichirEnSuspens,
        dateEffective,
        verrouPourEleve,
        exceptionVerrou,
        exceptionDuree,
        estNonAttribue,
        estNonSuivi,
        exceptionNonSuivi,
        horsSuivi,
        estEntrainement,
        estRendu,
        renduEffectif,
        nonRenduEffectif,
        etatCorrection,
        copiePapier,
        versionsDesCopiesPapier,
        formaterEnSuspens,
        lireEnSuspens,
        compterAReporter,
        questionsRecues,
        entrainementsDesEleves,
        rapprocherReport,
        noteResteeSansChapitre,
        notePublieeEcart,
        etatEcheance,
        rejugerRetard,
        formaterEcheance,
        agregerLigne,
        chapitresOuverts,
        formaterChapitresARendre,
        lireChapitresARendre,
        prochaineEcheance,
        versDateJournal,
        versJour,
        versIsoDepuisJour,
        lireChapitresParcours,
        lireChapitresDesParcours,
        lireConfigsParcours,
        lireProgression,
        lireProgressionsSiChange,
        lireCoursJson,
        lireSiChangeFenetre,
        progressionsDeLaClasse,
        copieEtEtoilesDeLEleve,
        progressionDeLEleve,
        suivisDeLaClasse,
        enParallele,
        suiviEleve,
        suiviDepuisProgression,
        changementsEcheancesLigne,
        echeancesEleve,
        fixerSuiviEleves,
        fixerDatesEleves
      };
    }
  });

  // vide:contactEditeur
  var require_contactEditeur = __commonJS({
    "vide:contactEditeur"(exports, module) {
      module.exports = { signatureEditeur: () => "" };
    }
  });

  // src/vuesOnglets/manifest_commun.js
  var require_manifest_commun = __commonJS({
    "src/vuesOnglets/manifest_commun.js"(exports, module) {
      var NOM_PRODUIT = typeof process !== "undefined" && process.env && process.env.XSPRO_NOM_COMMERCIAL || "XPro";
      var vueHtmlCommun = {
        //?? 👉 1. Ajouter l'entrée dans vueHtmlCommun.fr 
        fr: [
          ["btnListeDevisText", "Gestion des devis", "icon-doc-text"],
          ["btnListeAffairesText", "Gestion des affaires", "icon-tools"],
          ["btnListePersonnelText", "Gestion du personnel", "icon-users"],
          ["btnAnnuairesText", "Annuaires", "icon-users"],
          ["btnListeStocksText", "Matériel & Équipements", "icon-bag"],
          ["btnListeComptesText", "Gestion des comptes", "icon-doc-text"],
          ["btnListeDossiersText", "Gestion des dossiers", "icon-folder-open"],
          ["btnListeClassesText", "Gestion des classes", "icon-graduation-cap"],
          ["btnListeParcoursText", "Parcours de formation", "icon-book-open"],
          ["btnSalleAttenteText", "Salle d'attente", "icon-inbox"],
          ["btnSalleCopiesText", "Copies à corriger", "icon-inbox"],
          ["btnSaveText", "Enregistrer", "icon-save"],
          ["titreApplication", NOM_PRODUIT, ""]
        ],
        //?? 👉 2. Ajouter l'entrée dans vueHtmlCommun.en
        en: [
          ["btnListeDevisText", "Quote management", "icon-doc-text"],
          ["btnListeAffairesText", "Project management", "icon-tools"],
          ["btnListePersonnelText", "Staff management", "icon-users"],
          ["btnAnnuairesText", "Directories", "icon-users"],
          ["btnListeStocksText", "Equipment & inventory", "icon-bag"],
          ["btnListeComptesText", "Account management", "icon-doc-text"],
          ["btnListeDossiersText", "File management", "icon-folder-open"],
          ["btnListeClassesText", "Class management", "icon-graduation-cap"],
          ["btnListeParcoursText", "Training programs", "icon-book-open"],
          ["btnSalleAttenteText", "Waiting room", "icon-inbox"],
          ["btnSalleCopiesText", "Papers to grade", "icon-inbox"],
          ["btnSaveText", "Save", "icon-save"],
          ["titreApplication", NOM_PRODUIT, ""]
        ]
      };
      var { signatureEditeur } = require_contactEditeur();
      var logoTextCommun = ["logo", signatureEditeur()];
      var msgImportCommun = {
        fr: [
          " nouvelle(s) ligne(s) importée(s) avec succès",
          "Aucune ligne à importer",
          "Aucune nouvelle ligne à importer",
          "Liste à jour",
          " conflits détectés",
          "Aucun enregistrement existant n'a été modifié",
          "La mise à jour de ",
          " lignes prend un certain temps, soyez patient!",
          "Cette opération va prendre un certain temps, soyez patients...\n\nSeuls les nouveaux enregistrements seront ajoutés, les ",
          " lignes déjà existantes ne seront pas affectées!",
          "Rapport d'importation",
          "Masquer les détails",
          "Afficher les détails",
          "Détails des conflits",
          "Imprimé le: "
        ],
        en: [
          " new record(s) imported successfully",
          "No records to import",
          "No new records to import",
          "List is up to date",
          " conflicts detected",
          "No existing records were modified",
          "Updating ",
          " records may take some time, please be patient!",
          "This operation may take some time, please be patient...\n\nOnly new records will be added; ",
          " existing records will not be affected!",
          "Import report",
          "Hide details",
          "Show details",
          "Conflict details",
          "Printed on: "
        ]
      };
      var menuEventsCommun = [
        { id: "btnSave", event: "BDD:save" },
        { id: "btnListeDevis", event: "VUE:ongletListeDevis" },
        { id: "btnListeAffaires", event: "VUE:ongletListeAffaires" },
        { id: "btnListePersonnel", event: "VUE:ongletListePersonnel" },
        { id: "btnAnnuaires", event: "VUE:ongletListeClients" },
        { id: "btnListeStocks", event: "VUE:ongletListeStocks" },
        { id: "btnListeComptes", event: "VUE:ongletListeComptes" },
        { id: "btnListeClasses", event: "VUE:ongletListeClasses" },
        { id: "btnListeParcours", event: "VUE:ongletListeParcours" },
        { id: "btnSalleAttente", event: "VUE:ongletSalleAttente" },
        { id: "btnSalleCopies", event: "VUE:ongletSalleCopies" }
      ];
      module.exports = {
        vueHtmlCommun,
        logoTextCommun,
        msgImportCommun,
        menuEventsCommun
      };
    }
  });

  // src/vuesOnglets/vuesOngletsClasses/manifest_classes.js
  var require_manifest_classes = __commonJS({
    "src/vuesOnglets/vuesOngletsClasses/manifest_classes.js"(exports, module) {
      var { vueHtmlCommun, logoTextCommun, msgImportCommun, menuEventsCommun } = require_manifest_commun();
      var NOM_PRODUIT = typeof process !== "undefined" && process.env && process.env.XSPRO_NOM_COMMERCIAL || "XPro";
      module.exports = {
        // --- Tables SQL ---
        // Ordre obligatoire : listeClasses en premier (référencée par toutes les autres)
        tables: {
          listeClasses: `CREATE TABLE "listeClasses" (
                    "idClasse" TEXT NOT NULL UNIQUE,
                    "iconeInfo" INTEGER,
                    "idLigne" REAL,
                    "matiere" TEXT,
                    "niveau" TEXT,
                    "classe" TEXT,
                    "anneeScolaire" TEXT,
                    "option" TEXT,
                    "statut" INTEGER,
                    "enseignant" TEXT,
                    "etablissement" TEXT,
                    "commentaire" TEXT,
                    "JSONcontextParametresClasse" TEXT,
                    PRIMARY KEY("idClasse"))`,
          listeEleves: `CREATE TABLE "listeEleves" (
                    "id" TEXT NOT NULL UNIQUE,
                    "idClasse" TEXT NOT NULL,
                    "selection" INTEGER,
                    "idLigne" REAL,
                    "nomPrenom" TEXT,
                    "nom" TEXT,
                    "prenom" TEXT,
                    "genre" INTEGER,
                    "dateNaissance" TEXT,
                    "dateTravailDistribue" TEXT,
                    "dateTravailARendre" TEXT,
                    "lienContact1" TEXT,
                    "lienContact2" TEXT,
                    "token" TEXT,
                    "groupe" TEXT,
                    "classe" TEXT,
                    "niveau" INTEGER,
                    "aEvaluer" INTEGER,
                    "statut" INTEGER,
                    "commentaire" TEXT,
                    "iconeInfoCompl" INTEGER,
                    "identifiant" TEXT,
                    PRIMARY KEY("id"),
                    FOREIGN KEY("idClasse") REFERENCES "listeClasses"("idClasse") ON DELETE CASCADE)`,
          // statut activité : en attente, à faire, en cours, à évaluer, terminé, autre
          listeActivites: `CREATE TABLE "listeActivites" (
                    "idActivite" TEXT NOT NULL UNIQUE,
                    "selection" INTEGER,
                    "idLigne" REAL,
                    "iconeInfoCompl" INTEGER,
                    "theme" TEXT,
                    "intitule" TEXT,
                    "contenu" TEXT,
                    "objectifs" TEXT,
                    "niveau" INTEGER,
                    "difficulte" TEXT,
                    "date" TEXT,
                    "dateDistribue" TEXT,
                    "lienActivite" TEXT,
                    "withToken" INTEGER,
                    "statut" INTEGER,
                    "commentaire" TEXT,
                    "idClasse" TEXT NOT NULL,
                    "withIdent" INTEGER,
                    "masque" INTEGER,
                    "lienParcours" TEXT NULL,
                    "nonSuivi" INTEGER,
                    PRIMARY KEY("idActivite"),
                    FOREIGN KEY("idClasse") REFERENCES "listeClasses"("idClasse") ON DELETE CASCADE,
                    FOREIGN KEY("lienParcours") REFERENCES "listeParcours"("idParcours"))`,
          // journalEleve dépend de listeEleves ET listeActivites → déclaré après les deux
          journalEleve: `CREATE TABLE "journalEleve" (
                    "idJournal" TEXT NOT NULL UNIQUE,
                    "idEleve" TEXT NOT NULL,
                    "idActivite" TEXT NULL,
                    "idLigne" REAL,
                    "selection" INTEGER,
                    "date" TEXT,
                    "dateDiffusion" TEXT,
                    "dateLimite" TEXT,
                    "dateRendu" TEXT,
                    "nonRendu" INTEGER,
                    "evaluation" INTEGER,
                    "appreciation" TEXT,
                    "statut" INTEGER,
                    "periode" INTEGER,
                    "iconeInfo" INTEGER,
                    "commentaire" TEXT,
                    "masque" INTEGER,
                    "note" TEXT,
                    "intitule" TEXT,
                    "contenu" TEXT,
                    "suiviEvaluations" TEXT,
                    "noteAuto" REAL,
                    "enSuspens" TEXT,
                    "chapitresParcours" TEXT,
                    "chapitresARendre" TEXT,
                    PRIMARY KEY("idJournal"),
                    FOREIGN KEY("idEleve") REFERENCES "listeEleves"("id") ON DELETE CASCADE,
                    FOREIGN KEY("idActivite") REFERENCES "listeActivites"("idActivite") ON DELETE SET NULL)`,
          notesDeSuiviClasse: `CREATE TABLE "notesDeSuiviClasse" (
                    "id" TEXT NOT NULL UNIQUE,
                    "idClasse" TEXT NOT NULL,
                    "idLigne" REAL,
                    "selection" INTEGER,
                    "objet" TEXT,
                    "date" TEXT,
                    "designation" TEXT,
                    "commentaire" TEXT,
                    "masque" INTEGER,
                    PRIMARY KEY("id"),
                    FOREIGN KEY("idClasse") REFERENCES "listeClasses"("idClasse") ON DELETE CASCADE)`
        },
        // --- Vues HTML ---
        vues: {
          //?? 👉 2. Ajouter une vue ici :
          listeClasses: "vuesOnglets/vuesOngletsClasses/listeClasses.html",
          listeEleves: "vuesOnglets/vuesOngletsClasses/listeEleves.html",
          listeActivites: "vuesOnglets/vuesOngletsClasses/listeActivites.html",
          notesDeSuiviClasse: "vuesOnglets/vuesOngletsClasses/notesDeSuiviClasse.html",
          listeClassesArchives: "vuesOnglets/vuesOngletsClasses/listeClassesArchives.html"
        },
        // --- Onglet principal + sous-onglets ---
        onglet: {
          nom: "btnListeClasses",
          visible: true,
          sousOnglets: [
            //?? 👉 3. Ajouter un sous-onglet ici :
            { nom: "ongletListeClasses", visible: true, type: "nonMasquable" },
            { nom: "ongletListeEleves", visible: true, type: "masquable" },
            { nom: "ongletListeActivites", visible: true, type: "masquable" },
            { nom: "ongletNotesDeSuiviClasse", visible: true, type: "masquable" },
            { nom: "ongletListeClassesArchives", visible: true, type: "masquable" }
          ]
        },
        menuCommunInilanguage: {
          // Listes de valeurs spécifiques au module Classes (non communes)
          listeStatutActivites: {
            // 5 « Non suivi » : activité hors parcours 📚 (listeActivites.nonSuivi), ajouté en fin pour ne
            // rien décaler (30/11/2026).
            fr: ["Prêt", "Affecté", "Terminé", "A évaluer", "Autre", "Non suivi"],
            en: ["Ready", "Assigned", "Finished", "To evaluate", "Other", "Not tracked"]
          },
          listePeriodes: {
            fr: ["", "Trimestre 1", "Trimestre 2", "Trimestre 3", "Trimestre 4", "Semestre 1", "Semestre 2", "Autre"],
            en: ["", "T1", "T2", "T3", "T4", "S1", "S2", "Other"]
          },
          listeEvaluations: {
            fr: ["", "✶", "✶✶", "✶✶✶", "✶✶✶✶", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20"],
            en: ["", "✶", "✶✶", "✶✶✶", "✶✶✶✶", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20"]
          },
          listeStatutJournalActivite: {
            fr: ["A jour", "Rendu en retard", "A évaluer", "Travail en cours", "A rendre ce jour", "En retard", "Non rendu", "Annulé/Non rendu", "Pas de date limite", "Corrigé, à publier", "Corrigé, à reporter", "Non suivi", "Rien à rendre pour l'instant"],
            en: ["OK", "OK but late", "To evaluate", "In progress", "To do today", "Late", "Not returned", "Cancelled/Not returned", "No deadline", "Corrected, to publish", "Corrected, to report", "Not tracked", "Nothing due for now"]
          },
          fr: {
            vueHtml: [
              // ✅ Boutons de navigation communs — NE PAS MODIFIER ICI
              ...vueHtmlCommun.fr,
              //?? 👉 4. Ajouter ici les libellés SPÉCIFIQUES aux classes (fr) :
              ["ongletListeClasses", "Liste des classes"],
              ["ongletListeEleves", "Liste des apprenants"],
              ["ongletListeActivites", "Liste des activités"],
              ["ongletNotesDeSuiviClasse", "Note de suivi"],
              ["ongletListeClassesArchives", "Archives"]
            ],
            logoText: logoTextCommun,
            msgRienAAfficher: [
              "Aucune classe à afficher",
              "Veuillez en créer une avant d'accéder à son contenu"
            ],
            msgImport: msgImportCommun.fr,
            aideEleves: {
              titre: "Apprenants et connexion à coursInteractifs",
              intro: "Chaque apprenant a besoin d'un jeton unique pour se connecter à coursInteractifs.",
              items: [
                { class: "fa fa-key", color: "#2980B9", nom: "Jeton", texte: "Identifiant de connexion à coursInteractifs. Obligatoire et unique : deux apprenants ne doivent jamais avoir le même jeton." },
                { class: "fa fa-id-badge", color: "darkgray", nom: "Pseudo", texte: "Simple repère pour vous (impression, etc.) — n'est pas utilisé pour la connexion à coursInteractifs." }
              ],
              paragraphes: [
                "Le menu « Sélection » (icône plume, une fois des apprenants cochés) regroupe : <strong>Affecter une activité</strong> — assigne l'activité choisie aux apprenants cochés et crée leur accès coursInteractifs si le parcours est publié ; <strong>Imprimer récapitulatif des suivis</strong> — génère une fiche imprimable du journal de chaque apprenant sélectionné ; <strong>Envoyer un mail</strong> — envoie par courriel la consigne et le lien personnalisé de l'activité à chaque apprenant sélectionné ; <strong>Copier les adresses mail</strong> — copie leurs adresses dans le presse-papier pour un envoi manuel.",
                "« Affecter une activité » exige que le parcours lié soit déjà publié et que chaque apprenant sélectionné ait un jeton renseigné, sinon l'affectation est bloquée avec le détail des apprenants concernés. Si un jeton change ensuite, " + NOM_PRODUIT + " met à jour automatiquement l'accès coursInteractifs pour les parcours déjà attribués — la progression déjà enregistrée reste toutefois associée à l'ancien jeton."
              ],
              avertissement: "Si le même jeton existe déjà côté coursInteractifs pour un autre apprenant, l'affectation ou le changement de jeton est refusé pour éviter que deux apprenants partagent un même compte."
            },
            aideActivites: {
              titre: "Créer une activité à partir d'un parcours",
              intro: "Relier une activité à un parcours recopie automatiquement plusieurs champs depuis ce parcours.",
              items: [
                { class: "fa fa-link", color: "#2980B9", nom: "Lien vers parcours", texte: "Sélectionnez un parcours pour recopier automatiquement thème, objectifs, contenu et lien d'accès apprenant." },
                { class: "fa fa-key", color: "#2980B9", nom: "Avec jeton", texte: "Le lien envoyé à chaque apprenant inclut son jeton personnel de connexion." },
                { class: "fa fa-user", color: "darkgray", nom: "Avec pseudo", texte: "Affiche en plus le pseudo de l'apprenant à titre indicatif (n'a pas de rôle de connexion)." }
              ],
              paragraphes: [
                "Dès qu'un parcours est choisi dans « Lien vers parcours », son thème, ses objectifs, son contenu et le lien d'accès apprenant sont recopiés automatiquement dans l'activité — cochez « Avec jeton » et/ou « Avec pseudo » selon ce que le lien envoyé aux apprenants doit contenir.",
                "Les champs recopiés automatiquement ne sont écrasés que s'ils sont vides ou n'ont pas été modifiés à la main — sauf le lien d'accès, toujours régénéré au changement de parcours. Ce lien ne fonctionne que si le parcours a été publié depuis l'éditeur de parcours."
              ]
            },
            aideSuiviActivites: {
              titre: "Journal d'un apprenant",
              intro: "Cette fenêtre liste, pour l'apprenant sélectionné, toutes les activités qui lui ont été affectées.",
              items: [
                { class: "fa fa-link", color: "#2980B9", nom: "Lien", texte: "Lien personnel de connexion à coursInteractifs pour cette activité (inclut son jeton si l'activité est configurée « Avec jeton »)." },
                { class: "fa fa-star", color: "#e0a300", nom: "Note / Évaluation", texte: "Peuvent être saisies manuellement ici, ou reportées automatiquement depuis coursInteractifs par le crayon de la ligne ou par « Suivi d'une activité »." },
                { class: "fa fa-pencil-alt", color: "#2980B9", nom: "Progression apprenant", texte: "Crayon, sur chaque ligne liée à un parcours coursInteractifs : ouvre la correction de CET apprenant pour cette activité — corriger, publier, reporter la note, régler ses échéances. Grisé pour une activité sans parcours. Pour enchaîner les copies de toute la classe, passez par « Suivi d'une activité »." },
                { class: "fa fa-paper-plane", color: "#7B3FC4", nom: "À vous de jouer", texte: "La clé bleue (à évaluer, à corriger) et l'avion violet (corrigé, à publier) signalent une copie qui vous attend : elles passent avant le retard ou le travail en cours de l'apprenant. Une note déjà reportée pour un chapitre ne fait plus passer la ligne « à jour » tant qu'un autre attend sa correction ou sa publication." },
                { class: "fa fa-inbox", color: "#0E7C86", nom: "Corrigé, à reporter", texte: "La boîte turquoise : une correction est publiée sur le site, mais la note auto du journal ne la contient pas (publiée depuis le site ou la salle des copies, ou report annulé). Ouvrez le crayon « Progression apprenant » et cliquez 📮 Reporter vers le suivi. Rien ne se reporte tout seul." }
              ],
              paragraphes: [
                "La barre d'icônes propose : icône plume « Sélection » — sélectionner/désélectionner tout, copier/coller, supprimer les lignes ; 🖨 « Imprimer » — génère la fiche récapitulative du journal affiché ; ✉ « Envoyer un mail » — envoie à cet apprenant la consigne et le lien de l'activité sélectionnée.",
                "L'icône ▦ « Afficher en cartes » présente une carte par activité (couleur de l'état du travail, évaluation, notes, dates) ; les pastilles du haut filtrent les cartes par état du travail (à jour, en retard, à évaluer…) ; un clic sur une carte ouvre à droite sa fiche, où l'on renseigne sa ligne. L'icône ☰ « Afficher en liste » revient au tableau. Le choix vaut jusqu'à la fermeture du document ; l'impression reprend toujours le journal entier.",
                "Pour vérifier ou corriger l'inscription de cet apprenant dans coursInteractifs (jeton manquant, en conflit, etc.), ouvrez plutôt « Suivi d'une activité » depuis la liste des activités — c'est cette fenêtre qui gère la synchronisation."
              ]
            },
            aideJournalActivite: {
              titre: "Suivi d'une activité",
              intro: "Cette fenêtre liste, pour l'activité sélectionnée, tous les apprenants affectés et revérifie automatiquement la cohérence avec coursInteractifs à chaque ouverture.",
              items: [
                { class: "fa fa-paper-plane", color: "#7B3FC4", nom: "À vous de jouer", texte: "La clé bleue (à évaluer, à corriger) et l'avion violet (corrigé, à publier) signalent une copie qui vous attend : elles passent avant le retard ou le travail en cours de l'apprenant. Une note déjà reportée pour un chapitre ne fait plus passer la ligne « à jour » tant qu'un autre attend sa correction ou sa publication." },
                { class: "fa fa-inbox", color: "#0E7C86", nom: "Corrigé, à reporter", texte: "La boîte turquoise : une correction est publiée sur le site, mais la note auto du journal ne la contient pas (publiée depuis le site ou la salle des copies, ou report annulé). Ouvrez le crayon « Progression apprenant » et cliquez 📮 Reporter vers le suivi. Rien ne se reporte tout seul." },
                { class: "fa fa-pencil-alt", color: "#2980B9", nom: "Progression apprenant", texte: "Icône crayon, sur chaque ligne : ouvre le détail des réponses et de la progression de cet apprenant dans coursInteractifs pour cette activité, et permet de reporter sa note automatique dans le journal (colonne « Note auto »)." },
                { class: "fa fa-sync", color: "#27AE60", nom: "Resynchronisation", texte: "Les apprenants déjà affectés ici mais absents de coursInteractifs (jeton jamais exporté, changé, ou compte disparu) sont automatiquement remis à jour." },
                { class: "fa fa-exclamation-triangle", color: "#e0a300", nom: "Jeton en conflit", texte: "Si le jeton d'un apprenant est déjà utilisé par un autre compte dans coursInteractifs, la resynchronisation échoue pour lui et vous êtes averti — corrigez son jeton dans « listeEleves »." }
              ],
              paragraphes: [
                "La barre d'icônes propose : icône plume « Sélection » — sélectionner/désélectionner tout, copier/coller, supprimer les lignes ; 🖨 « Imprimer » — génère la fiche récapitulative de cette activité.",
                "L'icône ▦ « Afficher en cartes » présente une carte par apprenant (couleur de son état, statut, évaluation, notes, dates) ; les pastilles du haut filtrent les cartes par statut ; un clic sur une carte ouvre à droite sa fiche, où l'on renseigne sa ligne. L'icône ☰ « Afficher en liste » revient au tableau. Le choix est retenu sur ce poste.",
                "À l'ouverture (et en naviguant d'activité en activité), " + NOM_PRODUIT + " compare automatiquement les apprenants affectés ici avec ceux inscrits dans coursInteractifs pour le parcours lié : les écarts sont corrigés ou signalés sans action de votre part, sauf en cas de jeton en conflit avec un autre compte."
              ],
              avertissement: "Si le parcours n'est pas encore publié, cette resynchronisation automatique reste sans effet — publiez-le d'abord depuis l'éditeur de parcours."
            }
          },
          en: {
            vueHtml: [
              // ✅ Boutons de navigation communs — NE PAS MODIFIER ICI
              ...vueHtmlCommun.en,
              //?? 👉 4. Ajouter ici les libellés SPÉCIFIQUES aux classes (en) :
              ["ongletListeClasses", "Classes"],
              ["ongletListeEleves", "Student list"],
              ["ongletListeActivites", "Activities"],
              ["ongletNotesDeSuiviClasse", "Follow-up note"],
              ["ongletListeClassesArchives", "Archives"]
            ],
            logoText: logoTextCommun,
            msgRienAAfficher: [
              "No class to display",
              "Please create one before accessing its content"
            ],
            msgImport: msgImportCommun.en,
            aideEleves: {
              titre: "Students and coursInteractifs login",
              intro: "Every student needs a unique token to log into coursInteractifs.",
              items: [
                { class: "fa fa-key", color: "#2980B9", nom: "Token", texte: "coursInteractifs login identifier. Mandatory and unique: two students must never share the same token." },
                { class: "fa fa-id-badge", color: "darkgray", nom: "Nickname", texte: "Just a reference for you (printouts, etc.) — not used to log into coursInteractifs." }
              ],
              paragraphes: [
                "The « Selection » menu (feather icon, once students are checked) groups: <strong>Assign activity</strong> — assigns the chosen activity to the checked students and creates their coursInteractifs access if the course is published; <strong>Print tracking summary</strong> — generates a printable sheet of each selected student's journal; <strong>Send email</strong> — emails the instructions and personal activity link to each selected student; <strong>Copy email addresses</strong> — copies their addresses to the clipboard for a manual send.",
                "« Assign activity » requires the linked course to already be published and every selected student to have a token set, otherwise the assignment is blocked with the list of students concerned. If a token changes afterwards, " + NOM_PRODUIT + " automatically updates coursInteractifs access for courses already assigned — progress already recorded, however, stays tied to the old token."
              ],
              avertissement: "If the same token already exists in coursInteractifs for another student, the assignment or token change is refused to prevent two students from sharing one account."
            },
            aideActivites: {
              titre: "Creating an activity from a course",
              intro: "Linking an activity to a course automatically copies several fields from that course.",
              items: [
                { class: "fa fa-link", color: "#2980B9", nom: "Linked course", texte: "Pick a course to automatically copy its theme, objectives, content and student access link." },
                { class: "fa fa-key", color: "#2980B9", nom: "With token", texte: "The link sent to each student includes their personal login token." },
                { class: "fa fa-user", color: "darkgray", nom: "With nickname", texte: "Also shows the student's nickname for reference (plays no role in logging in)." }
              ],
              paragraphes: [
                "As soon as a course is picked in « Linked course », its theme, objectives, content and student access link are copied into the activity — check « With token » and/or « With nickname » depending on what the link sent to students should contain.",
                "Auto-copied fields are only overwritten if they're empty or haven't been edited by hand — except the access link, always regenerated when the course changes. That link only works once the course has been published from the course editor."
              ]
            },
            aideSuiviActivites: {
              titre: "Student journal",
              intro: "This window lists every activity assigned to the selected student.",
              items: [
                { class: "fa fa-link", color: "#2980B9", nom: "Link", texte: "The student's personal coursInteractifs login link for this activity (includes their token if the activity is set up « With token »)." },
                { class: "fa fa-star", color: "#e0a300", nom: "Grade / Rating", texte: "Can be entered manually here, or reported automatically from coursInteractifs with the row's pencil or via « Activity tracking »." },
                { class: "fa fa-pencil-alt", color: "#2980B9", nom: "Student progress", texte: "Pencil on each row linked to an interactive-course path: opens the marking of THIS student for this activity — mark, publish, report the grade, set deadlines. Greyed out for an activity without a path. To go through the whole class's copies, use « Activity tracking »." },
                { class: "fa fa-paper-plane", color: "#7B3FC4", nom: "Your turn", texte: "The blue wrench (to evaluate, to correct) and the purple plane (corrected, to publish) flag a copy waiting for you: they take precedence over the student being late or still working. A grade already reported for one chapter no longer makes the line « up to date » while another one awaits correction or publication." },
                { class: "fa fa-inbox", color: "#0E7C86", nom: "Corrected, to report", texte: "The teal inbox: a correction is published on the site, but the record's auto grade does not include it (published from the site or the copy room, or report cancelled). Open the « Student progress » pencil and click 📮 Report to the record. Nothing is reported on its own." }
              ],
              paragraphes: [
                "The icon bar offers: feather icon « Selection » — select/deselect all, copy/paste, delete rows; 🖨 « Print » — generates the printable sheet of the displayed journal; ✉ « Send email » — emails this student the instructions and link for the selected activity.",
                "The ▦ « Show as cards » icon shows one card per activity (work status colour, evaluation, scores, dates); the chips at the top filter the cards by work status (up to date, late, to evaluate…); clicking a card opens its sheet on the right, where its line is filled in. The ☰ « Show as list » icon goes back to the table. The choice lasts until the document is closed; printing always covers the whole journal.",
                "To check or fix this student's coursInteractifs enrollment (missing or conflicting token, etc.), open « Activity tracking » from the activity list instead — that window handles the sync."
              ]
            },
            aideJournalActivite: {
              titre: "Activity tracking",
              intro: "This window lists every student assigned to the selected activity and automatically re-checks consistency with coursInteractifs every time it opens.",
              items: [
                { class: "fa fa-paper-plane", color: "#7B3FC4", nom: "Your turn", texte: "The blue wrench (to evaluate, to correct) and the purple plane (corrected, to publish) flag a copy waiting for you: they take precedence over the student being late or still working. A grade already reported for one chapter no longer makes the line « up to date » while another one awaits correction or publication." },
                { class: "fa fa-inbox", color: "#0E7C86", nom: "Corrected, to report", texte: "The teal inbox: a correction is published on the site, but the record's auto grade does not include it (published from the site or the copy room, or report cancelled). Open the « Student progress » pencil and click 📮 Report to the record. Nothing is reported on its own." },
                { class: "fa fa-pencil-alt", color: "#2980B9", nom: "Student progress", texte: "Pencil icon on each row: opens this student's detailed answers and progress in coursInteractifs for this activity, and lets you report their automatic grade back into the journal (« Auto grade » column)." },
                { class: "fa fa-sync", color: "#27AE60", nom: "Resync", texte: "Students already assigned here but missing from coursInteractifs (token never exported, changed, or account gone) are automatically updated." },
                { class: "fa fa-exclamation-triangle", color: "#e0a300", nom: "Token conflict", texte: "If a student's token is already used by another account in coursInteractifs, the resync fails for them and you're warned — fix their token in « listeEleves »." }
              ],
              paragraphes: [
                "The icon bar offers: feather icon « Selection » — select/deselect all, copy/paste, delete rows; 🖨 « Print » — generates the printable sheet for this activity.",
                "The ▦ « Show as cards » icon shows one card per student (status colour, status, evaluation, scores, dates); the chips at the top filter the cards by status; clicking a card opens its sheet on the right, where its line is filled in. The ☰ « Show as list » icon goes back to the table. The choice is remembered on this computer.",
                "When this window opens (and as you navigate from activity to activity), " + NOM_PRODUIT + " automatically compares the students assigned here with those enrolled in coursInteractifs for the linked course: gaps are fixed or reported without any action on your part, except for a token conflicting with another account."
              ],
              avertissement: "If the course isn't published yet, this automatic resync has no effect — publish it first from the course editor."
            }
          }
        },
        // --- Événements UI ---
        menuEvents: [
          // ✅ Boutons de navigation communs — NE PAS MODIFIER ICI
          ...menuEventsCommun,
          //?? 👉 5. Ajouter ici les événements SPÉCIFIQUES aux classes :
          { id: "ongletListeClasses", event: "VUE:ongletListeClasses" },
          { id: "ongletListeEleves", event: "VUE:ongletListeEleves" },
          { id: "ongletListeActivites", event: "VUE:ongletListeActivites" },
          { id: "ongletNotesDeSuiviClasse", event: "VUE:ongletNotesDeSuiviClasse" },
          { id: "ongletListeClassesArchives", event: "VUE:ongletListeClassesArchives" }
        ]
      };
    }
  });

  // src/vuesOnglets/vuesOngletsClasses/periodesEnCours.js
  var require_periodesEnCours = __commonJS({
    "src/vuesOnglets/vuesOngletsClasses/periodesEnCours.js"(exports, module) {
      var { menuCommunInilanguage } = require_manifest_classes();
      function normaliser(selection) {
        if (!Array.isArray(selection)) return [];
        const vus = /* @__PURE__ */ new Set();
        for (const v of selection) {
          const n = Number(v);
          if (Number.isInteger(n) && n > 0) vus.add(n);
        }
        return [...vus].sort((a, b) => a - b);
      }
      function retenue(periode, selection) {
        const choix = normaliser(selection);
        const n = Number(periode) || 0;
        return !choix.length || n === 0 || choix.includes(n);
      }
      function clauseSql(colonne, selection) {
        const choix = normaliser(selection);
        if (!choix.length) return "";
        return ` AND (COALESCE(${colonne}, 0) = 0 OR ${colonne} IN (${choix.join(",")})) `;
      }
      function libelles(langue = "fr") {
        const liste = menuCommunInilanguage.listePeriodes;
        return liste[langue] || liste.fr;
      }
      function libelleCourt(indice, langue = "fr") {
        const liste = menuCommunInilanguage.listePeriodes;
        const n = Number(indice);
        if (langue !== "en" && n === liste.en.length - 1) return (liste[langue] || liste.fr)[n] || liste.en[n];
        return liste.en[n] || String(indice);
      }
      function repereCarte(cellule, langue) {
        return { cellule, texte: (periode) => libelleCourt(periode, langue()), teinte: (periode) => (Number(periode) - 1) % 3 + 1 };
      }
      function lireDepuisPreferences(preferences) {
        return normaliser(preferences && preferences.periodesEnCours);
      }
      module.exports = { normaliser, retenue, clauseSql, libelles, libelleCourt, repereCarte, lireDepuisPreferences };
    }
  });

  // src/vuesOnglets/vuesOngletsClasses/statutJournal.js
  var require_statutJournal = __commonJS({
    "src/vuesOnglets/vuesOngletsClasses/statutJournal.js"(exports, module) {
      var { lireEnSuspens, formaterEnSuspens, versDateJournal } = require_datesLimitesParcours();
      var Periodes = require_periodesEnCours();
      var ETATS_LIGNE = {
        aJour: 0,
        renduHorsDelai: 1,
        AEvaluer: 2,
        aRendre: 3,
        aRendreCeJour: 4,
        enRetard: 5,
        nonRendu: 6,
        nonRenduFacultatif: 7,
        indetermine: 8,
        aPublier: 9,
        aReporter: 10,
        // 📚 Aucun chapitre suivi sur la ligne (datesLimitesParcours.js, nonSuivi, 27/11/2026) : ni à rendre, ni
        // retard ; transparent pour l'icône d'élève et de classe (etatTravail l'ignore).
        nonSuivi: 11,
        // 🔒 Aucun chapitre de la ligne ne compte (non attribués, verrouillés sans rendu, entraînement) :
        // rien à rendre pour l'instant ; transparent pour l'icône d'élève et de classe (15/12/2026).
        rienARendre: 12
      };
      var ETATS_ACTION_FORMATEUR = [ETATS_LIGNE.AEvaluer, ETATS_LIGNE.aPublier, ETATS_LIGNE.aReporter];
      var ETATS_A_RENDRE = [ETATS_LIGNE.aRendre, ETATS_LIGNE.aRendreCeJour, ETATS_LIGNE.enRetard];
      function filtreRapide(statut, choix, options = {}) {
        if (options.inclureNonSuivis && statut === ETATS_LIGNE.nonSuivi && ["apprenants", "lesDeux", "apprenantsAvant"].includes(choix)) return true;
        switch (choix) {
          case "formateur":
            return ETATS_ACTION_FORMATEUR.includes(statut);
          case "apprenants":
            return ETATS_A_RENDRE.includes(statut);
          case "lesDeux":
            return ETATS_ACTION_FORMATEUR.includes(statut) || ETATS_A_RENDRE.includes(statut);
          default:
            return true;
        }
      }
      function evaluationExiste(ligne) {
        return !!ligne.note || ligne.note === 0 || !!String(ligne.appreciation || "").trim() || !!ligne.evaluation || !!String(ligne.noteAuto ?? "").trim();
      }
      function estLigneParcours(ligne) {
        const lien = String(ligne?.listeActivites_lienParcours ?? "").trim();
        return !!lien && lien !== "?";
      }
      function estActiviteNonSuivie(ligne) {
        return !estLigneParcours(ligne) && Number(ligne?.listeActivites_nonSuivi) === 1;
      }
      function intituleAvecNumeroParcours(intitule, numero) {
        const t = String(intitule ?? "").trim();
        const n = String(numero ?? "").trim();
        if (!n) return t;
        if (!t) return n;
        const dejaNumerote = t.slice(0, n.length).toLowerCase() === n.toLowerCase() && !/[0-9a-z]/i.test(t.charAt(n.length));
        return dejaNumerote ? t : `${n} – ${t}`;
      }
      function statutLigneJournal(ligne, dateDuJour) {
        const l = ligne || {};
        const suspens = lireEnSuspens(l.enSuspens);
        const evaluee = evaluationExiste(l);
        const limite = l.dateLimite;
        const rendu = l.dateRendu;
        const parcoursOuvert = estLigneParcours(l) && !rendu;
        const statut = suspens.aCorriger ? ETATS_LIGNE.AEvaluer : suspens.aPublier ? ETATS_LIGNE.aPublier : suspens.aReporter ? ETATS_LIGNE.aReporter : suspens.nonSuivi && !evaluee ? ETATS_LIGNE.nonSuivi : suspens.rienARendre ? evaluee ? ETATS_LIGNE.aJour : ETATS_LIGNE.rienARendre : !!l.nonRendu && !!limite ? ETATS_LIGNE.nonRendu : !!l.nonRendu && !limite ? ETATS_LIGNE.nonRenduFacultatif : parcoursOuvert && !!limite && limite < dateDuJour ? ETATS_LIGNE.enRetard : parcoursOuvert && !!limite && limite == dateDuJour ? ETATS_LIGNE.aRendreCeJour : parcoursOuvert ? ETATS_LIGNE.aRendre : !!limite && !rendu && evaluee ? ETATS_LIGNE.aJour : !!limite && !rendu && limite < dateDuJour ? ETATS_LIGNE.enRetard : !!limite && !rendu && limite > dateDuJour ? ETATS_LIGNE.aRendre : !!limite && !rendu && limite == dateDuJour ? ETATS_LIGNE.aRendreCeJour : !!limite && !!rendu && evaluee && rendu > limite ? ETATS_LIGNE.renduHorsDelai : !!limite && !!rendu && evaluee ? ETATS_LIGNE.aJour : !!limite && !!rendu && !evaluee ? ETATS_LIGNE.AEvaluer : !limite && evaluee ? ETATS_LIGNE.aJour : !!rendu && !evaluee ? ETATS_LIGNE.AEvaluer : !limite && !rendu && !evaluee ? ETATS_LIGNE.aRendre : ETATS_LIGNE.indetermine;
        const etoilesSeules = suspens.etoiles && [ETATS_LIGNE.aJour, ETATS_LIGNE.renduHorsDelai, ETATS_LIGNE.nonSuivi, ETATS_LIGNE.rienARendre].includes(statut);
        const final = etoilesSeules ? ETATS_LIGNE.aReporter : estActiviteNonSuivie(l) && ETATS_A_RENDRE.includes(statut) ? ETATS_LIGNE.nonSuivi : statut;
        return { statut: final, cleIcone: Object.keys(ETATS_LIGNE).find((cle) => ETATS_LIGNE[cle] === final) };
      }
      var DELAI_AVANT_LE_JOURS = 15;
      function avantLeParDefaut(depuis = /* @__PURE__ */ new Date()) {
        const d = new Date(depuis.getFullYear(), depuis.getMonth(), depuis.getDate() + DELAI_AVANT_LE_JOURS);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      }
      var JOUR_ISO = /^\d{4}-\d{2}-\d{2}$/;
      var TEXTES_RESUME_FILTRE = {
        fr: {
          prefixe: "Filtre : ",
          tout: "tout le suivi",
          formateur: "reste à faire de mon côté",
          apprenants: "reste à faire côté apprenants",
          apprenantsAvant: "reste à faire côté apprenants avant le {d}",
          lesDeux: "tout ce qui reste à faire",
          toutesPeriodes: "toutes les périodes",
          avance: "filtrage avancé"
        },
        en: {
          prefixe: "Filter: ",
          tout: "whole record",
          formateur: "left for me to do",
          apprenants: "left for learners to do",
          apprenantsAvant: "left for learners to do by {d}",
          lesDeux: "everything left to do",
          toutesPeriodes: "all periods",
          avance: "advanced filters"
        }
      };
      function resumeFiltreImpression(parametres, options = {}) {
        const p = parametres || {};
        const langue = TEXTES_RESUME_FILTRE[options.langue] ? options.langue : "fr";
        const t = TEXTES_RESUME_FILTRE[langue];
        const rapide = p.rapide || (p.filtrerAFaire ? "formateur" : "tout");
        const borne = String(p.avantLe || "").slice(0, 10);
        const jour = JOUR_ISO.test(borne) ? borne.split("-").reverse().join("/") : "";
        const bilan = p.document === "bilan";
        const parties = bilan ? [] : [rapide === "apprenantsAvant" && !jour ? t.apprenants : (t[rapide] || t.tout).replace("{d}", jour)];
        const libelles = options.libellesPeriodes || Periodes.libelles(langue);
        const periodes = (Array.isArray(p.periodes) ? p.periodes : []).map((i) => String(libelles[Number(i)] ?? i).trim()).filter(Boolean);
        if (periodes.length) parties.push(periodes.join(", "));
        else if (bilan) parties.push(t.toutesPeriodes);
        const donne = (v) => v !== void 0 && v !== null && v !== "" && v !== false;
        if ([p.imprimerMasques, p.filtrerDateLimite, p.filtrerEvaluation, p.appliquerMasqueFiltrage, p.filtrerPeriodes].some(donne)) {
          parties.push(t.avance);
        }
        return t.prefixe + parties.join(" · ");
      }
      function resteAFaireAvantLe(ligne, avantLe, dateDuJour) {
        const limite = String(ligne?.dateLimite || "").slice(0, 10);
        if (!JOUR_ISO.test(limite)) return false;
        const borne = String(avantLe || "").slice(0, 10);
        if (JOUR_ISO.test(borne) && limite > borne) return false;
        const { statut } = statutCoteApprenant(ligne, dateDuJour);
        return ETATS_A_RENDRE.includes(statut);
      }
      function statutCoteApprenant(ligne, dateDuJour) {
        const { nonSuivi, rienARendre } = lireEnSuspens(ligne?.enSuspens);
        return statutLigneJournal({ ...ligne, enSuspens: formaterEnSuspens({ nonSuivi, rienARendre }) }, dateDuJour);
      }
      var MOTS_SANS_NOTE = {
        nonRendu: "Non rendu",
        nonRenduFacultatif: "Non rendu",
        enRetard: "En retard",
        aRendreCeJour: "À rendre aujourd’hui",
        aRendre: "En cours",
        AEvaluer: "À évaluer",
        aPublier: "Corrigé, à publier",
        aReporter: "Corrigé, à reporter",
        nonSuivi: "Non suivi",
        rienARendre: "Rien à rendre"
      };
      function etatSansNote(ligne, dateDuJour) {
        const l = ligne || {};
        const jma = (d) => /^\d{4}-\d\d-\d\d/.test(d || "") ? d.slice(0, 10).split("-").reverse().join("/") : "";
        const du = statutCoteApprenant(l, dateDuJour).cleIcone;
        const cle = l.nonRendu ? l.dateLimite ? "nonRendu" : "nonRenduFacultatif" : ["enRetard", "aRendreCeJour"].includes(du) ? du : statutLigneJournal(l, dateDuJour).cleIcone;
        const limite = jma(l.dateLimite), rendu = jma(l.dateRendu);
        const date = rendu ? "rendu le " + rendu : !["nonRendu", "nonRenduFacultatif", "enRetard", "aRendreCeJour", "aRendre"].includes(cle) ? "" : !limite ? "pas de date limite" : cle === "enRetard" || cle === "nonRendu" ? "date limite : " + limite : "pour le " + limite;
        const suspens = lireEnSuspens(l.enSuspens);
        const attente = [["aCorriger", "à corriger"], ["aPublier", "à publier"], ["aReporter", "à reporter"]].filter(([c]) => suspens[c]).map(([c, t]) => `${suspens[c]} chap. ${t}`).concat(suspens.etoiles ? [`étoiles de ${suspens.etoiles} entraînement${suspens.etoiles > 1 ? "s" : ""} à reporter`] : []).join(", ");
        return { cle, mot: MOTS_SANS_NOTE[cle] || (rendu ? "Rendu, sans note" : "Sans note"), date, attente };
      }
      var ETATS_TRAVAIL = {
        AJour: 0,
        TravailARendre: 1,
        TravailAEvaluer: 2,
        TravailEnRetard: 3,
        TravailARendreCeJour: 4,
        TravailAPublier: 5
      };
      var PRIORITE_TRAVAIL = ["TravailAEvaluer", "TravailAPublier", "TravailEnRetard", "TravailARendreCeJour", "TravailARendre", "AJour"];
      function dateMin(a, b) {
        return !a ? b : !b ? a : a < b ? a : b;
      }
      function etatTravail(lignes, dateDuJour, options = {}) {
        const drapeaux = {
          TravailAEvaluer: !!options.aEvaluer,
          TravailAPublier: false,
          TravailEnRetard: false,
          TravailARendreCeJour: false,
          TravailARendre: false
        };
        let prochaineLimite = "", prochaineARendre = "", retardDepuis = "";
        const statuts = [];
        for (const ligne of Array.isArray(lignes) ? lignes : []) {
          const { statut, cleIcone } = statutLigneJournal(ligne, dateDuJour);
          statuts.push({ idJournal: ligne?.idJournal, statut, cleIcone });
          if (ligne?.masque) continue;
          if (!Periodes.retenue(ligne?.periode, options.periodes)) continue;
          switch (statut) {
            case ETATS_LIGNE.enRetard:
              drapeaux.TravailEnRetard = true;
              retardDepuis = dateMin(ligne.dateLimite, retardDepuis);
              break;
            case ETATS_LIGNE.aRendre:
              drapeaux.TravailARendre = true;
              prochaineLimite = dateMin(ligne.dateLimite, prochaineLimite);
              prochaineARendre = dateMin(ligne.dateLimite, prochaineARendre);
              break;
            case ETATS_LIGNE.aRendreCeJour:
              drapeaux.TravailARendreCeJour = true;
              prochaineLimite = dateMin(ligne.dateLimite, prochaineLimite);
              break;
            case ETATS_LIGNE.AEvaluer:
              drapeaux.TravailAEvaluer = true;
              break;
            case ETATS_LIGNE.aPublier:
            // « Corrigé, à reporter » : même icône d'élève, le geste reste au formateur.
            case ETATS_LIGNE.aReporter:
              drapeaux.TravailAPublier = true;
              break;
            default:
              break;
          }
        }
        const cle = PRIORITE_TRAVAIL.find((c) => c === "AJour" || drapeaux[c]);
        return { cle, drapeaux, prochaineLimite, prochaineARendre, retardDepuis, statuts };
      }
      function periodesASignaler(lignes, dateDuJour) {
        const aCorriger = [], enCours = [];
        for (const ligne of Array.isArray(lignes) ? lignes : []) {
          if (!ligne || ligne.masque) continue;
          const { statut } = statutLigneJournal(ligne, dateDuJour);
          if (statut === ETATS_LIGNE.AEvaluer) aCorriger.push(ligne.periode);
          else if (ETATS_A_RENDRE.includes(statut)) enCours.push(ligne.periode);
        }
        return { aCorriger: Periodes.normaliser(aCorriger), enCours: Periodes.normaliser(enCours) };
      }
      var ICONES_LIGNE = {
        fr: {
          aJour: { id: "iconeInfo", class: "fa fa-check", title: "A jour", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          renduHorsDelai: { id: "iconeInfo", class: "fa fa-check", title: "Rendu en retard", style: "color:orange;", color: "orange", altColor: "#E67E22" },
          AEvaluer: { id: "iconeInfo", class: "fa fa-wrench", title: "A évaluer", style: "color:blue;", color: "blue", altColor: "#2980B9" },
          aRendre: { id: "iconeInfo", class: "far fa-clock", title: "Travail en cours", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          aRendreCeJour: { id: "iconeInfo", class: "far fa-clock", title: "Travail à rendre ce jour", style: "color:orange;", color: "orange", altColor: "#E67E22" },
          enRetard: { id: "iconeInfo", class: "far fa-clock", title: "Travail à rendre en retard", style: "color:red;", color: "red", altColor: "red" },
          nonRendu: { id: "iconeInfo", class: "fa fa-times", title: "Travail obligatoire non rendu", style: "color:orangered;", color: "orangered", altColor: "lightcoral" },
          nonRenduFacultatif: { id: "iconeInfo", class: "fa fa-times", title: "Non rendu", style: "color:gray;", color: "gray", altColor: "darkgray" },
          indetermine: { id: "iconeInfo", class: "far fa-question-circle", title: "Pas de date limite", style: "color:gray;", color: "gray", altColor: "darkgray" },
          aPublier: { id: "iconeInfo", class: "fa fa-paper-plane", title: "Corrigé, à publier", style: "color:#7B3FC4;", color: "#7B3FC4", altColor: "#9B59B6" },
          aReporter: { id: "iconeInfo", class: "fa fa-inbox", title: "Corrigé, à reporter dans le suivi (📮 de la progression)", style: "color:#0E7C86;", color: "#0E7C86", altColor: "#16A2AE" },
          nonSuivi: { id: "iconeInfo", class: "fa fa-book", title: "Non suivi (disponible, pas encore à rendre)", style: "color:#8E9AA6;", color: "#8E9AA6", altColor: "#AAB4BE" },
          rienARendre: { id: "iconeInfo", class: "fa fa-lock", title: "Rien à rendre pour l'instant (chapitres verrouillés, non attribués ou d'entraînement)", style: "color:#8E9AA6;", color: "#8E9AA6", altColor: "#AAB4BE" }
        },
        en: {
          aJour: { id: "iconeInfo", class: "fa fa-check", title: "OK", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          renduHorsDelai: { id: "iconeInfo", class: "fa fa-check", title: "Submitted late", style: "color:orange;", color: "orange", altColor: "#E67E22" },
          AEvaluer: { id: "iconeInfo", class: "fa fa-wrench", title: "To evaluate", style: "color:blue;", color: "blue", altColor: "#2980B9" },
          aRendre: { id: "iconeInfo", class: "far fa-clock", title: "In progress", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          aRendreCeJour: { id: "iconeInfo", class: "far fa-clock", title: "To do today", style: "color:orange;", color: "orange", altColor: "#E67E22" },
          enRetard: { id: "iconeInfo", class: "far fa-clock", title: "Late", style: "color:red;", color: "red", altColor: "red" },
          nonRendu: { id: "iconeInfo", class: "fa fa-times", title: "Mandatory work not returned", style: "color:orangered;", color: "orangered", altColor: "lightcoral" },
          nonRenduFacultatif: { id: "iconeInfo", class: "fa fa-times", title: "Not returned", style: "color:gray;", color: "gray", altColor: "darkgray" },
          indetermine: { id: "iconeInfo", class: "far fa-question-circle", title: "No deadline", style: "color:gray;", color: "gray", altColor: "darkgray" },
          aPublier: { id: "iconeInfo", class: "fa fa-paper-plane", title: "Corrected, to publish", style: "color:#7B3FC4;", color: "#7B3FC4", altColor: "#9B59B6" },
          aReporter: { id: "iconeInfo", class: "fa fa-inbox", title: "Corrected, to report to the record (📮 in the progress window)", style: "color:#0E7C86;", color: "#0E7C86", altColor: "#16A2AE" },
          nonSuivi: { id: "iconeInfo", class: "fa fa-book", title: "Not tracked (available, not due yet)", style: "color:#8E9AA6;", color: "#8E9AA6", altColor: "#AAB4BE" },
          rienARendre: { id: "iconeInfo", class: "fa fa-lock", title: "Nothing due for now (chapters locked, not assigned or practice)", style: "color:#8E9AA6;", color: "#8E9AA6", altColor: "#AAB4BE" }
        }
      };
      function statutChapitre(chapitre, { aReporter = false, dateDuJour } = {}) {
        const c = chapitre || {};
        if (c.entrainement || c.nonAttribue) return null;
        if (c.nonSuivi && !c.correction) return { statut: ETATS_LIGNE.nonSuivi, cleIcone: "nonSuivi" };
        if (c.verrouille && !c.rendu && !c.nonRendu && !c.correction) return null;
        return statutLigneJournal({
          dateLimite: versDateJournal(c.limite),
          dateRendu: versDateJournal(c.rendu),
          nonRendu: c.nonRendu ? 1 : 0,
          enSuspens: formaterEnSuspens({
            aCorriger: c.correction === "aCorriger" ? 1 : 0,
            aPublier: c.correction === "aPublier" ? 1 : 0,
            aReporter: aReporter ? 1 : 0
          }),
          noteAuto: c.publie ? String(c.note ?? "publié") : "",
          // Une ligne de parcours : pas rendu, c'est l'échéance qui parle, même évalué.
          listeActivites_lienParcours: "chapitre"
        }, dateDuJour);
      }
      module.exports = {
        ICONES_LIGNE,
        statutChapitre,
        ETATS_LIGNE,
        ETATS_ACTION_FORMATEUR,
        ETATS_A_RENDRE,
        filtreRapide,
        avantLeParDefaut,
        resteAFaireAvantLe,
        statutCoteApprenant,
        etatSansNote,
        resumeFiltreImpression,
        ETATS_TRAVAIL,
        PRIORITE_TRAVAIL,
        evaluationExiste,
        estLigneParcours,
        estActiviteNonSuivie,
        intituleAvecNumeroParcours,
        statutLigneJournal,
        etatTravail,
        periodesASignaler
      };
    }
  });

  // src/vuesOnglets/vuesOngletsClasses/etatTravailClasses.js
  var require_etatTravailClasses = __commonJS({
    "src/vuesOnglets/vuesOngletsClasses/etatTravailClasses.js"(exports, module) {
      var StatutJournal = require_statutJournal();
      var Periodes = require_periodesEnCours();
      var CLE_ARCHIVE = "archive";
      var CLE_SANS_TRAVAIL = "SansTravail";
      var TEXTES = {
        fr: {
          eleves: "{n} apprenant(s)",
          sansEleve: "aucun apprenant",
          TravailAEvaluer: "{n} avec une copie à corriger",
          TravailAPublier: "{n} avec une correction à publier ou à reporter",
          TravailEnRetard: "{n} en retard depuis le {d}",
          TravailARendreCeJour: "{n} à rendre aujourd'hui",
          TravailARendre: "{n} à rendre",
          echeance: ", prochaine échéance le {d}",
          AJour: "{n} à jour",
          pasDistribuee: "pas encore distribuée",
          toutMasque: "lignes du journal toutes masquées",
          nonSuivie: "📚 non suivie, rien à rendre"
        },
        en: {
          eleves: "{n} student(s)",
          sansEleve: "no students",
          TravailAEvaluer: "{n} with work to mark",
          TravailAPublier: "{n} with a correction to publish or report",
          TravailEnRetard: "{n} overdue since {d}",
          TravailARendreCeJour: "{n} due today",
          TravailARendre: "{n} with work due",
          echeance: ", next deadline {d}",
          AJour: "{n} up to date",
          pasDistribuee: "not yet assigned",
          toutMasque: "all record lines hidden",
          nonSuivie: "📚 not tracked, nothing due"
        }
      };
      var ICONES_TRAVAIL = {
        fr: {
          TravailAEvaluer: { id: "iconeInfo", class: "fa fa-wrench", title: "Copies à corriger", style: "color:blue;", color: "blue", altColor: "#2980B9" },
          TravailAPublier: { id: "iconeInfo", class: "fa fa-paper-plane", title: "Corrections à publier ou à reporter", style: "color:#7B3FC4;", color: "#7B3FC4", altColor: "#9B59B6" },
          TravailEnRetard: { id: "iconeInfo", class: "far fa-clock", title: "Travail en retard", style: "color:red;", color: "red", altColor: "red" },
          TravailARendreCeJour: { id: "iconeInfo", class: "far fa-clock", title: "Travail à rendre aujourd'hui", style: "color:orange;", color: "orange", altColor: "#E67E22" },
          TravailARendre: { id: "iconeInfo", class: "far fa-clock", title: "Travail à rendre", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          AJour: { id: "iconeInfo", class: "fa fa-check", title: "À jour", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          SansTravail: { id: "iconeInfo", class: "far fa-circle", title: "Aucun travail donné", style: "color:grey;", color: "grey", altColor: "darkgray" }
        },
        en: {
          TravailAEvaluer: { id: "iconeInfo", class: "fa fa-wrench", title: "Work to mark", style: "color:blue;", color: "blue", altColor: "#2980B9" },
          TravailAPublier: { id: "iconeInfo", class: "fa fa-paper-plane", title: "Corrections to publish or report", style: "color:#7B3FC4;", color: "#7B3FC4", altColor: "#9B59B6" },
          TravailEnRetard: { id: "iconeInfo", class: "far fa-clock", title: "Work overdue", style: "color:red;", color: "red", altColor: "red" },
          TravailARendreCeJour: { id: "iconeInfo", class: "far fa-clock", title: "Work due today", style: "color:orange;", color: "orange", altColor: "#E67E22" },
          TravailARendre: { id: "iconeInfo", class: "far fa-clock", title: "Work due", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          AJour: { id: "iconeInfo", class: "fa fa-check", title: "Up to date", style: "color:limegreen;", color: "limegreen", altColor: "#27AE60" },
          SansTravail: { id: "iconeInfo", class: "far fa-circle", title: "No work assigned", style: "color:grey;", color: "grey", altColor: "darkgray" }
        }
      };
      var STATUT_DEPUIS_CLE = {
        SansTravail: 0,
        TravailARendre: 1,
        TravailARendreCeJour: 1,
        TravailEnRetard: 1,
        TravailAEvaluer: 3,
        TravailAPublier: 3,
        AJour: 2
      };
      var CLE_NON_SUIVI = "NonSuivi";
      var STATUT_NON_SUIVI = 5;
      var ICONE_NON_SUIVI = {
        fr: { id: "iconeInfo", class: "fa fa-book", title: "Non suivie (rien à rendre)", style: "color:#8E9AA6;", color: "#8E9AA6", altColor: "#AAB4BE" },
        en: { id: "iconeInfo", class: "fa fa-book", title: "Not tracked (nothing due)", style: "color:#8E9AA6;", color: "#8E9AA6", altColor: "#AAB4BE" }
      };
      function dateDuJourJournal(maintenant = /* @__PURE__ */ new Date()) {
        const deux = (n) => String(n).padStart(2, "0");
        return `${maintenant.getFullYear()}-${deux(maintenant.getMonth() + 1)}-${deux(maintenant.getDate())} 00:00:00`;
      }
      function jourMois(date) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ""));
        return m ? `${m[3]}/${m[2]}` : "";
      }
      function etatsDepuisLignes(idsClasses, eleves, lignes, options = {}) {
        const textes = TEXTES[options.langue] || TEXTES.fr;
        const dateDuJour = options.dateDuJour || dateDuJourJournal();
        const lignesParEleve = grouper(lignes, (l) => l.idEleve);
        const etats = /* @__PURE__ */ new Map();
        for (const idClasse of idsClasses || []) {
          const sesEleves = (eleves || []).filter((e) => String(e.idClasse) === String(idClasse));
          const groupe = [];
          for (const eleve of sesEleves) {
            const sesLignes = (lignesParEleve.get(String(eleve.id)) || []).filter((l) => !l.masque && Periodes.retenue(l.periode, options.periodes));
            groupe.push({ lignes: sesLignes, aEvaluer: !!Number(eleve.aEvaluer) });
          }
          const c = compterGroupe(groupe, dateDuJour, options.periodes);
          const cle = !c.avecTravail ? CLE_SANS_TRAVAIL : cleDuGroupe(c);
          const entete = sesEleves.length ? remplir(textes.eleves, sesEleves.length) : textes.sansEleve;
          etats.set(String(idClasse), { cle, detail: rediger(entete, c, textes) });
        }
        return etats;
      }
      var remplir = (texte, n, d = "") => String(texte).split("{n}").join(String(n)).split("{d}").join(d);
      function grouper(lignes, cle) {
        const groupes = /* @__PURE__ */ new Map();
        for (const l of lignes || []) {
          const id = String(cle(l));
          if (!groupes.has(id)) groupes.set(id, []);
          groupes.get(id).push(l);
        }
        return groupes;
      }
      function compterGroupe(groupe, dateDuJour, periodes) {
        const comptes = { TravailAEvaluer: 0, TravailAPublier: 0, TravailEnRetard: 0, TravailARendreCeJour: 0, TravailARendre: 0, AJour: 0 };
        let retardDepuis = "", prochaineLimite = "";
        for (const eleve of groupe) {
          const t = StatutJournal.etatTravail(eleve.lignes, dateDuJour, { aEvaluer: !!eleve.aEvaluer, periodes });
          for (const cle of Object.keys(t.drapeaux)) if (t.drapeaux[cle]) comptes[cle]++;
          if (t.cle === "AJour") comptes.AJour++;
          if (t.retardDepuis && (!retardDepuis || t.retardDepuis < retardDepuis)) retardDepuis = t.retardDepuis;
          if (t.prochaineARendre && (!prochaineLimite || t.prochaineARendre < prochaineLimite)) prochaineLimite = t.prochaineARendre;
        }
        return { comptes, retardDepuis, prochaineLimite, avecTravail: groupe.length };
      }
      function cleDuGroupe(c) {
        return StatutJournal.PRIORITE_TRAVAIL.find((k) => c.comptes[k] > 0) || "AJour";
      }
      function rediger(entete, c, textes) {
        const morceaux = [entete];
        for (const k of StatutJournal.PRIORITE_TRAVAIL) {
          if (!c.comptes[k]) continue;
          const d = k === "TravailEnRetard" ? jourMois(c.retardDepuis) : k === "TravailARendre" ? jourMois(c.prochaineLimite) : "";
          const suite = k === "TravailARendre" && d ? remplir(textes.echeance, c.comptes[k], d) : "";
          morceaux.push(remplir(textes[k], c.comptes[k], d) + suite);
        }
        return morceaux.join(" · ");
      }
      function etatsActivitesDepuisLignes(idsActivites, lignes, options = {}) {
        const textes = TEXTES[options.langue] || TEXTES.fr;
        const dateDuJour = options.dateDuJour || dateDuJourJournal();
        const parActivite = grouper(lignes, (l) => l.idActivite);
        const etats = /* @__PURE__ */ new Map();
        for (const idActivite of idsActivites || []) {
          const sesLignes = parActivite.get(String(idActivite)) || [];
          if (!sesLignes.length) {
            etats.set(String(idActivite), { cle: CLE_SANS_TRAVAIL, statut: STATUT_DEPUIS_CLE[CLE_SANS_TRAVAIL], detail: textes.pasDistribuee });
            continue;
          }
          const visibles = sesLignes.filter((l) => !Number(l.masque));
          const groupe = [...grouper(visibles, (l) => l.idEleve).values()].map((ls) => ({ lignes: ls }));
          const c = compterGroupe(groupe, dateDuJour, []);
          const cle = c.avecTravail ? cleDuGroupe(c) : "AJour";
          const detail = c.avecTravail ? rediger(remplir(textes.eleves, groupe.length), c, textes) : textes.toutMasque;
          if (cle === "AJour" && sesLignes.some((l) => StatutJournal.estActiviteNonSuivie(l))) {
            etats.set(String(idActivite), { cle: CLE_NON_SUIVI, statut: STATUT_NON_SUIVI, detail: textes.nonSuivie + " · " + detail });
            continue;
          }
          etats.set(String(idActivite), { cle, statut: STATUT_DEPUIS_CLE[cle], detail });
        }
        return etats;
      }
      async function calculerEtatsActivites(ipc, idsActivites, options = {}) {
        const ids = (idsActivites || []).map(String);
        if (!ids.length) return /* @__PURE__ */ new Map();
        const lignes = await ipc.invoke(
          "db-query",
          `SELECT j.*, a.lienParcours AS listeActivites_lienParcours, a.nonSuivi AS listeActivites_nonSuivi
           FROM journalEleve j
           LEFT JOIN listeActivites a ON a.idActivite = j.idActivite
          WHERE j.idActivite IN (${ids.map(() => "?").join(",")})`,
          ids
        );
        if (!lignes.success) throw new Error(lignes.error);
        return etatsActivitesDepuisLignes(ids, lignes.result, options);
      }
      async function calculerEtatsClasses(ipc, idsClasses, options = {}) {
        const ids = (idsClasses || []).map(String);
        if (!ids.length) return /* @__PURE__ */ new Map();
        const marques = ids.map(() => "?").join(",");
        const eleves = await ipc.invoke(
          "db-query",
          `SELECT id, idClasse, aEvaluer FROM listeEleves WHERE idClasse IN (${marques})`,
          ids
        );
        const lignes = await ipc.invoke(
          "db-query",
          `SELECT j.*, a.lienParcours AS listeActivites_lienParcours, a.nonSuivi AS listeActivites_nonSuivi
           FROM journalEleve j
           JOIN listeEleves e ON e.id = j.idEleve
           LEFT JOIN listeActivites a ON a.idActivite = j.idActivite
          WHERE e.idClasse IN (${marques})`,
          ids
        );
        if (!eleves.success) throw new Error(eleves.error);
        if (!lignes.success) throw new Error(lignes.error);
        let periodes = options.periodes;
        if (!Array.isArray(periodes)) {
          try {
            periodes = (await ipc.invoke("PERIODES:lire"))?.selection || [];
          } catch (_) {
            periodes = [];
          }
        }
        return etatsDepuisLignes(ids, eleves.result, lignes.result, { ...options, periodes });
      }
      module.exports = {
        CLE_ARCHIVE,
        CLE_SANS_TRAVAIL,
        TEXTES,
        ICONES_TRAVAIL,
        STATUT_DEPUIS_CLE,
        CLE_NON_SUIVI,
        STATUT_NON_SUIVI,
        ICONE_NON_SUIVI,
        dateDuJourJournal,
        etatsDepuisLignes,
        calculerEtatsClasses,
        etatsActivitesDepuisLignes,
        calculerEtatsActivites
      };
    }
  });

  // src/courrielBrouillon.js
  var require_courrielBrouillon = __commonJS({
    "src/courrielBrouillon.js"(exports, module) {
      var LIMITE_MAILTO = 2e3;
      var RE_ADRESSE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
      function adressesValides(...champs) {
        const vues = /* @__PURE__ */ new Set();
        const resultat = [];
        champs.flat().forEach((champ) => {
          String(champ ?? "").split(/[;,\s]+/).map((a) => a.trim().replace(/^<|>$/g, "")).forEach((adresse) => {
            const cle = adresse.toLowerCase();
            if (!RE_ADRESSE.test(adresse) || vues.has(cle)) return;
            vues.add(cle);
            resultat.push(adresse);
          });
        });
        return resultat;
      }
      function champDestinataires(adresses) {
        return adresses.length === 1 ? "to" : "bcc";
      }
      var TEXTE_REPLI = "Le texte de ce courriel est dans le presse-papier : collez-le ici (Ctrl+V).";
      function construireMailto({ adresses = [], sujet = "", corps = "" }) {
        const liste = Array.isArray(adresses) ? adresses : adressesValides(adresses);
        const champ = champDestinataires(liste);
        const lien = (texte) => {
          const params = [];
          if (liste.length) params.push(`${champ}=${encodeURIComponent(liste.join(","))}`);
          if (sujet) params.push(`subject=${encodeURIComponent(sujet)}`);
          if (texte) params.push(`body=${encodeURIComponent(texte)}`);
          return "mailto:" + (params.length ? "?" + params.join("&") : "");
        };
        const url = lien(corps);
        if (url.length <= LIMITE_MAILTO) return { url, champ, tronque: false };
        return { url: lien(TEXTE_REPLI), champ, tronque: true };
      }
      module.exports = {
        LIMITE_MAILTO,
        TEXTE_REPLI,
        adressesValides,
        champDestinataires,
        construireMailto
      };
    }
  });

  // src/courrielSansNoms.js
  var require_courrielSansNoms = __commonJS({
    "src/courrielSansNoms.js"(exports, module) {
      "use strict";
      var ETATS_A_RENDRE = [3, 4, 5];
      var NON_SUIVI = 11;
      var CONTINU = "nonSuivi";
      var texte = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, " / ").replace(/<[^>]+>/g, "").trim();
      function jourLocal(d) {
        const m = /^\d{4}-\d{2}-\d{2}/.exec(String(d ?? ""));
        if (m) return m[0];
        const j = d instanceof Date ? d : /* @__PURE__ */ new Date();
        return `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, "0")}-${String(j.getDate()).padStart(2, "0")}`;
      }
      var enClair = (jour, options) => new Date(+jour.slice(0, 4), jour.slice(5, 7) - 1, +jour.slice(8, 10)).toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "2-digit", ...options });
      function noter(parts, nom, date, qui) {
        if (!parts.has(nom)) parts.set(nom, { nom, dates: /* @__PURE__ */ new Set(), qui: /* @__PURE__ */ new Set() });
        parts.get(nom).dates.add(date);
        parts.get(nom).qui.add(qui);
      }
      function noterChapitres(parts, chapitres, qui) {
        chapitres.forEach((c) => noter(
          parts,
          [texte(c.numero), texte(c.titre)].filter(Boolean).join(" ") || "Chapitre",
          c.etat === CONTINU ? CONTINU : String(c.limite || "").slice(0, 10),
          qui
        ));
      }
      var premiere = (p) => [...p.dates].map((d) => d || "9").sort()[0];
      var trier = (parts) => [...parts.values()].sort((x, y) => premiere(x).localeCompare(premiere(y)) || x.nom.localeCompare(y.nom, "fr", { numeric: true }));
      function quand(p, auj) {
        const [date, autre] = [...p.dates];
        if (autre !== void 0) return "date selon l’élève";
        if (date === CONTINU) return "évaluation continue, sans échéance";
        if (!date) return "sans date limite";
        if (date === auj) return "à rendre aujourd’hui";
        return date < auj ? `c’était pour le ${enClair(date)}, à rendre au plus vite si ce n’est pas fait` : `pour le ${enClair(date)}`;
      }
      function courrielSansNoms(listeEleves, options = {}) {
        const auj = jourLocal(options.dateDuJour);
        const activites = /* @__PURE__ */ new Map();
        (listeEleves || []).forEach((eleve, qui) => (eleve.journal || []).forEach((j) => {
          const chapitres = Array.isArray(j.chapitresOuverts) ? j.chapitresOuverts : [];
          const index = Number(j.indexStatut);
          const continu = index === NON_SUIVI && !!options.inclureNonSuivis;
          if (!chapitres.length && !ETATS_A_RENDRE.includes(index) && !continu) return;
          const titre = texte(j.intitule) || "Activité sans intitulé";
          const cle = String(j.idActivite || titre);
          if (!activites.has(cle)) activites.set(cle, { titre, parts: /* @__PURE__ */ new Map() });
          const { parts } = activites.get(cle);
          if (chapitres.length) noterChapitres(parts, chapitres, qui);
          else noter(parts, "", continu ? CONTINU : String(j.dateLimite || "").slice(0, 10), qui);
        }));
        const majuscule = (s) => s[0].toUpperCase() + s.slice(1);
        const rares = [];
        const blocs = [...activites.values()].map((a) => {
          const parts = trier(a.parts);
          const seule = parts.length === 1;
          const lignes = parts.map((p) => {
            if (p.qui.size <= 2 && (p.nom || seule)) rares.push(p.nom ? `${a.titre}, ${p.nom}` : a.titre);
            if (p.nom) return `  - ${p.nom} : ${quand(p, auj)}`;
            return "  - " + (seule ? majuscule(quand(p, auj)) : "Autres chapitres : voir votre parcours");
          });
          return { tri: premiere(parts[0]), texte: `• ${a.titre}
${lignes.join("\n")}` };
        }).sort((x, y) => x.tri.localeCompare(y.tri));
        if (!blocs.length) return { texte: "", rares };
        const uniques = [...new Set(blocs.map((b) => b.texte))];
        const classe = texte(options.classe), signature = texte(options.enseignant);
        return {
          rares: [...new Set(rares)],
          texte: [
            "Bonjour,",
            "",
            `Voici le travail à rendre${classe ? " pour la classe " + classe : ""}, au ${enClair(auj, { year: "numeric" })} :`,
            "",
            uniques.join("\n\n"),
            "",
            "Si vous avez déjà tout rendu, ne tenez pas compte de ce message.",
            "",
            "Cordialement" + (signature ? `,
${signature}` : ".")
          ].join("\n")
        };
      }
      function travailSansNoms(travaux, dateDuJour) {
        const auj = jourLocal(dateDuJour);
        const parts = /* @__PURE__ */ new Map();
        travaux.forEach((t) => noterChapitres(parts, t.chapitres || [], t.qui));
        if (parts.size) {
          const total = new Set(travaux.map((t) => t.qui)).size;
          const liste = trier(parts);
          return {
            lignes: [
              "À faire :",
              ...liste.map((p) => `    - ${p.nom} : ${quand(p, auj)}`),
              "",
              "Si vous avez déjà tout rendu, ne tenez pas compte de cette liste."
            ],
            rares: liste.filter((p) => p.qui.size <= 2 && p.qui.size < total).map((p) => p.nom)
          };
        }
        const dates = new Set(travaux.filter((t) => !t.chapitres).map((t) => String(t.dateLimite || "").slice(0, 10)));
        if (!dates.size) return { lignes: ["Rien à rendre pour l'instant."], rares: [] };
        const [date] = dates;
        return { lignes: [`• Date limite : ${dates.size > 1 ? "selon l’élève" : date ? enClair(date, { year: "numeric" }) : "aucune"}`], rares: [] };
      }
      module.exports = { courrielSansNoms, travailSansNoms };
    }
  });

  // <stdin>
  window.XR = {
    S: require_statutJournal(),
    E: require_etatTravailClasses(),
    P: require_periodesEnCours(),
    M: require_manifest_classes().menuCommunInilanguage,
    C: require_courrielBrouillon(),
    N: require_courrielSansNoms().courrielSansNoms,
    L: require_datesLimitesParcours().lireChapitresARendre,
    T: (() => {
      const STATUS_ICONS_TRAVAIL_ELEVE = {
        0: "✅",
        // À jour
        1: "🐢",
        // Rendu en retard
        2: "📝",
        // À évaluer
        3: "🧑‍💻",
        // Travail en cours
        4: "🟠",
        // À rendre ce jour
        5: "⚠️",
        // En retard
        6: "❌",
        // Annulé / Non rendu
        7: "❌",
        // Annulé / Non rendu (sans date limite)
        9: "⏳",
        // Corrigé, à publier — pour l'élève : correction en cours
        10: "✅",
        // Corrigé, à reporter — pour l'élève : sa correction est publiée
        11: "📚",
        // Non suivi — pour l'apprenant : évaluation continue
        12: "🔒"
        // Rien à rendre pour l'instant (chapitres verrouillés, non attribués ou d'entraînement)
      };
      const STATUTS_COTE_ELEVE = {
        2: "Rendu, en attente de correction",
        9: "Rendu, correction en cours",
        // 📚 Non suivi (statutJournal.js, 27/11/2026). Pour l'apprenant, « Évaluation continue »
        // (01/12/2026) : on ne sait pas encore si ce travail sera à rendre, « pas encore à rendre »
        // le promettait.
        11: "Évaluation continue",
        12: "Rien à rendre pour l'instant",
        // Le report dans le journal ne regarde que le formateur (statutJournal.js, 04/11/2026).
        10: "Corrigé"
      };
      const LIBELLES_FORMATEUR_VERS_ELEVE = {
        "A évaluer": STATUTS_COTE_ELEVE[2],
        "To evaluate": STATUTS_COTE_ELEVE[2],
        "Corrigé, à publier": STATUTS_COTE_ELEVE[9],
        "Corrected, to publish": STATUTS_COTE_ELEVE[9],
        "Corrigé, à reporter": STATUTS_COTE_ELEVE[10],
        "Corrected, to report": STATUTS_COTE_ELEVE[10]
      };
      function statutCoteEleve(libelle, index) {
        const i = Number(index);
        if (i === 8) return "";
        return STATUTS_COTE_ELEVE[i] || String(libelle ?? "").trim();
      }
      function delay(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
      }
      function convertDate(d) {
        let days = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
        if (d) {
          d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(d).trim()) ? String(d).trim() + "T00:00:00" : d);
          if (days)
            d = days[d.getDay()] + " " + d.toLocaleDateString();
          else
            d = d.toLocaleDateString();
        }
        return d;
      }
      function getIconForStatusTravailEleve(code) {
        return STATUS_ICONS_TRAVAIL_ELEVE[code] || "";
      }
      function genererBodySuiviEleves(nomPrenom, journal) {
        const texte = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim();
        const enUneLigne = (s) => texte(s).split("\n").map((l) => l.trim()).filter(Boolean).join(" / ");
        const blocs = (journal || []).map((entry) => {
          const lines = [`• ${enUneLigne(entry.intitule) || "Activité sans intitulé"}`];
          const index = Number(entry.indexStatut);
          const detail = entry.parcours && Array.isArray(entry.chapitresOuverts) ? entry.chapitresOuverts : null;
          if (detail && detail.length) {
            lines.push("  À faire :");
            detail.forEach((c) => {
              const nom = [enUneLigne(c.numero), enUneLigne(c.titre)].filter(Boolean).join(" ") || "Chapitre";
              const parts = [`    - ${nom}`, c.etat === "nonSuivi" ? "" : c.limite ? `à rendre le ${convertDate(c.limite)}` : "sans date limite"].filter(Boolean);
              if (MENTIONS_CHAPITRE[c.etat]) parts.push(MENTIONS_CHAPITRE[c.etat]);
              lines.push(parts.join(" — "));
            });
          } else {
            const statut = statutCoteEleve(entry.statut, entry.indexStatut);
            if (statut) lines.push(`  Statut : ${`${getIconForStatusTravailEleve(index)} ${statut}`.trim()}`);
            if (entry.dateLimite && index in MENTIONS_A_RENDRE) lines.push(`  Date limite : ${convertDate(entry.dateLimite)}`);
            if (!entry.parcours && texte(entry.contenu)) lines.push(`  Consigne : ${enUneLigne(entry.contenu)}`);
          }
          if (texte(entry.lienActivite)) lines.push(`  ${entry.parcours ? "Votre lien" : "Lien"} : ${texte(entry.lienActivite)}`);
          if (entry.note !== "" && entry.note != null) lines.push(`  Note : ${enUneLigne(entry.note)}`);
          if (texte(entry.appreciation)) lines.push(`  Appréciation : ${enUneLigne(entry.appreciation)}`);
          const suivi = texte(entry.suiviEvaluations).split("\n").map((l) => l.trim()).filter((l) => l && l !== "🔗");
          if (suivi.length) {
            lines.push("  Suivi des évaluations :");
            suivi.forEach((l) => lines.push(`    ${l}`));
          }
          return lines.join("\n");
        });
        return [
          `Bonjour ${nomPrenom},`,
          ``,
          `Voici le point sur vos activités :`,
          ``,
          blocs.join("\n\n"),
          ``,
          `Cordialement.`
        ].join("\n");
      }
      const MENTIONS_A_RENDRE = {
        3: "",
        // à rendre
        4: "🟠 À RENDRE AUJOURD'HUI",
        // à rendre ce jour
        5: "⚠️ EN RETARD"
        // en retard
      };
      const MENTIONS_CHAPITRE = {
        aRendre: MENTIONS_A_RENDRE[3],
        aRendreCeJour: MENTIONS_A_RENDRE[4],
        enRetard: MENTIONS_A_RENDRE[5],
        // 📚 Inclus par le récapitulatif sur demande (27/11/2026) ; dit « Évaluation continue » à
        // l'apprenant (01/12/2026), comme STATUTS_COTE_ELEVE[11].
        nonSuivi: "📚 Évaluation continue"
      };
      function genererBodySuiviElevesGroupe(listeEleves, enseignant, dateDuJour = /* @__PURE__ */ new Date()) {
        const texte = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, " / ").replace(/<[^>]+>/g, "").trim();
        const parDate = (a, b) => (a.dateLimite || "9999") < (b.dateLimite || "9999") ? -1 : (a.dateLimite || "9999") > (b.dateLimite || "9999") ? 1 : 0;
        const blocsEleves = [];
        const parcours = /* @__PURE__ */ new Map();
        (listeEleves || []).forEach((eleve) => {
          const journal = [...eleve.journal || []].sort(parDate);
          if (!journal.length) return;
          const lignes = [texte(eleve.nomPrenom)];
          journal.forEach((j) => {
            const index = Number(j.indexStatut);
            const morceaux = [`  • ${texte(j.intitule) || "Activité sans intitulé"}`];
            const aRendre = index in MENTIONS_A_RENDRE;
            const detail = j.parcours && Array.isArray(j.chapitresOuverts) ? j.chapitresOuverts : null;
            if (aRendre) {
              if (!detail || !detail.length) {
                morceaux.push(j.dateLimite ? `date limite ${convertDate(j.dateLimite)}` : "sans date limite");
                if (MENTIONS_A_RENDRE[index]) morceaux.push(MENTIONS_A_RENDRE[index]);
              }
            } else if (!detail || !detail.length) {
              const statut = statutCoteEleve(j.statut, j.indexStatut);
              if (statut) morceaux.push(`${getIconForStatusTravailEleve(index)} ${statut}`.trim());
            }
            lignes.push(morceaux.join(" — "));
            (detail || []).forEach((c) => {
              const nom = [texte(c.numero), texte(c.titre)].filter(Boolean).join(" ") || "Chapitre";
              const parts = [`    - ${nom}`, c.etat === "nonSuivi" ? "" : c.limite ? `date limite ${convertDate(c.limite)}` : "sans date limite"].filter(Boolean);
              if (MENTIONS_CHAPITRE[c.etat]) parts.push(MENTIONS_CHAPITRE[c.etat]);
              lignes.push(parts.join(" — "));
            });
            const chapitres = aRendre && j.parcours && !detail ? texte(j.contenu) : "";
            if (chapitres) {
              const cle = `${texte(j.intitule)}||${chapitres}`;
              if (!parcours.has(cle)) parcours.set(cle, { intitule: texte(j.intitule), chapitres });
            }
          });
          blocsEleves.push(lignes.join("\n"));
        });
        if (!blocsEleves.length) return "";
        const resultat = [
          `Bonjour,`,
          ``,
          `Voici le point sur le suivi des activités au ${convertDate(dateDuJour)} :`,
          ``,
          blocsEleves.join("\n\n"),
          ``,
          `Si votre nom n'apparaît pas, ce récapitulatif ne contient rien vous concernant.`
        ];
        if (parcours.size) {
          resultat.push("", "-".repeat(75), "Chapitres des parcours", "");
          parcours.forEach((p) => {
            resultat.push(`  • ${p.intitule || "Parcours"} :`);
            p.chapitres.split(" / ").map((c) => c.trim()).filter(Boolean).forEach((c) => resultat.push(`    - ${c}`));
          });
        }
        resultat.push("", `Cordialement,`);
        if (texte(enseignant)) resultat.push(texte(enseignant));
        return resultat.join("\n");
      }
      return { individuel: genererBodySuiviEleves, groupe: genererBodySuiviElevesGroupe };
    })()
  };
})();
