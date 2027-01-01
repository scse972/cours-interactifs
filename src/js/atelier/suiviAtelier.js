// ============================================================================
// SUIVI ATELIER - Outil de validation en main propre (mode Atelier AR)
// ============================================================================
// Page formateur autonome, pensée pour un téléphone en atelier : on scanne une question (à l'écran de l'apprenant ou sur
// une feuille, c'est le même QR), on voit son travail, on met des points et un mot, on valide.
//
// ⚠️ RÈGLE D'ARCHITECTURE — cet outil parle au stockage et aux données du cours,
//    JAMAIS au tableau de bord. C'est cette indépendance, et elle seule, qui
//    permettra de l'emballer plus tard en application mobile. Ne pas y importer
//    correctionModal ni teacherDashboard.
//
//    progressManager.js, lui, est admis : c'est le MODÈLE de progression, même couche
//    que storage et atelierCodes, sans effet de bord au chargement. Réimplémenter son
//    recalcul de chapitre ici produirait deux vérités qui dériveraient.
//
// UNE SEULE FAÇON DE CORRIGER (27/12/2026, demande de l'utilisateur) : « Valider » écrit la note (_enregistrerDirect :
// teacherScore / teacherComment, comme le tableau de bord après le rendu). Sur une consigne d'atelier, l'AR ne vient
// qu'ensuite, si on le demande (_donnerAR) : il ne porte aucun point de plus, sa saisie chez l'apprenant confirme
// seulement l'échange (arSaisiAt).
//
// On y entre par le scan, par la liste (parcours, apprenant, chapitre, question), ou par le code de validation dicté,
// secours discret sous le scan — voir "qrcode question.md". Étude : XSpro/docs/etude-correction-au-telephone.md.
//
// Voir "mode atelier AR.md" §3.3.
// ============================================================================

// Même valeur que AtelierQuestion.REGLE_HORS_CONSIGNE. Elle est redéclarée plutôt
// qu'importée : cette page ne charge pas la vue apprenant, et n'a pas à la charger.
const REGLE_HORS_CONSIGNE = 'texte(10)';

// Les remarques déjà écrites depuis ce téléphone, proposées d'un toucher dans « Suivi du chapitre ».
const CLE_PHRASES = 'xedu_phrases_suivi';
// « Par parcours » ou « Par apprenant » : le dernier choix de ce téléphone.
const CLE_VUE = 'xedu_correction_vue';
// Les activités hors parcours du fichier de la salle, relevées par « Apprenants » ou, à défaut, d'ici (lectureSuivi.js).
const CLE_HORS = 'xedu_hors_parcours_v1';

// Une pastille par parcours ou activité : ses initiales, et une couleur qui ne change pas d'un jour à l'autre.
const TEINTES = [['#e8edfd', '#3949ab'], ['#dff4f1', '#0f6b62'], ['#fdeadf', '#a1400f'], ['#f3e8fb', '#7a35a8'], ['#fde8ef', '#a3264f'], ['#eaf3dc', '#476a12']];
const DESSINS_LISTE = {
    suite: 'M9 5l7 7-7 7',
    loupe: 'M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM16 16l4.5 4.5',
    croix: 'M6 6l12 12M18 6L6 18',
};
const dessinListe = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DESSINS_LISTE[nom]}"/></svg>`;

const SuiviAtelier = {

    MOT_DE_PASSE_DEFAUT: 'XSedu',

    slug: null,
    formateur: 'Formateur',
    agent: null,      // le téléphone d'une salle XEdu (sessionAgent.js), sinon null
    contexte: null,   // question en cours d'évaluation
    flux: null,       // flux caméra en cours, à couper en quittant l'écran de scan
    _parcoursOuvert: '',   // le parcours dont on regarde la liste ; `slug`, lui, est celui de la question ouverte
    _toutVoir: {},    // listes dont le filtre est levé : parcours, apprenants, questions
    _venuDe: null,    // d'où l'on a ouvert la question : 'scan', 'repli' ou 'choix'
    _lectureEnCours: false,   // une charge est en cours de résolution
    _decodeur: null,  // chargement du décodeur de QRCode, à la demande

    // ------------------------------------------------------------------------
    // AMORÇAGE
    // ------------------------------------------------------------------------

    async init() {
        this.slug = new URLSearchParams(window.location.search).get('parcours') || '';
        this._parcoursOuvert = this.slug;
        this._brancher();

        // 📱 Le téléphone d'une salle XEdu (appli.html, 08/12/2026) : l'adresse nomme la salle, l'agent signe.
        if (await this._entrerCommeAgent()) return;

        // Serveur XEdu (mode Web) : pas de mot de passe, la session GitHub du formateur. Déjà connecté (cookie du
        // serveur) : on entre ; sinon, la page de connexion, qui revient ici.
        // Toujours, même si l'onglet se croit connecté : un autre formateur a pu se connecter dans ce navigateur.
        if (await this._entrerParXedu()) return;

        if (sessionStorage.getItem('teacher_authenticated') !== 'true') {
            this._ecran('acces');
            this._indicerMotDePasseParDefaut();
            return;
        }
        await this._chargerIdentite();

        this._choix();
    },

    _brancher() {
        document.getElementById('form-acces').addEventListener('submit', (e) => {
            e.preventDefault();
            this._connecter();
        });
        document.getElementById('form-code').addEventListener('submit', (e) => {
            e.preventDefault();
            this._chercherCode();
        });
        document.getElementById('lien-code').addEventListener('click', () => this._montrerCode());
        this._ignorerRepetition();
        document.getElementById('form-eval').addEventListener('submit', (e) => {
            e.preventDefault();
            this._enregistrerDirect();
        });
        document.getElementById('lien-suivi').addEventListener('click', () => {
            const c = this.contexte;
            this._suivi(c.token, c.chapitreId, c.nom, c.titreChapitre, () => this._ecran('eval'));
        });
        document.getElementById('form-suivi').addEventListener('submit', (e) => {
            e.preventDefault();
            this._enregistrerSuivi();
        });
        document.getElementById('lien-suivi-modifier').addEventListener('click', () => this._modifierSuivi());
        document.querySelectorAll('.sa-pas').forEach(b => b.addEventListener('click', () => {
            const champ = document.getElementById('champ-bonus');
            champ.value = Math.min(20, Math.max(-20, (Number(champ.value) || 0) + Number(b.dataset.pas)));
        }));
        document.querySelectorAll('#choix-vues button').forEach(b => b.addEventListener('click', () => {
            try { localStorage.setItem(CLE_VUE, b.dataset.vue); } catch (_) { /* stockage refusé */ }
            this._vue = b.dataset.vue;
            this._listes();
        }));
        document.getElementById('champ-nom').addEventListener('input', () => this._dessinerListe());
        document.getElementById('btn-chercher').addEventListener('click', () => {
            this._chercher(!this._recherche);
            this._dessinerListe();
            document.getElementById(this._recherche ? 'champ-nom' : 'btn-chercher').focus();
        });
        // De retour d'une activité par « ‹ », la page peut revenir telle quelle : ses comptes sont repris.
        window.addEventListener('pageshow', (e) => {
            if (e.persisted && !document.querySelector('[data-ecran="choix"]').hidden) this._listes();
        });
        document.querySelectorAll('#repli-nav button').forEach(b => b.addEventListener('click', () => this._changerEleve(Number(b.dataset.pas))));
        document.getElementById('repli-qui').addEventListener('change', (e) => this._changerEleve(0, Number(e.target.value)));
        // Le téléphone ressort de la poche : la liste affichée est relue.
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !document.querySelector('[data-ecran="choix"]').hidden) this._listes();
        });
        document.getElementById('btn-suivant').addEventListener('click', () => this._suivant());
        document.getElementById('lien-ar').addEventListener('click', () => this._donnerAR());
        document.getElementById('lien-revoir').addEventListener('click', () => this._ecran('eval'));
        document.querySelectorAll('.lien-scan').forEach(lien => {
            lien.addEventListener('click', () => this._scan());
        });
        document.getElementById('form-charge').addEventListener('submit', (e) => {
            e.preventDefault();
            this._ouvrirCharge(document.getElementById('champ-charge').value);
        });
        document.getElementById('btn-scan-demarrer')
            .addEventListener('click', () => this._demarrerCamera());
        document.getElementById('btn-deconnexion').addEventListener('click', async () => {
            sessionStorage.removeItem('teacher_authenticated');
            if (window._storageBackend === 'xedu' && window._storageProvider && window._storageProvider.sortir) {
                await window._storageProvider.sortir();
            }
            window.location.reload();
        });
    },

    // ------------------------------------------------------------------------
    // LE TÉLÉPHONE D'UNE SALLE XEDU (08/12/2026)
    // ------------------------------------------------------------------------
    // L'appli (appli.html) ouvre cette page avec ?salle=…&serveur=… : le téléphone est un AGENT de cette salle,
    // relié par son QR (sessionAgent.js). Ni GitHub ni mot de passe ; le serveur ne lui ouvre que les parcours et
    // les gestes que le formateur lui a donnés. Sans « Corrections écrites directement » (réglé PAR TÉLÉPHONE dans XEdu,
    // décoché par défaut), une question ouverte par son QR n'écrit rien : la note part en PROPOSITION, validée ou non
    // dans « Copies à corriger ». Les droits sont relus au serveur à chaque ouverture de la page.

    /** Rend vrai si la page est celle d'un agent (entrée faite, ou salle inconnue dite). */
    async _entrerCommeAgent() {
        if (!window.SessionAgent) return false;
        const p = new URLSearchParams(window.location.search);
        if (!p.get('salle')) {
            // Le téléphone d'une salle (ou l'appli installée) n'entre jamais par GitHub : retour à l'accueil des salles.
            // Sur le site d'un formateur en mode Personnel, il n'y a pas de salle : l'appli installée entre par le mot de passe.
            if (!SessionAgent.telephoneDeSalle() || await SessionAgent.sitePersonnel()) return false;
            window.location.replace('appli.html');
            return true;
        }
        // Les droits du téléphone ont pu changer dans XEdu (gestes, parcours, écriture directe) : relus d'abord ;
        // hors ligne, ceux gardés sur le téléphone.
        try { await SessionAgent.rafraichir(p.get('serveur') || SessionAgent.apiDuSite()); } catch (_) { /* hors ligne */ }
        const agent = SessionAgent.activerDepuisAdresse();
        if (!agent) {
            window.location.replace('appli.html');
            return true;
        }
        this.agent = agent;
        try { await storage.init(); } catch (_) { /* hors ligne : les lectures le diront */ }
        this.formateur = agent.nom || 'Téléphone';
        document.getElementById('nom-formateur').textContent = `${this.formateur} · ${agent.nomSalle || ''}`;
        document.getElementById('nom-parcours').textContent = this.slug ? await this._libelleParcours(this.slug) : '';

        // Un QR lu dans une autre salle de ce téléphone : la page a été rouverte sur la bonne salle avec sa charge.
        const charge = p.get('charge');
        if (charge) {
            this._ecran('scan');
            const ouverte = await this._ouvrirCharge(charge);
            this._remplacerAdresse();   // un rechargement ne rouvre pas la même question
            if (!ouverte) this._scan();
            return true;
        }
        if (p.get('scan') === '1' || !SessionAgent.aLeGeste(agent, 'atelier')) {
            this._scanDAbord = true;
            this._scan();
            return true;
        }
        this._choix();
        return true;
    },

    /** L'adresse de cette page sur un autre parcours, en gardant la salle de l'agent. */
    _adresseParcours(slug, plus = {}) {
        if (this.agent) {
            const extra = Object.assign(slug ? { parcours: slug } : {}, plus);
            return SessionAgent.adressePage('suiviAtelier.html', this.agent.api, this.agent.salle, extra);
        }
        return slug ? `?parcours=${encodeURIComponent(slug)}` : window.location.pathname;
    },

    /** Travailler dans ce parcours : l'adresse et le titre suivent. */
    async _surParcours(slug) {
        if (slug === this.slug) return;
        this.slug = slug;
        this._remplacerAdresse();
        await this._chargerIdentite();
    },

    _remplacerAdresse() {
        window.history.replaceState(null, '', this._adresseParcours(this.slug));
    },

    /** Le parcours d'un QR n'est pas dans cette salle : une autre salle du même serveur le suit-elle ? */
    _salleDuParcours(slug, chaine) {
        if (!this.agent || (this.agent.slugs || []).includes(slug)) return 'ici';
        const autre = SessionAgent.sallePourSlug(this.agent.api, slug);
        if (!autre) return null;
        window.location.replace(SessionAgent.adressePage('suiviAtelier.html', this.agent.api, autre.idSalle,
            { parcours: slug, charge: chaine }));
        return 'ailleurs';
    },

    /** Sans écriture directe (réglage du téléphone dans la salle), la correction d'une question ouverte par son QR part en proposition. */
    _doitProposer(origine, rituel) {
        const a = this.agent;
        if (!a || a.ecritureDirecte) return false;
        if (rituel && SessionAgent.aLeGeste(a, 'atelier')) return false;   // l'AR reste le geste de l'atelier
        return origine === 'scan' || !SessionAgent.aLeGeste(a, 'atelier');
    },

    async _proposer() {
        const { token, chapitreId, questionId, question } = this.contexte;
        const points = this._lirePoints(question.points);
        if (points === null) return;
        const appreciation = document.getElementById('champ-appreciation').value.trim();
        this._message('msg-eval', 'Envoi…', 'attente');
        const idProposition = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        try {
            await window._storageProvider._fetch('POST', 'corrections/proposer', { corps: {
                idProposition, slug: this.slug, jeton: token, chapitreId: String(chapitreId), questionId: String(questionId),
                points, appreciation
            } });
        } catch (e) {
            return this._message('msg-eval', 'Proposition non envoyée : ' + (e.message || e));
        }
        this._message('msg-eval', '');
        this._etatEnregistre(true);
        await this._fait(points);
    },

    /**
     * L'état du bouton de la correction (08/12/2026, demande de l'utilisateur) : une fois enregistrée ou proposée, il dit
     * « ✓ Corrigé » / « ✓ Proposé à XEdu », grisé ; dès que les points ou l'appréciation changent, « Valider » (ou
     * « Proposer ») revient. Se voit en revenant sur une correction : « Revoir cette correction ».
     */
    _etatEnregistre(fait) {
        const bouton = document.getElementById('btn-direct');
        if (this.contexte) this.contexte.enregistre = fait;
        const proposer = !!(this.contexte && this.contexte.proposer);
        bouton.disabled = fait;
        bouton.textContent = fait ? (proposer ? '✓ Proposé à XEdu' : '✓ Corrigé')
                                  : (proposer ? '📤 Proposer à XEdu' : 'Valider');
        if (!this._suiviModification) {
            this._suiviModification = true;
            const rouvrir = () => {
                if (!this.contexte || !this.contexte.enregistre) return;
                this._etatEnregistre(false);
                this._message('msg-eval', '');
            };
            document.getElementById('champ-points').addEventListener('input', rouvrir);
            document.getElementById('champ-appreciation').addEventListener('input', rouvrir);
        }
    },

    /**
     * Sur le serveur XEdu, l'entrée se fait par la session GitHub du formateur. Rend vrai si la page a été confiée à
     * la suite (formateur reconnu et init relancée, ou départ vers la page de connexion) ; faux hors serveur XEdu.
     */
    async _entrerParXedu() {
        try { await storage.init(); } catch (_) { return false; }
        if (window._storageBackend !== 'xedu') return false;
        let moi = null;
        try { moi = await window._storageProvider.authMoi(); } catch (_) { moi = null; }
        if (moi && moi.connecte && moi.statut === 'approuve') {
            sessionStorage.setItem('teacher_authenticated', 'true');
            sessionStorage.setItem('teacher_role', 'formateur');
            sessionStorage.setItem('teacher_name', moi.login || 'Formateur');
            await this._chargerIdentite();
            if (window.BarreAppli) BarreAppli.sessionSansSalle();   // les onglets : « Copies » existe sur un serveur XEdu
            this._choix();
            return true;
        }
        const ici = window.location.pathname + window.location.search;
        window.location.replace((window.BASE || '') + '/src/html/teacher-login.html?retour=' + encodeURIComponent(ici));
        return true;
    },

    /** Affiche un seul écran à la fois — l'outil est une suite de gestes, pas un menu. */
    _ecran(nom) {
        const avant = document.querySelector('.ecran:not([hidden])')?.dataset.ecran;
        if (avant !== nom) this._ecranLe = performance.now();
        document.querySelectorAll('.ecran').forEach(bloc => {
            bloc.hidden = bloc.dataset.ecran !== nom;
        });
        document.getElementById('barre-formateur').hidden = (nom === 'acces');
        document.getElementById('btn-deconnexion').hidden = (nom === 'acces') || !!this.agent;
        this._poserRetour(nom, avant);
        // La caméra ne survit pas au départ de son écran : une lampe témoin qui reste
        // allumée dans une salle de classe est un problème en soi.
        if (nom !== 'scan') this._couperCamera();
    },

    /**
     * Un doigt qui insiste : touché deux fois sur un réseau lent, « Question suivante » ouvrait la question et la notait
     * aussitôt au maximum, « Valider » étant venu sous le doigt (28/12/2026). Un toucher sur l'un de ces deux boutons, au
     * même endroit que le précédent et juste après un changement d'écran, est donc ignoré ; après un instant d'arrêt, il compte.
     */
    _ignorerRepetition() {
        let x = -1000, y = -1000;
        document.addEventListener('click', (e) => {
            if (!e.detail) return;   // clavier, ou clic du code : pas un doigt
            const memeEndroit = Math.hypot(e.clientX - x, e.clientY - y) < 60;
            x = e.clientX;
            y = e.clientY;
            if (!memeEndroit || !e.target.closest('#btn-direct, #btn-suivant') || performance.now() - (this._ecranLe || -1000) > 800) return;
            this._ecranLe = performance.now();   // tant qu'il insiste
            e.preventDefault();
            e.stopPropagation();
        }, true);
    },

    /**
     * Où mène « ‹ » (barreAppli.js) : toujours à l'écran d'où l'on vient. D'une question, on revient donc à la caméra, à
     * la liste ou au code qui l'a ouverte. Le premier écran de la page n'en a pas : « ‹ » y mène à l'accueil.
     */
    _poserRetour(nom, avant) {
        if (nom === 'eval' && ['scan', 'repli', 'choix'].includes(avant)) {
            const liste = this._listeOuverte;
            this._venuDe = avant === 'repli' && !liste ? 'choix' : avant;
            this._quitterQuestion = avant === 'scan' ? () => this._scan() : this._venuDe === 'repli' ? liste : () => this._choix();
        }
        if (!window.BarreAppli) return;
        if (nom === 'choix') return BarreAppli.retour(this._parcoursOuvert ? () => this._choix('') : null);
        if (nom === 'scan') return BarreAppli.retour(this._scanDAbord ? null : () => this._choix());
        if (nom === 'eval' || nom === 'fait') return BarreAppli.retour(() => this._quitterQuestion());
        if (nom === 'suivi') return BarreAppli.retour(() => this._quitterSuivi());
        if (nom !== 'repli') BarreAppli.retour(null);   // « repli » : chaque liste pose le sien (_niveau)
    },

    _quitterQuestion() { this._choix(); },
    _quitterSuivi() { this._choix(); },

    /**
     * Zone de message de l'écran ACTUELLEMENT visible.
     *
     * `_ouvrir()` est atteint de partout (code, scan, collage, liste, autres consignes) : son erreur s'écrit sur l'écran
     * que l'on regarde. Dans une section masquée, elle serait perdue — la caméra se coupait et rien ne s'affichait.
     */
    _zoneMessage() {
        const visible = [...document.querySelectorAll('.ecran')]
            .find(bloc => !bloc.hidden)?.dataset.ecran;
        if (visible === 'scan') return this.flux ? 'msg-scan-camera' : 'msg-scan';
        return visible ? `msg-${visible}` : 'msg-choix';
    },

    _message(id, texte, type = 'erreur') {
        const zone = document.getElementById(id);
        zone.textContent = texte || '';
        zone.className = `sa-message sa-message-${type}`;
    },

    // ------------------------------------------------------------------------
    // ACCÈS — même mécanisme que teacher-login.html, volontairement
    // ------------------------------------------------------------------------

    async _connecter() {
        const saisie = document.getElementById('champ-mdp').value.trim();

        if (await estJetonRecuperation(saisie)) {
            sessionStorage.removeItem('teacher_login_echecs');
            return this._accesAccorde('Admin');
        }

        let motDePasseEnregistre = null;
        try { motDePasseEnregistre = await storage.get('teacher_password'); } catch (_) {}

        if (await verifierMotDePasse(saisie, motDePasseEnregistre)) {
            sessionStorage.removeItem('teacher_login_echecs');
            return this._accesAccorde();
        }
        if (!motDePasseEnregistre && saisie === this.MOT_DE_PASSE_DEFAUT) {
            sessionStorage.removeItem('teacher_login_echecs');
            return this._accesAccorde();
        }

        // Après 3 échecs sur un mot de passe personnalisé oublié, uniquement depuis
        // XSpro (IS_ELECTRON — seul signal fiable, cf. mode atelier AR.md) : proposer
        // une réinitialisation en un clic, sans fenêtre supplémentaire.
        if (window.IS_ELECTRON && motDePasseEnregistre) {
            const echecs = (parseInt(sessionStorage.getItem('teacher_login_echecs'), 10) || 0) + 1;
            sessionStorage.setItem('teacher_login_echecs', String(echecs));
            if (echecs >= 3) return this._proposerReinitialisation();
        }

        this._message('msg-acces', 'Mot de passe incorrect.');
        document.getElementById('champ-mdp').value = '';
    },

    /**
     * Mot de passe encore par défaut ? Le dire tout de suite, avant même une tentative
     * de connexion — uniquement depuis XSpro, jamais sur le site déployé.
     */
    async _indicerMotDePasseParDefaut() {
        if (!window.IS_ELECTRON) return;
        let motDePasseEnregistre = null;
        try { motDePasseEnregistre = await storage.get('teacher_password'); } catch (_) { return; }
        if (motDePasseEnregistre) return;
        this._message('msg-acces',
            `🔑 Mot de passe encore par défaut (${this.MOT_DE_PASSE_DEFAUT}) — pensez à le changer depuis le tableau de bord.`,
            'info');
    },

    async _proposerReinitialisation() {
        this._message('msg-acces', 'Mot de passe incorrect.');
        document.getElementById('champ-mdp').value = '';

        if (document.getElementById('btn-reset-mdp')) return;
        const bouton = document.createElement('button');
        bouton.type = 'button';
        bouton.id = 'btn-reset-mdp';
        bouton.className = 'sa-bouton';
        bouton.textContent = `🔄 Réinitialiser au mot de passe par défaut (${this.MOT_DE_PASSE_DEFAUT})`;
        bouton.addEventListener('click', async () => {
            await storage.remove('teacher_password');
            sessionStorage.removeItem('teacher_login_echecs');
            await this._accesAccorde();
        });
        document.getElementById('msg-acces').insertAdjacentElement('afterend', bouton);
    },

    async _accesAccorde(nom) {
        sessionStorage.setItem('teacher_authenticated', 'true');
        if (nom) sessionStorage.setItem('teacher_name', nom);
        await this._chargerIdentite();
        this._choix();
    },

    /**
     * Le nom du formateur est affiché en permanence : cet outil tournera sur des
     * appareils partagés, et c'est lui qui signera les AR émis.
     */
    async _chargerIdentite() {
        if (this.agent) {
            document.getElementById('nom-parcours').textContent = this.slug ? await this._libelleParcours(this.slug) : '';
            return;
        }
        let nom = sessionStorage.getItem('teacher_name');
        if (!nom) {
            try { nom = await storage.get('teacher_name'); } catch (_) {}
        }
        this.formateur = nom || 'Formateur';
        document.getElementById('nom-formateur').textContent = this.formateur;
        document.getElementById('nom-parcours').textContent =
            this.slug ? await this._libelleParcours(this.slug) : '';
    },

    /**
     * Titre lisible d'un parcours pour l'en-tête.
     *
     * ⚠️ Ce commentaire affirmait qu'une republication en cours d'atelier « se voit tout
     * de suite » parce que cours.json ne serait pas mis en cache ici. C'est faux :
     * staticJson.get() met en cache POUR TOUTE LA SESSION (voir storage.js), et les cinq
     * lecteurs de cours.json de ce fichier partagent le même objet. Une republication ne
     * se voit qu'après rechargement de la page — pour tout le monde, y compris au moment
     * de noter. À garder en tête si l'on retouche un parcours pendant un atelier.
     */
    async _libelleParcours(slug) {
        const donnees = await staticJson.get('/parcours/cours.json');
        const parcours = (donnees && Array.isArray(donnees.parcours)) ? donnees.parcours : [];
        return parcours.find(p => p.slug === slug)?.label || slug;
    },

    // ------------------------------------------------------------------------
    // LE PREMIER ÉCRAN — scanner, ou choisir
    // ------------------------------------------------------------------------

    /** Le scan, le code dessous, puis la liste. `ouvrir` : le parcours dont on veut les apprenants, '' pour tous les parcours. */
    async _choix(ouvrir = this._parcoursOuvert) {
        this._parcoursOuvert = ouvrir;
        this._ecran('choix');
        const camera = this._cameraDisponible();
        document.getElementById('btn-scanner').hidden = !camera;
        document.getElementById('lien-code').hidden = !camera;
        document.getElementById('lien-coller').hidden = camera;
        this._message('msg-choix', '');
        // Sans caméra, le code est le geste principal : champ ouvert, prêt à la saisie. Sur un téléphone, il est replié
        // et rien ne prend le curseur : le clavier recouvrirait la liste.
        const form = document.getElementById('form-code');
        form.hidden = camera;
        document.getElementById('lien-code').setAttribute('aria-expanded', String(!camera));
        document.getElementById('champ-code').value = '';
        if (!camera) document.getElementById('champ-code').focus();
        await Promise.all([this._surParcours(ouvrir), this._listes()]);
    },

    _montrerCode() {
        const form = document.getElementById('form-code');
        form.hidden = !form.hidden;
        document.getElementById('lien-code').setAttribute('aria-expanded', String(!form.hidden));
        if (!form.hidden) document.getElementById('champ-code').focus();
    },

    // ------------------------------------------------------------------------
    // LES LISTES — ce qui attend d'abord, et pourquoi le reste n'y est pas
    // ------------------------------------------------------------------------
    // Trois listes sur le même écran : les parcours, les apprenants de toute la salle, ou ceux d'un parcours. Chacune ne
    // montre que ce qui attend une correction ou est en cours ; le reste est compté et expliqué dessous, avec « Tout voir ».
    // Les comptes sont ceux de XEdu (etatCopies.js). Là où il faudrait lire toutes les copies entières pour les avoir
    // (mode Personnel, XEdu de bureau), les listes d'ensemble n'en donnent pas : seul le parcours ouvert est compté.

    async _listes() {
        const slug = this._parcoursOuvert;
        if (!this._vue) try { this._vue = localStorage.getItem(CLE_VUE); } catch (_) { /* stockage refusé */ }
        const vue = slug ? 'parcours:' + slug : this._vue === 'apprenants' ? 'apprenants' : 'parcours';
        document.querySelectorAll('#choix-vues button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));

        // Relue sur place, la liste reste affichée ; une autre liste l'efface.
        if (this._liste?.vue !== vue) {
            this._liste = null;
            this._chercher(false);
            document.getElementById('choix-titre').hidden = true;
            ['choix-manque', 'choix-aide', 'choix-lu'].forEach(id => { document.getElementById(id).textContent = ''; });
            document.getElementById('liste-choix').className = '';
            document.getElementById('liste-choix').innerHTML = '<p>Chargement…</p>';
        }
        this._dessinerHors();   // elles viennent du téléphone : pas de réseau à attendre
        const tour = this._tour = (this._tour || 0) + 1;
        let liste;
        try {
            liste = slug ? await this._apprenantsDuParcours(slug) : vue === 'apprenants' ? await this._tousLesApprenants() : await this._tousLesParcours();
        } catch (e) {
            console.warn('[Correction] liste illisible :', e && e.message);
            liste = { lignes: [], vide: 'Liste illisible pour le moment : vérifiez le réseau.', erreur: true };
        }
        if (tour !== this._tour) return;   // une autre liste a été demandée entre-temps
        this._liste = { vue, ...liste };
        this._dessinerListe();
    },

    /** Les parcours en ligne et l'état de leurs copies : `lu` null si le compter demanderait de tout lire, undefined si illisible. */
    async _parcoursLus() {
        const donnees = await staticJson.get('/parcours/cours.json');
        if (!donnees) throw new Error('cours.json illisible');
        const parcours = Parcours.trierParcours(Parcours.parcoursEnLigne(Array.isArray(donnees.parcours) ? donnees.parcours : []));
        const lire = (p) => EtatCopies.duParcours(p.slug, { siRapide: true }).catch(() => undefined);
        // Le premier dit si ce serveur sait compter ; les autres suivent ensemble.
        const premier = parcours.length ? await lire(parcours[0]) : null;
        const autres = premier === null ? parcours.slice(1).map(() => null) : await Promise.all(parcours.slice(1).map(lire));
        const publies = new Set(parcours.map(p => p.slug));
        window.BarreAppli?.noterAttente(Object.fromEntries(parcours.map((p, i) => [p.slug, i ? autres[i - 1] : premier])), true);
        return { parcours: parcours.map((p, i) => ({ slug: p.slug, label: p.label || p.slug, lu: i ? autres[i - 1] : premier })),
                 absents: this.agent ? this.agent.slugs.filter(s => !publies.has(s)).length : 0 };
    },

    async _tousLesParcours() {
        const { parcours, absents } = await this._parcoursLus();
        const lignes = parcours.map(p => {
            const ligne = { libelle: p.label, action: () => this._choix(p.slug) };
            if (!p.lu) return { ...ligne, rang: 2, tags: p.lu === null ? [] : [['état des copies non lu']] };
            const eleves = p.lu.eleves, b = this._bilan(eleves.flatMap(e => e.chapitres));
            const n = eleves.filter(e => e.chapitres.some(c => c.etat === 'enCours')).length;
            const illisibles = eleves.filter(e => e.illisible).length;
            return { ...ligne, ...this._compte(b, n ? `${n} apprenant${n > 1 ? 's' : ''} en cours` : '', illisibles, b.commences ? 'tout est corrigé' : 'pas commencé') };
        });
        return { type: 'parcours', lignes, lu: this._lecture(parcours.map(p => p.lu)),
            vide: 'Seuls paraissent les parcours avec une réponse à corriger ou un chapitre en cours.',
            aucun: 'Aucun parcours publié.',
            manque: (absents ? `${absents} parcours de cette salle ${absents > 1 ? 'ne sont pas publiés' : 'n\'est pas publié'}. ` : '')
                + 'Un parcours manque ? Il doit être publié' + (this.agent
                    ? ', et ajouté à la salle et à ce téléphone, dans XEdu : Copies à corriger, 📱.' : ' dans XEdu.') };
    },

    async _tousLesApprenants() {
        const { parcours } = await this._parcoursLus();
        const parEleve = new Map();
        await Promise.all(parcours.map(async p => {
            p.eleves = p.lu ? p.lu.eleves : (await storage.get(`${p.slug}:teacher:users_list`) || [])
                .filter(u => u.type !== 'teacher' && u.id !== window.Simulation?.JETON)
                .map(u => ({ jeton: u.id, nom: u.name || u.id, classe: u.class || '', chapitres: [], nonLu: true }));
        }));
        // Le même apprenant dans plusieurs parcours : même jeton ET même nom.
        parcours.forEach(p => p.eleves.forEach(e => {
            const cle = e.jeton + '\n' + e.nom;
            if (!parEleve.has(cle)) parEleve.set(cle, { jeton: e.jeton, nom: e.nom, classe: e.classe, parcours: [] });
            parEleve.get(cle).parcours.push({ slug: p.slug, label: p.label, chapitres: e.chapitres, illisible: e.illisible, nonLu: e.nonLu });
        }));
        const lignes = [...parEleve.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }))
            .map(eleve => this._ligneEleve(eleve));
        return { type: 'apprenants', lignes, lu: this._lecture(parcours.map(p => p.lu)),
            vide: 'Seuls paraissent les apprenants avec une réponse à corriger ou un chapitre en cours.',
            aucun: 'Aucun apprenant dans ces parcours.',
            manque: 'Un apprenant manque ? Il doit être inscrit à un parcours' + (this.agent ? ' de cette salle.' : '.') };
    },

    async _apprenantsDuParcours(slug) {
        const [lu, label] = [await EtatCopies.duParcours(slug), await this._libelleParcours(slug)];
        window.BarreAppli?.noterAttente({ [slug]: lu });
        const lignes = lu.eleves.map(e => this._ligneEleve({ jeton: e.jeton, nom: e.nom, classe: e.classe,
            parcours: [{ slug, label, chapitres: e.chapitres, illisible: e.illisible }] }));
        return { type: 'apprenants', titre: label, lignes, lu: this._lecture([lu]),
            vide: 'Seuls paraissent les apprenants avec une réponse à corriger ou un chapitre en cours.',
            aucun: 'Aucun apprenant dans ce parcours.', manque: 'Un apprenant manque ? Il doit être inscrit à ce parcours.' };
    },

    _ligneEleve(eleve) {
        const chapitres = eleve.parcours.flatMap(p => p.chapitres), b = this._bilan(chapitres);
        const n = chapitres.filter(c => c.etat === 'enCours').length;
        const ligne = { libelle: eleve.nom, classe: eleve.classe, eleve };
        // Sans compte (copies pas lues), l'apprenant reste dans la liste : rien ne dit qu'il n'a rien à corriger.
        if (eleve.parcours.every(p => p.nonLu)) return { ...ligne, rang: 2, tags: [] };
        return { ...ligne, ...this._compte(b, n ? `${n} chapitre${n > 1 ? 's' : ''} en cours` : '', eleve.parcours.filter(p => p.illisible).length) };
    },

    /** Ce qui attend dans ces chapitres : demandes de validation, tout ce qui est à faire, et si un compte manque. */
    _bilan(chapitres) {
        return { demandes: chapitres.reduce((n, c) => n + c.demandes, 0),
                 aFaire: chapitres.reduce((n, c) => n + (c.aFaire ?? c.demandes), 0),
                 inconnus: chapitres.filter(c => c.aFaire === null).length, commences: chapitres.length };
    },

    /** Le détail, les étiquettes, la pastille et le rang d'une ligne : 0 une validation attend, 1 à corriger, 2 en cours, 3 rien. */
    _compte({ demandes, aFaire, inconnus }, enCours, illisibles = 0, rien = 'rien à corriger') {
        const reste = aFaire - demandes, morceaux = [];
        if (demandes) morceaux.push(`${demandes} demande${demandes > 1 ? 's' : ''} de validation`);
        if (reste) morceaux.push(`${reste} à corriger`);
        if (inconnus) morceaux.push(`${inconnus} chapitre${inconnus > 1 ? 's' : ''} à corriger, nombre inconnu`);
        if (!morceaux.length) morceaux.push('rien à corriger');
        if (enCours) morceaux.push(enCours);
        if (illisibles) morceaux.push(`${illisibles} copie${illisibles > 1 ? 's' : ''} illisible${illisibles > 1 ? 's' : ''}`);
        const tags = [demandes && [`${demandes} à valider`, 'urgent'], reste && [`${reste} à corriger`, 'urgent'],
            inconnus && [`${inconnus} chapitre${inconnus > 1 ? 's' : ''} à corriger, nombre inconnu`, 'urgent'], enCours && [enCours],
            illisibles && [`${illisibles} copie${illisibles > 1 ? 's' : ''} illisible${illisibles > 1 ? 's' : ''}`, 'urgent']].filter(Boolean);
        return { tags: tags.length ? tags : [[rien]], rang: demandes ? 0 : aFaire || inconnus ? 1 : enCours || illisibles ? 2 : 3, detail: morceaux.join(', '),
                 pastille: aFaire ? String(aFaire) : inconnus ? '?' : '', urgent: aFaire > 0 || inconnus > 0 };
    },

    _lecture(lus) {
        const faits = lus.filter(Boolean);
        if (!faits.length) return null;
        return { le: faits.map(l => l.luLe).sort()[0], horsLigne: faits.some(l => l.horsLigne) };
    },

    _dessinerListe() {
        const l = this._liste;
        if (!l) return;
        const sansAccent = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const titre = document.getElementById('choix-titre'), champ = document.getElementById('champ-nom');
        titre.hidden = !l.titre;
        titre.textContent = l.titre || '';
        // Dans un parcours, il n'y a pas d'onglets : le champ est là d'office, si la liste est longue.
        const dedans = !!this._parcoursOuvert;
        champ.hidden = dedans ? l.lignes.length < 5 : !this._recherche;
        document.getElementById('choix-vues').hidden = dedans || !champ.hidden;
        document.getElementById('btn-chercher').hidden = dedans;
        const avecHors = l.type === 'parcours' && !dedans && !!this._hors() && !!(this._horsLu() || {}).activites?.length;
        champ.placeholder = l.type !== 'parcours' ? 'Chercher un nom' : avecHors ? 'Parcours ou activité' : 'Chercher un parcours';
        champ.setAttribute('aria-label', avecHors ? 'Chercher un parcours ou une activité' : champ.placeholder);
        const cherche = champ.hidden ? '' : sansAccent(champ.value.trim());
        this._dessinerHors(cherche && ((t) => sansAccent(t).includes(cherche)));
        const tout = !!this._toutVoir[l.type];
        // Une recherche porte sur toute la liste : on doit trouver un parcours ou un apprenant même si rien n'y attend.
        const montrees = l.lignes.filter(x => (cherche ? window.apprenantCorrespond(x.libelle, '', cherche) : tout || x.rang < 3))
            .sort((a, b) => (tout || cherche ? 0 : a.rang - b.rang));

        const zone = document.getElementById('liste-choix');
        zone.innerHTML = '';
        zone.className = montrees.length ? 'co-carte' : '';
        if (!montrees.length) {
            zone.innerHTML = '<div class="sa-bloc-lecture"></div>';
            zone.firstChild.textContent = l.erreur ? l.vide : cherche ? (l.type === 'parcours' ? 'Aucun parcours de ce nom.' : 'Aucun apprenant de ce nom.') : !l.lignes.length ? l.aucun
                : 'Rien à corriger pour le moment. ' + l.vide;
        }
        const eleves = montrees.map(x => x.eleve);
        montrees.forEach((x, i) => this._rang(zone, x.libelle, [x.classe && [x.classe], ...x.tags].filter(Boolean), !x.eleve,
            x.action || (() => this._ouvrirEleve(eleves, i))));

        // Le reste est compté. « Tout voir » le montre, chaque ligne disant pourquoi rien n'y attend, et ce qui peut manquer encore.
        const caches = cherche ? [] : l.lignes.filter(x => !montrees.includes(x)), manque = document.getElementById('choix-manque');
        const s = caches.length > 1 ? 's' : '', sansCompte = l.lignes.length && !l.lu && !l.erreur;
        manque.textContent = '';
        if (caches.length || (tout && !cherche && l.lignes.some(x => x.rang === 3))) {
            this._mot(manque, caches.length ? `${caches.length} ${l.type === 'parcours' ? 'parcours' : 'apprenant' + s} non affiché${s}` : '');
            this._lien(manque, tout ? 'Ne voir que ce qui attend' : 'Tout voir', () => {
                this._toutVoir[l.type] = !tout;
                this._dessinerListe();
            });
        }
        // Pas de compte d'ensemble ici : le dire, plutôt que de laisser croire que rien n'attend.
        document.getElementById('choix-aide').textContent = cherche ? '' : [sansCompte && 'Ce qui attend se compte en ouvrant un parcours.',
            (tout || !caches.length) && l.manque].filter(Boolean).join(' ');
        const lu = document.getElementById('choix-lu');
        lu.textContent = '';
        this._mot(lu, l.lu ? `Lu à ${this._heure(l.lu.le)}${l.lu.horsLigne ? ', sans réseau depuis' : ''}` : '');
        this._lien(lu, l.erreur ? 'Réessayer' : 'Actualiser', () => this._listes());
    },

    /** La recherche ouverte à la place des onglets, ou refermée ; elle s'ouvre toujours vide. */
    _chercher(oui) {
        this._recherche = oui;
        const champ = document.getElementById('champ-nom'), bouton = document.getElementById('btn-chercher');
        champ.value = '';
        champ.hidden = !oui;
        document.getElementById('choix-vues').hidden = oui || !!this._parcoursOuvert;
        bouton.hidden = !!this._parcoursOuvert;
        bouton.innerHTML = dessinListe(oui ? 'croix' : 'loupe');
        bouton.setAttribute('aria-label', oui ? 'Fermer la recherche' : 'Chercher');
    },

    /** Une ligne d'une carte : la pastille (parcours, activité), le nom, ses étiquettes. */
    _rang(conteneur, libelle, tags, pastille, action) {
        const bouton = document.createElement('button');
        bouton.type = 'button';
        bouton.className = 'co-rang';
        if (pastille) {
            const mots = libelle.match(/[\p{L}\p{N}]+/gu) || ['?'], forts = mots.filter(m => m.length > 3 || /\p{Lu}|\p{N}/u.test(m));
            const [fond, encre] = TEINTES[[...libelle].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7) % TEINTES.length];
            const p = document.createElement('span');
            p.className = 'co-initiales';
            p.setAttribute('aria-hidden', 'true');
            p.style.background = fond;
            p.style.color = encre;
            p.textContent = (forts.length ? forts : mots).slice(0, 2).map(m => [...m][0]).join('').toUpperCase();
            bouton.append(p);
        }
        const texte = document.createElement('span'), nom = document.createElement('strong');
        nom.textContent = libelle;
        texte.append(nom);
        if (tags.length) {
            const zone = document.createElement('span');
            zone.className = 'co-tags';
            tags.forEach(([mot, sorte]) => {
                const t = document.createElement('span');
                t.className = 'co-tag' + (sorte ? ' co-tag-' + sorte : '');
                t.textContent = mot;
                zone.append(t);
            });
            texte.append(zone);
        }
        bouton.append(texte);
        bouton.insertAdjacentHTML('beforeend', dessinListe('suite'));
        bouton.addEventListener('click', action);
        conteneur.append(bouton);
        return bouton;
    },

    // ------------------------------------------------------------------------
    // HORS PARCOURS — projet, participation, travail sur un autre site (lot 4)
    // ------------------------------------------------------------------------
    // Elles ne sont que dans le fichier du formateur, jamais sur le serveur : « Apprenants », qui l'a lu, en laisse la liste
    // dans ce téléphone et ouvre l'activité choisie. Seulement pour la salle de ce fichier, si elle reçoit les remarques.

    /** L'adresse d'« Apprenants » pour cette salle ; null là où il n'y a pas de remarque possible (mode Personnel, bureau, GitHub). */
    _hors() {
        const a = this.agent;
        if (!a || new URL(a.api).origin !== window.location.origin) return null;
        // Aucun fichier ouvert sur ce téléphone (un évaluateur accompagnateur) : rien à proposer (29/12/2026, appliXedu.js).
        try { if (!localStorage.getItem('xedu_suivi_v1')) return null; } catch (_) { return null; }
        const s = SessionAgent.salles().find(x => x.api === a.api && x.salle.idSalle === a.salle);
        return s && s.salle.remarques ? SessionAgent.adressePage('mesApprenants.html', a.api, a.salle) : null;
    },

    /** Ce qu'« Apprenants » a relevé pour le fichier de cette salle ; null s'il n'a pas été ouvert ici. */
    _horsLu() {
        try {
            const lu = JSON.parse(localStorage.getItem(CLE_HORS));
            return lu && lu.idDocument === this.agent.salle ? lu : null;
        } catch (_) { return null; }
    },

    /** Le lecteur de la dernière lecture gardée par « Apprenants », chargé seulement quand il sert. */
    _chargerLecture() {
        return this._lecteur = this._lecteur || (async () => {
            for (const nom of ['reglesSuivi', 'lectureSuivi']) await new Promise((ok, non) => {
                const s = document.createElement('script');
                s.src = `${window.BASE || ''}/src/js/atelier/${nom}.js`;
                s.onload = ok;
                s.onerror = non;
                document.head.append(s);
            });
        })().catch((e) => { this._lecteur = null; throw e; });
    },

    /** Pas de liste, ou celle d'un autre jour : la refaire d'après la lecture gardée par « Apprenants », une fois par page. */
    async _releverHors() {
        const lu = this._horsLu();
        if (this._horsReleve || (lu && lu.jour === new Date().toLocaleDateString('sv'))) return;
        this._horsReleve = 'en cours';
        try {
            await this._chargerLecture();
            await window.LectureSuivi.relever(this.agent.salle);
        } catch (e) { console.info('[hors parcours] lecture gardée non relue :', (e && e.message) || 'script absent'); }
        this._horsReleve = 'faite';
        this._liste ? this._dessinerListe() : this._dessinerHors();
    },

    _dessinerHors(trouve = null) {
        const bloc = document.getElementById('hors'), zone = document.getElementById('hors-liste'), manque = document.getElementById('hors-manque');
        const adresse = !this._parcoursOuvert && this._vue !== 'apprenants' && this._hors();
        bloc.hidden = !adresse;
        if (!adresse) return;
        this._releverHors();
        if (this._horsReleve === 'en cours') { bloc.hidden = true; return; }   // un instant : pas de message qui clignote
        const lu = this._horsLu(), note = document.getElementById('hors-note');
        note.textContent = '';
        zone.innerHTML = manque.textContent = document.getElementById('hors-nombre').textContent = '';
        zone.className = 'co-carte';
        const versApprenants = (ou, mot, ancre = '') => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sa-bouton sa-bouton-secondaire';
            b.textContent = mot;
            b.addEventListener('click', () => { window.location.href = adresse + ancre; });
            ou.append(b);
        };
        // La lecture gardée est d'avant les remarques : la liste se consulte, mais rien ne peut encore s'écrire.
        if (lu && !lu.ecrire && !trouve) {
            this._mot(note, 'Pour écrire des remarques, ce téléphone doit relire votre fichier. Si ce message reste, enregistrez d\'abord le fichier dans XEdu.');
            versApprenants(note, 'Relire mon fichier', '#fichier');
        }
        if (!lu || !lu.activites.length) {
            if (trouve) { bloc.hidden = true; return; }
            zone.className = 'co-carte co-mot';
            const p = document.createElement('p');
            p.textContent = lu ? 'Aucune activité hors parcours dans ce fichier, sur la période choisie.'
                : 'Projet, participation, travail sur un autre site : choisissez le fichier de cette salle, ses activités viendront ici.';
            zone.append(p);
            if (!lu) versApprenants(zone, 'Choisir mon fichier');
            return;
        }
        const tout = !!this._toutVoir.hors, montrees = lu.activites.filter(x => (trouve ? trouve(x.titre) : tout || !x.finie));
        if (trouve && !montrees.length) { bloc.hidden = true; return; }
        document.getElementById('hors-nombre').textContent = montrees.length;
        const cejour = lu.jour === new Date().toLocaleDateString('sv');   // relevé hier : aucune remarque aujourd'hui
        montrees.forEach(x => this._rang(zone, x.titre, [[x.classe], cejour && x.faits && [`${x.faits} / ${x.n} aujourd'hui`, 'fait']].filter(Boolean), true, () => {
            window.location.href = adresse + '#' + new URLSearchParams({ act: x.act, cl: x.cl });
        }));
        if (!montrees.length) zone.className = '';
        const finies = lu.activites.filter(x => x.finie).length, s = finies > 1 ? 's' : '';
        if (!trouve && finies) {
            this._mot(manque, tout ? '' : `${finies} activité${s} terminée${s}`);
            this._lien(manque, tout ? 'Cacher les terminées' : 'Tout voir', () => { this._toutVoir.hors = !tout; this._dessinerHors(); });
        }
    },

    _mot(conteneur, texte) {
        const mot = document.createElement('span');
        mot.textContent = texte;
        conteneur.append(mot);
    },

    _heure(iso) {
        const d = new Date(iso);
        return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
    },

    _lien(conteneur, texte, action) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sa-lien';
        b.textContent = texte;
        b.addEventListener('click', action);
        conteneur.append(b);
        return b;
    },

    /** Une ligne de liste : le nom, le détail dessous, et la pastille de ce qui attend. */
    _ligne(conteneur, libelle, detail, { pastille, urgent } = {}, action) {
        const bouton = document.createElement('button');
        bouton.type = 'button';
        bouton.className = 'sa-choix sa-compte';
        const texte = document.createElement('span');
        texte.textContent = libelle;
        if (detail) {
            const petit = document.createElement('small');
            petit.textContent = detail;
            texte.append(petit);
        }
        bouton.append(texte);
        if (pastille) {
            const p = document.createElement('span');
            p.className = 'sa-pastille' + (urgent ? ' sa-pastille-urgente' : '');
            p.textContent = pastille;
            bouton.append(p);
        }
        bouton.addEventListener('click', action);
        conteneur.append(bouton);
        return bouton;
    },

    // ------------------------------------------------------------------------
    // RÉSOLUTION DU CODE
    // ------------------------------------------------------------------------

    /**
     * Le code de validation dicté par l'apprenant, avec ou sans parcours choisi. Il est une adresse pure (30 bits d'aléa,
     * cf. atelierCodes.js) : le parcours n'est que dans la clé qui le porte (slug:atelier:code_XXX). On lit celle du
     * parcours choisi ; ailleurs, on balaie les clés — même principe que simulation.js.purger().
     */
    async _chercherCode() {
        const code = AtelierCodes.normaliser(document.getElementById('champ-code').value);
        if (code.length !== AtelierCodes.LONGUEUR_CODE_VALIDATION) {
            return this._message('msg-choix', `Un code de validation compte ${AtelierCodes.LONGUEUR_CODE_VALIDATION} caractères.`);
        }
        this._message('msg-choix', 'Recherche…', 'attente');

        let ticket = this.slug ? await storage.get(AtelierCodes.cleCodeValidation(this.slug, code)) : null;
        if (!ticket) {
            const suffixe = `:atelier:code_${code}`;
            let cles = [];
            try { cles = await storage.keys() || []; } catch (_) {}
            const cle = cles.find(k => k.endsWith(suffixe));
            ticket = cle ? await storage.get(cle) : null;
            if (ticket) {
                await this._surParcours(cle.slice(0, cle.length - suffixe.length));
            }
        }
        if (!ticket) {
            return this._message('msg-choix', 'Code introuvable. Si le réseau vient de tomber, passez par la liste.');
        }
        this._message('msg-choix', '');
        await this._ouvrir(ticket.token, ticket.chapitreId, ticket.questionId, code);
    },

    // ------------------------------------------------------------------------
    // SCAN D'UN QRCODE DE QUESTION
    // ------------------------------------------------------------------------

    /**
     * Écran de scan. La caméra n'est proposée que là où elle peut fonctionner : dans
     * XSpro la page tourne en file: sous Electron, et aucune permission média n'y est
     * accordée — on s'en tient au collage, qui marche partout.
     */
    _scan() {
        const camera = document.getElementById('scan-camera');
        const possible = this._cameraDisponible();
        camera.hidden = !possible;
        document.getElementById('scan-coller').open = !possible;
        this._message('msg-scan', '');
        this._message('msg-scan-camera', '');   // sinon on revient sur le message du passage précédent
        this._ecran('scan');
        // La caméra démarre d'elle-même : « Scanner » a déjà été touché. Le bouton ne sert qu'à la relancer.
        if (possible) this._demarrerCamera(); else document.getElementById('champ-charge').focus();
    },

    _cameraDisponible() {
        return !window.IS_ELECTRON && !!navigator.mediaDevices?.getUserMedia;
    },

    /**
     * Le décodeur pèse 250 Ko, pour un geste que la plupart des ouvertures de l'outil ne
     * feront pas : on ne le charge qu'au moment où la caméra démarre.
     */
    _chargerDecodeur() {
        if (typeof window.jsQR === 'function') return Promise.resolve(true);
        if (this._decodeur) return this._decodeur;

        this._decodeur = new Promise(resolve => {
            const balise = document.createElement('script');
            balise.src = `${window.BASE || ''}/src/js/vendor/jsqr.js`;
            balise.onload = () => resolve(typeof window.jsQR === 'function');
            balise.onerror = () => {
                // Ne pas mémoriser l'échec : un chargement raté (réseau, chemin) rendrait
                // le bouton définitivement inerte pour toute la session.
                this._decodeur = null;
                resolve(false);
            };
            document.head.appendChild(balise);
        });
        return this._decodeur;
    },

    /**
     * Ouvre la question désignée par la charge d'un QRCode.
     *
     * Contrairement au code de validation, la charge ne suppose aucun ticket en base :
     * elle désigne n'importe quelle question de n'importe quel apprenant, qu'il ait ou
     * non demandé une validation. Elle porte son propre parcours, donc on peut arriver
     * ici sans en avoir choisi un.
     */
    async _ouvrirCharge(chaine) {
        const charge = window.QRCharge?.lire(chaine);
        if (!charge) {
            this._message('msg-scan', "Ce n'est pas le QR code d'une question.");
            return false;
        }

        const salle = this._salleDuParcours(charge.slug, chaine);
        if (salle === 'ailleurs') return false;   // la page se rouvre sur la salle qui suit ce parcours
        if (salle === null) {
            this._message(this._zoneMessage(),
                          "Ce parcours n'est pas suivi par les salles de ce téléphone.");
            return false;
        }
        await this._surParcours(charge.slug);

        this._message(this._zoneMessage(), 'Recherche…', 'attente');
        const apprenants = await storage.get(`${this.slug}:teacher:users_list`) || [];
        const token = await QRCharge.resoudre(this.slug, charge.empreinte, apprenants);
        if (!token) {
            this._message(this._zoneMessage(),
                          'Apprenant introuvable dans ce parcours.');
            return false;
        }

        // On ne coupe la caméra qu'une fois la question réellement ouverte : si _ouvrir
        // échoue, il faut pouvoir viser un autre écran sans rien relancer.
        const ouvert = await this._ouvrir(token, charge.chapitreId, charge.questionId, null, 'scan');
        if (!ouvert) return false;

        this._couperCamera();
        this._message('msg-scan', '');
        document.getElementById('champ-charge').value = '';
        return true;
    },

    /**
     * Boucle de lecture caméra. Elle ne s'arrête QUE si une question s'est réellement
     * ouverte : lire une charge ne suffit pas, encore faut-il qu'elle désigne quelqu'un.
     * Sans cette distinction, un scan dont l'apprenant est introuvable laissait la vidéo
     * tourner sans plus rien décoder — image vivante, lecteur mort, aucun signe.
     */
    async _demarrerCamera() {
        // Déjà en marche, ou en train de démarrer : un second flux fuiterait le premier.
        if (this.flux || this._demarrage) return;
        this._demarrage = true;
        try { await this._ouvrirCamera(); } finally { this._demarrage = false; }
    },

    async _ouvrirCamera() {

        const bouton = document.getElementById('btn-scan-demarrer');
        this._message('msg-scan-camera', 'Préparation…', 'attente');
        if (!await this._chargerDecodeur()) {
            return this._message('msg-scan-camera', 'Lecteur de QR code indisponible.');
        }

        const video = document.getElementById('scan-video');
        const toile = document.createElement('canvas');
        const contexte = toile.getContext('2d', { willReadFrequently: true });

        try {
            const flux = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' }
            });
            // L'écran a pu être quitté pendant la demande d'autorisation : la caméra ne reste pas allumée pour rien.
            if (document.hidden || document.querySelector('[data-ecran="scan"]').hidden) {
                flux.getTracks().forEach(piste => piste.stop());
                return this._message('msg-scan-camera', '');
            }
            this.flux = flux;
            video.srcObject = this.flux;
            await video.play();
        } catch (e) {
            this._couperCamera();   // un play() refusé laisserait la caméra allumée
            return this._message('msg-scan-camera', "Caméra indisponible : " + e.message);
        }

        bouton.hidden = true;
        this._message('msg-scan-camera', 'Visez le QR code de la question.', 'info');

        const lire = () => {
            if (!this.flux) return;                       // écran quitté
            if (!this._lectureEnCours && video.readyState === video.HAVE_ENOUGH_DATA) {
                toile.width = video.videoWidth;
                toile.height = video.videoHeight;
                contexte.drawImage(video, 0, 0, toile.width, toile.height);
                const image = contexte.getImageData(0, 0, toile.width, toile.height);
                const lu = jsQR(image.data, image.width, image.height);
                if (lu?.data && window.QRCharge?.lire(lu.data)) {
                    // Une résolution à la fois : sans ce drapeau, les images suivantes
                    // relanceraient la même charge pendant que la première est en vol.
                    this._lectureEnCours = true;
                    this._ouvrirCharge(lu.data)
                        .catch(() => false)
                        .then(ouvert => {
                            this._lectureEnCours = false;
                            if (!ouvert && this.flux) requestAnimationFrame(lire);
                        });
                    return;
                }
                if (lu?.data) this._message('msg-scan-camera', "Ce n'est pas le QR code d'une question.");
            }
            requestAnimationFrame(lire);
        };
        requestAnimationFrame(lire);
    },

    _couperCamera() {
        this._lectureEnCours = false;
        const bouton = document.getElementById('btn-scan-demarrer');
        if (bouton) bouton.hidden = false;
        if (!this.flux) return;
        this.flux.getTracks().forEach(piste => piste.stop());
        this.flux = null;
        const video = document.getElementById('scan-video');
        if (video) video.srcObject = null;
    },

    // ------------------------------------------------------------------------
    // UN APPRENANT — ses parcours s'il en a plusieurs, puis ses questions
    // ------------------------------------------------------------------------
    // Le chemin sans QR code ni code : devant un écran en veille, ou depuis son bureau. « ‹ nom › » passe d'un apprenant à
    // l'autre, dans la liste d'où l'on vient, sans y remonter.

    _niveau(titre, retour, ici) {
        this._listeOuverte = ici;   // une question ouverte d'ici y revient
        document.getElementById('repli-titre').textContent = titre;
        document.getElementById('repli-manque').textContent = '';
        this._message('msg-repli', '');
        if (window.BarreAppli) BarreAppli.retour(retour);
        return document.getElementById('liste-apprenants');
    },

    _ouvrirEleve(eleves, i) {
        this._file = { eleves, i };
        const eleve = eleves[i], choix = document.getElementById('repli-qui');
        choix.innerHTML = '';
        eleves.forEach((e, n) => choix.add(new Option(e.nom + (n === i ? ' ▾' : ''), n, false, n === i)));
        document.querySelectorAll('#repli-nav button').forEach(b => { b.disabled = !eleves[i + Number(b.dataset.pas)]; });
        choix.disabled = eleves.length < 2;
        const ouverts = this._parcoursAMontrer(eleve);
        if (ouverts.length === 1) return this._copie(ouverts[0].slug, eleve, () => this._choix());
        this._sesParcours(eleve);
    },

    _changerEleve(pas, i = this._file.i + pas) {
        if (this._file.eleves[i]) this._ouvrirEleve(this._file.eleves, i);
    },

    /** Ses parcours où quelque chose attend ou est en cours ; tous, si aucun ou si le filtre est levé. */
    _parcoursAMontrer(eleve) {
        const actifs = eleve.parcours.filter(p => p.nonLu || p.illisible || p.chapitres.some(c => c.etat !== 'solde'));
        return actifs.length && !this._toutVoir.apprenants ? actifs : eleve.parcours;
    },

    /** Relu au retour d'une copie : ce qu'on vient d'y corriger n'attend plus. Sans réseau, le compte d'avant reste. */
    async _relireEleve(eleve) {
        await Promise.all(eleve.parcours.map(async p => {
            const lu = await EtatCopies.duParcours(p.slug, { siRapide: true }).catch(() => null);
            const e = lu?.eleves.find(x => x.jeton === eleve.jeton);
            if (e) Object.assign(p, { chapitres: e.chapitres, illisible: e.illisible, nonLu: false });
        }));
    },

    _sesParcours(eleve) {
        const ici = async () => { await this._relireEleve(eleve); this._sesParcours(eleve); }, montres = this._parcoursAMontrer(eleve);
        this._ecran('repli');
        const liste = this._niveau('Choisir un parcours', () => this._choix(), ici);
        this._tourCopie = (this._tourCopie || 0) + 1;
        liste.innerHTML = '';
        montres.forEach(p => {
            const n = p.chapitres.filter(c => c.etat === 'enCours').length;
            const compte = p.nonLu ? { detail: '' } : this._compte(this._bilan(p.chapitres), n ? `${n} chapitre${n > 1 ? 's' : ''} en cours` : '', p.illisible ? 1 : 0);
            this._ligne(liste, p.label, compte.detail, compte, () => this._copie(p.slug, eleve, ici));
        });
        const caches = eleve.parcours.length - montres.length, manque = document.getElementById('repli-manque');
        if (!caches) return;
        manque.append(`${caches} parcours non affiché${caches > 1 ? 's' : ''} : rien à corriger ni en cours. `);
        this._lien(manque, 'Tout voir', () => { this._toutVoir.apprenants = true; this._sesParcours(eleve); });
    },

    /**
     * La copie d'un apprenant dans le parcours courant, chapitre par chapitre : [{ chapitre, copie, etat, introuvable }].
     * `chapitre` est celui de SA copie (sa version), `questions` celles qu'il a reçues ; un chapitre pas commencé a `etat` null.
     */
    async _detailCopie(token) {
        const [chapitres, progression, reglages] = await Promise.all([this._chapitres(), storage.get(this._cleProgression(token)),
            storage.get(`${this.slug}:config:chapter_config`)]);
        const introuvables = new Set(await VersionsChapitres.precharger(VersionsChapitres.pairesDeLaProgression(chapitres, progression)));
        return chapitres.map(publie => {
            const copie = progression?.chapters?.[publie.id], introuvable = introuvables.has(copie?.versionChapitre);
            const chapitre = VersionsChapitres.configDeLaCopie(publie, copie);
            const etat = copie ? EtatCopies.duChapitre(copie, chapitre, reglages?.[publie.id], token, introuvable) : null;
            const questions = questionsDuChapitre(publie, copie).map(question =>
                ({ question, donnees: copie?.questions?.[question.id], etat: etat?.questions[question.id] || 'sansReponse' }));
            return { chapitre, copie, etat, introuvable, questions };
        });
    },

    /** Ses questions sur un seul écran, groupées par chapitre : celles qui attendent, ou toutes. */
    async _copie(slug, eleve, retour) {
        const ici = () => this._copie(slug, eleve, retour), tour = this._tourCopie = (this._tourCopie || 0) + 1;
        this._ecran('repli');
        const liste = this._niveau(eleve.parcours.find(p => p.slug === slug)?.label || slug, retour, ici);
        liste.innerHTML = '<p>Chargement…</p>';
        let detail;
        try {
            await this._surParcours(slug);
            detail = await this._detailCopie(eleve.jeton);
        } catch (e) {
            if (tour !== this._tourCopie) return;
            liste.innerHTML = '';
            return this._message('msg-repli', 'Copie illisible pour le moment : vérifiez le réseau.');
        }
        if (tour !== this._tourCopie) return;   // on est déjà passé à un autre apprenant

        const tout = !!this._toutVoir.questions, caches = { corrigee: 0, sansReponse: 0 };
        let montrees = 0;
        liste.innerHTML = '';
        detail.forEach(({ chapitre, copie, etat, introuvable, questions }) => {
            const attendues = questions.filter(q => !(q.etat in caches));
            questions.forEach(q => { if (etat && q.etat in caches) caches[q.etat]++; });
            if (!tout && !attendues.length && !introuvable && !etat?.retirees && etat?.etat !== 'enCours') return;
            montrees++;
            const titre = document.createElement('div');
            titre.className = 'sa-chapitre';
            titre.innerHTML = '<h3></h3>';
            titre.firstChild.textContent = `${chapitre.title || chapitre.id}, ${this._libelleChapitre(etat)}`;
            if (etat && copie && this._peutSuivre()) this._lien(titre, 'Suivi', () =>
                this._suivi(eleve.jeton, chapitre.id, eleve.nom, chapitre.title || chapitre.id, ici))
                .setAttribute('aria-label', `Suivi du chapitre ${chapitre.title || chapitre.id} : bonus, pénalité, remarque`);
            liste.append(titre);
            if (introuvable) return this._phrase(liste, 'La version de ce chapitre n\'a pas pu être chargée : ses questions ne sont pas affichées. Réessayez dans un instant.');

            let zone = liste;
            if (tout && !attendues.length && questions.length) {   // rien n'y attend : replié
                zone = document.createElement('details');
                zone.className = 'sa-details';
                zone.innerHTML = '<summary></summary>';
                zone.firstChild.textContent = `${questions.length} question${questions.length > 1 ? 's' : ''}`;
                liste.append(zone);
            }
            (tout ? questions : attendues).forEach(q => this._ligne(zone, q.question.title || q.question.id, this._libelleQuestion(q),
                q.etat === 'demande' ? { pastille: 'À valider', urgent: true } : q.etat === 'aCorriger' ? { pastille: 'À corriger', urgent: true } : {},
                () => this._ouvrir(eleve.jeton, chapitre.id, q.question.id, q.donnees?.codeValidation || null)));
            if (!tout && !attendues.length && !etat.retirees) this._phrase(liste, 'Aucune réponse à corriger pour l\'instant.');
            if (etat?.retirees) this._phrase(liste, `${etat.retirees} question${etat.retirees > 1 ? 's' : ''} à corriger ${etat.retirees > 1 ? 'ne sont' : 'n\'est'} plus dans ce chapitre : dans XEdu, Progression apprenant.`);
        });

        if (!montrees) this._phrase(liste, detail.length ? 'Rien à corriger pour cet apprenant dans ce parcours.' : 'Aucun chapitre dans ce parcours.');
        const manque = document.getElementById('repli-manque'), n = caches.corrigee + caches.sansReponse;
        const vierges = detail.filter(d => !d.etat).length;
        if (!tout && (n || vierges)) {
            const s = (x) => (x > 1 ? 's' : '');
            manque.append([n && `${n} question${s(n)} non affichée${s(n)} : ` + [caches.corrigee && `${caches.corrigee} déjà corrigée${s(caches.corrigee)}`,
                caches.sansReponse && `${caches.sansReponse} sans réponse`].filter(Boolean).join(', ') + '.',
                vierges && `${vierges} chapitre${s(vierges)} pas commencé${s(vierges)}.`].filter(Boolean).join(' ') + ' ');
        }
        if (tout || n || vierges) this._lien(manque, tout ? 'Ne voir que ce qui attend' : 'Tout voir', () => { this._toutVoir.questions = !tout; ici(); });
    },

    _phrase(conteneur, texte) {
        const p = document.createElement('p');
        p.className = 'sa-note';
        p.textContent = texte;
        conteneur.append(p);
    },

    _libelleChapitre(etat) {
        if (!etat) return 'pas commencé';
        if (etat.publie) return 'corrigé et publié';
        return etat.rendu ? 'rendu' : etat.etat === 'solde' ? 'non rendu' : 'en cours';
    },

    _libelleQuestion({ question, donnees, etat }) {
        const points = `${this._nombre(question.points)} point${question.points > 1 ? 's' : ''}`, donnee = ResteACorriger.reponseSaisie(donnees);
        if (etat === 'demande') return `validation demandée, ${points}`;
        if (etat === 'aCorriger') return `${donnee ? 'réponse à corriger' : 'sans réponse à l\'écran'}, ${points}`;
        if (etat === 'repondue') return `réponse donnée, copie pas encore rendue, ${points}`;
        if (etat === 'corrigee') return typeof donnees?.teacherScore === 'number'
            ? `corrigée, ${this._nombre(donnees.teacherScore)} sur ${this._nombre(question.points)}` : `corrigée automatiquement, ${points}`;
        return `sans réponse, ${points}`;
    },

    async _chapitres() {
        const donneesCours = await staticJson.get('/parcours/cours.json');
        const parcours = donneesCours?.parcours?.find(p => p.slug === this.slug);
        return parcours?.chapitres || [];
    },

    async _attentes(token) {
        const progression = await storage.get(this._cleProgression(token));
        const donneesCours = await staticJson.get('/parcours/cours.json');
        const parcours = donneesCours?.parcours?.find(p => p.slug === this.slug);
        const attentes = [];

        Object.entries(progression?.chapters || {}).forEach(([chapitreId, chapitre]) => {
            const configChapitre = parcours?.chapitres?.find(c => String(c.id) === String(chapitreId));
            Object.entries(chapitre.questions || {}).forEach(([questionId, donnees]) => {
                if (!EtatCopies.demandeOuverte(donnees)) return;
                const question = configChapitre?.questions?.find(q => q.id === questionId);
                if (!question) return;
                attentes.push({
                    chapitreId,
                    titreChapitre: configChapitre?.title || `Chapitre ${chapitreId}`,
                    question,
                    donnees
                });
            });
        });

        return attentes;
    },

    _cleProgression(token) {
        return `${this.slug}:${token}:student_${token}_progress`;
    },

    // ------------------------------------------------------------------------
    // ÉVALUATION
    // ------------------------------------------------------------------------

    async _ouvrir(token, chapitreId, questionId, code, origine = null) {
        const progression = await storage.get(this._cleProgression(token));
        const zone = this._zoneMessage();
        if (!progression) {
            this._message(zone, 'Progression de cet apprenant introuvable.');
            return false;
        }

        const donneesCours = await staticJson.get('/parcours/cours.json');
        const parcours = donneesCours?.parcours?.find(p => p.slug === this.slug);
        const chapitrePublie = parcours?.chapitres?.find(c => String(c.id) === String(chapitreId));
        // 📌 La question se lit dans la version du chapitre de CETTE copie (lot 3, 04/12/2026) : la consigne
        // que l'apprenant a eue sous les yeux, même republiée depuis.
        const entreeCopie = progression.chapters?.[chapitreId];
        let chapitre = chapitrePublie;
        if (chapitrePublie && window.VersionsChapitres) {
            const versionCopie = await window.VersionsChapitres.pourLaCopie(chapitrePublie, entreeCopie);
            if (versionCopie.introuvable) {
                this._message(zone, "La version du chapitre de cette copie n'a pas pu être chargée : réessayez dans un instant.");
                return false;
            }
            chapitre = versionCopie.config;
        }
        const question = chapitre?.questions?.find(q => q.id === questionId);
        if (!question) {
            this._message(zone, 'Question introuvable dans ce parcours.');
            return false;
        }
        // Tirage : une question que cet apprenant n'a pas reçue ne se corrige pas.
        const tirees = progression.chapters?.[chapitreId]?.questionsTirees;
        if (Array.isArray(tirees) && !tirees.map(String).includes(String(questionId))) {
            this._message(zone, "Cette question n'a pas été tirée pour cet apprenant : rien à corriger.");
            return false;
        }

        const apprenants = await storage.get(`${this.slug}:teacher:users_list`) || [];
        const apprenant = apprenants.find(u => u.id === token);
        const donnees = progression.chapters?.[chapitreId]?.questions?.[questionId] || {};

        // Le rituel de l'AR n'a de sens que sur une consigne d'un chapitre joué en Atelier.
        // Partout ailleurs on corrige directement, comme depuis le tableau de bord.
        const estConsigne = question.type === 'ouverte'
                         && question.correctionType === 'manuel'
                         && question.rule !== REGLE_HORS_CONSIGNE;
        const modeAtelier = await this._modeAtelier(progression, chapitreId);

        const proposer = this._doitProposer(origine, estConsigne && modeAtelier);
        this.contexte = { token, chapitreId, questionId, question, code, donnees,
                          estConsigne, modeAtelier, proposer,
                          nom: apprenant?.name || token, classe: apprenant?.class || '', titreChapitre: chapitre?.title || '', chapitre };

        document.getElementById('eval-apprenant').textContent =
            `${apprenant?.name || token}${apprenant?.class ? ' · ' + apprenant.class : ''}`;
        document.getElementById('eval-chapitre').textContent = chapitre?.title || '';
        document.getElementById('eval-consigne').innerHTML = question.questionTextHtml || question.questionText || '';

        // Le titre suivait la visibilité du bloc : « Critères de réussite » s'affichait
        // au-dessus du vide dès que la question n'en portait pas.
        document.getElementById('eval-criteres').innerHTML = question.hintHtml || '';
        document.getElementById('eval-bloc-criteres').hidden = !question.hintHtml;

        // « Compte rendu » est le vocabulaire du rituel Atelier ; ailleurs c'est une réponse.
        const rituel = estConsigne && modeAtelier && !proposer;
        this.contexte.rituel = rituel;
        document.getElementById('eval-titre-reponse').textContent =
            rituel ? "Compte rendu de l'apprenant" : "Réponse de l'apprenant";
        // Avant le correctif du 2026-10-05, l'auto-positionnement pouvait remplacer le
        // compte rendu (voir AtelierQuestion._compteRenduPerdu) : ne pas le montrer comme
        // s'il s'agissait du travail de l'apprenant.
        const perdu = ['acquis', 'en_cours', 'non_acquis'].includes(donnees.answer);
        const blocCompteRendu = document.getElementById('eval-compte-rendu');
        if (!perdu && window.ReponseFormatee?.estFormatee(donnees) && donnees.answer) {
            // ✎ L'apprenant a laissé « Aperçu formaté » : rendu nettoyé, repère qui rebascule au brut.
            blocCompteRendu.innerHTML = window.ReponseFormatee.afficherReponse(donnees.answer, true);
        } else {
            blocCompteRendu.textContent = perdu
                ? '— compte rendu non enregistré (seul l\'auto-positionnement a été transmis) : à faire ressaisir —'
                : donnees.answer
                  || (rituel ? '— aucun compte rendu enregistré —' : '— aucune réponse enregistrée —');
        }
        // L'auto-positionnement est un geste du rituel Atelier : hors de ce rituel il
        // n'existe pas, et afficher « Il s'estime : — » ne ferait qu'encombrer.
        document.getElementById('eval-bloc-positionnement').hidden = !(estConsigne && modeAtelier);
        document.getElementById('eval-positionnement').textContent =
            this._libelleNiveau(donnees.autoPositionnement);

        const points = document.getElementById('champ-points');
        points.max = question.points;
        points.value = donnees.teacherScore ?? donnees.arPoints ?? question.points;
        document.getElementById('eval-bareme').textContent = `sur ${this._nombre(question.points)}`;
        document.getElementById('champ-appreciation').value =
            donnees.teacherComment || donnees.arAppreciation || '';

        // 📱 Écriture mixte : la note part en proposition, et le suivi du chapitre (qui s'écrit) se tait.
        this._etatEnregistre(false);
        document.getElementById('lien-suivi').hidden = proposer || !entreeCopie || !this._peutSuivre();

        // Réévaluation : le précédent AR cessera de fonctionner dès que le nouveau sera émis.
        const avis = document.getElementById('eval-deja');
        avis.hidden = !donnees.arHash && donnees.manualCorrectionStatus !== 'corrected';
        if (donnees.arHash) {
            avis.textContent = donnees.arSaisiAt
                ? 'Cette consigne a déjà été validée par l\'apprenant. Valider remplacera les points.'
                : 'Un AR a déjà été donné et n\'a pas encore été saisi. Valider remplacera les points et l\'annulera.';
        } else if (donnees.manualCorrectionStatus === 'corrected') {
            avis.textContent = this._avisDejaCorrigee(donnees);
        }

        this._message('msg-eval', '');
        this._ecran('eval');
        return true;   // la boucle caméra s'en sert pour savoir si elle peut s'arrêter
    },

    /**
     * Un seul passage doit suffire : on montre les autres consignes prêtes du même
     * apprenant — une fois la correction enregistrée, pour ne pas charger l'écran de
     * notation.
     */
    async _autresAttentes(token, questionIdCourante, idZone) {
        const zone = document.getElementById(idZone);
        const attentes = (await this._attentes(token)).filter(a => a.question.id !== questionIdCourante);

        if (!attentes.length) {
            zone.hidden = true;
            return;
        }

        zone.hidden = false;
        zone.innerHTML = `<div class="sa-sous-titre">Autres consignes prêtes pour cet apprenant</div>`;
        attentes.forEach(attente => {
            const bouton = document.createElement('button');
            bouton.type = 'button';
            bouton.className = 'sa-choix sa-choix-discret';
            bouton.innerHTML = `${attente.titreChapitre} <small>${attente.question.title}</small>`;
            bouton.addEventListener('click', () =>
                this._ouvrir(token, attente.chapitreId, attente.question.id, attente.donnees.codeValidation));
            zone.appendChild(bouton);
        });
    },

    /**
     * Mode effectif du chapitre pour cet apprenant. Même résolution que
     * core/getExamContext.js : le mode figé au premier démarrage prime sur la
     * configuration courante, sinon le formateur qui change le mode en cours de route
     * changerait le contrat sous les pieds de ceux qui ont commencé.
     */
    async _modeAtelier(progression, chapitreId) {
        const fige = progression?.chapters?.[chapitreId]?.frozenChapterMode;
        if (fige) return fige === 'atelier';
        const config = await storage.get(`${this.slug}:config:chapter_config`);
        return config?.[chapitreId]?.chapterMode === 'atelier';
    },

    /**
     * Points saisis, ou null si la saisie n'est pas exploitable.
     *
     * `Number('')` vaut **0**, pas NaN : un champ vidé passait donc toutes les gardes et
     * la question partait à 0, marquée corrigée, sans un mot. Le `required` du champ ne
     * protège que la soumission du formulaire — le bouton d'enregistrement direct est un
     * `type="button"`, il la contourne. La vérification vit donc ici, pour les deux chemins.
     */
    _lirePoints(bareme) {
        const brut = String(document.getElementById('champ-points').value || '').trim();
        if (brut === '') {
            this._message('msg-eval', 'Indiquez un nombre de points.');
            return null;
        }
        const points = Number(brut);
        if (Number.isNaN(points) || points < 0 || points > bareme) {
            this._message('msg-eval',
                `Les points doivent être compris entre 0 et ${this._nombre(bareme)}.`);
            return null;
        }
        return points;
    },

    _avisDejaCorrigee(donnees) {
        const quand = donnees.correctedAt ? ` le ${this._date(donnees.correctedAt)}` : '';
        const qui = donnees.correctedBy ? ` par ${donnees.correctedBy}` : '';
        return `Question déjà corrigée${quand}${qui}.`
             + ` Valider remplacera la note et l'appréciation.`;
    },

    // ------------------------------------------------------------------------
    // VALIDER
    // ------------------------------------------------------------------------

    /**
     * Écrit la note et l'appréciation comme le ferait le tableau de bord après le rendu
     * d'une copie. Aucun accusé de réception : ce qui est écrit compte immédiatement
     * dans les totaux.
     *
     * C'est silencieux pour l'apprenant, et par construction : recomputeChapterStats
     * dérive submissionStatus de validatedAt / revisionRequestedAt / submittedAt et de
     * rien d'autre, donc corriger ne peut pas faire basculer un chapitre en « validated »,
     * seul état qui lui ouvre le corrigé — ni l'en faire sortir, depuis que la validation
     * pose sa date (voir setSubmissionStatus dans progressManager).
     */
    async _enregistrerDirect() {
        if (!this.contexte || this._ecrit) return;
        this._ecrit = true;   // un second toucher pendant l'écriture n'écrit pas deux fois
        try { await this._ecrireDirect(); } finally { this._ecrit = false; }
    },

    async _ecrireDirect() {
        if (this.contexte.proposer) return this._proposer();
        const { token, chapitreId, questionId, question } = this.contexte;

        const points = this._lirePoints(question.points);
        if (points === null) return;

        this._message('msg-eval', 'Enregistrement…', 'attente');

        // Relecture juste avant écriture : la progression s'enregistre en objet entier, on réduit la fenêtre pendant
        // laquelle l'appareil de l'apprenant pourrait écrire.
        const cle = this._cleProgression(token);
        const progression = await storage.get(cle);
        const donnees = progression?.chapters?.[chapitreId]?.questions?.[questionId];
        if (!donnees) return this._message('msg-eval', 'Progression introuvable — réessayez.');

        const appreciation = document.getElementById('champ-appreciation').value.trim();
        this._inscrireCorrection(progression, donnees, points, appreciation);
        // Un AR déjà saisi confirmait l'ancienne note : la nouvelle tranche (AtelierQuestion._etat), sans lui.
        if (donnees.arSaisiAt) donnees.arSaisiAt = null;

        await storage.set(cle, progression);
        EtatCopies.changee(this.slug, token);
        const slug = this.slug;   // le nombre de l'onglet suit la note, sans la faire attendre
        EtatCopies.duParcours(slug, { siRapide: true }).then(lu => window.BarreAppli?.noterAttente({ [slug]: lu })).catch(() => {});

        this.contexte.donnees = donnees;
        document.getElementById('eval-deja').hidden = false;
        document.getElementById('eval-deja').textContent = this._avisDejaCorrigee(donnees);
        this._message('msg-eval', '');
        this._etatEnregistre(true);
        await this._fait(points);
    },

    /** Corrigé : le résultat, puis de quoi enchaîner selon d'où l'on venait. */
    async _fait(points) {
        const c = this.contexte;
        document.getElementById('fait-titre').textContent =
            `${c.proposer ? 'Proposé' : 'Corrigé'} : ${this._nombre(points)} sur ${this._nombre(c.question.points)}`;
        document.getElementById('fait-detail').textContent = `${c.nom} · ${c.question.title || c.question.id}. `
            + (c.proposer ? 'À valider dans XEdu.' : c.rituel ? 'Il voit ses points en rechargeant sa page.' : '');
        document.getElementById('fait-ar').hidden = true;
        document.getElementById('lien-ar').hidden = !c.rituel;
        this._message('msg-fait', '');
        this._suite = this._venuDe === 'repli' ? await this._questionSuivante() : null;
        document.getElementById('btn-suivant').textContent = this._venuDe === 'scan' ? 'Scanner le suivant'
            : this._suite ? 'Question suivante' : this._venuDe === 'repli' ? 'Retour à la liste' : 'Au suivant';
        document.getElementById('fait-autres').hidden = true;
        this._ecran('fait');
        if (!c.proposer) await this._autresAttentes(c.token, c.questionId, 'fait-autres');
    },

    async _suivant() {
        const s = this._suite, bouton = document.getElementById('btn-suivant'), mot = bouton.textContent;
        if (!s) return this._quitterQuestion();
        bouton.disabled = true;
        bouton.textContent = 'Un instant…';
        try { await this._ouvrir(this.contexte.token, s.chapitreId, s.questionId, s.code); }
        catch (e) { this._message('msg-fait', 'Question non ouverte : ' + (e.message || e)); }
        finally { bouton.disabled = false; bouton.textContent = mot; }
    },

    /** La question à corriger qui suit dans la copie, chapitre après chapitre ; null s'il n'y en a plus. */
    async _questionSuivante() {
        const { token, chapitreId, questionId } = this.contexte;
        const toutes = (await this._detailCopie(token)).filter(d => !d.introuvable).flatMap(d => d.questions.map(q => ({
            chapitreId: d.chapitre.id, questionId: q.question.id, code: q.donnees?.codeValidation || null, etat: q.etat })));
        const i = toutes.findIndex(q => String(q.chapitreId) === String(chapitreId) && q.questionId === questionId);
        return [...toutes.slice(i + 1), ...toutes.slice(0, Math.max(0, i))].find(q => ['demande', 'aCorriger', 'repondue'].includes(q.etat)) || null;
    },

    /**
     * Inscrit la note comme le tableau de bord après le rendu — partagé par la correction
     * directe et l'émission de l'AR, qui enregistre elle aussi depuis le 2026-10-05.
     *
     * teacherCorrectQuestion pose teacherScore, teacherComment, manualCorrectionStatus
     * et correctedAt, puis recalcule le chapitre. Sans ce recalcul, pendingCorrectionCount
     * et correctionStatus resteraient faux et le bouton « Valider » du tableau de bord
     * resterait bloqué.
     */
    _inscrireCorrection(progression, donnees, points, appreciation) {
        const { chapitreId, questionId } = this.contexte;
        ProgressManager.teacherCorrectQuestion(
            progression, chapitreId, questionId, points, appreciation, '', 'corrected');
        donnees.correctedBy = this.formateur;   // la fonction y met "teacher" en dur
        ProgressManager.recomputeGlobalStats(progression);
    },

    // ------------------------------------------------------------------------
    // L'AR, SUR DEMANDE
    // ------------------------------------------------------------------------

    /**
     * Un accusé de réception pour la note qui vient d'être validée, à dicter ou à recopier sur un carnet. Il garde la
     * date de la correction : côté apprenant, un AR dont correctedAt ne dépasse pas arEmisAt rouvre le champ de saisie
     * (AtelierQuestion._etat) ; une correction ultérieure, plus récente, tranche sans lui.
     */
    async _donnerAR() {
        const { token, chapitreId, questionId } = this.contexte;
        const lien = document.getElementById('lien-ar');
        lien.disabled = true;
        this._message('msg-fait', 'Un instant…', 'attente');
        try {
            const cle = this._cleProgression(token);
            const progression = await storage.get(cle);
            const donnees = progression?.chapters?.[chapitreId]?.questions?.[questionId];
            const points = donnees?.teacherScore;
            if (typeof points !== 'number') return this._message('msg-fait', 'Correction introuvable : revoyez-la, puis validez.');
            if (points > AtelierCodes.POINTS_MAX) {
                return this._message('msg-fait', `Un AR ne porte que ${AtelierCodes.POINTS_MAX} points au maximum : la note, elle, est enregistrée.`);
            }
            const ar = AtelierCodes.genererAR(points);
            donnees.arPoints = points;
            donnees.arAppreciation = donnees.teacherComment || '';
            donnees.arHash = await AtelierCodes.condensat(ar);
            donnees.arEmisAt = donnees.correctedAt || new Date().toISOString();
            donnees.arEmisPar = this.formateur;
            donnees.arSaisiAt = null;
            await storage.set(cle, progression);
            // L'AR en clair, pour les surfaces formateur : réémission d'un AR perdu, et vérification d'un code recopié
            // sur un carnet des mois plus tard.
            await storage.set(AtelierCodes.cleAR(this.slug, token, chapitreId, questionId),
                { ar, points, emisAt: donnees.arEmisAt, emisPar: this.formateur });
            document.getElementById('ar-code').textContent = AtelierCodes.formater(ar);
            document.getElementById('fait-ar').hidden = false;
            lien.hidden = true;
            this._message('msg-fait', '');
            await this._courrielAR(AtelierCodes.formater(ar), points);
        } catch (e) {
            this._message('msg-fait', 'AR non enregistré : ' + (e.message || e));
        } finally {
            lien.disabled = false;
        }
    },

    /** Le code par mail : un brouillon dans la messagerie du téléphone, que le formateur relit et envoie. L'adresse vient du
     *  fichier lu dans « Apprenants » ; elle ne passe pas par le serveur. */
    async _courrielAR(code, points) {
        const c = this.contexte, lien = document.getElementById('ar-mail'), note = document.getElementById('ar-mail-note');
        lien.hidden = true;
        note.textContent = '';
        let adresses = null;
        try {
            await this._chargerLecture();
            adresses = await window.LectureSuivi.adressesDe(c.nom, c.classe, this.agent && this.agent.salle, c.token);
        } catch (e) { console.info('[courriel de l\'AR] adresse non lue :', (e && e.message) || 'script absent'); return; }
        const parcours = await this._libelleParcours(this.slug);
        if (this.contexte !== c) return;   // déjà à la question suivante
        lien.href = window.XR.C.construireMailto({ adresses: adresses || [], sujet: `Votre code : ${c.titreChapitre || parcours}`, corps:
`Bonjour ${c.nom},

Votre travail est validé : ${this._nombre(points)} sur ${this._nombre(c.question.points)}.
Parcours : ${parcours}
Chapitre : ${c.titreChapitre}
Question : ${c.question.title || c.question.id}

Code à saisir sur votre page, sous cette question : ${code}` }).url;
        note.textContent = adresses && adresses.length ? 'À : ' + adresses.join(', ')
            : adresses ? 'Pas d\'adresse pour cet apprenant dans votre fichier : à ajouter dans le courriel.'
            : 'Adresse à ajouter dans le courriel : le fichier de cette salle n\'a pas été lu sur ce téléphone.';
        lien.hidden = false;
    },

    // ------------------------------------------------------------------------
    // LE SUIVI DU CHAPITRE — bonus, pénalité, remarque
    // ------------------------------------------------------------------------

    /** Un téléphone dont les corrections sont à valider n'écrit pas dans la copie : pas de suivi pour lui. */
    _peutSuivre() {
        return !this.agent || SessionAgent.aLeGeste(this.agent, 'atelier');
    },

    async _suivi(token, chapitreId, nom, titreChapitre, retour) {
        this._quitterSuivi = retour;
        this._suiviDe = { token, chapitreId };
        document.getElementById('suivi-apprenant').textContent = nom;
        document.getElementById('suivi-chapitre').textContent = titreChapitre;
        this._message('msg-suivi', '');
        this._ecran('suivi');
        await this._remplirSuivi();
    },

    async _remplirSuivi() {
        const { token, chapitreId } = this._suiviDe;
        const chapitre = (await storage.get(this._cleProgression(token)))?.chapters?.[chapitreId] || {};
        const texte = chapitre.coursePenaltyComment || '';
        const auto = (texte.match(/⟦Auto : [^⟧]*⟧/g) || []).map(b => Bareme.sansMarqueurs(b)).join('\n');
        const manuel = Bareme.partieManuelle(texte);
        this._suiviDe.modifie = false;
        document.getElementById('suivi-deja').hidden = !auto && !manuel;
        document.getElementById('suivi-auto').hidden = !auto;
        document.getElementById('suivi-auto').textContent = 'Écrit par XEdu : ' + auto;
        document.getElementById('suivi-manuel').hidden = !manuel;
        document.getElementById('suivi-manuel').textContent = manuel;
        document.getElementById('lien-suivi-modifier').hidden = !manuel;
        document.getElementById('suivi-label').textContent = 'Ajouter une remarque';
        const champ = document.getElementById('champ-suivi');
        champ.value = '';
        champ.maxLength = 500;
        this._phrases();

        const generale = String(chapitre.globalComment || '').trim();
        document.getElementById('suivi-generale').hidden = !generale;
        document.getElementById('suivi-generale-texte').textContent = generale;

        const p = await this._penalite(chapitre, chapitreId);
        document.getElementById('suivi-points').hidden = !!p.sans;
        document.getElementById('suivi-points-saisie').hidden = p.valeur === null;
        document.getElementById('champ-bonus').value = p.valeur === null ? '' : p.valeur;
        document.getElementById('suivi-points-note').textContent = p.note;
        this._suiviDe.bonus = p.valeur;
    },

    /**
     * Le bonus ou la pénalité en cours. Tant que rien n'est saisi, XEdu le calcule (correctionModal.penaliteAutomatique) :
     * −2 si un cours obligatoire n'est pas lu, les sorties de page, l'effet des tentatives. Ce dernier demande de renoter
     * chaque tentative : il n'est pas refait ici, et la valeur se règle alors dans XEdu — jamais un nombre à peu près juste.
     */
    async _penalite(chapitre, chapitreId) {
        const config = (await storage.get(`${this.slug}:config:chapter_config`))?.[chapitreId] || {};
        const mode = chapitre.frozenChapterMode || config.chapterMode;
        if (mode === 'entrainement') return { sans: true, valeur: null, note: '' };
        const saisie = typeof chapitre.coursePenalty === 'number' ? chapitre.coursePenalty : null;
        if (chapitre.validatedAt) {
            return { valeur: null, note: `${saisie === null ? '' : `${this._signe(saisie)} sur la note. `}La correction est publiée : les points se changent dans XEdu.` };
        }
        if (saisie !== null) return { valeur: saisie, note: 'Valeur saisie par le formateur.' };
        if ((Number(chapitre.tentative) || 1) > 1 || (chapitre.tentativesPassees || []).length) {
            return { valeur: null, note: 'XEdu calcule ces points d\'après les tentatives : ils se changent dans XEdu.' };
        }
        const publie = (await this._chapitres()).find(c => String(c.id) === String(chapitreId));
        const nonLu = mode !== 'consigne' && (publie?.courses || [])
            .some(c => c.requiresValidation && chapitre.questions?.[`course_${c.index}`]?.isCorrect !== true);
        const valeur = (nonLu ? -2 : 0) + Bareme.sortiesPage(chapitre).valeur;
        return { valeur, note: `${valeur ? `${this._signe(valeur)} : calculé par XEdu${nonLu ? ', cours pas encore lu' : ''}. ` : ''}Si vous changez ces points, XEdu ne les recalcule plus.` };
    },

    _signe(n) { return `${n > 0 ? '+' : ''}${this._nombre(n)} point${Math.abs(n) >= 2 ? 's' : ''}`; },

    _phrases() {
        let phrases = [];
        try { phrases = JSON.parse(localStorage.getItem(CLE_PHRASES)) || []; } catch (_) { /* stockage refusé */ }
        const zone = document.getElementById('suivi-phrases');
        zone.innerHTML = '';
        phrases.forEach(phrase => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = phrase;
            b.addEventListener('click', () => {
                const champ = document.getElementById('champ-suivi');
                champ.value = (champ.value.trim() ? champ.value.trim() + ', ' : '') + phrase;
            });
            zone.appendChild(b);
        });
        zone.hidden = this._suiviDe.modifie || !phrases.length;
        return phrases;
    },

    /** « Modifier » : le texte du formateur entier dans le champ ; celui de XEdu n'y est pas, il n'est donc jamais abîmé. */
    _modifierSuivi() {
        this._suiviDe.modifie = true;
        const champ = document.getElementById('champ-suivi');
        champ.removeAttribute('maxlength');
        champ.value = document.getElementById('suivi-manuel').textContent;
        document.getElementById('suivi-label').textContent = 'Modifier le texte';
        document.getElementById('suivi-manuel').hidden = true;
        document.getElementById('lien-suivi-modifier').hidden = true;
        document.getElementById('suivi-phrases').hidden = true;
        this._message('msg-suivi', '');
        champ.focus();
    },

    async _enregistrerSuivi() {
        const { token, chapitreId, modifie, bonus } = this._suiviDe;
        const saisi = document.getElementById('champ-suivi').value.trim();
        const champBonus = document.getElementById('champ-bonus');
        const brut = champBonus.value.trim();
        const change = bonus !== null && (brut === '' || Number(brut) !== bonus);
        if (change && (brut === '' || !(Math.abs(Number(brut)) <= 20))) {
            return this._message('msg-suivi', 'Les points vont de −20 à +20.');
        }
        if (!saisi && !modifie && !change) return this._message('msg-suivi', 'Rien à enregistrer : écrivez une remarque ou changez les points.');

        this._message('msg-suivi', 'Enregistrement…', 'attente');
        try {
            const cle = this._cleProgression(token);
            const progression = await storage.get(cle);   // relue juste avant d'écrire
            const chapitre = progression?.chapters?.[chapitreId];
            if (!chapitre) return this._message('msg-suivi', 'Copie introuvable : réessayez.');
            const texte = chapitre.coursePenaltyComment || '';
            if (modifie) {
                const auto = (texte.match(/⟦Auto : [^⟧]*⟧/g) || []).join('\n');
                chapitre.coursePenaltyComment = [auto, saisi].filter(Boolean).join('\n');
            } else if (saisi) {
                const jour = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
                chapitre.coursePenaltyComment = [texte.trimEnd(), saisi.includes(jour) ? saisi : `${saisi} (${jour})`].filter(Boolean).join('\n');
            }
            if (change) chapitre.coursePenalty = Number(brut);
            // Sans cette date, la page de l'apprenant restée ouverte effacerait ce qui vient d'être écrit. `updatedAt`
            // n'est pas touché : c'est la dernière activité de l'apprenant.
            ProgressManager.marquerActionFormateur(chapitre);
            await storage.set(cle, progression);
        } catch (e) {
            return this._message('msg-suivi', 'Non enregistré : ' + (e.message || e));
        }
        if (saisi && !modifie && saisi.length <= 80) {
            const phrases = [saisi, ...this._phrases().filter(x => x.toLowerCase() !== saisi.toLowerCase())].slice(0, 6);
            try { localStorage.setItem(CLE_PHRASES, JSON.stringify(phrases)); } catch (_) { /* stockage refusé */ }
        }
        await this._remplirSuivi();
        this._message('msg-suivi', 'Enregistré.', 'info');
    },

    // ------------------------------------------------------------------------
    // OUTILS
    // ------------------------------------------------------------------------

    _libelleNiveau(cle) {
        const niveaux = {
            non_acquis: '🔴 Pas encore acquis',
            en_cours: '🟠 En cours d\'acquisition',
            acquis: '🟢 Acquis'
        };
        return niveaux[cle] || 'non précisé';
    },

    _nombre(valeur) {
        return Number(valeur || 0).toLocaleString('fr-FR');
    },

    _date(iso) {
        if (!iso) return '';
        return new Date(iso).toLocaleDateString('fr-FR',
            { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    }
};

window.SuiviAtelier = SuiviAtelier;
document.addEventListener('DOMContentLoaded', () => SuiviAtelier.init());

// Installé sur un écran d'accueil, l'outil a une sortie que le navigateur n'offrait pas :
// passer en arrière-plan. Quitter l'écran de scan n'est donc plus le seul chemin, et le
// flux survivrait à l'application réduite. Même raison qu'en _ecran() — une lampe témoin
// qui reste allumée dans une salle de classe est un problème en soi.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) SuiviAtelier._couperCamera();
});
