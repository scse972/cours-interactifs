// ============================================================================
// lectureSuivi.js — la dernière lecture du fichier .xspro gardée dans ce téléphone, et ce qu'elle dit du hors parcours
// ============================================================================
// Commun à « Apprenants » (mesApprenants.js, qui lit le fichier et garde la lecture) et à « Correction » (suiviAtelier.js, qui la
// relit seule après une mise à jour de l'appli, sans qu'il faille repasser par « Apprenants »). Rien ne part sur le réseau.
// Demande reglesSuivi.js (window.XR). La liste publiée ne porte que des intitulés, des classes et des nombres : aucun nom.
// ============================================================================
window.LectureSuivi = (function () {
    'use strict';
    const CLE_HORS = 'xedu_hors_parcours_v1',
        HORS = 'suiviEvaluations';
    const { S, E, P, C } = window.XR;
    const txt = (v) =>
        String(v ?? '')
            .replace(/<br\s*\/?>/gi, '\n')
            .trim();

    const magasin = () =>
        new Promise((ok, non) => {
            const r = indexedDB.open('xedu-suivi', 1);
            r.onupgradeneeded = () => r.result.createObjectStore('k');
            r.onsuccess = () => ok(r.result);
            r.onerror = () => non(r.error);
        });
    async function garder(faire, mode = 'readonly') {
        const d = await magasin();
        try {
            return await new Promise((ok, non) => {
                const t = d.transaction('k', mode),
                    r = faire(t.objectStore('k'));
                t.oncomplete = () => ok(r && r.result);
                t.onerror = t.onabort = () => non(t.error);
            });
        } finally {
            d.close();
        }
    }
    const lireGarde = (k) => garder((s) => s.get(k)).catch(() => undefined);
    const poserGarde = (k, v) => garder((s) => s.put(v, k), 'readwrite');
    const toutEffacer = () => garder((s) => s.clear(), 'readwrite');
    // Une classe archivée (statut 2) n'est ni montrée, ni gardée dans le téléphone, avec ses apprenants et leur journal.
    function sansArchives(lu) {
        const id = (l, k) => new Set(l.map((x) => String(x[k]))),
            classes = lu.classes.filter((c) => Number(c.statut) !== 2),
            c = id(classes, 'idClasse'),
            eleves = lu.eleves.filter((e) => c.has(String(e.idClasse))),
            e = id(eleves, 'id');
        return { ...lu, classes, eleves, journal: lu.journal.filter((l) => e.has(String(l.idEleve))) };
    }
    /** Les classes, apprenants et lignes, avec leur état du jour. */
    function construire(lu) {
        lu = sansArchives(lu); // une lecture gardée avant ce tri en contient encore
        const act = new Map(lu.activites.map((a) => [String(a.idActivite), a])),
            num = new Map(lu.parcours.map((p) => [String(p.idParcours), p.numero])),
            jour = E.dateDuJourJournal();
        const lignes = lu.journal.map((l) => {
            const a = act.get(String(l.idActivite)) || {};
            const x = { ...l, listeActivites_lienParcours: a.lienParcours, listeActivites_nonSuivi: a.nonSuivi };
            x.titre = txt(l.intitule) || txt(a.intitule) || 'Sans intitulé';
            if (S.estLigneParcours(x)) x.titre = S.intituleAvecNumeroParcours(x.titre, num.get(String(a.lienParcours).trim()));
            return { ...x, ...S.statutLigneJournal(x, jour), app: S.statutCoteApprenant(x, jour) };
        });
        const eleves = lu.eleves
            .map((e) => ({ ...e, nomv: txt(e.nomPrenom) || (txt(e.nom) + ' ' + txt(e.prenom)).trim() }))
            .filter((e) => e.nomv);
        // XEdu peut retenir plusieurs périodes à la fois, le téléphone une seule : la première du filtre.
        return { lu, classes: lu.classes, eleves, lignes, periodes: lu.periodes.slice(0, 1), jour };
    }
    // Ce que l'apprenant a encore à rendre : son état seul, même si une autre partie du travail attend le formateur.
    const aRendre = (l) => S.filtreRapide(l.app.statut, 'apprenants'),
        aMoi = (l) => S.filtreRapide(l.statut, 'formateur');

    // Le texte porte-t-il la date du jour ? « 27/12 », « 27/12/2026 », pas « 27/12/2025 ».
    const duJour = (texte, jour) => {
        const [a, m, j] = jour.slice(0, 10).split('-');
        return new RegExp(`(^|\\D)${j}/${m}(?!/(?!${a}|${a.slice(2)}(?!\\d))|\\d)`).test(txt(texte));
    };
    const envoyeeLe = (r, jour) => r.champ === HORS && r.etat !== 'refus' && new Date(r.le).toLocaleDateString('sv') === jour.slice(0, 10);

    /** Pour « Correction » : les activités hors parcours du fichier, par classe, et où en est le tour du jour.
     *  remarques : la file de remarquesClasse.js pour ce fichier, { liste, recents(idClasse), ecrire }. */
    function publier(base, remarques) {
        const classeDe = new Map(base.eleves.map((e) => [String(e.id), String(e.idClasse)])),
            noms = new Map(base.classes.map((c) => [String(c.idClasse), txt(c.classe)])),
            ici = new Set(remarques.liste.filter((r) => envoyeeLe(r, base.jour)).map((r) => r.idEleve + '|' + r.idActivite)),
            m = new Map();
        for (const l of base.lignes) {
            const e = String(l.idEleve),
                c = classeDe.get(e),
                a = String(l.idActivite);
            if (!noms.has(c) || Number(l.masque) || S.estLigneParcours(l) || !P.retenue(l.periode, base.periodes)) continue;
            const x = m.get(c + '|' + a) || { cl: c, act: a, titre: l.titre, classe: noms.get(c), eleves: new Set(), faits: new Set(), finie: true, le: '' };
            m.set(c + '|' + a, x);
            x.eleves.add(e);
            if (duJour(l[HORS], base.jour) || ici.has(e + '|' + a)) x.faits.add(e);
            if (aRendre(l) || aMoi(l) || Number(l.listeActivites_nonSuivi)) x.finie = false;
            if (String(l.dateDiffusion || '') > x.le) x.le = String(l.dateDiffusion);
        }
        // La dernière utilisée de chaque classe d'abord, puis celles en cours ou « non suivies », les plus récentes devant.
        const rang = (x) => {
            const i = remarques.recents(x.cl).indexOf(x.act);
            return i >= 0 ? i : x.finie ? 200 : 100;
        };
        const activites = [...m.values()]
            .sort((a, b) => rang(a) - rang(b) || b.le.localeCompare(a.le) || a.titre.localeCompare(b.titre, 'fr') || a.classe.localeCompare(b.classe, 'fr'))
            .map((x) => ({ cl: x.cl, act: x.act, titre: x.titre, classe: x.classe, n: x.eleves.size, faits: x.faits.size, finie: rang(x) === 200 }));
        try {
            localStorage.setItem(CLE_HORS, JSON.stringify({ idDocument: base.lu.idDocument, jour: base.jour.slice(0, 10), ecrire: remarques.ecrire, activites }));
        } catch {}
    }

    /** Refaire la liste d'après la lecture gardée, si c'est celle de ce fichier. */
    async function relever(idDocument) {
        const lu = await lireGarde('lecture');
        if (!lu || lu.idDocument !== idDocument) return false;
        const file = ((await lireGarde('remarques')) || {})[idDocument] || {};
        publier(construire(lu), {
            liste: (file.liste || []).filter((r) => !r.aRetirer),
            recents: (cl) => (file.recents || {})[cl] || [],
            ecrire: !!lu.cleRemarques,
        });
        return true;
    }

    /** Les adresses d'un apprenant du site dans le fichier lu ici : même nom et, entre homonymes, même classe. Un doute ne
     *  donne rien : un code n'est pas à envoyer à un autre. null : pas de fichier lu (ou pas celui de cette salle). */
    async function adressesDe(nom, classe, idDocument, jeton) {
        const lu = await lireGarde('lecture');
        if (!lu || (idDocument && lu.idDocument !== idDocument)) return null;
        const pareil = (a, b) => txt(a).replace(/\s+/g, ' ').localeCompare(txt(b).replace(/\s+/g, ' '), 'fr', { sensitivity: 'base' }) === 0,
            titres = new Map(lu.classes.map((c) => [String(c.idClasse), c.classe]));
        // Par le jeton d'abord (01/01/2027) : le site peut n'avoir qu'un pseudo. Une lecture gardée d'avant n'a pas le jeton.
        const siens = jeton ? lu.eleves.filter((e) => txt(e.token) === txt(jeton)) : [];
        if (siens.length) return C.adressesValides(siens[siens.length - 1].lienContact1);
        let l = lu.eleves.filter((e) => pareil(e.nomPrenom || `${e.nom} ${e.prenom}`, nom));
        if (l.length > 1) l = l.filter((e) => pareil(titres.get(String(e.idClasse)), classe));
        return l.length === 1 ? C.adressesValides(l[0].lienContact1) : [];
    }

    return { adressesDe, CLE_HORS, HORS, lireGarde, poserGarde, toutEffacer, sansArchives, construire, aRendre, aMoi, duJour, envoyeeLe, publier, relever };
})();
