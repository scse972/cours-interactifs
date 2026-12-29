// ============================================================================
// appliXedu.js — L'accueil de l'appli XEdu du téléphone (src/html/appli.html, 08/12/2026)
// ============================================================================
// Les salles des fichiers XEdu que ce téléphone suit (sessionAgent.js), groupées par serveur, et dans chacune les
// gestes que son formateur a permis à ce téléphone :
//   - « Correction » (atelier ou question) : suiviAtelier.html, une seule entrée depuis le 27/12/2026 — le même QR à
//     l'écran et sur une feuille ; un téléphone qui n'a que « question » y trouve la caméra, et sa note part en
//     proposition, validée dans XEdu ;
//   - « Copies papier » (copies) : copiesPapier.html, les photos relevées par le fichier.
// « Mes apprenants » (mesApprenants.html, 27/12/2026) ne dépend d'aucun geste : c'est le fichier du formateur, lu dans ce
// téléphone. Il paraît dans la salle de ce fichier quand le téléphone la suit, sinon sous « Mon fichier ».
// « Mon fichier », en tête, dit lequel est lu et de quand il date, et mène à la fenêtre qui le relit ou en change
// (mesApprenants.html#fichier) : « Apprenants » et « Correction » s'en servent tous les deux.
// Il ne paraît, comme l'onglet « Apprenants », que sur un téléphone qui a ouvert un fichier (29/12/2026, demande de
// l'utilisateur) : un évaluateur accompagnateur n'en a pas. Sinon, un lien discret en bas de l'accueil l'ouvre ; aucun
// réglage à retenir, « Retirer ce fichier du téléphone » (mesApprenants.js) remet l'accueil comme avant.
// Le QR d'une salle mène ici avec #appairer=CODE : le téléphone est relié aussitôt.
// ============================================================================

const AppliXedu = (function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const echapper = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function message(texte, sorte = 'info') {
        const m = $('ax-message');
        m.textContent = texte || '';
        m.className = 'ax-message ' + sorte;
        m.hidden = !texte;
    }

    const GESTES = [
        { noms: ['atelier', 'question'], titre: '✍️ Correction', aide: 'Scanner une question, à l\'écran ou sur une feuille', page: 'suiviAtelier.html' },
        { noms: ['copies'], titre: '📄 Copies papier', aide: 'Photographier des copies, corrigées ensuite dans XEdu', page: 'copiesPapier.html' },
    ];

    /** Le fichier lu par « Mes apprenants » : { nom, idDocument, enregistre, luLe }, ou null. */
    function suivi() { try { return JSON.parse(localStorage.getItem('xedu_suivi_v1')); } catch (_) { return null; } }
    const pageSuivi = (salle) => 'mesApprenants.html' + (salle ? '?salle=' + encodeURIComponent(salle) : '');
    const boutonSuivi = (salle) => `<a class="ax-geste" href="${pageSuivi(salle)}">👥 Mes apprenants<small>Reste à faire, bilans, messages</small></a>`;
    /** salle : celle de ce fichier si le téléphone la suit ; « Mes apprenants » est alors dans sa carte. */
    function carteFichier(s, salle) {
        const jour = (d) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
        return `<div class="ax-carte"><h2>Mon fichier</h2>
            <p class="ax-meta"><strong class="ax-nom">${echapper(s.nom)}</strong>${s.enregistre ? 'Enregistré le ' + jour(s.enregistre) + '. ' : ''}Lu ici le ${jour(s.luLe)}.</p>
            <a class="ax-fichier" href="${pageSuivi(salle)}#fichier">Relire ou changer de fichier</a>
            ${!salle ? boutonSuivi() : ''}</div>`;
    }
    function poserFichier(s, salle) {
        $('ax-suivi').innerHTML = s ? carteFichier(s, salle) : '';
        $('ax-consulter').hidden = !!s;
        $('ax-sous').textContent = (s ? 'Suivre vos apprenants, corriger en salle' : 'Corriger en salle') + (personnel ? '.' : ', photographier des copies.');
    }

    function hote(api) { try { return new URL(api).host + new URL(api).pathname.replace(/api\/?$/, ''); } catch (_) { return api; } }

    // Le site d'un formateur en mode Personnel (SessionAgent.sitePersonnel) : pas de salle à rejoindre, la correction en
    // salle s'ouvre directement, par son mot de passe.
    let personnel = false;
    function afficherPersonnel() {
        const lu = suivi();
        poserFichier(lu);
        $('ax-salles').innerHTML = `<div class="ax-carte"><h2>En classe</h2>
            <a class="ax-geste" href="suiviAtelier.html">${GESTES[0].titre}<small>${GESTES[0].aide}, avec votre mot de passe</small></a></div>`;
        $('ax-rejoindre').hidden = true;
    }

    function afficher() {
        if (window.BarreAppli) BarreAppli.dessiner();   // les onglets suivent les salles
        if (personnel) return afficherPersonnel();
        const zone = $('ax-salles');
        const toutes = SessionAgent.salles();
        const lu = suivi();
        const saSalle = lu && lu.idDocument ? toutes.find((x) => x.salle.idSalle === lu.idDocument) : null;
        poserFichier(lu, saSalle && saSalle.salle.idSalle);
        // « Rejoindre une salle » : dépliée sans salle, repliée (« Rejoindre une autre salle ») dès qu'il y en a une.
        $('ax-rejoindre').hidden = false;
        $('ax-rejoindre').open = !toutes.length;
        $('ax-rejoindre-titre').textContent = toutes.length ? '＋ Rejoindre une autre salle' : 'Rejoindre une salle';
        if (!toutes.length) {
            zone.innerHTML = '<div class="ax-carte"><h2>Aucune salle</h2><p class="ax-meta">Ce téléphone ne suit encore aucun fichier XEdu.</p></div>';
            return;
        }
        const parServeur = new Map();
        toutes.forEach((x) => { if (!parServeur.has(x.api)) parServeur.set(x.api, []); parServeur.get(x.api).push(x) });
        let html = '';
        parServeur.forEach((liste, api) => {
            html += `<div class="ax-serveur">${echapper(hote(api))} — ${echapper(liste[0].agent.nom)}</div>`;
            liste.forEach(({ salle }) => {
                const gestes = GESTES.filter((g) => g.noms.some((n) => (salle.gestes || []).includes(n)))
                html += `<div class="ax-carte"><h2>${echapper(salle.nom)}</h2>
                    <p class="ax-meta">Formateur : ${echapper(salle.formateur || '?')} · ${(salle.slugs || []).length} parcours · ${salle.ecritureDirecte ? 'vos corrections sont écrites directement' : 'vos questions scannées sont validées dans XEdu'}</p>
                    ${saSalle && saSalle.api === api && saSalle.salle === salle ? boutonSuivi(salle.idSalle) : ''}
                    ${gestes.map((g) => `<button class="ax-geste" type="button" data-page="${g.page}" data-api="${echapper(api)}" data-salle="${echapper(salle.idSalle)}">${g.titre}<small>${g.aide}</small></button>`).join('')
                    || '<p class="ax-meta">Aucun geste permis : voir le formateur.</p>'}
                    <button class="ax-quitter" type="button" data-quitter="${echapper(salle.idSalle)}" data-api="${echapper(api)}" data-nom="${echapper(salle.nom)}">Quitter cette salle</button>
                </div>`;
            });
        });
        zone.innerHTML = html;
        zone.querySelectorAll('[data-quitter]').forEach((b) => b.addEventListener('click', () => quitter(b)));
        zone.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => {
            window.location.href = SessionAgent.adressePage(b.dataset.page, b.dataset.api, b.dataset.salle);
        }));
    }

    /** Les copies de cette salle photographiées ici et pas encore parties (la file de copiesPapier.js, lue sans la créer). */
    function copiesEnAttente(api, idSalle) {
        return new Promise((fin) => {
            let r;
            try { r = indexedDB.open('xedu-copies-papier', 1); } catch (_) { return fin(0); }
            r.onupgradeneeded = () => r.transaction.abort();   // aucune file sur ce téléphone
            r.onerror = (e) => { e.preventDefault(); fin(0); };
            r.onsuccess = () => {
                const db = r.result, q = db.transaction('file', 'readonly').objectStore('file').getAll();
                q.onerror = () => { db.close(); fin(0); };
                // Une copie en cours (« brouillon ») n'a pas encore sa salle : elle compte aussi.
                q.onsuccess = () => { db.close(); fin(q.result.filter((e) => e.etat === 'brouillon' ? (e.pages || []).length
                    : e.etat !== 'envoyee' && e.salle && e.salle.api === api && e.salle.idSalle === idSalle).length); };
            };
        });
    }

    async function quitter(bouton) {
        const { api, nom, quitter: idSalle } = bouton.dataset;
        // config.js remplace confirm() par une boîte de la page, qui répond par une promesse.
        const n = await copiesEnAttente(api, idSalle);
        if (!await window.confirm(`Quitter la salle « ${nom} » ?\n\n`
            + (n ? `⚠ ${n > 1 ? n + ' copies photographiées ne sont pas encore parties : elles ne pourront' : '1 copie photographiée n\'est pas encore partie : elle ne pourra'} plus l'être.\n\n` : '')
            + 'Rien n\'est effacé dans XEdu. Pour revenir, il faudra scanner un nouveau QR.')) return;
        bouton.disabled = true;
        try {
            await SessionAgent.quitter(api, idSalle);
            message(`Ce téléphone a quitté la salle « ${nom} ».`, 'ok');
        } catch (e) {
            message(e.injoignable ? 'Pas de réseau : la salle n\'a pas été quittée. Réessayez une fois connecté.' : 'La salle n\'a pas été quittée : ' + e.message + '.', 'erreur');
        }
        afficher();
        window.scrollTo(0, 0);
    }

    async function rejoindre(code) {
        const c = String(code || '').replace(/[\s-]/g, '').toUpperCase();
        if (!c) return;
        message('Connexion à la salle…');
        try {
            const a = await SessionAgent.appairer(c);
            message(`Ce téléphone est relié${a.salles.length ? ' : ' + a.salles.map((s) => s.nom).join(', ') : ''}.`, 'ok');
        } catch (e) {
            message(e.message || 'code refusé', 'erreur');
        }
        afficher();
    }

    // L'installation (Chrome, Edge, Android) : la carte ne paraît que si le navigateur PROPOSE l'installation
    // (beforeinstallprompt, qu'il ne lance pas quand l'appli est déjà installée) ; sur iPhone, qui ne le dit jamais,
    // le geste « Sur l'écran d'accueil ». Dans l'appli installée, rien.
    function installation() {
        const autonome = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
        if (autonome || navigator.standalone) return;
        if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
            $('ax-installer').hidden = false;
            $('ax-installer-aide').textContent = 'Sur iPhone : bouton Partager, puis « Sur l\'écran d\'accueil ».';
        }
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            $('ax-installer').hidden = false;
            const bouton = $('ax-installer-bouton');
            bouton.hidden = false;
            bouton.onclick = async () => { e.prompt(); await e.userChoice.catch(() => null); $('ax-installer').hidden = true; };
        });
    }

    async function init() {
        $('ax-form-code').addEventListener('submit', (e) => { e.preventDefault(); rejoindre($('ax-code').value); $('ax-code').value = ''; });
        installation();
        // Savoir de quel site il s'agit passe par le réseau. Un téléphone qui a une salle montre l'accueil sans l'attendre : le
        // formulaire « Rejoindre une salle » paraissait un instant à sa place.
        if (SessionAgent.salles().length) afficher();
        personnel = await SessionAgent.sitePersonnel();
        afficher();
        if (personnel) return;
        const m = /[#&]appairer=([^&]+)/.exec(window.location.hash || '');
        if (m) {
            history.replaceState(null, '', window.location.pathname + window.location.search);
            await rejoindre(decodeURIComponent(m[1]));
        }
        const erreurs = await SessionAgent.rafraichirTout();
        afficher();
        if (erreurs.length) message('Hors ligne ou serveur injoignable : la liste peut ne pas être à jour.', 'info');
    }

    return { init };
})();

window.AppliXedu = AppliXedu;
