// app/seed/salles.seed.js
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");

require("dotenv").config({
    path: path.join(__dirname, "..", "..", ".env"),   // → backend\.env
});

const Salle = require("../models/salle.model.js");     // → app\models\salle.model.js

const MONGO_URI = process.env.DB_URL;
if (!MONGO_URI) {
    console.error("❌ DB_URL missing in .env");
    process.exit(1);
}

async function seed() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log("✅ Connected to MongoDB");

        const jsonPath = path.join(
            __dirname,
            "musee_reussites_humanite_20_salles.json"
        );
        const raw = fs.readFileSync(jsonPath, "utf-8");
        const salles = JSON.parse(raw);
        console.log(`📦 Loaded ${salles.length} salles from JSON`);

        const before = await Salle.countDocuments();
        await Salle.deleteMany({});
        console.log(`🧹 Cleared ${before} existing salles`);

        const inserted = await Salle.insertMany(salles, { ordered: false });
        console.log(`✅ Inserted ${inserted.length} salles`);

        const count = await Salle.countDocuments();
        console.log(`📊 Total in DB: ${count}`);

        await mongoose.disconnect();
        console.log("🔌 Disconnected");
        process.exit(0);
    } catch (err) {
        console.error("❌ Seed failed:", err);
        await mongoose.disconnect();
        process.exit(1);
    }
}

seed();