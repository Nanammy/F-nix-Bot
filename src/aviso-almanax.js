'use strict';
// Aviso do Almanax nos grupos que ligarem com !avisoalmanax on.
// Horários (Rondônia): 9h, 13h e 19h — o das 19h é a virada do dia.
// Checa a cada 30s e manda uma vez por horário por dia.
const fs = require('fs');
const path = require('path');
const { almanax } = require('./almanax');

const GRUPOS_PATH = process.env.FENIX_CONFIG_GRUPOS || path.join(__dirname, '..', 'data', 'config-grupos.json');
const HORARIOS = [9, 13, 19]; // horas em America/Boa_Vista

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

// Data/hora atuais em Rondônia.
function agoraBoaVista() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Boa_Vista', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const v = {};
  for (const p of partes) v[p.type] = p.value;
  return { data: `${v.year}-${v.month}-${v.day}`, hora: parseInt(v.hour, 10) % 24, minuto: parseInt(v.minute, 10) };
}

const enviados = new Set(); // "data-hora" já avisados nesta sessão

async function checar(sock) {
  const { data, hora, minuto } = agoraBoaVista();
  if (!HORARIOS.includes(hora) || minuto > 2) return;
  const chave = `${data}-${hora}`;
  if (enviados.has(chave)) return;
  const grupos = lerGrupos();
  const destinos = Object.keys(grupos).filter((id) => grupos[id] && grupos[id].avisoAlmanax);
  if (!destinos.length) { enviados.add(chave); return; }
  const a = await almanax(0).catch(() => null);
  if (!a) return; // tenta de novo dentro da janela de 3 minutos
  enviados.add(chave);
  const [, mes, dia] = a.data.split('-');
  const texto = `📅 *Almanax de hoje* (${dia}/${mes})\n` +
    `🎁 Oferenda: *${a.oferenda}*\n✨ Bônus: ${a.bonus}\n` +
    `📍 Entregar no Bibliotemplo [-4,-24]\n` +
    `_Aviso automático da Fênix (9h, 13h e 19h). Desliga com !avisoalmanax off._`;
  const capa = path.join(__dirname, '..', 'assets', 'capa-almanax.jpg');
  const temCapa = fs.existsSync(capa);
  for (const id of destinos) {
    try {
      if (temCapa) await sock.sendMessage(id, { image: fs.readFileSync(capa), caption: texto });
      else await sock.sendMessage(id, { text: texto });
    } catch (e) { /* grupo saiu, etc. */ }
  }
}

let agendador = null;
function iniciarAvisoAlmanax(sock) {
  if (agendador) clearInterval(agendador);
  agendador = setInterval(() => { checar(sock).catch(() => {}); }, 30000);
}

module.exports = { definirAviso, avisoLigado, iniciarAvisoAlmanax };
