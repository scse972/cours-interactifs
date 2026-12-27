// ============================================================================
// barreAppli.js — la navigation de l'appli XEdu du téléphone, la même partout (27/12/2026, demande de l'utilisateur)
// ============================================================================
// Une seule règle sur les quatre pages (appli, mesApprenants, suiviAtelier, copiesPapier), et rien d'autre pour naviguer :
//   - EN HAUT, « ‹ » remonte d'un écran, comme le bouton Retour du téléphone ; au premier écran d'une page, il mène à
//     l'accueil. À côté, où l'on est ; à droite, l'action propre à la page (« Mon fichier », « Quitter »).
//   - EN BAS, les onglets : Accueil, Apprenants, Correction, Copies — seulement ceux que ce téléphone peut ouvrir.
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
            ['apprenants', 'Apprenants', 'mesApprenants.html' + (duFichier ? '?salle=' + encodeURIComponent(lu.idDocument) : '')],
            (correction || libre) && ['correction', 'Correction', lien('suiviAtelier.html', correction)],
            (copies || (libre && !personnel && (sansSalle || page === 'copies'))) && ['copies', 'Copies', lien('copiesPapier.html', copies)],
        ].filter(Boolean);
    }

    function dessiner() {
        const nav = document.getElementById('ba-bas');
        // Dans XPro et XEdu de bureau, la page s'ouvre seule dans sa fenêtre : pas d'appli autour.
        if (!nav || window.IS_ELECTRON) return;
        nav.innerHTML = onglets().map(([cle, texte, href]) =>
            `<a href="${echapper(href)}"${cle === page ? ' aria-current="page"' : ''}><span>${svg(DESSINS[cle])}</span>${texte}</a>`).join('');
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
    }
    init();   // le script est en fin de <body>

    return { retour, dessiner, sessionSansSalle };
})();

window.BarreAppli = BarreAppli;
