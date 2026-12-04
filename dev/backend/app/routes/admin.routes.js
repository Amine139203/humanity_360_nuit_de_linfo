module.exports = (app) => {
  const admins = require("../controllers/admin.controller.js");

  app.post("/admins", admins.create);

  app.get("/admins", admins.findAll);

  app.get("/admins/stats", admins.getStats); 

  app.get("/admins/:adminId", admins.findOne);

  app.put("/admins/:adminId", admins.update);

  app.delete("/admins/:adminId", admins.delete);

  app.post("/admins/login", admins.login);
};