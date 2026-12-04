const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();

/* =========================================================
   CORS — allow Live Server, file://, same-origin, curl/Postman
   ========================================================= */
const allowedOrigins = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "null",   // ← file:// pages send "Origin: null"
];

app.use(
    cors({
        origin: function (origin, callback) {
            // No Origin header at all (curl, Postman, server-to-server)
            if (!origin) return callback(null, true);

            // file:// pages: Origin is the literal string "null"
            if (origin === "null") return callback(null, true);

            // Any explicit allowlist
            if (allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            // Optional: allow ANY localhost port during dev
            if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
                return callback(null, true);
            }

            return callback(new Error(`CORS blocked for origin: ${origin}`));
        },
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true,
    })
);

/* Respond to all preflight OPTIONS */
app.options("*", cors());

app.use(
    helmet({
        crossOriginResourcePolicy: { policy: "cross-origin" },
    })
);

/* Serve frontend (if you ever copy the html/css/js into public/) */
app.use(express.static(path.join(__dirname, "public")));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

/* =========================================================
   DATABASE
   ========================================================= */
const dbConfig = process.env.DB_URL;

if (!dbConfig) {
    console.error(
        "Database URL not found. Please set DB_URL in your .env file."
    );
    process.exit(1);
}

mongoose.Promise = global.Promise;

mongoose
    .connect(dbConfig)
    .then(() => {
        console.log("Successfully connected to the database");
    })
    .catch((err) => {
        console.log(
            "Could not connect to the database. Exiting now...",
            err
        );
        process.exit(1);
    });

/* =========================================================
   HEALTH / ROOT
   ========================================================= */
app.get("/", (req, res) => {
    res.json({
        success: true,
        service: "HUMANITY 360 API",
        version: "1.0.0",
    });
});

/* =========================================================
   ROUTES
   ========================================================= */
require("./app/routes/user.routes.js")(app);
require("./app/routes/admin.routes.js")(app);
require("./app/routes/contact.routes.js")(app);
require("./app/routes/salle.routes.js")(app);

/* =========================================================
   404 — JSON fallback
   ========================================================= */
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
});

/* =========================================================
   GLOBAL ERROR HANDLER
   ========================================================= */
app.use((err, req, res, next) => {
    console.error("GLOBAL ERROR:", err);
    res.status(err.status || 500).json({
        success: false,
        message: err.message || "Internal server error",
    });
});

/* =========================================================
   SERVER
   ========================================================= */
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server is listening on port ${PORT}`);
    console.log(`API base: http://localhost:${PORT}`);
});