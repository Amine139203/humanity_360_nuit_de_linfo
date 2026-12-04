// app/seed/basics.seed.js
const mongoose = require("mongoose");
const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, "..", "..", ".env"),
});

const Admin = require("../models/admin.model.js");
const User = require("../models/user.model.js");
const Contact = require("../models/contact.model.js");

const MONGO_URI = process.env.DB_URL;
if (!MONGO_URI) {
    console.error("❌ DB_URL missing in .env");
    process.exit(1);
}

const ADMIN = {
    username: "admin",
    email: "admin@admin.com",
    password: "admin",
};

const USER = {
    username: "testuser",
    email: "user@user.com",
    password: "User123!",
    phone: "+216 12 345 678",
    status: "0",
};

const CONTACT = {
    username: "John Doe",
    topic: "Demande d'information",
    email: "john.doe@example.com",
    message: "Bonjour, je souhaite en savoir plus sur les expositions du musée HUMANITY 360.",
};

async function upsert(Model, filter, data, label) {
    const existing = await Model.findOne(filter);
    if (existing) {
        console.log(`⏭️  ${label} already exists (${filter.email})`);
        return existing;
    }

    // Use new + save() so pre("save") hooks run (bcrypt hashing)
    const doc = new Model(data);
    await doc.save();
    console.log(`✅ Created ${label}: ${filter.email}`);
    return doc;
}

async function seed() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log("✅ Connected to MongoDB");

        // ---- Admin ----
        await upsert(Admin, { email: ADMIN.email }, ADMIN, "Admin");

        // ---- User ----
        await upsert(User, { email: USER.email }, USER, "User");

        // ---- Contact ----
        const existingContact = await Contact.findOne({ email: CONTACT.email });
        if (existingContact) {
            console.log(`⏭️  Contact already exists (${CONTACT.email})`);
        } else {
            await new Contact(CONTACT).save();
            console.log(`✅ Created Contact: ${CONTACT.email}`);
        }

        // ---- Summary ----
        const admins = await Admin.countDocuments();
        const users = await User.countDocuments();
        const contacts = await Contact.countDocuments();
        console.log(`📊 Totals — admins: ${admins}, users: ${users}, contacts: ${contacts}`);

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