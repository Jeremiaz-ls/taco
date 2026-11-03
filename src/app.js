// AI-IMPLEMENTED
// Monta a aplicação Express (sem abrir a porta — isso é feito em server.js — para que os
// testes possam importar o "app" e disparar requisições diretamente).
const express = require("express");
const cors = require("cors");
const { corsOrigin } = require("./config/env");
const routes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.use("/api", routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
