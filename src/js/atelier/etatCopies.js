// ============================================================================
// etatCopies.js — Où en sont les copies d'un parcours, chapitre par chapitre (27/12/2026)
// ============================================================================
// Pour les listes « Par parcours » / « Par apprenant » de la correction au téléphone (XSpro,
// docs/etude-correction-au-telephone.md § 4 et 7). Le serveur XEdu rend les copies sans leurs réponses, d'un coup ; ici
// s'applique la règle de XEdu (resteACorriger.js, produit depuis XSpro) : le téléphone et le bureau disent le même nombre.
// Sans cette lecture (mode Personnel, serveur pas à jour, XEdu de bureau), les copies sont lues une à une, même résultat.
//
//   await EtatCopies.duParcours(slug) → { luLe, eleves: [{ jeton, nom, classe, illisible?, chapitres: [état] }] }
//   état : { id, titre, etat, aCorriger, demandes, repondues }
//     etat      : 'attend' (une demande de validation, ou une copie rendue à corriger), 'enCours', 'solde' ;
//                 un chapitre pas commencé n'y est pas
//     aCorriger : questions à corriger d'une copie RENDUE — le nombre de XEdu ; null si on ne peut pas le savoir
//     demandes  : consignes d'atelier dont l'apprenant demande la validation
//     repondues : copie pas encore rendue, réponses qu'on peut déjà corriger sur place
// ============================================================================

const EtatCopies = (function () {
    'use strict';

    const lectures = new Map();   // slug → { empreinte, copies }, pour ne relire que ce qui a changé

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
        const demandes = publie ? 0 : Object.values(copie.questions || {}).filter(demandeOuverte).length;
        const aCorriger = !rendu ? 0 : introuvable ? null : reste.length;
        const repondues = rendu || publie ? 0 : reste.filter((id) => ResteACorriger.reponseSaisie(copie.questions?.[id])).length;
        const ferme = publie || rendu || (!reprise && reglage.nonRendusEleves?.[jeton] === true);
        const etat = demandes || aCorriger !== 0 ? 'attend' : ferme ? 'solde' : 'enCours';
        return { id: String(chapitre.id), titre: chapitre.title || String(chapitre.id), etat, aCorriger, demandes, repondues };
    }

    /** Les copies d'un parcours : jeton → { chapters } (sans les réponses quand le serveur sait le faire). */
    async function copiesDe(slug, apprenants) {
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
        const copies = new Map(), file = apprenants.slice();
        await Promise.all(Array.from({ length: 4 }, async () => {
            for (let a; (a = file.shift());) copies.set(a.id, await storage.get(`${slug}:${a.id}:student_${a.id}_progress`) || {});
        }));
        return copies;
    }

    async function duParcours(slug) {
        const [cours, inscrits, reglages] = await Promise.all([staticJson.get('/parcours/cours.json'),
            storage.get(`${slug}:teacher:users_list`), storage.get(`${slug}:config:chapter_config`)]);
        const chapitres = (cours?.parcours || []).find((p) => p.slug === slug)?.chapitres || [];
        const apprenants = (inscrits || []).filter((u) => u.type !== 'teacher');
        const copies = await copiesDe(slug, apprenants);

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

    return { duParcours, duChapitre, demandeOuverte };
})();

window.EtatCopies = EtatCopies;
