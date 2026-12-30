'use strict';
// Regras de reconexão do Fênix Bot.
//
// Antes o bot tentava reconectar a cada 5s para sempre. Numa noite em que
// o WhatsApp/Android derruba a sessão repetidamente, isso vira um loop de
// conectar-e-cair a noite toda (aconteceu em 29-30/dez/2026) e a sessão
// acorda "conectada" no papel, mas sem receber mensagens.
//
// Agora: espera crescente (5s, 10s, 20s, 40s, 80s, teto de 2min), que zera
// quando a conexão abre de verdade. Códigos que pedem ação manual não
// reconectam sozinhos, para não brigar com outro aparelho nem insistir numa
// sessão que o WhatsApp já encerrou.

// Códigos de queda do Baileys (DisconnectReason) que NÃO adianta tentar
// de novo sozinho: precisam do Hikary (parear de novo / fechar o outro
// aparelho). 401 loggedOut, 403 forbidden, 411 multideviceMismatch,
// 440 connectionReplaced.
const CODIGOS_SEM_RECONEXAO = new Set([401, 403, 411, 440]);

const ESPERA_INICIAL_MS = 5000;
const ESPERA_MAXIMA_MS = 120000;

// Deve tentar reconectar depois de uma queda com este código?
function deveReconectar(codigo) {
  return !CODIGOS_SEM_RECONEXAO.has(codigo);
}

// Espera antes da tentativa nº `tentativa` (1 = primeira reconexão).
// 515 (restartRequired) é o WhatsApp pedindo reinício imediato: 1s basta.
function proximaEsperaMs(tentativa, codigo) {
  if (codigo === 515) return 1000;
  const n = Math.max(1, tentativa | 0);
  return Math.min(ESPERA_INICIAL_MS * 2 ** (n - 1), ESPERA_MAXIMA_MS);
}

module.exports = { deveReconectar, proximaEsperaMs, ESPERA_MAXIMA_MS };
