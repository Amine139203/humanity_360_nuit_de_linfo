const Admin = require("../models/admin.model.js");
const bcrypt = require("bcrypt");
const fetch = require("node-fetch");   // ← AJOUTE


// Create and Save a new Admin
exports.create = async(req, res) => {
    // Create an Admin
    const admin = new Admin({
        username: req.body.username,
        email: req.body.email,
        password: req.body.password,
    });

    try {
        const data = await admin.save();
        res.send(data);
    } catch (err) {
        if (err.code === 11000) {
            // Duplicate key error
            res.status(400).send({ message: "Username or email already exists" });
        } else {
            res.status(500).send({
                message: err.message || "Some error occurred while creating the Admin.",
            });
        }
    }
};

// Retrieve and return all admins from the database.
exports.findAll = async(req, res) => {
    try {
        const admins = await Admin.find();
        res.send(admins);
    } catch (err) {
        res.status(500).send({
            message: err.message || "Some error occurred while retrieving admins.",
        });
    }
};

// Find a single admin with an adminId
exports.findOne = async(req, res) => {
    try {
        const admin = await Admin.findById(req.params.adminId);
        if (!admin) {
            return res.status(404).send({
                message: "Admin not found with id " + req.params.adminId,
            });
        }
        res.send(admin);
    } catch (err) {
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "Admin not found with id " + req.params.adminId,
            });
        }
        res.status(500).send({
            message: "Error retrieving admin with id " + req.params.adminId,
        });
    }
};

// Update an admin identified by the adminId in the request
exports.update = async(req, res) => {
    try {
        // If the password is being updated, hash it before saving
        if (req.body.newPassword) {
            const hashedPassword = await bcrypt.hash(req.body.newPassword, 10);
            req.body.password = hashedPassword;
            delete req.body.newPassword;
        }

        const admin = await Admin.findByIdAndUpdate(req.params.adminId, req.body, {
            new: true,
            runValidators: true,
        });

        if (!admin) {
            return res.status(404).send({
                message: "Admin not found with id " + req.params.adminId,
            });
        }

        res.send(admin);
    } catch (err) {
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "Admin not found with id " + req.params.adminId,
            });
        }
        res.status(500).send({
            message: "Error updating admin with id " + req.params.adminId,
        });
    }
};

// Delete an admin with the specified adminId in the request
exports.delete = async(req, res) => {
    try {
        const admin = await Admin.findByIdAndDelete(req.params.adminId);
        if (!admin) {
            return res.status(404).send({
                message: "Admin not found with id " + req.params.adminId,
            });
        }
        res.send({ message: "Admin deleted successfully!" });
    } catch (err) {
        if (err.kind === "ObjectId" || err.name === "NotFound") {
            return res.status(404).send({
                message: "Admin not found with id " + req.params.adminId,
            });
        }
        res.status(500).send({
            message: "Could not delete admin with id " + req.params.adminId,
        });
    }
};

// Login function
exports.login = async(req, res) => {
    const { email, password } = req.body;

    try {
        // Find admin by email
        const admin = await Admin.findOne({ email });
        if (!admin) {
            return res.status(404).send({ message: "Admin not found" });
        }

        // Compare password
        const isMatch = await bcrypt.compare(password, admin.password);
        if (!isMatch) {
            return res.status(400).send({ message: "Invalid Login OR Password" });
        }

        res.send(admin);
    } catch (err) {
        res.status(500).send({ message: "Error logging in" });
    }
};
/* =========================================================
   STATS — proxy vers le micro-service Flask (analytics)
   GET /admins/stats
   ========================================================= */

const ANALYTICS_URL =
    process.env.ANALYTICS_URL || "http://localhost:5001";

exports.getStats = async (req, res) => {
    try {
        const response = await fetch(`${ANALYTICS_URL}/stats/all`);

        if (!response.ok) {
            const text = await response.text();
            console.error("Analytics service error:", response.status, text);
            return res.status(502).json({
                success: false,
                message: "Analytics service unavailable.",
            });
        }

        const data = await response.json();
        return res.json(data);

    } catch (err) {
        console.error("getStats error:", err);
        return res.status(500).json({
            success: false,
            message: err.message || "Error fetching analytics.",
        });
    }
};