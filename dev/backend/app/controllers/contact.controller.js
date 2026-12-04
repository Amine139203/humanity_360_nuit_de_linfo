const Contact = require("../models/contact.model.js");

// Create and Save a new Contact
exports.create = async (req, res) => {
    // Create a Contact
    const contact = new Contact({
        username: req.body.username,
        topic: req.body.topic,
        email: req.body.email,
        message: req.body.message,
    });

    try {
        const data = await contact.save();
        res.send(data);
    } catch (err) {
        res.status(500).send({
            message: err.message || "Some error occurred while creating the Contact.",
        });
    }
};

// Retrieve and return all contacts from the database.
exports.findAll = async (req, res) => {
    try {
        const contacts = await Contact.find();
        res.send(contacts);
    } catch (err) {
        res.status(500).send({
            message: err.message || "Some error occurred while retrieving contacts.",
        });
    }
};

// Find a single contact with a contactId
exports.findOne = async (req, res) => {
    try {
        const contact = await Contact.findById(req.params.contactId);
        if (!contact) {
            return res.status(404).send({
                message: "Contact not found with id " + req.params.contactId,
            });
        }
        res.send(contact);
    } catch (err) {
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "Contact not found with id " + req.params.contactId,
            });
        }
        res.status(500).send({
            message: "Error retrieving contact with id " + req.params.contactId,
        });
    }
};

// Update a contact identified by the contactId in the request
exports.update = async (req, res) => {
    try {
        const contact = await Contact.findByIdAndUpdate(req.params.contactId, req.body, {
            new: true,
            runValidators: true,
        });

        if (!contact) {
            return res.status(404).send({
                message: "Contact not found with id " + req.params.contactId,
            });
        }

        res.send(contact);
    } catch (err) {
        if (err.kind === "ObjectId") {
            return res.status(404).send({
                message: "Contact not found with id " + req.params.contactId,
            });
        }
        res.status(500).send({
            message: "Error updating contact with id " + req.params.contactId,
        });
    }
};

// Delete a contact with the specified contactId in the request
exports.delete = async (req, res) => {
    try {
        const contact = await Contact.findByIdAndDelete(req.params.contactId);
        if (!contact) {
            return res.status(404).send({
                message: "Contact not found with id " + req.params.contactId,
            });
        }
        res.send({ message: "Contact deleted successfully!" });
    } catch (err) {
        if (err.kind === "ObjectId" || err.name === "NotFound") {
            return res.status(404).send({
                message: "Contact not found with id " + req.params.contactId,
            });
        }
        res.status(500).send({
            message: "Could not delete contact with id " + req.params.contactId,
        });
    }
};