const mongoose = require("mongoose");

const contactsSchema = mongoose.Schema({
    username:String,
    topic: String,
    email:String,
    message: String,
}, {
    timestamps: true,
});

module.exports = mongoose.model("contacts", contactsSchema);