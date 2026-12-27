// Fichier produit par scripts/assembler-regles-suivi.js (XSpro) depuis src/vuesOnglets/vuesOngletsClasses/resteACorriger.js. Ne pas modifier ici.
window.ResteACorriger = (function (module) {
// resteACorriger.js — une question d'une copie reste-t-elle à corriger ?
//
// LA règle du « reste à corriger » de Progression apprenant (formulaireProgressionApprenant.js : la case « Traité » cochée
// d'office, le filtre « 🔎 Reste à corriger », « Valider la correction », le report), écrite une fois pour la vue et pour
// la salle des copies (src/assist/domaines/copie.js) : la salle dit le même nombre que le suivi des apprenants (décision de
// l'utilisateur du 08/12/2026 : « un report de l'info x questions à corriger de la vue suivi des apprenants serait plus
// cohérent »). Module pur : ni DOM, ni base ; il ne lit qu'une question de la progression et sa configuration.
//
//   questionCorrigee(q, qConfig, isConsigne) → true si la question n'est plus à corriger
//   nonNecessaireParLeSite(q)                → « not_needed » est-il une décision de coursInteractifs ?
//   scoreTheoriqueConnu(qConfig, q, isConsigne) → le score proposé d'office est-il calculable ?
//   copiePapierCorrigee(chapitre, questions)  → une copie papier (consigne) est-elle corrigée en entier ?
//   reponseSaisie(q)                          → l'apprenant a-t-il saisi sa réponse dans l'application ?

/**
 * « not_needed » est-il une DÉCISION de coursInteractifs, que le suivi ne défait jamais ?
 *
 * Oui pour une question automatique, et pour une question manuelle à laquelle l'apprenant a
 * répondu : le site l'a tranchée lui-même (semi-auto exacte, réponse vide ou trop courte — cf.
 * manualQuestionsAutoCorrectedCount de progressManager.js). Non pour une question manuelle SANS
 * réponse : « not_needed » n'y est que la valeur de départ d'initChapter, que rien n'a remplacée
 * parce que l'apprenant n'a pas composé dans l'application — c'est le cas de toute copie papier.
 * Là, la note du formateur fait foi : sans ce partage, une question notée au bureau sur papier
 * restait « not_needed », hors des compteurs de correction (relevé le 2026-10-02, lot 4).
 */
function nonNecessaireParLeSite(q) {
    return q?.manualCorrectionStatus === 'not_needed' && (q.needsManualCorrection !== true || Boolean(q.answered));
}

/**
 * Le score que le suivi propose d'office est-il CALCULABLE ? Même nullité que computeAutoTheoreticalScore
 * (formulaireProgressionApprenant.js, qui calcule aussi sa valeur) : ici, seul compte qu'il ne soit pas null.
 * En consigne, une absence de réponse ne vaut pas zéro : l'apprenant a composé sur papier.
 */
function scoreTheoriqueConnu(qConfig, q, isConsigne = false) {
    if (!q) return !isConsigne;
    const correctionType = qConfig?.correctionType || 'auto';
    if (correctionType === 'semi' || correctionType === 'manuel') {
        if (!q.answered || q.answer === null || q.answer === undefined || q.answer === '') return !isConsigne;
        if (correctionType === 'semi' && q.isCorrect === null) return false;
        return q.score !== null && q.score !== undefined;
    }
    const repondu = q.answered === true
        || (typeof q.answer === 'string' && q.answer.trim() !== '')
        || (Array.isArray(q.answer) && q.answer.length > 0)
        || (q.answer !== null && q.answer !== undefined && q.answer !== '');
    // Même règle en consigne pour les questions auto : ni réponse ni tentative = rien à évaluer.
    if (isConsigne && !repondu && (q.attempts || 0) === 0) return false;
    return true;
}

/**
 * La question n'est-elle plus à corriger ? C'est aussi la valeur de départ de la case « Traité » du suivi.
 */
function questionCorrigee(q, qConfig, isConsigne = false) {
    // ── La décision du correcteur passe AVANT tout le reste ───────────────────
    //
    // Ce qui suit ne dit que la valeur PAR DÉFAUT de la case : ce qu'on coche quand
    // personne ne s'est encore prononcé. Dès que `manualCorrectionStatus` existe, il
    // vient d'un geste explicite — coche, décoche, ou acceptation d'une proposition —
    // et c'est lui qui fait foi.
    //
    // Sans cette priorité, décocher une question de type « auto » ne tenait pas : le
    // raccourci ci-dessous la redéclarait corrigée au rendu suivant, recochait la case,
    // et écrasait jusqu'à l'état qu'on venait d'enregistrer. Mesuré après coup : le
    // premier essai ne portait que sur une question « semi », d'où une conclusion
    // généralisée à tort.
    if (q?.manualCorrectionStatus === 'corrected') return true;
    if (q?.manualCorrectionStatus === 'pending')   return false;
    // Une question manuelle sans réponse, notée par le formateur mais restée au « not_needed »
    // de départ (voir nonNecessaireParLeSite) : corrigée, comme la session le dit (initEditSession).
    if (q?.manualCorrectionStatus === 'not_needed' && !nonNecessaireParLeSite(q)
        && typeof q.teacherScore === 'number' && !isNaN(q.teacherScore)) return true;

    // Hors consigne, une question auto est corrigée par construction : le système l'a évaluée.
    // En consigne ce raccourci devient faux — l'apprenant n'a pas composé dans l'application,
    // donc une question auto restée vide n'est pas corrigée, elle n'a pas encore été relevée
    // sur la copie. La laisser pré-cochée rendrait un chapitre consigne entièrement auto
    // validable d'emblée, tous scores en attente et note enregistrée à 0.
    if (!isConsigne && qConfig?.correctionType === 'auto') return true;
    // theoreticalScore n'est jamais persisté dans les données partagées (coursInteractifs ne le calcule
    // qu'en mémoire, dans sa propre vue de correction) : il faut le recalculer, pas le lire du stockage.
    if (isConsigne) {
        // Les questions manuelles restent l'affaire du formateur : jamais pré-cochées, en
        // consigne comme ailleurs. Pour les autres, une évaluation système réellement
        // calculable suffit (donc : l'apprenant a répondu dans l'application).
        if (qConfig?.correctionType !== 'manuel' && scoreTheoriqueConnu(qConfig, q, true)) return true;
    } else if (qConfig?.correctionType === 'semi') {
        if (scoreTheoriqueConnu(qConfig, q, false)) return true;
    }
    // Dernier repli, pour les données ANTÉRIEURES au suivi explicite de l'état : là où
    // `manualCorrectionStatus` n'a jamais été écrit, un score du correcteur reste le seul
    // indice qu'une ligne a été traitée. On n'y arrive que si rien, plus haut, n'a tranché.
    //
    // À noter pour plus tard : `persistChapterData` pose un score sur TOUTES les questions
    // de la session, y compris celles que personne n'a touchées. Ce repli est donc généreux
    // sur les anciennes données — c'était même, avant, ce qui recochait tout le chapitre au
    // premier enregistrement.
    if (typeof q?.teacherScore === 'number' && !isNaN(q.teacherScore)) return true;
    return false;
}

/**
 * 📋 Une copie papier (mode consigne) est-elle corrigée EN ENTIER ? Toutes les questions de la copie (`questions` : celles
 * de SA version du chapitre, réduites à son tirage — [{ id, correctionType }]), blocs de cours exclus, ne sont plus à
 * corriger. C'est ce qui la fait passer « à publier » (décision de l'utilisateur du 08/12/2026 : une copie papier n'est
 * jamais rendue dans l'application, elle attend la publication quand tout est corrigé). Sans question connue : non.
 * @param {object} chapitre - l'entrée du chapitre dans la progression de l'apprenant (ses `questions`)
 */
function copiePapierCorrigee(chapitre, questions) {
    const qs = (questions || []).filter((q) => q && q.id != null && !String(q.id).startsWith('course_'))
    if (!qs.length) return false
    const pq = (chapitre && chapitre.questions) || {}
    return qs.every((q) => questionCorrigee(pq[q.id], { correctionType: q.correctionType || 'auto' }, true))
}

// Le bloc qu'écrivait la salle des copies dans la réponse jusqu'au 08/12/2026 (⟦Retranscrit de la copie papier : …⟧) : la
// copie de ce qui est écrit sur la feuille, pas une saisie de l'apprenant.
const BLOC_RETRANSCRIT_PAPIER = /\n?⟦Retranscrit de la copie papier : [^⟧]*⟧/g;

/**
 * 🖊 L'apprenant a-t-il SAISI une réponse dans l'application ? Une réponse donnée, hors des anciennes retranscriptions de la
 * copie papier. Progression apprenant s'en sert (« Sur support papier ») et la salle des copies aussi : sur une copie mixte
 * — une partie tapée en ligne, l'autre sur papier —, une question saisie se corrige dans Progression apprenant, jamais
 * d'après la photo sans que le bureau le voie (décision de l'utilisateur du 09/12/2026).
 */
function reponseSaisie(q) {
    if (!q) return false;
    if (typeof q.answer === 'string' && q.answer.includes('⟦Retranscrit de la copie papier : ')) {
        return q.answer.replace(BLOC_RETRANSCRIT_PAPIER, '').trim() !== '';
    }
    return q.answered === true
        || (typeof q.answer === 'string' && q.answer.trim() !== '')
        || (Array.isArray(q.answer) && q.answer.length > 0);
}

/**
 * 🔎 Semi-automatique dont la réponse n'est pas reconnue (faute d'orthographe, réponse juste non prévue…) : c'est au
 * formateur de la vérifier. La correction IA l'annonce au premier passage et ne la propose qu'à la relance (décision de
 * l'utilisateur du 24/12/2026). Une réponse rédigée (« ouverte ») n'est pas concernée : aucune liste ne la reconnaît.
 */
function reponseNonReconnue(q, qConfig, type = '') {
    return qConfig?.correctionType === 'semi' && !/ouverte/i.test(String(type || qConfig?.type || ''))
        && reponseSaisie(q) && q.isCorrect !== true;
}

module.exports = { questionCorrigee, nonNecessaireParLeSite, scoreTheoriqueConnu, copiePapierCorrigee, reponseSaisie, reponseNonReconnue };
return module.exports;
})({});
