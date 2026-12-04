const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const AdminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      unique: [true, "The username is unique"],
      required: [true, "The username is required"],
    },
    email: {
      type: String,
      unique: [true, "The email is unique"],
      required: [true, "The email is required"],
    },
    password: {
      type: String,
      required: [true, "The password is required"],
    },
  },
  {
    timestamps: true,
  }
);
exports.AdminSchema = AdminSchema;

// Hash the password before saving the admin
AdminSchema.pre("save", async function (next) {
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

module.exports = mongoose.model("Admin", AdminSchema);
