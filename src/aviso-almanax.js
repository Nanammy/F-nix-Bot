'use strict';
// Aviso diário do Almanax nos grupos que ligarem com /avisoalmanax on.
// Checa a cada minuto; quando vira o dia em Paris (19h em Rondônia no
// inverno), manda a oferenda e o bônus do novo dia uma vez por grupo.
const fs = require('fs');
const path = require('path');
const { almanax, dataParis } = require('./almanax');

const GRUPOS_PATH = process.env.FENIX_CONFIG_GRUPOS || path.join(__dirname, '..', 'data', 'config-grupos.json');

function lerGrupos() {
  try { return JSON.parse(fs.readFileSync(GRUPOS_PATH, 'utf8')); } catch { return {}; }
}
function salvarGrupos(g) {
  try { fs.writeFileSync(GRUPOS_PATH, JSON.stringify(g, null, 1)); } catch (e) { /* ok */ }
}

function definirAviso(chatId, ligado) {
  const grupos = lerGrupos();
  grupos[chatId] = { ...(grupos[chatId] || {}), avisoAlmanax: ligado };
  salvarGrupos(grupos);
}
function avisoLigado(chatId) {
  const g = lerGrupos()[chatId];
  return !!(g && g.avisoAlmanax);
}

let ultimoDiaAvisado = null;

async function checar(sock) {
  const hoje = dataParis(0);
  if (ultimoDiaAvisado === null) { ultimoDiaAvisado = hoje; return; } // não avisa ao ligar
  if (hoje === ultimoDiaAvisado) return;
  const grupos = lerGrupos();
  const destinos = Object.keys(grupos).filter((id) => grupos[id] && grupos[id].avisoAlmanax);
  if (!destinos.length) { ultimoDiaAvisado = hoje; return; }
  const a = await almanax(0).catch(() => null);
  if (!a) return; // tenta de novo no próximo minuto
  ultimoDiaAvisado = hoje;
  const [, mes, dia] = a.data.split('-');
  const texto = `📅 *Almanax de hoje* (${dia}/${mes})\n` +
    `🎁 Oferenda: *${a.oferenda}*\n✨ Bônus: ${a.bonus}\n` +
    `📍 Entregar no Bibliotemplo [-4,-24]\n` +
    `_Aviso automático da Fênix. Desliga com /avisoalmanax off._`;
  for (const id of destinos) {
    try { await sock.sendMessage(id, { text: texto }); } catch (e) { /* grupo saiu, etc. */ }
  }
}

function iniciarAvisoAlmanax(sock) {
  setInterval(() => { checar(sock).catch(() => {}); }, 60000);
}

module.exports = { definirAviso, avisoLigado, iniciarAvisoAlmanax };
