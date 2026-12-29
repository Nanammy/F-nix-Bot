'use strict';
// Teste dos comandos sem conectar no WhatsApp: node teste.js
const { responder } = require('./src/comandos');

(async () => {
  const casos = ['!menu', '!profissao cacador', '!upar cacador 50', '!upar caçador 53',
    '!upar cacador 1', '!upar cacador 99', '!upar cacador 100', '!upar padeiro 50',
    '!calabouco skeunk', '!sucesso skeunk', '!missao', '!missao bambeli',
    '!rota 120', '!evento', '!almanax', '!almanax amanha', '!ajuda'];
  for (const c of casos) {
    console.log('\n========== ' + c + ' ==========');
    console.log(await responder(c));
  }
})();
