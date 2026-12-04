const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const UserSchema = mongoose.Schema({
    username: {
        type: String,
        unique: [true, "The login is unique"],
    },
    email: {
        type: String,
        unique: [true, "The email is unique"],
    },
    password: {
        type: String,
        required: [true, "The password is required"],
    },
    status: {
        type: String,
        default: "0", 
    },
    phone : String,
    emailVerificationCode: String,//
    emailVerificationExpires: Date,//
}, {
    timestamps: true,
});

exports.UserSchema = UserSchema;
// Hash the password before saving the user
UserSchema.pre("save", async function(next) {
    try {
        if (!this.isModified("password")) {
            return next();
        }
        const hashedPassword = await bcrypt.hash(this.password, 10);
        this.password = hashedPassword;
        next();
    } catch (err) {
        next(err);
    }
});

module.exports = mongoose.model("User", UserSchema);