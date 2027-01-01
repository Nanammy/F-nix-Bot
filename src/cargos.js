'use strict';
// Cargos do Fênix Bot 👑 — verificação centralizada (data/config.json):
//   liderSupremo — acesso a TUDO: tudo que o líder pode (/aprovacoes,
//     aprovar/recusar) E tudo que ADM de grupo pode (/jogos on/off,
//     /conversa on/off), em qualquer grupo, mesmo sem ser ADM dele.
//   líder — dono, liderDesafios ou admins (cargo único de aprovação).
// Números só dígitos com DDI+DDD. A comparação aceita a variação do 9º
// dígito brasileiro: 556992655740 e 5569992655740 são a mesma pessoa.
// Limitação: se o WhatsApp entregar só o LID (identificador interno, sem
// o número de telefone), não dá pra reconhecer o cargo por número — por
// isso o index.js passa também o participantAlt quando o Baileys entrega.
const fs = require('fs');
const path = require('path');

const CONFIG_PATH = process.env.FENIX_CONFIG || path.join(__dirname, '..', 'data', 'config.json');
const digitos = (s) => String(s || '').replace(/\D/g, '');

function config() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch (e) { return {}; }
}

// Variantes de um número brasileiro com/sem o 9 depois do DDD.
function variantes(numero) {
  const d = digitos(String(numero || '').split('@')[0]);
  const v = new Set(d ? [d] : []);
  if (d.startsWith('55') && d.length === 13 && d[4] === '9') v.add(d.slice(0, 4) + d.slice(5));
  if (d.startsWith('55') && d.length === 12) v.add(d.slice(0, 4) + '9' + d.slice(4));
  return v;
}
function mesmoNumero(a, b) {
  const va = variantes(a);
  if (!va.size) return false;
  for (const x of variantes(b)) if (va.has(x)) return true;
  return false;
}
// IDs de quem mandou: userId e, quando houver, userIdAlt (número real
// quando o userId vem como LID).
function idsDe(ctxOuId) {
  if (typeof ctxOuId === 'string') return [ctxOuId];
  if (!ctxOuId) return [];
  return [ctxOuId.userId, ctxOuId.userIdAlt].filter(Boolean);
}
function ehNumero(ctxOuId, numeroConfig) {
  if (!digitos(numeroConfig)) return false;
  return idsDe(ctxOuId).some((id) => mesmoNumero(id, numeroConfig));
}

function ehLiderSupremo(ctxOuId) {
  const c = config();
  if (ehNumero(ctxOuId, c.liderSupremo)) return true;
  // No grupo o WhatsApp entrega a Mônica como LID (sem número): aceita o LID dela.
  const lid = digitos(c.liderSupremoLid);
  return Boolean(lid) && idsDe(ctxOuId).some((id) => digitos(String(id).split('@')[0]) === lid);
}
const LIDERES_PATH = process.env.FENIX_LIDERES || path.join(__dirname, '..', 'data', 'lideres.json');
function lideresNomeados() {
  try { const l = JSON.parse(fs.readFileSync(LIDERES_PATH, 'utf8')); return Array.isArray(l) ? l : []; }
  catch (e) { return []; }
}
function salvarLideres(l) { fs.writeFileSync(LIDERES_PATH, JSON.stringify(l, null, 1)); }
function numerosLider(c) {
  return [c.liderSupremo, c.dono, c.liderDesafios, ...(c.admins || []), ...lideresNomeados()]
    .filter((n) => digitos(n));
}
function temLider() {
  return numerosLider(config()).length > 0;
}
// Líder 👑 inclui a Mônica (ela pode tudo que o líder pode).
function ehLider(ctxOuId) {
  const c = config();
  return numerosLider(c).some((n) => ehNumero(ctxOuId, n));
}

module.exports = { config, digitos, variantes, mesmoNumero, ehLiderSupremo, ehLider, temLider, lideresNomeados, salvarLideres };
