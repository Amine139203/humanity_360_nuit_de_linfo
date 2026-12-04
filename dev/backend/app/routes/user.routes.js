module.exports = (app) => {
    const users = require("../controllers/user.controller.js");

    /* CRUD */
    app.post("/users", users.create);
    app.get("/users", users.findAll);
    app.get("/users/:userId", users.findOne);
    app.put("/users/:userId", users.update);
    app.delete("/users/:userId", users.delete);

    /* Auth flow (matches auth.js exactly) */
    app.post("/users/login", users.login);
    app.post("/users/verify-email", users.verifyEmail);
    app.post("/users/verify-code", users.verifyCode);
    app.post("/users/resend-code", users.resendCode);
    app.post("/users/reset-password", users.resetPassword);
};