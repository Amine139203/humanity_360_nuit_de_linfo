module.exports = (app) => {
    const salles = require("../controllers/salle.controller.js");

    /* =========================================================
       CRUD de base
       ========================================================= */
    app.post("/salles", salles.create);

    app.get("/salles", salles.findAll);

    /* =========================================================
       Routes SPÉCIFIQUES — DOIVENT être déclarées
       AVANT /salles/:salleId, sinon Express les capture
       avec salleId = "guided-tour" / "timeline" / etc.
       ========================================================= */
    app.get("/salles/slug/:slug", salles.findBySlug);

    app.get("/salles/guided-tour", salles.findGuidedTour);

    app.get("/salles/timeline", salles.getTimeline);

    app.get("/salles/ephemeral", salles.findEphemeral);

    /* =========================================================
       Route dynamique — EN DERNIER
       ========================================================= */
    app.get("/salles/:salleId", salles.findOne);

    app.put("/salles/:salleId", salles.update);

    app.delete("/salles/:salleId", salles.delete);
};