const mongoose = require("mongoose");

const SalleSchema = mongoose.Schema(
    {
        /* ==============================
           MÉTADONNÉES DE BASE
           ============================== */
        title: {
            type: String,
            required: [true, "title is required"],
            trim: true,
        },

        slug: {
            type: String,
            required: [true, "slug is required"],
            // unique: true,
            lowercase: true,
            trim: true,
            index: true,
            match: [/^[a-z0-9-]+$/, "slug must be lowercase kebab-case"],
        },

        category: {
            type: String,
            required: [true, "category is required"],
            enum: [
                "science",
                "technology",
                "sports",
                "medicine",
                "art",
                "heroes",
            ],
            index: true,
        },

        period: {
            type: String,
            default: "",
        },

        figure: {
            type: String,
            default: "",
        },

        achievement: {
            type: String,
            default: "",
        },

        shortDescription: {
            type: String,
            default: "",
        },

        image: {
            type: String,
            default: "",
        },

        /* ==============================
           CHAMPS SPÉCIFIQUES AU SUJET
           (La Nuit de l'Info 2026 — 2006→2046)
           ============================== */
        year: {
            type: Number,
            default: null,
        },

        isEphemeral: {
            type: Boolean,
            default: false,
            index: true,
        },

        expiresAt: {
            type: Date,
            default: null,
        },

        tags: {
            type: [String],
            default: [],
        },

        isGuidedTourStop: {
            type: Boolean,
            default: false,
            index: true,
        },

        /* ==============================
           CONTENU STRUCTURÉ
           (miroir de details.html)
           ============================== */
        content: {
            history: { type: String, default: "" },
            discoveries: [
                {
                    title: { type: String, required: true },
                    description: { type: String, default: "" },
                    highlight: { type: Boolean, default: false },
                    equation: { type: String, default: null },
                },
            ],
            impact: { type: [String], default: [] },
            legacy: { type: String, default: "" },
            sources: [
                {
                    label: { type: String, required: true },
                    url: { type: String, default: "#" },
                },
            ],
        },

        /* ==============================
           QUIZ INTERACTIF
           ============================== */
        quiz: [
            {
                question: { type: String, required: true },
                options: { type: [String], default: [] },
                correctIndex: { type: Number, default: 0 },
            },
        ],

        /* ==============================
           GESTION / AFFICHAGE
           ============================== */
        isActive: {
            type: Boolean,
            default: true,
            index: true,
        },

        order: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Salle", SalleSchema);