// ============================================================================
// etatCopies.js — Où en sont les copies d'un parcours, chapitre par chapitre (27/12/2026)
// ============================================================================
// Pour les listes « Par parcours » / « Par apprenant » de la correction au téléphone (XSpro,
// docs/etude-correction-au-telephone.md § 4 et 7). Le serveur XEdu rend les copies sans leurs réponses, d'un coup ; ici
// s'applique la règle de XEdu (resteACorriger.js, produit depuis XSpro) : le téléphone et le bureau disent le même nombre.
// Sans cette lecture (mode Personnel, serveur pas à jour, XEdu de bureau), les copies sont lues une à une, même résultat.
//
//   await EtatCopies.duParcours(slug, { siRapide }) → { luLe, horsLigne?, eleves: [{ jeton, nom, classe, illisible?, chapitres: [état] }] }
//     siRapide : null plutôt que de lire toutes les copies entières ; horsLigne : la dernière lecture, faute de réseau
//   EtatCopies.duChapitre(copie, chapitre, réglage, jeton) → état, d'une copie entière ou réduite
//   état : { id, titre, etat, rendu, publie, aCorriger, demandes, aFaire, repondues, retirees, questions: { id: état } }
//     etat      : 'attend' (une demande de validation, ou une copie rendue à corriger), 'enCours', 'solde' ;
//                 un chapitre pas commencé n'y est pas
//     aCorriger : questions à corriger d'une copie RENDUE — le nombre de XEdu ; null si on ne peut pas le savoir
//     demandes  : consignes d'atelier dont l'apprenant demande la validation
//     aFaire    : les deux ensemble, une question demandée et rendue comptée une fois ; null comme aCorriger
//     repondues : copie pas encore rendue, réponses qu'on peut déjà corriger sur place
//     retirees  : questions à corriger qui ne sont plus dans le chapitre (elles se corrigent dans XEdu)
//     questions : 'demande', 'aCorriger', 'repondue', 'corrigee' ou 'sansReponse'
// ============================================================================

const EtatCopies = (function () {
    'use strict';

    const lectures = new Map();   // slug → { empreinte, copies }, pour ne relire que ce qui a changé
    const derniers = new Map();   // slug → le dernier résultat, montré (et dit) quand le réseau tombe
    const GARDE_MS = 2 * 60 * 1000;   // copies lues entières : gardées deux minutes, elles pèsent sur la base

    const estPapier = (copie, reglage) => (copie.frozenAt != null ? copie.frozenChapterMode : reglage.chapterMode) === 'consigne';

    /** Une demande de validation encore ouverte : ni AR saisi, ni note donnée depuis. */
    function demandeOuverte(q) {
        return !!(q && q.codeValidation) && !q.arSaisiAt
            && !(q.manualCorrectionStatus === 'corrected' && (q.correctedAt || '') >= (q.codeValidationAt || ''));
    }

    /**
     * Les questions que XEdu compte (getCorrectableQuestionIds de Progression apprenant) : celles de la version de la copie si
     * elle en a noté une ; sinon celles qu'elle porte, et, sur papier, toutes celles du chapitre. `questions` : celles du chapitre, réduites au tirage de l'apprenant.
     */
    function questionsACompter(copie, questions, papier) {
        const duChapitre = questions.map((q) => String(q.id)).filter((id) => !id.startsWith('course_'));
        if (VersionsChapitres.estEmpreinte(copie.versionChapitre)) return duChapitre;
        const deLaCopie = Object.keys(copie.questions || {}).filter((id) => !id.startsWith('course_'));
        return papier ? [...new Set([...duChapitre, ...deLaCopie])] : deLaCopie;
    }

    /**
     * L'état d'un chapitre pour un apprenant ; null s'il ne l'a pas commencé. `chapitre` : celui de SA copie (sa version) ;
     * `reglage` : chapter_config[id] ; `introuvable` : sa version n'a pas pu être lue, le reste ne se compte pas.
     */
    function duChapitre(copie, chapitre, reglage, jeton, introuvable = false) {
        reglage = { chapterMode: chapitre.chapterMode, ...(reglage || {}) };
        if (!copie) return null;
        const papier = estPapier(copie, reglage);
        const publie = !!copie.validatedAt;
        const reprise = !publie && !!copie.revisionRequestedAt;
        const rendu = !publie && !reprise && (!!copie.submittedAt || copie.submissionStatus === 'submitted'
            || copie.submissionStatus === 'late_submitted' || (papier && !!reglage.rendusEleves?.[jeton]));
        if (copie.frozenAt == null && !rendu && !Object.values(copie.questions || {}).some((q) => ResteACorriger.reponseSaisie(q))) return null;
        const tirees = Array.isArray(copie.questionsTirees) ? new Set(copie.questionsTirees.map(String)) : null;
        const questions = (Array.isArray(chapitre.questions) ? chapitre.questions : []).filter((q) => !tirees || tirees.has(String(q.id)));
        const types = new Map(questions.map((q) => [String(q.id), q]));
        const reste = questionsACompter(copie, questions, papier)
            .filter((id) => !ResteACorriger.questionCorrigee(copie.questions?.[id] || {}, types.get(id) || {}, papier));
        const demandees = publie ? [] : Object.keys(copie.questions || {}).filter((id) => demandeOuverte(copie.questions[id]));
        const demandes = demandees.length;
        const aCorriger = !rendu ? 0 : introuvable ? null : reste.length;
        const repondues = rendu || publie ? 0 : reste.filter((id) => ResteACorriger.reponseSaisie(copie.questions?.[id])).length;
        const ferme = publie || rendu || (!reprise && reglage.nonRendusEleves?.[jeton] === true);
        const aFaire = aCorriger === null ? null : new Set([...demandees, ...(rendu ? reste : [])]).size;
        const detail = {}, aReprendre = new Set(reste), demandeesIci = new Set(demandees);
        types.forEach((_, id) => {
            const q = copie.questions?.[id];
            detail[id] = demandeesIci.has(id) ? 'demande'
                : publie || (!aReprendre.has(id) && (rendu || q?.manualCorrectionStatus === 'corrected' || ResteACorriger.reponseSaisie(q))) ? 'corrigee'
                : rendu ? 'aCorriger' : ResteACorriger.reponseSaisie(q) ? 'repondue' : 'sansReponse';
        });
        const etat = demandes || aCorriger !== 0 ? 'attend' : ferme ? 'solde' : 'enCours';
        return { id: String(chapitre.id), titre: chapitre.title || String(chapitre.id), etat, rendu, publie, aCorriger, demandes, aFaire, repondues,
            retirees: rendu ? reste.filter((id) => !types.has(id)).length : 0, questions: detail };
    }

    /** Les copies d'un parcours : jeton → { chapters } (sans les réponses quand le serveur sait le faire). */
    async function copiesDe(slug, apprenants, siRapide) {
        await storage.init();
        const base = storage._provider;
        if (base && typeof base.etatsCopies === 'function') {
            const deja = lectures.get(slug);
            const r = await base.etatsCopies(slug, deja && deja.empreinte);
            if (r) {
                if (!r.inchange) lectures.set(slug, { empreinte: r.empreinte, copies: new Map((r.copies || []).map((c) => [c.jeton, c])) });
                return lectures.get(slug).copies;
            }
        }
        if (siRapide) return null;
        const cle = (id) => `${slug}:${id}:student_${id}_progress`, deja = lectures.get(slug);
        if (deja && deja.le && Date.now() - deja.le < GARDE_MS) {
            for (const id of deja.changees) deja.copies.set(id, await storage.get(cle(id)) || {});
            deja.changees.clear();
            return deja.copies;
        }
        const copies = new Map(), file = apprenants.slice();
        const lignes = await storage.lister(slug + ':', { suffixe: '_progress' });   // en une requête là où la base sait lister
        if (lignes) file.splice(0).forEach((a) => copies.set(a.id, lignes.get(cle(a.id)) || {}));
        await Promise.all(Array.from({ length: 4 }, async () => {
            for (let a; (a = file.shift());) copies.set(a.id, await storage.get(cle(a.id)) || {});
        }));
        lectures.set(slug, { le: Date.now(), copies, changees: new Set() });
        return copies;
    }

    /** Une copie vient d'être corrigée d'ici : elle seule est relue la prochaine fois. */
    function changee(slug, jeton) { lectures.get(slug)?.changees?.add(jeton); }

    async function duParcours(slug, { siRapide = false } = {}) {
        try {
            const r = await lireParcours(slug, siRapide);
            if (r) derniers.set(slug, r);
            return r;
        } catch (e) {
            if (!derniers.has(slug)) throw e;
            return { ...derniers.get(slug), horsLigne: true };
        }
    }

    async function lireParcours(slug, siRapide) {
        const [cours, inscrits, reglages] = await Promise.all([staticJson.get('/parcours/cours.json'),
            storage.get(`${slug}:teacher:users_list`), storage.get(`${slug}:config:chapter_config`)]);
        const chapitres = (cours?.parcours || []).find((p) => p.slug === slug)?.chapitres || [];
        const apprenants = (inscrits || []).filter((u) => u.type !== 'teacher');
        const copies = await copiesDe(slug, apprenants, siRapide);
        if (!copies) return null;

        const paires = [];
        apprenants.forEach((a) => chapitres.forEach((c) => {
            const copie = copies.get(a.id)?.chapters?.[c.id];
            if (copie) paires.push([c, copie]);
        }));
        const introuvables = new Set(await VersionsChapitres.precharger(paires));

        const eleves = apprenants.map((a) => {
            const lue = copies.get(a.id);
            const r = { jeton: a.id, nom: a.name || a.id, classe: a.class || '', chapitres: [] };
            if (lue?.illisible) r.illisible = true;
            chapitres.forEach((c) => {
                const copie = lue?.chapters?.[c.id];
                const e = copie && duChapitre(copie, VersionsChapitres.configDeLaCopie(c, copie), reglages?.[c.id], a.id,
                    introuvables.has(copie.versionChapitre));
                if (e) r.chapitres.push(e);
            });
            return r;
        // L'apprenant de simulation ne figure que s'il a quelque chose, comme dans les autres listes.
        }).filter((r) => r.jeton !== window.Simulation?.JETON || r.chapitres.length);
        return { luLe: new Date().toISOString(), eleves };
    }

    return { duParcours, duChapitre, demandeOuverte, changee };
})();

window.EtatCopies = EtatCopies;
