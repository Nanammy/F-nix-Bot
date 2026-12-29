'use strict';
// AlmaHero 🤝 — pontos de reputação de quem AJUDA outros players.
// Moeda separada dos kamenis: não mistura no !placar (kamenis); o ranking
// AlmaHero é próprio (!almahero top). Quem foi ajudado registra com
// !ajudou @pessoa <tipo/descrição>; o registro fica pendente e só credita
// depois da aprovação do LÍDER (cargo único: dono, liderDesafios ou admins
// em data/config.json) — assim não dá pra farmar combinando entre amigos.
// Tabela de valores e títulos editáveis em data/almahero.json.
// Estado/histórico em data/almahero-estado.json (runtime, fora do zip).
const fs = require('fs');
const path = require('path');
const { nomeDe } = require('./jogos');
const { ehLider, temLider } = require('./cargos');

const ESTADO_PATH = process.env.FENIX_ALMAHERO_ESTADO || path.join(__dirname, '..', 'data', 'almahero-estado.json');
const TABELA_PATH = process.env.FENIX_ALMAHERO || path.join(__dirname, '..', 'data', 'almahero.json');
const CONFIG_PATH = process.env.FENIX_CONFIG || path.join(__dirname, '..', 'data', 'config.json');
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const digitos = (s) => String(s || '').replace(/\D/g, '');

function lerJSON(p, padrao) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return padrao; } }
function tabela() {
  const t = lerJSON(TABELA_PATH, { tipos: [], titulos: [], limitePendentesPorPessoa: 3 });
  if (!t.tipos || !t.tipos.length) t.tipos = [{ chave: 'geral', nome: 'Ajuda geral', aliases: ['geral'], pontos: 10 }];
  if (!t.titulos || !t.titulos.length) t.titulos = [{ min: 0, nome: 'Ajudante 🌱' }];
  return t;
}
function lerEstado() { return lerJSON(ESTADO_PATH, { saldos: {}, registros: [], seq: 0 }); }
function salvarEstado(e) { try { fs.writeFileSync(ESTADO_PATH, JSON.stringify(e, null, 1)); } catch (err) { /* ok */ } }

// Critério de líder centralizado em cargos.js (líder supremo incluso).
const SEM_LIDER = '🔒 Ainda não tem líder configurado, então não posso aprovar ajuda.\n' +
  'Dono do bot: preenche teu número em *data/config.json* (campo "dono", "liderDesafios" ou "admins" — todos são o cargo de líder 👑) e reinicia o bot.';

function tituloDe(pontos) {
  const titulos = tabela().titulos.slice().sort((a, b) => a.min - b.min);
  let atual = titulos[0];
  for (const t of titulos) if (pontos >= t.min) atual = t;
  return atual.nome;
}
function saldoChat(estado, chatId) { return estado.saldos[chatId] || (estado.saldos[chatId] = {}); }
function ranking(chatId) {
  const chat = lerEstado().saldos[chatId] || {};
  return Object.entries(chat)
    .map(([userId, s]) => ({ userId, nome: s.nome, pontos: s.pontos, ajudas: s.ajudas || 0 }))
    .sort((a, b) => b.pontos - a.pontos);
}

// Detecta o tipo de ajuda pelo texto (chave ou alias); sem tipo = 'geral'.
function tipoDe(texto) {
  const t = ' ' + norm(texto) + ' ';
  const tipos = tabela().tipos;
  for (const tipo of tipos) {
    const chaves = [tipo.chave].concat(tipo.aliases || []);
    if (chaves.some((c) => t.includes(' ' + norm(c)) || t.includes(norm(c) + ' '))) return tipo;
  }
  return tipos.find((x) => x.chave === 'geral') || tipos[tipos.length - 1];
}

// !ajudou @pessoa <tipo/descrição>  (menção de verdade ou número solto)
function ajudou(resto, ctx) {
  let alvoId = null;
  let descricao = resto.trim();
  // 1) Menção de verdade do WhatsApp (ctx.mencoes vem do index.js)
  if (ctx.mencoes && ctx.mencoes.length) {
    alvoId = ctx.mencoes[0];
    descricao = descricao.replace(/@\d+/g, '').trim();
  } else {
    // 2) Número no texto: @5511999999999 ou 5511999999999
    const m = descricao.match(/@?(\d{10,15})\b/);
    if (m) {
      alvoId = m[1] + '@s.whatsapp.net';
      descricao = descricao.replace(m[0], '').trim();
    }
  }
  if (!alvoId) {
    return 'Uso: *!ajudou @pessoa <o que ela fez>* — ex.: !ajudou @amigo masmorra, me ajudou a fechar o Skeunk\n' +
      'Marca a pessoa com @ ou cola o número dela. Tipos e valores: *!almahero tabela*';
  }
  if (digitos(String(alvoId).split('@')[0]) === digitos(String(ctx.userId || '').split('@')[0])) {
    return '😅 Não vale registrar ajuda pra ti mesmo, *' + nomeDe(ctx) + '*! AlmaHero é quem ajuda os outros. ' +
      'Pede pra pessoa que tu ajudou registrar com *!ajudou @ti*.';
  }
  const estado = lerEstado();
  const limite = tabela().limitePendentesPorPessoa || 3;
  const pendentesMeus = estado.registros.filter((r) =>
    r.chatId === ctx.chatId && r.deId === ctx.userId && r.status === 'pendente').length;
  if (pendentesMeus >= limite) {
    return `⏳ Tu já tem *${pendentesMeus} registros de ajuda pendentes* (limite ${limite}). ` +
      'Espera o líder 👑 aprovar/recusar (ele vê com *!aprovacoes*) antes de registrar mais.';
  }
  const tipo = tipoDe(descricao);
  estado.seq += 1;
  const reg = {
    id: estado.seq, chatId: ctx.chatId,
    deId: ctx.userId, deNome: nomeDe(ctx),
    paraId: alvoId, paraNome: '@' + digitos(String(alvoId).split('@')[0]),
    tipo: tipo.chave, tipoNome: tipo.nome, pontos: tipo.pontos,
    descricao: descricao || tipo.nome, status: 'pendente',
    data: new Date().toISOString(),
  };
  estado.registros.push(reg);
  salvarEstado(estado);
  return `🤝 Ajuda registrada, *${nomeDe(ctx)}*! Registro *#${reg.id}*: *${reg.paraNome}* — ${tipo.nome} ` +
    `(vale *${tipo.pontos} AlmaHero*).\n` +
    'Aguardando aprovação do líder 👑 (anti-farm 😉). Ele vê com *!aprovacoes* e aprova com */aprovar ajuda ' + reg.id + '*.';
}

function fmtTabela() {
  const t = tabela();
  let r = '🤝 *AlmaHero — tabela de ajuda*\nQuem ajuda outros players ganha AlmaHero (separado dos kamenis 🪙):\n';
  for (const tipo of t.tipos) r += `\n• ${tipo.nome} — *${tipo.pontos} AlmaHero*`;
  r += '\n\n*Títulos:*';
  const titulos = t.titulos.slice().sort((a, b) => a.min - b.min);
  titulos.forEach((ti, i) => {
    const prox = titulos[i + 1];
    r += `\n• ${ti.min}${prox ? '–' + (prox.min - 1) : '+'}: *${ti.nome}*`;
  });
  r += '\n\nFoi ajudado? Registra: *!ajudou @pessoa <tipo>* (ex.: !ajudou @amigo masmorra)\n' +
    'O líder 👑 aprova e os pontos caem. Teu saldo: *!almahero* · Ranking: *!almahero top*';
  return r;
}

function fmtSaldo(ctx) {
  // Atualiza o nome exibido no ranking quando a própria pessoa consulta.
  const estado = lerEstado();
  const euSalvo = (estado.saldos[ctx.chatId] || {})[ctx.userId];
  if (euSalvo && ctx.userName && euSalvo.nome !== ctx.userName) { euSalvo.nome = ctx.userName; salvarEstado(estado); }
  const rank = ranking(ctx.chatId);
  const pos = rank.findIndex((p) => p.userId === ctx.userId);
  const eu = pos >= 0 ? rank[pos] : { pontos: 0, ajudas: 0 };
  let r = `🤝 *AlmaHero de ${nomeDe(ctx)}*: *${eu.pontos} AlmaHero* — título *${tituloDe(eu.pontos)}*`;
  r += pos >= 0 ? `\n🏆 Posição no ranking: *${pos + 1}º* de ${rank.length} · ${eu.ajudas} ajuda(s) aprovada(s)`
    : '\nAinda sem ajuda aprovada nesta conversa.';
  r += '\n\nAjuda alguém e pede pra registrar *!ajudou @ti <tipo>*.\nTabela: *!almahero tabela* · Ranking: *!almahero top*';
  return r;
}

function fmtTop(ctx) {
  const rank = ranking(ctx.chatId).slice(0, 10);
  if (!rank.length) return '🤝 *Ranking AlmaHero* vazio ainda. Ajuda alguém e pede pra registrar com *!ajudou @ti <tipo>*!';
  const medalha = ['🥇', '🥈', '🥉'];
  return '🤝 *Ranking AlmaHero — quem mais ajuda*\n' + rank.map((p, i) =>
    `${medalha[i] || (i + 1) + '.'} *${p.nome}* — ${p.pontos} AlmaHero · ${tituloDe(p.pontos)} (${p.ajudas} ajudas)`).join('\n');
}

// Pendentes pra entrar no !aprovacoes (chamado por desafios.js).
function pendentesAjuda(chatId) {
  return lerEstado().registros.filter((r) => r.chatId === chatId && r.status === 'pendente');
}

// /aprovar ajuda <n> [valor] / /recusar ajuda <n> <motivo> (chamado por desafios.js).
function decidirAjuda(resto, ctx, aprova) {
  if (!temLider()) return SEM_LIDER;
  if (!ehLider(ctx)) return '🔒 Só quem tem o cargo de *líder* 👑 pode aprovar ou recusar ajuda.';
  const tokens = resto.trim().split(/\s+/).filter(Boolean);
  // tokens[0] = 'ajuda'
  const id = parseInt(tokens[1], 10);
  const estado = lerEstado();
  const reg = estado.registros.find((r) => r.chatId === ctx.chatId && r.id === id && r.status === 'pendente');
  if (!reg) return `Não achei registro de ajuda pendente #${id || '?'}. Vê com *!aprovacoes*.`;
  if (!aprova) {
    const motivo = tokens.slice(2).join(' ');
    reg.status = 'recusado';
    salvarEstado(estado);
    return `❌ Ajuda *#${reg.id}* recusada${motivo ? ': ' + motivo : ''}. Nenhum AlmaHero creditado.`;
  }
  const valorAjustado = parseInt(tokens[2], 10);
  const pontos = valorAjustado > 0 ? valorAjustado : reg.pontos;
  reg.status = 'aprovado';
  reg.pontosCreditados = pontos;
  const chat = saldoChat(estado, reg.chatId);
  const alvo = chat[reg.paraId] || (chat[reg.paraId] = { nome: reg.paraNome, pontos: 0, ajudas: 0 });
  alvo.pontos += pontos;
  alvo.ajudas = (alvo.ajudas || 0) + 1;
  salvarEstado(estado);
  return `✅ Ajuda *#${reg.id}* aprovada! *${reg.paraNome}* ganhou *+${pontos} AlmaHero* 🤝 ` +
    `(saldo ${alvo.pontos}, título ${tituloDe(alvo.pontos)}) por ajudar *${reg.deNome}*.`;
}

// Retorna a resposta (string) ou null se não for comando AlmaHero.
async function tratarAlmaHero(texto, ctx) {
  const t = (texto || '').trim();
  if (!t.startsWith('!')) return null;
  const partes = t.slice(1).split(/\s+/);
  const cmd = norm(partes[0]);
  const resto = partes.slice(1).join(' ');
  switch (cmd) {
    case 'ajudou': return ajudou(resto, ctx);
    case 'almahero': case 'alma': {
      const sub = norm(resto);
      if (sub.startsWith('tabela') || sub.startsWith('valores')) return fmtTabela();
      if (sub.startsWith('top') || sub.startsWith('ranking')) return fmtTop(ctx);
      return fmtSaldo(ctx);
    }
    default: return null;
  }
}

// Saldo/título/posição pro !perfil.
function saldoAlmaHero(ctx) {
  const rank = ranking(ctx.chatId);
  const pos = rank.findIndex((p) => p.userId === ctx.userId);
  const eu = pos >= 0 ? rank[pos] : { pontos: 0, ajudas: 0 };
  return { pontos: eu.pontos, ajudas: eu.ajudas, titulo: tituloDe(eu.pontos),
    posicao: pos >= 0 ? pos + 1 : null, total: rank.length };
}

function creditarAlmaHero(ctx, pontos, nome) {
  const estado = lerEstado();
  const saldos = saldoChat(estado, ctx.chatId);
  const atual = saldos[ctx.userId] || { nome: nome || nomeDe(ctx), pontos: 0, ajudas: 0 };
  atual.pontos += pontos;
  if (nome) atual.nome = nome;
  saldos[ctx.userId] = atual;
  salvarEstado(estado);
  return atual.pontos;
}
module.exports = { tratarAlmaHero, pendentesAjuda, decidirAjuda, saldoAlmaHero, creditarAlmaHero };
