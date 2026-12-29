// ============================================================================
// barreAppli.js — la navigation de l'appli XEdu du téléphone, la même partout (27/12/2026, demande de l'utilisateur)
// ============================================================================
// Une seule règle sur les quatre pages (appli, mesApprenants, suiviAtelier, copiesPapier), et rien d'autre pour naviguer :
//   - EN HAUT, « ‹ » remonte d'un écran, comme le bouton Retour du téléphone ; au premier écran d'une page, il mène à
//     l'accueil. À côté, où l'on est ; à droite, l'action propre à la page (« Mon fichier », « Quitter »).
//   - EN BAS, les onglets : Accueil, Apprenants, Correction, Copies — seulement ceux que ce téléphone peut ouvrir
//     (« Apprenants » : quand un fichier y a été ouvert, ou le temps d'en choisir un).
// Pas de bouton « ← Revenir » ni de lien vers une autre page dans le corps d'un écran.
// La page écrit <header class="ba-haut"> et <nav class="ba-bas" id="ba-bas" data-page="…"> ; l'habillage est barreAppli.css.
// ============================================================================
const BarreAppli = (function () {
    'use strict';

    const CLE_SALLE = 'xedu_salle_en_cours';
    const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    const DESSINS = {
        retour: 'M15 5l-7 7 7 7',
        accueil: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
        apprenants: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.1.8 3.5 2.7 3.5 5.5',
        correction: 'M4 20l1-4.5L16 4.5l3.5 3.5-11 11zM13.5 7l3.5 3.5',
        copies: 'M4 8h3.5l1.5-3h6l1.5 3H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.400z',
    };
    const echapper = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const lire = (cle) => { try { return JSON.parse(localStorage.getItem(cle)); } catch (_) { return null; } };

    let page = '', personnel = false, sansSalle = false;

    /** La salle où l'on travaille : celle de l'adresse, sinon la dernière ouverte. Elle décide où mènent les onglets. */
    function salleEnCours() {
        const p = new URLSearchParams(window.location.search), id = p.get('salle'), garde = lire(CLE_SALLE);
        const x = SessionAgent.salles().find((s) => (id ? s.salle.idSalle === id && (!p.get('serveur') || s.api === p.get('serveur'))
            : garde && s.salle.idSalle === garde.idSalle && s.api === garde.api));
        if (x && id) try { localStorage.setItem(CLE_SALLE, JSON.stringify({ api: x.api, idSalle: x.salle.idSalle })); } catch (_) { /* stockage refusé */ }
        return x || null;
    }

    function onglets() {
        const toutes = SessionAgent.salles(), ici = salleEnCours(), lu = lire('xedu_suivi_v1');
        const pour = (...gestes) => [ici, ...toutes].find((x) => x && gestes.some((g) => (x.salle.gestes || []).includes(g)));
        const lien = (fichier, x) => (x ? SessionAgent.adressePage(fichier, x.api, x.salle.idSalle) : fichier);
        const correction = pour('atelier', 'question'), copies = pour('copies');
        // Sans salle : le site d'un formateur en mode Personnel, ou une session GitHub sur un serveur XEdu (`sansSalle`).
        const libre = !toutes.length && (personnel || sansSalle || page === 'correction' || page === 'copies');
        const duFichier = lu && lu.idDocument && toutes.some((x) => x.salle.idSalle === lu.idDocument);
        return [
            ['accueil', 'Accueil', 'appli.html'],
            (lu || page === 'apprenants') && ['apprenants', 'Apprenants', 'mesApprenants.html' + (duFichier ? '?salle=' + encodeURIComponent(lu.idDocument) : '')],
            (correction || libre) && ['correction', 'Correction', lien('suiviAtelier.html', correction)],
            (copies || (libre && !personnel && (sansSalle || page === 'copies'))) && ['copies', 'Copies', lien('copiesPapier.html', copies)],
        ].filter(Boolean);
    }

    // ── Ce qui attend dans « Correction » : le nombre sur son onglet, celui des pastilles de sa liste (etatCopies.js).
    // Il est gardé dans ce téléphone (des nombres par parcours, aucun nom) : montré tout de suite, puis recompté à
    // l'ouverture d'une page et au retour dans l'appli, au plus toutes les 3 minutes. « Correction » le tient à jour quand
    // elle lit ses listes et après chaque note. Sans salle (mode Personnel, GitHub) : pas de nombre.
    const CLE_ATTENTE = 'xedu_a_corriger_v1', DELAI_MS = 3 * 60 * 1000;
    let compteEnCours = false;

    const salleCorrection = () => [salleEnCours(), ...SessionAgent.salles()]
        .find((x) => x && ['atelier', 'question'].some((g) => (x.salle.gestes || []).includes(g))) || null;
    function attente(x) {
        const a = x && lire(CLE_ATTENTE);
        return a && a.api === x.api && a.salle === x.salle.idSalle ? a : null;
    }

    /** lus : { slug: ce que rend EtatCopies.duParcours } ; `complet` : tous les parcours de la salle, sinon ceux-là seulement. */
    function noterAttente(lus, complet = false) {
        const x = salleCorrection(), avant = attente(x);
        if (!x || (!complet && !avant)) return;   // un total partiel tromperait
        if (Object.values(lus).some((l) => !l || l.horsLigne)) return;
        const parcours = complet ? {} : avant.parcours;
        for (const [slug, l] of Object.entries(lus)) {
            const chapitres = l.eleves.flatMap((e) => e.chapitres);
            parcours[slug] = [chapitres.reduce((n, c) => n + (c.aFaire ?? c.demandes), 0), chapitres.filter((c) => c.aFaire === null).length];
        }
        try { localStorage.setItem(CLE_ATTENTE, JSON.stringify({ api: x.api, salle: x.salle.idSalle, le: complet ? Date.now() : avant.le, parcours })); } catch (_) { /* stockage refusé */ }
        dessiner();
    }

    /** De quoi compter sur une page qui ne lit pas les copies : la même règle, chargée à la demande ; faux si impossible ici. */
    async function outils(x) {
        const agent = window.XEDU_AGENT;
        if (window.storage && !(agent && agent.api === x.api && agent.salle === x.salle.idSalle)) return false;   // la page travaille pour une autre salle
        const charger = (fichier) => new Promise((ok, non) => {
            const s = document.createElement('script');
            s.src = `${window.BASE || ''}/${fichier}`;
            s.onload = ok;
            s.onerror = () => non(new Error(fichier));
            document.head.append(s);
        });
        if (!window.storage) {
            await charger('storage/provider.xedu.js');
            const celui = SessionAgent.activer(x.api, x.salle.idSalle), magasin = (m) => Object.assign(new window.XeduProvider({ magasin: m }), { _agent: () => celui });
            window.XEDU_AGENT = agent;
            const app = magasin('app'), publies = window._parcoursProvider = magasin('parcours');
            window.storage = { _provider: app, init: async () => {}, get: (cle) => app.get(cle) };
            let cours = null;
            window.staticJson = { get: () => (cours = cours || publies.get('cours.json')) };
        }
        if (!window.VersionsChapitres) await charger('src/js/core/versionsChapitres.js');
        if (!window.ResteACorriger) await charger('src/js/atelier/resteACorriger.js');
        if (!window.EtatCopies) await charger('src/js/atelier/etatCopies.js');
        return true;
    }

    async function compter() {
        const x = salleCorrection(), a = attente(x);
        if (!x || compteEnCours || document.hidden || (a && Math.abs(Date.now() - a.le) < DELAI_MS)) return;
        compteEnCours = true;
        try {
            if (!await outils(x)) return;
            const cours = await window.staticJson.get('/parcours/cours.json');
            if (!cours) return;
            const file = (cours.parcours || []).filter((p) => !p.archive).map((p) => p.slug), lus = {};
            await Promise.all(Array.from({ length: 4 }, async () => {
                for (let slug; (slug = file.shift());) if (!(lus[slug] = await window.EtatCopies.duParcours(slug, { siRapide: true }))) file.length = 0;
            }));
            noterAttente(lus, true);
        } catch (e) { console.info('[à corriger] compte non fait :', e && e.message); }   // pas de réseau : le dernier nombre reste
        finally { compteEnCours = false; }
    }

    function dessiner() {
        const nav = document.getElementById('ba-bas');
        // Dans XPro et XEdu de bureau, la page s'ouvre seule dans sa fenêtre : pas d'appli autour.
        if (!nav || window.IS_ELECTRON) return;
        const nombres = Object.values((attente(salleCorrection()) || {}).parcours || {});
        const n = nombres.reduce((t, p) => t + p[0], 0), pastille = n > 99 ? '99+' : n || (nombres.some((p) => p[1]) ? '?' : '');
        nav.innerHTML = onglets().map(([cle, texte, href]) => {
            const nb = cle === 'correction' && pastille;
            return `<a href="${echapper(href)}"${cle === page ? ' aria-current="page"' : ''}${nb ? ` aria-label="${texte}, ${nb === '?' ? 'des copies' : nb} à corriger"` : ''}>`
                + `<span>${svg(DESSINS[cle])}${nb ? `<b class="ba-nb">${nb}</b>` : ''}</span>${texte}</a>`;
        }).join('');
        nav.hidden = false;
        document.body.classList.add('ba-onglets');
    }

    // ── « ‹ » et le bouton Retour du téléphone : le même geste.
    let remonter = null, entree = false;

    /**
     * Ce que fait « ‹ » sur l'écran affiché ; null : le premier écran de la page, d'où l'on va à l'accueil.
     * parHistorique : false quand la page tient elle-même son historique, ou quand l'écran d'avant est une autre adresse.
     */
    function retour(fn, { parHistorique = true } = {}) {
        remonter = fn ? { fn, parHistorique } : null;
        if (fn && parHistorique && !entree) { history.pushState(null, ''); entree = true; }
        const b = document.getElementById('ba-retour');
        if (!b) return;
        b.hidden = !fn && !!window.IS_ELECTRON;
        b.setAttribute('aria-label', fn ? 'Retour' : 'Retour à l’accueil');
    }
    function toucher() {
        if (!remonter) window.location.href = 'appli.html';
        else if (remonter.parHistorique && entree) history.back();
        else remonter.fn();
    }
    window.addEventListener('popstate', () => {
        if (!entree) return;
        entree = false;
        const r = remonter;
        if (!r || !r.parHistorique) return history.back();   // déjà revenu au premier écran par un bouton : on quitte la page
        r.fn();
    });

    /** Un formateur entré sans salle, par GitHub, sur un serveur XEdu : ses deux pages sont ouvertes. */
    function sessionSansSalle() { sansSalle = true; dessiner(); }

    function init() {
        const nav = document.getElementById('ba-bas'), b = document.getElementById('ba-retour'), v = document.getElementById('ba-version');
        page = (nav && nav.dataset.page) || '';
        // Une activité hors parcours, ouverte depuis « Correction » (mesApprenants.js) : on y est toujours. Son titre est posé
        // tout de suite, avant la lecture du fichier gardé.
        const h = new URLSearchParams(window.location.hash.slice(1));
        if (page === 'apprenants' && h.get('act')) {
            const x = ((lire('xedu_hors_parcours_v1') || {}).activites || []).find((a) => a.act === h.get('act') && a.cl === h.get('cl'));
            page = 'correction';
            document.body.classList.add('hp');
            if (x) { document.getElementById('ou').textContent = x.titre; document.getElementById('src').textContent = x.classe; }
        }
        if (b) { b.innerHTML = svg(DESSINS.retour); b.addEventListener('click', toucher); if (!remonter) retour(null); }
        if (v && window.XEDU_VERSION) v.textContent = 'version ' + window.XEDU_VERSION;
        dessiner();
        if (!window.IS_ELECTRON) SessionAgent.sitePersonnel().then((oui) => { if (oui) { personnel = true; dessiner(); } });
        // Après la page : elle d'abord. « Correction » compte elle-même en lisant ses listes.
        if (!window.IS_ELECTRON) {
            if (!window.SuiviAtelier) setTimeout(compter, 500);
            document.addEventListener('visibilitychange', compter);
        }
    }
    init();   // le script est en fin de <body>

    return { retour, dessiner, sessionSansSalle, noterAttente };
})();

window.BarreAppli = BarreAppli;
