/**
 * teacherConsignePrint.js — La feuille de consignes imprimable du mode Consigne
 * ============================================================================
 *
 * INTENTION
 * ---------
 * En mode Consigne, l'apprenant répond sur papier. Il lui faut donc une feuille : les
 * énoncés, la place pour écrire, et surtout un QRCode par question — celui que le
 * formateur scanne depuis « ✍️ Correction en salle » pour noter la question sans avoir à
 * retrouver la classe, l'apprenant et le chapitre dans son tableau de bord.
 *
 * La feuille est donc NOMINATIVE : le QRCode porte l'empreinte de l'apprenant, il ne peut
 * pas servir pour un autre. Un jeu de pages par apprenant, une page de garde par jeu.
 *
 * LE NOM À CÔTÉ DE CHAQUE QRCODE
 * ------------------------------
 * Le nom est rappelé en vertical à gauche de CHAQUE QRCode, et pas seulement sur la page de
 * garde. La hauteur du QRCode offre la place, et ce rappel sert trois fois :
 *
 *   1. au récolement : le formateur qui ramasse ou reprend une feuille voit à qui elle est
 *      sans avoir à remonter à la première page ni à déchiffrer une écriture manuscrite ;
 *   2. à la dissuasion : deux apprenants ne peuvent plus échanger discrètement leurs
 *      feuilles, le nom est répété à chaque question ;
 *   3. au message : la feuille se lit d'un coup d'œil comme personnelle, ce que le seul
 *      QRCode — illisible à l'œil — ne dit pas.
 *
 * Écrit en vertical descendant (writing-mode: vertical-lr), la convention des dos de
 * livres en français, et non en travers de la page où il volerait de la place à l'énoncé.
 *
 * LA NUMÉROTATION DES PAGES, PAR APPRENANT
 * ---------------------------------------
 * Chaque page commence par une ligne « Nom · page 2 / 16 », comptée pour CET apprenant : une
 * feuille détachée de la liasse reste identifiable, et il se voit qu'une feuille manque.
 *
 * Les compteurs du navigateur ne le permettent pas, constaté en imprimant en PDF :
 *   - ils exigent les boîtes de marge de @page, que Firefox n'implémente pas ;
 *   - counter(page)/counter(pages) comptent les pages du DOCUMENT : sur une impression de
 *     classe, « page 7 sur 36 » et non « page 1 sur 3 » ; `counter-reset: page` est ignoré.
 * Autrefois, chaque question portait donc son rang et le total (« 2 sur 21 ») — lu comme une
 * pagination, et faux comme tel dès qu'une page porte deux questions (07/12/2026) : retiré.
 *
 * La pagination est donc FAITE ICI (_paginer), d'après la hauteur de chaque bloc, mesurée à la
 * largeur du papier : on décide où tombe chaque saut de page et on le FORCE, au lieu de le
 * laisser au navigateur. Chaque page étant remplie au plus jusqu'à la hauteur utile moins une
 * marge de sûreté, le navigateur n'a jamais à couper de lui-même : le compte est juste. Seule
 * exception, une question plus haute qu'une page même images réduites (jamais vue) : le
 * navigateur la coupe, et sa ligne dit « pages 3-4 / 16 », le compte de ses pages étant estimé.
 *
 * CE QUI EST ÉCRIT EN BASE, ET POURQUOI
 * -------------------------------------
 * Le QRCode lui-même n'écrit rien : sa charge est autoporteuse (voir qrCharge.js).
 * Imprimer, en revanche, CRÉE la ligne de suivi de l'apprenant si elle n'existe pas.
 *
 * C'est délibéré et c'est le seul moyen d'y arriver. Un apprenant qui travaille sur papier
 * n'ouvre jamais le chapitre dans l'application : il n'a donc aucune entrée
 * `progress.chapters[chapitre]`. Or la liste des rendus saute les couples sans entrée
 * (teacherSubmissions.js), le modal de correction refuse de s'ouvrir sans elle, et la vue
 * XSpro n'affiche même pas d'onglet. Sans cet amorçage, la copie papier resterait
 * incorrigeable même avec la posture de correction du mode consigne.
 *
 * Imprimer la feuille EST le geste de distribuer le travail : c'est le bon moment pour
 * ouvrir le suivi, et c'est un geste explicite du formateur, pas un effet de bord.
 * L'entrée est créée par `ProgressManager.initChapter()`, la même fonction qu'au premier
 * démarrage d'un apprenant — donc avec `frozenAt` ET `frozenChapterMode` posés ensemble
 * (les séparer éteindrait tous les drapeaux de mode, cf. getExamContext.js).
 *
 * LES QRCODES SONT OPTIONNELS
 * ---------------------------
 * La case « Imprimer les QRCodes » est cochée par défaut, et peut être décochée : tout le
 * mode Consigne garde son intérêt pour qui veut seulement des feuilles d'énoncés
 * nominatives et corriger ensuite par les voies habituelles (le modal de correction, ou
 * XSpro). Décochée, le bloc du QRCode disparaît — et le nom qui lui est accolé avec lui,
 * puisqu'il n'a de sens qu'à côté de lui. La page de garde reste nominative dans les deux
 * cas, et l'amorçage du suivi a lieu dans les deux cas aussi : sans lui, la copie ne
 * s'afficherait nulle part, avec ou sans QRCode.
 *
 * L'EMPREINTE DES QRCODES, MÊME SANS HTTPS
 * ----------------------------------------
 * L'empreinte du QRCode est un SHA-256 (AtelierCodes.condensat → sha256Hex de storage.js).
 * Il passait autrefois par `crypto.subtle` seul, que le navigateur ne fournit qu'en HTTPS
 * ou sur localhost : sur une adresse de salle en http://192.168…, la case était verrouillée.
 * Le SHA-256 en JavaScript pur de storage.js prend désormais le relais, avec la même
 * empreinte : les QRCodes s'impriment depuis n'importe quelle adresse. La case ne se
 * verrouille plus que si ce calcul n'est pas chargé du tout — un défaut de page, pas de
 * contexte.
 *
 * IMPRESSION PAR IFRAME
 * ---------------------
 * On écrit un document complet dans une iframe cachée, puis on appelle son `print()`.
 * Plutôt qu'une fenêtre séparée : pas de bloqueur de popup à contourner, et le même
 * chemin fonctionne dans le navigateur comme dans la copie embarquée sous Electron.
 * L'aperçu du navigateur sert de relecture, et son « Enregistrer au format PDF » suffit à
 * qui veut garder la feuille.
 */

(function () {
    'use strict';

    /**
     * La page imprimée : A4 et les marges de @page (_document). Le calage des questions
     * (_ajusterAuxPages) mesure d'après les mêmes valeurs :
     *   - sureteMm : ce qu'on garde en réserve sous la hauteur utile (arrondis, rendu d'impression
     *     qui diffère d'un poil de celui de l'écran) ;
     *   - imageMinMm : en dessous de cette hauteur, réduire une image la rendrait inutilisable
     *     (un document réponse où l'on doit tracer) : on laisse plutôt la question sur deux pages ;
     *   - enteteMm : la ligne « Nom · page 2 / 16 » en tête de chaque page (_paginer), marge
     *     comprise ; sa hauteur est fixée par le CSS, donc connue sans mesure.
     */
    const PAGE = { largeurMm: 210, hauteurMm: 297, margeMm: 14, sureteMm: 6, imageMinMm: 70, enteteMm: 9 };

    const TeacherConsignePrint = {

        dashboard: null,
        chapterId: null,

        // ====================================================================
        // ENTRÉE
        // ====================================================================

        /** Ouvre la boîte de choix. Appelé depuis la carte de chapitre (teacherChapters.js). */
        async ouvrir(chapterId, dashboard) {
            this.dashboard = dashboard;
            this.chapterId = chapterId;

            const chapitre = this._chapitre();
            if (!chapitre) {
                alert('Chapitre introuvable.');
                return;
            }

            const apprenants = await dashboard.getStudents();
            this._afficherModale(chapitre, apprenants);
        },

        /**
         * La configuration du chapitre vient de `dashboard.chapters`, qui fusionne déjà
         * cours.json et les réglages de chapter_config : c'est là que vit le mode choisi.
         */
        _chapitre() {
            return (this.dashboard?.chapters || []).find(ch => ch.id == this.chapterId) || null;
        },

        /**
         * L'empreinte est-elle calculable ? sha256Hex (storage.js) marche partout, HTTPS ou
         * non ; crypto.subtle seul ne marche qu'en contexte sûr. On teste la capacité, pas
         * le protocole.
         */
        _empreintePossible() {
            return typeof window.sha256Hex === 'function'
                || Boolean(window.isSecureContext && window.crypto?.subtle);
        },

        // ====================================================================
        // BOÎTE DE CHOIX
        // ====================================================================

        _afficherModale(chapitre, apprenants) {
            this.fermer();

            const classes = [...new Set(apprenants.map(a => a.class).filter(Boolean))].sort();
            const corps = this._corpsChoix(apprenants, classes);

            const html = `
                <div class="modal-overlay" id="consigne-print-modal">
                    <div class="modal-content" style="max-width: 560px;">
                        <div class="modal-header">
                            <h3>🖨️ Imprimer fiches apprenants — ${this._echapper(chapitre.title)}</h3>
                            <button class="close-btn" id="consigne-print-close">&times;</button>
                        </div>
                        <div class="modal-body">${corps}</div>
                    </div>
                </div>`;
            document.body.insertAdjacentHTML('beforeend', html);

            document.getElementById('consigne-print-close').addEventListener('click', () => this.fermer());

            const selClasse = document.getElementById('consigne-print-classe');
            if (!selClasse) return;   // parcours sans apprenant : rien à régler
            const selApprenant = document.getElementById('consigne-print-apprenant');
            const majApprenants = () => {
                const classe = selClasse.value;
                const retenus = classe === 'all' ? apprenants : apprenants.filter(a => a.class === classe);
                selApprenant.innerHTML = `<option value="all">— Tous les apprenants (${retenus.length}) —</option>`
                    + retenus.map(a => `<option value="${this._echapper(a.id)}">${this._echapper(a.name)}</option>`).join('');
            };
            majApprenants();
            selClasse.addEventListener('change', majApprenants);

            document.getElementById('consigne-print-go').addEventListener('click', async () => {
                const classe = selClasse.value;
                const choix = selApprenant.value;
                const retenus = (classe === 'all' ? apprenants : apprenants.filter(a => a.class === classe))
                    .filter(a => choix === 'all' || a.id === choix);
                if (!retenus.length) { alert('Aucun apprenant sélectionné.'); return; }
                const caseQR = document.getElementById('consigne-print-qr');
                this.place = window.PlaceReponse ? PlaceReponse.lire('consigne-print-place') : null;
                await this._imprimer(chapitre, retenus, Boolean(caseQR?.checked));
            });
        },

        _corpsChoix(apprenants, classes) {
            if (!apprenants.length) {
                return `<p>Aucun apprenant dans ce parcours. Ajoutez-en dans « 👥 Utilisateurs »
                        avant d'imprimer : la feuille est nominative, chaque QRCode ne vaut que
                        pour un apprenant.</p>`;
            }
            // Le calcul d'empreinte ne conditionne QUE les QRCodes. S'il manque, on décoche
            // et on verrouille la case au lieu de refuser toute la feuille : les énoncés, eux,
            // s'impriment sans aucun calcul.
            const qrPossible = this._empreintePossible();
            return `
                <div class="form-group">
                    <label for="consigne-print-classe">Classe</label>
                    <select id="consigne-print-classe" style="width:100%; padding:0.4rem;">
                        <option value="all">Toutes</option>
                        ${classes.map(c => `<option value="${this._echapper(c)}">${this._echapper(c)}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group" style="margin-top:0.75rem;">
                    <label for="consigne-print-apprenant">Apprenant</label>
                    <select id="consigne-print-apprenant" style="width:100%; padding:0.4rem;"></select>
                </div>
                <div class="form-group" style="margin-top:1rem;">
                    <label style="display:flex; align-items:flex-start; gap:0.5rem; cursor:${qrPossible ? 'pointer' : 'not-allowed'};">
                        <input type="checkbox" id="consigne-print-qr" style="margin-top:0.25rem;"
                               ${qrPossible ? 'checked' : 'disabled'}>
                        <span>
                            <strong>Imprimer les QRCodes</strong><br>
                            <span style="font-size:0.9em; color:#555;">
                                Un QRCode par question, à scanner depuis « ✍️ Correction en salle » pour
                                noter directement la question. Décochez pour une feuille d'énoncés
                                nue — le nom accolé aux QRCodes disparaît avec eux, et la correction
                                se fait alors par les voies habituelles.
                            </span>
                        </span>
                    </label>
                </div>
                ${qrPossible ? '' : this._noteContexte()}
                ${window.PlaceReponse ? `
                <div class="form-group" style="margin-top:1rem;">
                    <label for="consigne-print-place"><strong>Place pour répondre</strong></label>
                    ${PlaceReponse.selecteurHtml('consigne-print-place')}
                </div>` : ''}
                <p style="margin-top:1rem; font-size:0.9em; color:#555;">
                    Un jeu de pages par apprenant : en-tête nominatif, énoncés, barème et place
                    pour écrire.
                </p>
                <p style="margin-top:0.5rem; font-size:0.9em; background:#f6f1e7; border-left:4px solid #d9c9a3; color:#7a5c1e; padding:0.5rem 0.75rem;">
                    ℹ️ Imprimer ouvre aussi le <strong>suivi de correction</strong> des apprenants
                    concernés qui n'ont pas encore ouvert le chapitre. Sans cela leur copie papier
                    n'apparaîtrait nulle part : ni dans « 📬 Rendus à corriger », ni dans l'application de bureau.
                </p>
                <div style="margin-top:1rem; display:flex; gap:0.75rem; justify-content:flex-end;">
                    <button class="btn btn-primary" id="consigne-print-go">🖨️ Préparer l'impression</button>
                </div>`;
        },

        /**
         * Pourquoi la case QRCode est verrouillée ici — cas d'une page où le calcul
         * d'empreinte n'est pas chargé. La feuille d'énoncés sort quand même.
         */
        _noteContexte() {
            return `
                <p style="margin-top:0.5rem; font-size:0.9em; background:#fff3e0; border-left:4px solid #ffb74d; color:#8a4b00; padding:0.5rem 0.75rem;">
                    ⚠️ <strong>QRCodes indisponibles sur cette page</strong> — la feuille
                    d'énoncés, elle, s'imprime normalement.<br>
                    Le calcul de l'empreinte portée par les QRCodes n'est pas chargé : imprimer
                    quand même produirait des QRCodes que le scan ne rattacherait à personne.
                    Rechargez la page ; si le défaut persiste, signalez-le.
                </p>`;
        },

        fermer() {
            document.getElementById('consigne-print-modal')?.remove();
        },

        // ====================================================================
        // AMORÇAGE DU SUIVI
        // ====================================================================

        /**
         * Crée l'entrée de progression manquante, avec la même fonction qu'au premier
         * démarrage d'un apprenant : on ne fabrique pas une structure à la main, elle
         * dériverait de celle que produit l'application.
         *
         * @returns {boolean} true si une entrée a été créée (donc s'il faut sauvegarder)
         */
        async _amorcerSuivi(apprenant, chapitre) {
            const progress = await this.dashboard.getStudentProgress(apprenant.id);
            if (!progress.chapters) progress.chapters = {};
            if (progress.chapters[this.chapterId]) return false;

            progress.chapters[this.chapterId] = ProgressManager.initChapter(chapitre, apprenant.id);

            const slug = window.currentParcoursSlug;
            const cle = slug
                ? `${slug}:${apprenant.id}:student_${apprenant.id}_progress`
                : `student_${apprenant.id}_progress`;
            await storage.set(cle, progress);
            console.log(`[TeacherConsignePrint] suivi amorcé pour ${apprenant.id} sur le chapitre ${this.chapterId}`);
            return true;
        },

        // ====================================================================
        // CONSTRUCTION DE LA FEUILLE
        // ====================================================================

        /**
         * @param {boolean} avecQR  case « Imprimer les QRCodes ». Décochée, on n'appelle ni le
         *   générateur ni le calcul d'empreinte : la feuille d'énoncés ne dépend de rien, et le
         *   formateur qui corrige par les voies habituelles n'a que faire des QRCodes.
         */
        async _imprimer(chapitre, apprenants, avecQR = true) {
            const bouton = document.getElementById('consigne-print-go');
            if (bouton) { bouton.disabled = true; bouton.textContent = '⏳ Préparation…'; }

            try {
                const slug = window.currentParcoursSlug || (window.Parcours ? Parcours.slug : null);
                if (!slug) { alert('Aucun parcours sélectionné.'); return; }
                if (avecQR && (typeof window.qrcode !== 'function' || !window.QRCharge)) {
                    alert("Le générateur de QRCode n'est pas chargé : impression annulée plutôt qu'une feuille aux QRCodes vides.\n\n"
                        + "Décochez « Imprimer les QRCodes » pour sortir la feuille d'énoncés malgré tout.");
                    return;
                }

                const questions = (chapitre.questions || []).slice().sort((a, b) => (a._order ?? 0) - (b._order ?? 0));
                if (!questions.length) {
                    alert('Ce chapitre ne contient aucune question : rien à imprimer.');
                    return;
                }
                this._images = await this._preparerImages(chapitre, questions);

                // Une empreinte par apprenant, donc une boucle d'await : le calcul est
                // asynchrone, et rien ici ne peut être calculé d'avance. Sans QRCode, on
                // n'entre même pas dans ce calcul.
                let amorces = 0;
                const jeux = [];
                for (const apprenant of apprenants) {
                    let empreinte = null;
                    if (avecQR) {
                        empreinte = await QRCharge.empreinte(slug, apprenant.id);
                        if (!empreinte) {
                            alert(`Empreinte incalculable pour ${apprenant.name} : impression annulée.\n\n`
                                + "Cause probable : le module AtelierCodes ou storage.js n'est pas chargé.\n"
                                + "Décochez « Imprimer les QRCodes » pour sortir la feuille d'énoncés malgré tout.");
                            return;
                        }
                    }
                    // L'amorçage du suivi a lieu dans les DEUX cas : sans QRCode, le formateur
                    // corrigera depuis le modal ou depuis XSpro, qui ont tout autant besoin de
                    // l'entrée de progression pour montrer la copie.
                    if (await this._amorcerSuivi(apprenant, chapitre)) amorces++;
                    jeux.push(this._pageApprenant(chapitre, questions, apprenant, slug, empreinte));
                }

                this._lancerImpression(this._document(chapitre, jeux.join('')));
                this.fermer();

                // Les vues qui listent les copies doivent voir les entrées qu'on vient de créer.
                if (amorces > 0 && this.dashboard?.modules?.submissions?.refresh) {
                    await this.dashboard.modules.submissions.refresh();
                }
            } catch (e) {
                console.error('[TeacherConsignePrint] impression abandonnée :', e);
                alert("Impression abandonnée : " + (e?.message || e));
            } finally {
                if (bouton) { bouton.disabled = false; bouton.textContent = "🖨️ Préparer l'impression"; }
            }
        },

        /** Un jeu de pages pour un apprenant : garde nominative puis les questions. */
        _pageApprenant(chapitre, questions, apprenant, slug, empreinte) {
            const total = questions.reduce((somme, q) => somme + (Number(q.points) || 0), 0);
            const aujourdhui = new Date().toLocaleDateString('fr-FR');

            const garde = `
                <header class="garde">
                    <div class="garde-titre">
                        <h1>${this._echapper(chapitre.title)}</h1>
                        <p class="garde-mode">📋 Consigne — à compléter sur cette feuille</p>
                    </div>
                    <table class="garde-identite">
                        <tr><th>Nom</th><td>${this._echapper(apprenant.name)}</td></tr>
                        <tr><th>Classe</th><td>${this._echapper(apprenant.class || '—')}</td></tr>
                        <tr><th>Date</th><td>${this._echapper(aujourdhui)}</td></tr>
                        <tr><th>Barème</th><td>${questions.length} question(s) — ${total} point(s)</td></tr>
                    </table>
                    <p class="garde-note">${empreinte
                        ? `Cette feuille vous est personnelle : les QRCodes portent votre identité et
                           ne valent pour personne d'autre. Ne les recouvrez pas en écrivant.`
                        : `Cette feuille vous est personnelle. Répondez dans les espaces prévus, et
                           n'oubliez pas de vérifier votre nom en tête de page.`}
                    </p>
                </header>`;

            const corps = questions
                .map((q, i) => this._blocQuestion(q, i + 1, slug, chapitre.id, empreinte, apprenant))
                .join('');

            // Le nom sert à la ligne de tête de chaque page (_paginer).
            return `<section class="jeu" data-nom="${this._echapper(apprenant.name)}">${garde}${corps}</section>`;
        },

        /**
         * @param {string|null} empreinte  null quand la case « Imprimer les QRCodes » est
         *   décochée : le bloc du QRCode — et donc le nom qui lui est accolé — disparaît
         *   entièrement, et le titre de la question reprend toute la largeur.
         */
        _blocQuestion(q, numero, slug, chapitreId, empreinte, apprenant) {
            const points = Number(q.points) || 0;
            // L'énoncé aux images résolues sur place, s'il en a (_preparerImages), sinon tel quel.
            const images = this._images && this._images.get(q.id);
            const enonce = images ? images.enonce
                : (q.questionTextHtml || (q.questionText ? `<p>${this._echapper(q.questionText)}</p>` : ''));

            // Les propositions sont imprimées avec une case à cocher : sur papier, c'est ce qui
            // rend un QCM répondable. Elles ne sont PAS mélangées — l'ordre aléatoire est
            // réservé aux modes Examen/Blind/Millionnaire et n'a pas de sens sur une feuille.
            const propositions = Array.isArray(q.options) && q.options.length
                ? `<ol class="propositions">${q.options.map(o => `<li><span class="case"></span>${this._echapper(o)}</li>`).join('')}</ol>`
                : '';

            // Les images que l'énoncé ne place pas lui-même (publication d'avant le repère [image N]).
            const suite = (images && images.suite) || '';

            // Hauteur de la zone de réponse selon le type et la « Place pour répondre » choisie
            // (core/placeReponse.js, règle partagée avec chapterImpression.js) : une question
            // ouverte a besoin de place, un QCM presque pas puisqu'on coche au-dessus.
            const lignes = window.PlaceReponse
                ? PlaceReponse.lignes(this.place, q.type)
                : (q.type === 'ouverte' ? 8 : (q.type === 'courte' ? 2 : 1));
            const zone = lignes
                ? `<div class="reponse lignes-${lignes}">${'<span class="ligne"></span>'.repeat(lignes)}</div>`
                : '';

            // Le nom accolé n'a de sens qu'à côté du QRCode : sans QRCode, il disparaît avec
            // lui. La page de garde porte toujours le nom, elle.
            const blocQR = empreinte ? (() => {
                const charge = QRCharge.construire(slug, empreinte, chapitreId, q.id);
                return `<div class="qr-bloc">
                            ${this._nomVertical(apprenant?.name)}
                            <div class="qr" title="${this._echapper(charge)}">${this._svg(charge)}</div>
                        </div>`;
            })() : '';

            return `
                <article class="question">
                    <div class="question-tete">
                        ${'' /* Plus de « 2 sur 21 » : il se lisait comme une pagination, fausse
                             dès qu'une page porte deux questions. Les pages sont numérotées par
                             _paginer (voir l'en-tête du fichier). */}
                        <h2>${this._echapper(q.title || `Question ${numero}`)}
                            <span class="bareme">${points} pt${points > 1 ? 's' : ''}</span></h2>
                        ${'' /* Le nom borde le QRCode sur toute sa hauteur : voir l'en-tête du
                             fichier pour le pourquoi (récolement, dissuasion, feuille
                             personnelle). `aria-hidden` parce que c'est un rappel visuel
                             répété douze fois — la page de garde le dit déjà une fois. */}
                        ${blocQR}
                    </div>
                    <div class="enonce">${enonce}${suite}</div>
                    ${propositions}
                    ${zone}
                </article>`;
        },

        /**
         * Le nom en colonnes verticales, UNE PAR MOT.
         *
         * Laisser le navigateur découper tout seul donnait « VANDERMEERSC | H » : la coupure
         * tombait au milieu du nom de famille, c'est-à-dire précisément sur ce qui sert au
         * récolement. Une colonne par mot supprime le cas, et l'ordre des colonnes devient
         * explicite au lieu de dépendre du sens d'empilement du writing-mode.
         *
         * Un mot seul plus long que la hauteur du QRCode reste possible (un nom composé sans
         * espace) : le CSS le tronque alors avec des points de suspension. On ne tronque pas
         * ici, en JavaScript, parce qu'il faudrait deviner une largeur de glyphes — le
         * navigateur, lui, la connaît.
         */
        _nomVertical(nom) {
            const mots = String(nom || '').trim().split(/\s+/).filter(Boolean);
            if (!mots.length) return '';
            const colonnes = mots.map(m => `<span>${this._echapper(m)}</span>`).join('');
            return `<div class="qr-nom" aria-hidden="true">${colonnes}</div>`;
        },

        /**
         * Les images de chaque question, prêtes à imprimer : Map id → { enonce, suite }.
         *
         * Depuis le lot 2 des images (04/12/2026), cours.json ne porte que leurs empreintes
         * (`<img data-image>` sans source) et le document imprimé n'a pas le résolveur : on leur donne
         * ici leur source (core/imagesQuestions.js). Depuis le repère [image N], l'énoncé PLACE
         * lui-même ses images (une `<figure>` à l'endroit du repère) : on les résout SUR PLACE.
         * Seules celles que l'énoncé ne montre pas (publication d'avant le repère) sont reprises de la
         * question publiée (items[]._html) et ajoutées sous l'énoncé — jamais deux fois la même :
         * l'ancienne façon, qui ajoutait toutes les images sous un énoncé qui les avait déjà, donnait
         * une image cassée puis la même en double (feuille de Phys, 07/12/2026).
         *
         * Les images publiées : la feuille sert à de nouvelles copies. Une image introuvable n'est
         * pas imprimée (sa figure part avec elle, plutôt qu'une icône cassée sur le papier).
         */
        async _preparerImages(chapitre, questions) {
            const resultat = new Map();
            if (typeof DOMParser !== 'function') return resultat;
            const charger = (e) => (window.ImagesQuestions ? window.ImagesQuestions.charger(e) : Promise.resolve(null));
            const items = new Map((chapitre.items || []).filter(it => it && it.id).map(it => [it.id, it]));
            for (const q of questions) {
                const html = q.questionTextHtml || '';
                const item = items.get(q.id);
                const htmlPublie = (item && item._html) || '';
                if (!html.includes('data-image') && !htmlPublie.includes('data-image')) continue;

                const racine = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstElementChild;
                const placees = new Set();
                for (const img of racine.querySelectorAll('img[data-image]')) {
                    const e = img.getAttribute('data-image');
                    placees.add(e);
                    const uri = await charger(e);
                    if (uri) img.setAttribute('src', uri);
                    else {
                        console.warn(`[TeacherConsignePrint] image ${e} introuvable : non imprimée (${q.id})`);
                        (img.closest('figure') || img).remove();
                    }
                }

                const suite = [];
                const publie = new DOMParser().parseFromString(htmlPublie, 'text/html');
                for (const img of publie.querySelectorAll('img[data-image]')) {
                    const e = img.getAttribute('data-image');
                    if (placees.has(e)) continue;
                    placees.add(e);
                    const uri = await charger(e);
                    if (!uri) continue;
                    const legende = img.getAttribute('alt') || '';
                    suite.push(`<figure class="question-figure"><img src="${this._echapper(uri)}" alt="${this._echapper(legende)}">`
                        + (legende ? `<figcaption>${this._echapper(legende)}</figcaption>` : '') + '</figure>');
                }
                // Sans questionTextHtml, l'énoncé reste le texte brut : on ne garde alors que la suite.
                const enonce = html ? racine.innerHTML
                    : (q.questionText ? `<p>${this._echapper(q.questionText)}</p>` : '');
                resultat.set(q.id, { enonce, suite: suite.join('') });
            }
            return resultat;
        },

        /**
         * SVG du QRCode. Mêmes réglages que qrQuestion.js (version automatique, correction
         * d'erreur M) : c'est le même lecteur qui les scannera. `scalable` laisse la taille
         * au CSS, ce qui permet d'imprimer plus gros que la vignette de l'écran.
         */
        _svg(charge) {
            const qr = window.qrcode(0, 'M');
            qr.addData(charge);
            qr.make();
            return qr.createSvgTag({ cellSize: 3, margin: 1, scalable: true });
        },

        // ====================================================================
        // DOCUMENT ET IMPRESSION
        // ====================================================================

        _document(chapitre, contenu) {
            return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<title>Fiches apprenants — ${this._echapper(chapitre.title)}</title>
<style>
    /* Feuille de travail : lisible à l'écran pour la relecture, calibrée pour l'A4 à
       l'impression. Aucune dépendance externe — le document est autonome. */
    * { box-sizing: border-box; }
    /* Après Georgia, des polices qui ont les signes des énoncés scientifiques (indices comme ₑ,
       symboles) : Georgia et Times New Roman ne les ont pas tous, et ils sortaient en carrés
       vides — le navigateur ne va chercher ailleurs qu'en suivant cette liste. Cambria Math et
       Segoe UI Symbol sont sous Windows, STIX et DejaVu ailleurs. La flèche des vecteurs (F⃗)
       demande plus : voir .signe-combine. */
    body { font: 12pt/1.45 Georgia, 'Cambria Math', 'Segoe UI Symbol', 'STIX Two Math', 'DejaVu Serif', 'Times New Roman', serif;
           margin: 0; color: #111; background: #fff; }
    /* Un vecteur (F⃗ₑ) dans une police qui pose la flèche SUR la lettre : voir _signesCombines. */
    .signe-combine { font-family: 'Segoe UI Symbol', 'STIX Two Math', 'DejaVu Serif', 'Cambria Math', serif; }
    .jeu { padding: ${PAGE.margeMm}mm ${PAGE.margeMm}mm 10mm; }
    /* À l'écran, le jeu a la largeur d'une page : _ajusterAuxPages mesure les questions à la
       largeur qu'elles auront sur le papier, quelle que soit celle de l'iframe. */
    @media screen { .jeu { width: ${PAGE.largeurMm}mm; } }
    .jeu + .jeu { border-top: 2px dashed #bbb; }

    .garde { border: 1.5pt solid #111; padding: 6mm; margin-bottom: 8mm; }
    .garde-titre h1 { font-size: 17pt; margin: 0 0 1mm; }
    .garde-mode { margin: 0 0 4mm; font-size: 10.5pt; color: #6b5117; font-weight: bold; }
    .garde-identite { width: 100%; border-collapse: collapse; font-size: 11pt; }
    .garde-identite th { text-align: left; width: 26mm; padding: 1.4mm 0; font-weight: bold; }
    .garde-identite td { border-bottom: 0.6pt solid #999; padding: 1.4mm 0; }
    .garde-note { margin: 4mm 0 0; font-size: 9pt; color: #444; font-style: italic; }

    /* Une question ne se coupe pas : elle commence sur la page suivante plutôt que d'avoir son
       énoncé sur une feuille et sa place pour répondre sur une autre. Trop haute pour une page
       même images réduites, elle est marquée « scindée » par _ajusterAuxPages et peut alors se
       couper — mais jamais entre son titre et son énoncé. */
    .question { margin: 0 0 7mm; page-break-inside: avoid; break-inside: avoid; }
    .question.question-scindee { page-break-inside: auto; break-inside: auto; }
    .question-tete { display: flex; align-items: flex-start; gap: 4mm; page-break-after: avoid; break-after: avoid; }
    .question-tete h2 { flex: 1; font-size: 12.5pt; margin: 0 0 2mm; }
    .bareme { font-weight: normal; font-size: 10pt; color: #555; white-space: nowrap; }

    /* La ligne de tête de chaque page, posée par _paginer : hauteur FIXE (PAGE.enteteMm avec sa
       marge), pour que la pagination la compte sans la mesurer. Le saut de page est sur elle :
       c'est _paginer qui décide où tombent les pages, pas le navigateur. */
    .entete-page {
        display: flex; justify-content: space-between; align-items: center; gap: 4mm;
        height: ${PAGE.enteteMm - 3}mm; margin: 0 0 3mm; overflow: hidden; white-space: nowrap;
        border-bottom: 0.5pt solid #bbb;
        font: 8.5pt Arial, Helvetica, sans-serif; color: #555;
    }
    .entete-page .entete-nom { font-weight: bold; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; }
    .entete-page .entete-numero { flex: 0 0 auto; }
    .entete-page.saut-avant { page-break-before: always; break-before: page; }
    .qr-bloc { display: flex; align-items: flex-start; gap: 1.2mm; flex: 0 0 auto; }
    .qr { width: 22mm; height: 22mm; flex: 0 0 22mm; }
    .qr svg { width: 100%; height: 100%; display: block; }

    /* Nom en vertical descendant, calé sur la hauteur du QRCode : c'est cette hauteur qui
       fait la place, et le rappel ne prend donc rien à l'énoncé.

       Un mot par colonne (les span, voir _nomVertical) : le retour à la ligne automatique
       coupait le nom de famille en deux — « VANDERMEERSC | H » — pile sur ce qui sert au
       récolement.

       Les colonnes sont posées par un flex en ligne plutôt que par l'empilement de blocs
       du writing-mode. Ce dernier donnait déjà le bon ordre (prénom à gauche), mais il
       dépendait d'une propriété d'écriture pour un résultat purement géométrique : avec le
       flex, l'ordre à l'écran est celui du DOM, et se lit dans le code.

       La police est calée pour qu'un nom de famille ordinaire tienne sur les 22 mm. Reste
       le cas d'un mot seul démesuré (un nom composé écrit sans espace) : on le TRONQUE
       avec des points de suspension au lieu de le couper, parce qu'un « VANDERMEERSC | H »
       sur deux colonnes se lit plus mal qu'un « VANDERMEERS… » sur une. Le rappel n'a pas
       à être exhaustif — la page de garde porte le nom complet — il doit être
       reconnaissable d'un coup d'œil. */
    .qr-nom {
        display: flex;
        flex-direction: row;
        align-items: flex-start;
        gap: 0.3mm;
        height: 22mm;
        font-family: Arial, Helvetica, sans-serif;
        font-size: 6pt;
        font-weight: bold;
        letter-spacing: 0.1pt;
        line-height: 1.25;
        text-transform: uppercase;
        color: #333;
    }
    .qr-nom span {
        writing-mode: vertical-lr;
        height: 22mm;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .enonce { font-size: 11.5pt; }
    .enonce p { margin: 0 0 2mm; }
    /* Les images de l'énoncé, à leur place (repère [image N]) ou à sa suite. Largeur et hauteur
       automatiques : la hauteur maximale que pose _ajusterAuxPages réduit l'image sans la
       déformer. */
    .enonce figure { margin: 2mm 0 2mm !important; page-break-inside: avoid; break-inside: avoid; }
    .enonce img { display: block; max-width: 100%; width: auto; height: auto; margin: 0 auto; }
    .enonce figcaption { text-align: center; font-size: 9.5pt; color: #444; margin: 1mm 0 0; }

    .propositions { margin: 2mm 0 3mm; padding-left: 0; list-style: none; }
    .propositions li { margin: 0 0 1.6mm; font-size: 11pt; page-break-inside: avoid; break-inside: avoid; }
    .case { display: inline-block; width: 3.6mm; height: 3.6mm; border: 0.8pt solid #111; margin-right: 2.5mm; vertical-align: -0.4mm; }

    .reponse { margin-top: 2mm; }
    .ligne { display: block; border-bottom: 0.6pt solid #aaa; height: 7.5mm; }

    @media print {
        /* Un jeu de pages par apprenant : la feuille du suivant commence toujours en haut
           d'une page neuve, sinon deux noms se retrouvent sur la même feuille. */
        .jeu { page-break-after: always; break-after: page; padding: 0; }
        /* Le séparateur d'écran entre deux apprenants : « .jeu + .jeu » l'emportait sur un simple
           « .jeu », et il s'imprimait en haut de chaque feuille sauf la première. */
        .jeu + .jeu { border-top: none; }
        .jeu:last-child { page-break-after: auto; break-after: auto; }
        @page { size: A4; margin: ${PAGE.margeMm}mm; }
    }
</style></head><body>${contenu}</body></html>`;
        },

        /**
         * Iframe cachée plutôt qu'une fenêtre : aucun bloqueur de popup à contourner, et le
         * même chemin fonctionne sous Electron. L'iframe est retirée après l'impression —
         * mais pas tout de suite : la fermer pendant que le dialogue est ouvert annulerait
         * l'impression dans certains navigateurs.
         *
         * Elle est hors de l'écran mais garde une vraie taille : _ajusterAuxPages y mesure les
         * questions avant l'impression (une iframe de 0 × 0 ne laissait rien mesurer).
         */
        _lancerImpression(html) {
            document.getElementById('consigne-print-frame')?.remove();

            const cadre = document.createElement('iframe');
            cadre.id = 'consigne-print-frame';
            cadre.setAttribute('aria-hidden', 'true');
            cadre.setAttribute('tabindex', '-1');
            cadre.style.cssText = `position:fixed; left:-${PAGE.largeurMm + 40}mm; top:0; width:${PAGE.largeurMm + 10}mm;`
                + ` height:${PAGE.hauteurMm}mm; border:0; pointer-events:none;`;
            document.body.appendChild(cadre);

            cadre.onload = async () => {
                // Les images et les polices d'abord : on mesure ce qui sera imprimé.
                try {
                    const doc = cadre.contentDocument;
                    await Promise.all([...doc.images].map(img => (img.decode ? img.decode().catch(() => {}) : null)));
                    this._signesCombines(doc);
                    if (doc.fonts && doc.fonts.ready) await doc.fonts.ready;
                    const bilan = this._ajusterAuxPages(doc);
                    bilan.pages = this._paginer(doc);
                    console.log('[TeacherConsignePrint] calage :', JSON.stringify(bilan));
                } catch (e) {
                    console.warn('[TeacherConsignePrint] calage des questions impossible, feuille imprimée telle quelle :', e);
                }
                this._imprimerCadre(cadre);
            };

            const doc = cadre.contentWindow.document;
            doc.open();
            doc.write(html);
            doc.close();
        },

        /**
         * LES VECTEURS ET AUTRES SIGNES COMBINÉS
         *
         * Un vecteur s'écrit F⃗ : la lettre puis une flèche COMBINANTE (U+20D7), posée sur la lettre
         * par la police. Georgia n'a pas cette flèche : elle sortait en carré vide (feuille de Phys,
         * 07/12/2026). Une police de repli dans la liste de body ne suffit pas : la flèche vient
         * alors d'une autre police que la lettre, et elle se pose à côté, pas dessus. Comparé sous
         * Windows : seule Segoe UI Symbol pose la flèche au-dessus de la lettre ; Cambria et Cambria
         * Math la mettent à droite. On entoure donc chaque signe combiné — la lettre, ses marques,
         * l'indice qui suit (F⃗ₑ, v⃗₀) — d'un `span.signe-combine` dans cette police, sans toucher au
         * reste du texte. Le texte est d'abord recomposé (NFC) : un « é » écrit e + accent combinant
         * redevient le « é » de Georgia au lieu d'être pris pour un signe.
         */
        _signesCombines(doc) {
            const MARQUES = /[̀-ͯ⃐-⃿]/;
            const SIGNE = /(\S[̀-ͯ⃐-⃿]+[₀-ₜ]*)/;
            const parcours = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
            const noeuds = [];
            for (let n = parcours.nextNode(); n; n = parcours.nextNode()) {
                if (MARQUES.test(n.nodeValue) && !n.parentElement.closest('svg, .qr-nom, .signe-combine')) noeuds.push(n);
            }
            for (const noeud of noeuds) {
                const morceaux = noeud.nodeValue.normalize('NFC').split(SIGNE);
                if (morceaux.length < 2) { noeud.nodeValue = morceaux[0]; continue; }
                const fragment = doc.createDocumentFragment();
                morceaux.forEach((texte, i) => {
                    if (!texte) return;
                    if (i % 2) {
                        const span = doc.createElement('span');
                        span.className = 'signe-combine';
                        span.textContent = texte;
                        fragment.appendChild(span);
                    } else fragment.appendChild(doc.createTextNode(texte));
                });
                noeud.replaceWith(fragment);
            }
        },

        /** Le dialogue d'impression, à part : un banc d'essai lit la feuille calée sans imprimer. */
        _imprimerCadre(cadre) {
            try {
                cadre.contentWindow.focus();
                cadre.contentWindow.print();
            } catch (e) {
                console.warn('[TeacherConsignePrint] print() a échoué :', e);
                alert("Le dialogue d'impression n'a pas pu s'ouvrir. Réessayez, ou utilisez l'impression du navigateur.");
            }
        },

        /**
         * UNE QUESTION ET SA PLACE POUR RÉPONDRE SUR LA MÊME FEUILLE, QUAND C'EST POSSIBLE
         *
         * Une question ne se coupe pas (break-inside: avoid) : trop haute pour la place restante,
         * elle part sur la page suivante. Mais une question plus haute qu'une PAGE se coupe quand
         * même, n'importe où : avec une image pleine page (un document réponse scanné), la feuille
         * de Phys donnait l'énoncé sur une page, l'image seule sur la suivante, les lignes sur une
         * troisième — et une page presque vide avant (07/12/2026).
         *
         * On mesure donc chaque question à la largeur du papier et, si elle dépasse la hauteur
         * utile d'une page, on RÉDUIT ses images (même proportion pour toutes, sans les déformer)
         * jusqu'à ce qu'elle tienne. Si, même ramenées à PAGE.imageMinMm, elles ne laissent pas
         * tenir la question (beaucoup de texte, beaucoup d'images), on renonce : la question est
         * marquée « scindée », elle peut se couper, et ses images sont seulement ramenées à une
         * page chacune. Le texte et la place pour répondre ne sont jamais réduits.
         *
         * @returns {{reduites: number, scindees: number}}
         */
        _ajusterAuxPages(doc) {
            const pxParMm = 96 / 25.4;
            // La place sous la ligne de tête de page (_paginer), moins la marge de sûreté.
            const utileMm = PAGE.hauteurMm - 2 * PAGE.margeMm - PAGE.sureteMm - PAGE.enteteMm;
            const utile = utileMm * pxParMm;
            const hauteurDe = (el) => el.getBoundingClientRect().height;
            const bilan = { reduites: 0, scindees: 0 };

            for (const bloc of doc.querySelectorAll('.question')) {
                // Trois tours au plus : un premier calcul suffit d'ordinaire, les suivants
                // rattrapent un arrondi (une légende qui passe à la ligne, par exemple).
                for (let tour = 0; tour < 3; tour++) {
                    const hauteur = hauteurDe(bloc);
                    if (hauteur <= utile) break;
                    const images = [...bloc.querySelectorAll('.enonce img')].filter(img => hauteurDe(img) > 0);
                    const hImages = images.reduce((somme, img) => somme + hauteurDe(img), 0);
                    const dispo = utile - (hauteur - hImages);
                    if (!images.length || dispo < PAGE.imageMinMm * pxParMm * images.length) {
                        bloc.classList.add('question-scindee');
                        const maxMm = utileMm - 20;   // une image et sa légende tiennent sur une page
                        for (const img of images) {
                            if (hauteurDe(img) > maxMm * pxParMm) img.style.maxHeight = `${maxMm}mm`;
                        }
                        bilan.scindees++;
                        break;
                    }
                    const k = dispo / hImages;
                    for (const img of images) img.style.maxHeight = `${(hauteurDe(img) * k / pxParMm).toFixed(1)}mm`;
                    if (tour === 0) bilan.reduites++;
                }
            }
            return bilan;
        },

        /**
         * LES PAGES DE CHAQUE APPRENANT — voir « La numérotation des pages » en tête du fichier.
         *
         * Les blocs d'un jeu (la garde, puis les questions) sont rangés dans l'ordre : un bloc qui ne
         * tient plus dans la place restante ouvre une page. Chaque page commence par sa ligne de
         * tête, qui porte le saut de page : c'est ce rangement qui décide des pages, et le
         * navigateur ne fait que l'appliquer. Rien n'est inséré avant que tout soit compté : une
         * erreur en route laisse la feuille sans numéros, pas avec des numéros faux.
         *
         * @returns {number[]} le nombre de pages de chaque jeu
         */
        _paginer(doc) {
            const pxParMm = 96 / 25.4;
            const utile = (PAGE.hauteurMm - 2 * PAGE.margeMm - PAGE.sureteMm - PAGE.enteteMm) * pxParMm;
            const pleine = (PAGE.hauteurMm - 2 * PAGE.margeMm) * pxParMm;
            const fenetre = doc.defaultView;
            const aInserer = [];   // [jeu, page] — posés à la fin, une fois tout compté
            const comptes = [];

            for (const jeu of doc.querySelectorAll('.jeu')) {
                const pages = [];   // { premier: bloc qui ouvre la page, nb: pages qu'elle occupe }
                let place = Infinity;
                let pageNeuve = false;   // après une question coupée, la suivante repart en haut
                for (const bloc of [...jeu.children]) {
                    const hauteur = bloc.getBoundingClientRect().height;
                    if (pageNeuve || place + hauteur > utile) {
                        pages.push({ premier: bloc, nb: 1 });
                        place = 0;
                        pageNeuve = false;
                    }
                    if (hauteur > utile) {
                        // Plus haute qu'une page : le navigateur la coupera ; on estime ses pages.
                        pages[pages.length - 1].nb = Math.max(1, Math.ceil((hauteur + PAGE.enteteMm * pxParMm) / pleine));
                        pageNeuve = true;
                    }
                    place += hauteur + (parseFloat(fenetre.getComputedStyle(bloc).marginBottom) || 0);
                }

                const total = pages.reduce((somme, p) => somme + p.nb, 0);
                const nom = jeu.getAttribute('data-nom') || '';
                let numero = 1;
                pages.forEach((page, i) => {
                    const entete = doc.createElement('div');
                    entete.className = 'entete-page' + (i > 0 ? ' saut-avant' : '');
                    const libelle = page.nb > 1 ? `pages ${numero}-${numero + page.nb - 1} / ${total}` : `page ${numero} / ${total}`;
                    entete.innerHTML = `<span class="entete-nom"></span><span class="entete-numero"></span>`;
                    entete.firstChild.textContent = nom;
                    entete.lastChild.textContent = libelle;
                    page.entete = entete;
                    numero += page.nb;
                });
                for (const page of pages) aInserer.push([jeu, page]);
                comptes.push(total);
            }
            // Les lignes de tête ont une hauteur fixe, comptée plus haut : les poser ne change rien
            // au rangement des blocs.
            for (const [jeu, page] of aInserer) jeu.insertBefore(page.entete, page.premier);
            return comptes;
        },

        // Sert dans le texte ET dans les attributs (value, title, alt) : les guillemets doivent
        // donc l'être aussi — innerHTML ne les échappe pas, et une légende « "blanc" » coupait
        // l'attribut alt de son image (constaté le 04/12/2026).
        _echapper(texte) {
            const div = document.createElement('div');
            div.textContent = String(texte ?? '');
            return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }
    };

    window.TeacherConsignePrint = TeacherConsignePrint;
})();
