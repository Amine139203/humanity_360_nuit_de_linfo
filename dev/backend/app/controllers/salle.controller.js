const Salle = require("../models/salle.model.js");
const mongoose = require("mongoose");

function isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

/* =========================================================
   CREATE
   POST /salles
   ========================================================= */
exports.create = async (req, res) => {
    try {
        const {
            title,
            slug,
            category,
            period,
            figure,
            achievement,
            shortDescription,
            image,
            year,
            isEphemeral,
            expiresAt,
            tags,
            isGuidedTourStop,
            content,
            quiz,
            isActive,
            order,
        } = req.body;

        if (!title || !slug || !category) {
            return res.status(400).send({
                message: "title, slug and category are required",
            });
        }

        const salle = new Salle({
            title,
            slug,
            category,
            period,
            figure,
            achievement,
            shortDescription,
            image,
            year: year === undefined ? null : year,
            isEphemeral: isEphemeral === undefined ? false : !!isEphemeral,
            expiresAt: expiresAt || null,
            tags: Array.isArray(tags) ? tags : [],
            isGuidedTourStop:
                isGuidedTourStop === undefined ? false : !!isGuidedTourStop,
            content: content || {},
            quiz: quiz || [],
            isActive: isActive === undefined ? true : !!isActive,
            order: order || 0,
        });

        const data = await salle.save();
        res.status(201).send(data);
    } catch (err) {
        // Test de duplication du slug (désactivé)
        // if (err.code === 11000) {
        //     return res.status(400).send({
        //         message: "A salle with this slug already exists",
        //     });
        // }
        if (err.name === "ValidationError") {
            return res.status(400).send({ message: err.message });
        }
        res.status(500).send({
            message:
                err.message ||
                "Some error occurred while creating the Salle.",
        });
    }
};

/* =========================================================
   FIND ALL
   GET /salles?category=science&active=true&search=einstein
   ========================================================= */
exports.findAll = async (req, res) => {
    try {
        const { category, active, search, tag } = req.query;

        const filter = {};

        if (category) filter.category = category;

        if (active === "true") filter.isActive = true;
        if (active === "false") filter.isActive = false;

        if (tag) filter.tags = tag;

        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: "i" } },
                { figure: { $regex: search, $options: "i" } },
                { shortDescription: { $regex: search, $options: "i" } },
            ];
        }

        const salles = await Salle.find(filter).sort({
            order: 1,
            year: 1,
            createdAt: -1,
        });

        res.send(salles);
    } catch (err) {
        res.status(500).send({
            message:
                err.message ||
                "Some error occurred while retrieving salles.",
        });
    }
};

/* =========================================================
   FIND ONE
   GET /salles/:salleId
   ========================================================= */
exports.findOne = async (req, res) => {
    try {
        const salle = await Salle.findById(req.params.salleId);

        if (!salle) {
            return res.status(404).send({
                message: "Salle not found with id " + req.params.salleId,
            });
        }

        res.send(salle);
    } catch (err) {
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "Salle not found with id " + req.params.salleId,
            });
        }
        res.status(500).send({
            message:
                "Error retrieving salle with id " + req.params.salleId,
        });
    }
};

/* =========================================================
   FIND ONE BY SLUG
   GET /salles/slug/:slug
   ========================================================= */
exports.findBySlug = async (req, res) => {
    try {
        const salle = await Salle.findOne({ slug: req.params.slug });

        if (!salle) {
            return res.status(404).send({
                message: "Salle not found with slug " + req.params.slug,
            });
        }

        res.send(salle);
    } catch (err) {
        res.status(500).send({
            message:
                "Error retrieving salle with slug " + req.params.slug,
        });
    }
};

/* =========================================================
   UPDATE
   PUT /salles/:salleId
   ========================================================= */
exports.update = async (req, res) => {
    try {
        const updates = { ...req.body };

        // Never let the client override these
        delete updates._id;
        delete updates.createdAt;
        delete updates.updatedAt;

        const salle = await Salle.findByIdAndUpdate(
            req.params.salleId,
            updates,
            { new: true, runValidators: true }
        );

        if (!salle) {
            return res.status(404).send({
                message: "Salle not found with id " + req.params.salleId,
            });
        }

        res.send(salle);
    } catch (err) {
        // Test de duplication du slug (désactivé)
        // if (err.code === 11000) {
        //     return res.status(400).send({
        //         message: "A salle with this slug already exists",
        //     });
        // }
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "Salle not found with id " + req.params.salleId,
            });
        }
        if (err.name === "ValidationError") {
            return res.status(400).send({ message: err.message });
        }
        res.status(500).send({
            message:
                "Error updating salle with id " + req.params.salleId,
        });
    }
};

/* =========================================================
   DELETE
   DELETE /salles/:salleId
   ========================================================= */
exports.delete = async (req, res) => {
    try {
        const salle = await Salle.findByIdAndDelete(req.params.salleId);

        if (!salle) {
            return res.status(404).send({
                message: "Salle not found with id " + req.params.salleId,
            });
        }

        res.send({ message: "Salle deleted successfully!" });
    } catch (err) {
        if (err.kind === "ObjectId" || err.name === "NotFound") {
            return res.status(404).send({
                message: "Salle not found with id " + req.params.salleId,
            });
        }
        res.status(500).send({
            message:
                "Could not delete salle with id " + req.params.salleId,
        });
    }
};

/* =========================================================
   GUIDED TOUR
   GET /salles/guided-tour
   → toutes les salles du parcours guidé, dans l'ordre
   ========================================================= */
exports.findGuidedTour = async (req, res) => {
    try {
        const salles = await Salle.find({
            isGuidedTourStop: true,
            isActive: true,
        }).sort({ order: 1, year: 1 });

        res.send(salles);
    } catch (err) {
        res.status(500).send({
            message:
                err.message ||
                "Error retrieving guided tour salles.",
        });
    }
};

/* =========================================================
   TIMELINE
   GET /salles/timeline
   → version légère triée par année (pour la frise 2006→2046)
   ========================================================= */
exports.getTimeline = async (req, res) => {
    try {
        const salles = await Salle.find({
            isActive: true,
            year: { $ne: null },
        })
            .select("title slug category year figure image shortDescription")
            .sort({ year: 1 });

        res.send(salles);
    } catch (err) {
        res.status(500).send({
            message:
                err.message ||
                "Error retrieving timeline.",
        });
    }
};

/* =========================================================
   EPHEMERAL
   GET /salles/ephemeral
   → expositions temporaires actives (non expirées)
   ========================================================= */
exports.findEphemeral = async (req, res) => {
    try {
        const now = new Date();

        const salles = await Salle.find({
            isEphemeral: true,
            isActive: true,
            $or: [
                { expiresAt: null },
                { expiresAt: { $gt: now } },
            ],
        }).sort({ expiresAt: 1 });

        res.send(salles);
    } catch (err) {
        res.status(500).send({
            message:
                err.message ||
                "Error retrieving ephemeral salles.",
        });
    }
};