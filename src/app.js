// AI-IMPLEMENTED
// Monta a aplicação Express (sem abrir a porta — isso é feito em server.js — para que os
// testes possam importar o "app" e disparar requisições diretamente).
const express = require("express");
const cors = require("cors");
const { corsOrigin } = require("./config/env");
const routes = require("./routes");
const { loadUser } = require("./middlewares/auth");
const { resolveActor } = require("./middlewares/actor");
const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(cors({ origin: corsOrigin, allowedHeaders: ["Content-Type", "Authorization"] }));
app.use(express.json());

app.use(loadUser);
app.use(resolveActor);
app.use("/api", routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
