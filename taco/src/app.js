// Instância padrão da aplicação (configuração vinda do ambiente). Os testes importam este "app" e
// disparam requisições diretamente; src/server.js é quem abre a porta. Para montar uma instância
// com outra configuração (ex.: limites menores) use createApp() de ./createApp.
const { createApp } = require("./createApp");

module.exports = createApp();
