const express = require('express');
const router = express.Router();
const healthConditionsData = require('../../../data/health-conditions.json');

router.use(function (req, res, next) {

    res.locals.query = req.query;

    next();

})

router.get('/nhs-app-messages', function (req, res) {

    // Step 1 of the flow A/B wiring: capture ?flow=accepted / ?flow=not-eligible
    // into session so later screens (pre-screener-outcome, etc.) can read it.
    // Falls back to 'accepted' only on a clean visit (no flow AND no scenario
    // param), so a previous Group B session doesn't bleed into a fresh visit.
    if (req.query.flow === 'accepted' || req.query.flow === 'not-eligible') {
        req.session.data.flow = req.query.flow;
    } else if (!req.query.flow && !req.query.scenario) {
        req.session.data.flow = 'accepted';
    }

    res.render('dashboard/v3.4-nhs-app/nhs-app-messages', {
        scenario: req.query.scenario
    });

})

router.get('/open-not-eligible', function (req, res) {

    // Mirrors the Web Unhappy Path's "Researcher marks applicant as Not
    // Eligible" state (see dashboard/v3.4/dev-not-eligible.html), but set as
    // genuine session state rather than a hardcoded static demo page, so the
    // NHS App entry point can redirect into home.html itself.
    if (!req.session.data.broadInterests) {
        req.session.data.broadInterests = [];
    }

    if (req.session.data.broadInterests.indexOf('Back pain') === -1) {
        req.session.data.broadInterests.push('Back pain');
    }

    req.session.data['osteoStudyStatus'] = 'not-eligible';

    res.redirect('/dashboard/v3.4-nhs-app/home');

})

router.get('/dev-accepted', function (req, res) {

    // Makes the "Be Part of Research dashboard" link in the accepted
    // follow-up notification land on a live dashboard reflecting the
    // Accepted state, instead of the old static dev-accepted.html demo
    // (which never touched session data, so a later visit to /home would
    // fall back to the default Recruiting card).
    if (!req.session.data.broadInterests) {
        req.session.data.broadInterests = [];
    }

    if (req.session.data.broadInterests.indexOf('Back pain') === -1) {
        req.session.data.broadInterests.push('Back pain');
    }

    req.session.data.osteoStudyStatus = 'accepted';

    res.redirect('/dashboard/v3.4-nhs-app/home');

})

router.get('/dev-not-eligible', function (req, res) {

    // Same fix as /dev-accepted above, for the not-eligible follow-up
    // notification's dashboard link.
    if (!req.session.data.broadInterests) {
        req.session.data.broadInterests = [];
    }

    if (req.session.data.broadInterests.indexOf('Back pain') === -1) {
        req.session.data.broadInterests.push('Back pain');
    }

    req.session.data.osteoStudyStatus = 'not-eligible';

    res.redirect('/dashboard/v3.4-nhs-app/home');

})

router.post('/save-status', function (req, res) {

    res.redirect('account-settings');

})

router.post('/dismiss-study', function (req, res) {

    req.session.data['studyDismissed'] = true;

    res.redirect('home');

})

router.get('/set-state', function (req, res) {

    if (req.query.accountStatus) {
        req.session.data['accountStatus'] = req.query.accountStatus;
    }

    if (req.query.studyDismissed !== undefined) {
        req.session.data['studyDismissed'] = (req.query.studyDismissed === 'true');
    }

    // Opt-in flash — only fires if asked, keeps dev-nav state links working
    if (req.query.showFlash === 'responseSaved') {
        req.flash('responseSaved', true);
    }

    res.redirect('home');

})

router.get('/register-for-study', function (req, res) {

    req.session.data['hasRegisteredOsteo'] = true;
    delete req.session.data.osteoStudyStatus;

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const today = new Date();
    const registeredDateOsteo = today.getDate() + ' ' + months[today.getMonth()] + ' ' + today.getFullYear();
    req.session.data['registeredDateOsteo'] = registeredDateOsteo;

    res.redirect('/dashboard/v3.4-nhs-app/registered-interest-confirmation');

})

router.get('/sign-in-continue', function (req, res) {

    if (!req.session.data.broadInterests) {
        req.session.data.broadInterests = [];
    }

    if (req.session.data.broadInterests.indexOf('Back pain') === -1) {
        req.session.data.broadInterests.push('Back pain');
    }

    // Reset any lingering unhappy-path state from a previous test run in this
    // same browser session, so the happy-path message always lands cleanly.
    delete req.session.data.osteoStudyStatus;

    res.redirect('/dashboard/v3.4-nhs-app/home');

})

router.get('/complete-eligibility', function (req, res) {

    req.session.data['hasRegisteredOsteo'] = true;
    delete req.session.data.osteoStudyStatus;

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const today = new Date();
    const registeredDateOsteo = today.getDate() + ' ' + months[today.getMonth()] + ' ' + today.getFullYear();
    req.session.data['registeredDateOsteo'] = registeredDateOsteo;

    res.redirect('/dashboard/v3.4-nhs-app/home');

})

router.post('/dismiss-recommended-study', function (req, res) {

    if (!req.session.data.dismissedStudies) {
        req.session.data.dismissedStudies = [];
    }

    if (req.body.studyTitle && req.session.data.dismissedStudies.indexOf(req.body.studyTitle) === -1) {
        req.session.data.dismissedStudies.push(req.body.studyTitle);
    }

    if (req.body.returnTo === 'home') {
        return res.redirect('/dashboard/v3.4-nhs-app/home' + (req.body.anchor ? ('#' + req.body.anchor) : ''));
    }

    res.redirect('home');

})

function undismissRecommendedStudy(req, res) {

    const input = req.method === 'POST' ? req.body : req.query;

    if (req.session.data.dismissedStudies && input.studyTitle) {
        const index = req.session.data.dismissedStudies.indexOf(input.studyTitle);
        if (index !== -1) {
            req.session.data.dismissedStudies.splice(index, 1);
        }
    }

    if (input.returnTo === 'home') {
        return res.redirect('/dashboard/v3.4-nhs-app/home' + (input.anchor ? ('#' + input.anchor) : ''));
    }

    res.redirect('home');

}

router.get('/undismiss-recommended-study', undismissRecommendedStudy);
router.post('/undismiss-recommended-study', undismissRecommendedStudy);

router.get('/edit-interests', function (req, res) {

    // Curated A-Z list of realistic, searchable conditions for user testing.
    // "Back pain" is kept at position 5 so it is visible without scrolling.
    const interestOptions = [
        'Allergies',
        'Anxiety',
        'Arthritis',
        'Asthma',
        'Back pain',
        'Cancer',
        'Chronic fatigue syndrome',
        'Chronic pain',
        'Dementia',
        'Depression',
        'Diabetes',
        'Eczema',
        'Epilepsy',
        'Heart disease',
        'High blood pressure',
        'Joint pain',
        'Migraine',
        'Osteoarthritis',
        'Osteoporosis',
        "Parkinson's disease",
        'Sleep apnoea',
        'Stroke',
        'Thyroid conditions'
    ];

    res.render('dashboard/v3.4-nhs-app/edit-interests', { interestOptions: interestOptions });

})

router.post('/edit-interests', function (req, res) {

    res.redirect('/dashboard/v3.4-nhs-app/account-settings?updated=true');

})

router.post('/save-contact-preferences', function (req, res) {

    res.redirect('account-settings');

})

router.post('/check-eligibility', function (req, res) {

    const ageCriteria = req.session.data['ageCriteria'];
    const diagnosisCriteria = req.session.data['diagnosisCriteria'];
    const partnerCriteria = req.session.data['partnerCriteria'];

    if (!ageCriteria || !diagnosisCriteria || !partnerCriteria) {
        res.redirect('pre-screener-questions');
    } else {
        res.redirect('pre-screener-cya');
    }

})

router.post('/confirm-eligibility', function (req, res) {

    const ageCriteria = req.session.data['ageCriteria'];
    const diagnosisCriteria = req.session.data['diagnosisCriteria'];
    const partnerCriteria = req.session.data['partnerCriteria'];

    if (!ageCriteria || !diagnosisCriteria || !partnerCriteria) {
        res.redirect('pre-screener-questions');
    } else if (ageCriteria === 'No' || diagnosisCriteria === 'No' || partnerCriteria === 'No') {
        req.session.data.osteoStudyStatus = 'not-eligible';
        res.redirect('pre-screener-ineligible');
    } else {
        delete req.session.data.osteoStudyStatus;
        res.redirect('pre-screener-outcome');
    }

})

module.exports = router;
