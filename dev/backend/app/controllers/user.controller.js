const User = require("../models/user.model.js");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

/* =========================================================
   EMAIL TRANSPORTER
   ========================================================= */
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

function sendVerificationEmail(user, code, subject, intro) {
    return transporter.sendMail({
        from: `"HUMANITY 360" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2>Bonjour ${user.username},</h2>
            <p>${intro}</p>
            <div style="font-size: 28px; font-weight: bold; color: #465744;
                        margin: 20px 0; letter-spacing: 6px;">
                ${code}
            </div>
            <p>Ce code est valide pendant 10 minutes. Ne le partagez avec personne.</p>
            <p>— L'équipe HUMANITY 360</p>
          </div>
        `,
    });
}

/* =========================================================
   CREATE
   POST /users
   ========================================================= */
exports.create = async (req, res) => {
    try {
        const { username, email, password, phone } = req.body;

        if (!username || !email || !password) {
            return res.status(400).send({
                message: "username, email and password are required",
            });
        }

        const user = new User({ username, email, password, phone });
        const data = await user.save();

        // Do not leak the hashed password
        const safe = data.toObject();
        delete safe.password;
        delete safe.emailVerificationCode;
        delete safe.emailVerificationExpires;

        res.status(201).send(safe);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).send({
                message: "Username or email already exists",
            });
        }
        res.status(500).send({
            message:
                err.message ||
                "Some error occurred while creating the User.",
        });
    }
};

/* =========================================================
   FIND ALL
   GET /users
   ========================================================= */
exports.findAll = async (req, res) => {
    try {
        const users = await User.find().select("-password");
        res.send(users);
    } catch (err) {
        res.status(500).send({
            message:
                err.message || "Some error occurred while retrieving users.",
        });
    }
};

/* =========================================================
   FIND ONE
   GET /users/:userId
   ========================================================= */
exports.findOne = async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select(
            "-password -emailVerificationCode -emailVerificationExpires"
        );
        if (!user) {
            return res.status(404).send({
                message: "User not found with id " + req.params.userId,
            });
        }
        res.send(user);
    } catch (err) {
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "User not found with id " + req.params.userId,
            });
        }
        res.status(500).send({
            message: "Error retrieving user with id " + req.params.userId,
        });
    }
};

/* =========================================================
   UPDATE
   PUT /users/:userId
   ========================================================= */
exports.update = async (req, res) => {
    try {
        const updates = { ...req.body };

        const plainPassword = updates.newPassword || updates.password;
        if (plainPassword) {
            updates.password = await bcrypt.hash(plainPassword, 10);
        }

        delete updates.newPassword;
        delete updates._id;
        delete updates.emailVerificationCode;
        delete updates.emailVerificationExpires;
        delete updates.createdAt;
        delete updates.updatedAt;

        const user = await User.findByIdAndUpdate(
            req.params.userId,
            updates,
            { new: true, runValidators: true }
        ).select("-password -emailVerificationCode -emailVerificationExpires");

        if (!user) {
            return res.status(404).send({
                message: "User not found with id " + req.params.userId,
            });
        }

        res.send(user);
    } catch (err) {
        console.error("Update user error:", err);

        if (err.code === 11000) {
            return res.status(400).send({
                message: "Username or email already exists",
            });
        }
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "User not found with id " + req.params.userId,
            });
        }
        res.status(500).send({
            message:
                err.message ||
                "Error updating user with id " + req.params.userId,
        });
    }
};

/* =========================================================
   DELETE
   DELETE /users/:userId
   ========================================================= */
exports.delete = async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.userId);
        if (!user) {
            return res.status(404).send({
                message: "User not found with id " + req.params.userId,
            });
        }
        res.send({ message: "User deleted successfully!" });
    } catch (err) {
        if (err.kind === "ObjectId" || err.name === "NotFound") {
            return res.status(404).send({
                message: "User not found with id " + req.params.userId,
            });
        }
        res.status(500).send({
            message: "Could not delete user with id " + req.params.userId,
        });
    }
};

/* =========================================================
   LOGIN
   POST /users/login
   ========================================================= */
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).send({
                message: "email and password are required",
            });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).send({ message: "User not found" });
        }

        // "1" = banned (matches frontend expectations in auth.js)
        if (user.status === "1") {
            return res.status(403).send({
                message: "You are banned from logging in.",
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res
                .status(400)
                .send({ message: "Invalid Login OR Password" });
        }

        // Frontend saveSession() reads these fields
        res.send({
            _id: user._id,
            username: user.username,
            email: user.email,
            phone: user.phone || "",
            status: user.status || "0",
        });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).send({ message: "Error logging in" });
    }
};

/* =========================================================
   VERIFY EMAIL (send code)
   POST /users/verify-email
   ========================================================= */
exports.verifyEmail = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: "email is required" });
        }

        const user = await User.findOne({ email: email.trim() });

        if (!user) {
            return res
                .status(404)
                .json({ message: "User with this email does not exist" });
        }

        const verificationCode = crypto
            .randomInt(1000, 9999)
            .toString();

        user.emailVerificationCode = verificationCode;
        user.emailVerificationExpires = Date.now() + 10 * 60 * 1000;
        await user.save();

        await sendVerificationEmail(
            user,
            verificationCode,
            "Votre code de vérification - HUMANITY 360",
            "Merci de vous être inscrit ! Voici votre code de vérification :"
        );

        console.log(`🔐 Verification code for ${email}: ${verificationCode}`);

        return res
            .status(200)
            .json({ message: "Verification code sent to your email" });
    } catch (error) {
        console.error("Error sending verification email:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

/* =========================================================
   VERIFY CODE (confirm registration)
   POST /users/verify-code
   ========================================================= */
exports.verifyCode = async (req, res) => {
    try {
        const { email, code } = req.body;

        if (!email || !code) {
            return res
                .status(400)
                .json({ message: "email and code are required" });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        if (
            user.emailVerificationCode !== code ||
            !user.emailVerificationExpires ||
            Date.now() > user.emailVerificationExpires
        ) {
            return res
                .status(400)
                .json({ message: "Invalid or expired code" });
        }

        user.emailVerificationCode = undefined;
        user.emailVerificationExpires = undefined;
        await user.save();

        return res.status(200).json({ message: "Email verified successfully" });
    } catch (error) {
        console.error("Error verifying code:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

/* =========================================================
   RESEND CODE
   POST /users/resend-code
   ========================================================= */
exports.resendCode = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res
                .status(400)
                .json({ success: false, message: "email is required" });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        const newCode = crypto.randomInt(1000, 9999).toString();
        user.emailVerificationCode = newCode;
        user.emailVerificationExpires = Date.now() + 10 * 60 * 1000;
        await user.save();

        await sendVerificationEmail(
            user,
            newCode,
            "Votre nouveau code de vérification",
            "Voici votre nouveau code de vérification :"
        );

        return res.status(200).json({
            success: true,
            message: "Code renvoyé avec succès.",
        });
    } catch (error) {
        console.error("Erreur lors du renvoi du code :", error);
        return res
            .status(500)
            .json({ success: false, message: "Erreur serveur." });
    }
};

/* =========================================================
   RESET PASSWORD
   POST /users/reset-password
   ========================================================= */
exports.resetPassword = async (req, res) => {
    try {
        const { email, verificationCode, newPassword } = req.body;

        if (!email || !verificationCode || !newPassword) {
            return res.status(400).json({
                message:
                    "email, verificationCode and newPassword are required",
            });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "Email not found" });
        }

        if (
            user.emailVerificationCode !== verificationCode ||
            !user.emailVerificationExpires ||
            Date.now() > user.emailVerificationExpires
        ) {
            return res
                .status(400)
                .json({ message: "Invalid or expired code" });
        }

        user.password = newPassword; // hashed automatically by pre("save")
        user.emailVerificationCode = undefined;
        user.emailVerificationExpires = undefined;

        await user.save();

        return res
            .status(200)
            .json({ message: "Password reset successfully" });
    } catch (error) {
        console.error("Error resetting password:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};