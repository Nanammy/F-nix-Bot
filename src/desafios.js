'use strict';
// Desafios diários: !desafio <nível> sorteia 1 desafio por pessoa por dia
// (virada à meia-noite de Paris = 19h em Rondônia no inverno, igual ao Almanax).
// Entrega é por print (imagem com legenda !entregar) e quem aprova é o LÍDER
// (cargo único: dono, liderDesafios ou admins em data/config.json) — o bot não "vê" o print.
// !aprovacoes lista tudo que espera aprovação (entregas, resgates e ajudas
// AlmaHero) e só o líder pode ver; /entregas é atalho pra mesma lista.
// Os pontos se chamam KAMENIS (🪙) e vão pro mesmo
// placar dos jogos; prêmios em data/premios.json, resgate desconta na hora e
// estorna se o líder recusar. Estado/histórico em data/desafios-estado.json.
const fs = require('fs');
const path = require('path');
const pool = require('../data/desafios.json');
const { pontuar, saldoDe, nomeDe } = require('./jogos');
const { pendentesAjuda, decidirAjuda } = require('./almahero');
const { ehLider, temLider } = require('./cargos');

const ESTADO_PATH = process.env.FENIX_DESAFIOS_ESTADO || path.join(__dirname, '..', 'data', 'desafios-estado.json');
const CONFIG_PATH = process.env.FENIX_CONFIG || path.join(__dirname, '..', 'data', 'config.json');
const PREMIOS_PATH = process.env.FENIX_PREMIOS || path.join(__dirname, '..', 'data', 'premios.json');
const PONTOS = { facil: 20, medio: 40, dificil: 70 };
const ROTULO = { facil: 'fácil 🟢', medio: 'médio 🟡', dificil: 'difícil 🔴' };
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const sortear = (arr) => arr[Math.floor(Math.random() * arr.length)];
const digitos = (s) => String(s || '').replace(/\D/g, '');

function lerJSON(p, padrao) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return padrao; } }
function lerEstado() {
  return lerJSON(ESTADO_PATH, { desafios: {}, entregas: [], resgates: [], seqEntrega: 0, seqResgate: 0 });
}
function salvarEstado(e) { try { fs.writeFileSync(ESTADO_PATH, JSON.stringify(e, null, 1)); } catch (err) { /* ok */ } }

// Dia do desafio = data em Paris (vira 19h em Rondônia no inverno, 20h no verão europeu).
function diaAtual() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

const SEM_LIDER = '🔒 Ainda não tem líder configurado, então não posso aprovar nada.\n' +
  'Dono do bot: preenche teu número em *data/config.json* (campo "dono", "liderDesafios" ou "admins" — todos são o cargo de líder 👑) e reinicia o bot.';
const SO_LIDER = '🔒 Esse comando é só pra quem tem o cargo de *líder* 👑.';

function faixaDe(nivel) {
  return pool.faixas.find((f) => nivel >= f.de && nivel <= f.ate) || pool.faixas[pool.faixas.length - 1];
}
function fmtDesafio(reg, nome) {
  const d = reg.desafio;
  const status = {
    pendente: '⏳ aguardando teu print: manda a imagem com legenda *!entregar*',
    entregue: '📸 print entregue, aguardando aprovação do líder 👑',
    aprovado: '✅ aprovado e kamenis creditados! Amanhã tem outro (vira às 19h)',
    recusado: '❌ recusado pelo líder 👑 — pode tentar entregar de novo com outro print',
  }[reg.status];
  return `🏅 *Desafio do dia — ${nome}* (nível ${reg.nivel}, faixa ${reg.faixa})\n\n` +
    `🎯 *${d.titulo}* — ${ROTULO[d.dificuldade]} · vale *${PONTOS[d.dificuldade]} kamenis 🪙*\n` +
    `${d.descricao}\n📸 Prova: ${d.prova}\n\n${status}`;
}

function desafio(resto, ctx) {
  const estado = lerEstado();
  const hoje = diaAtual();
  const chat = estado.desafios[ctx.chatId] || (estado.desafios[ctx.chatId] = {});
  const atual = chat[ctx.userId];
  if (atual && atual.data === hoje) {
    return fmtDesafio(atual, nomeDe(ctx)) + '\n_É um desafio por dia; o próximo libera às 19h._';
  }
  const nivel = parseInt(resto, 10);
  if (!nivel || nivel < 1 || nivel > 200) {
    return 'Uso: *!desafio <teu nível de verdade>* — ex.: !desafio 70, !desafio 184 (vale de 1 a 200)\n' +
      'Eu monto um desafio de masmorra do dia pra tua faixa, feito pra fechar sozinho mesmo sem set do nível. ' +
      'Depois manda o print com legenda *!entregar* pra ganhar kamenis 🪙. Vê os prêmios com *!premios*.';
  }
  const faixa = faixaDe(nivel);
  const reg = {
    data: hoje, nivel, faixa: `${faixa.de}–${faixa.ate}`,
    desafio: sortear(faixa.desafios), status: 'pendente',
  };
  chat[ctx.userId] = reg;
  salvarEstado(estado);
  return fmtDesafio(reg, nomeDe(ctx));
}

function entregar(ctx) {
  if (!ctx.imagem) {
    return '📸 Pra entregar, manda a *imagem do print* com a legenda *!entregar* (na mesma mensagem).';
  }
  const estado = lerEstado();
  const hoje = diaAtual();
  const reg = ((estado.desafios[ctx.chatId] || {})[ctx.userId]);
  if (!reg || reg.data !== hoje) {
    return '🏅 Tu ainda não tem desafio hoje. Pega um com *!desafio <teu nível>* primeiro.';
  }
  if (reg.status === 'aprovado') return '✅ Teu desafio de hoje já foi aprovado. Amanhã tem outro (vira às 19h)!';
  if (reg.status === 'entregue') return '📸 Teu print já tá aguardando aprovação. O líder 👑 vê com *!aprovacoes*.';
  estado.seqEntrega += 1;
  const entrega = {
    id: estado.seqEntrega, chatId: ctx.chatId, userId: ctx.userId, nome: nomeDe(ctx),
    data: hoje, criadoEm: new Date().toISOString(), titulo: reg.desafio.titulo, pontos: PONTOS[reg.desafio.dificuldade], status: 'pendente',
  };
  estado.entregas.push(entrega);
  reg.status = 'entregue';
  salvarEstado(estado);
  return `📸 Print recebido, *${nomeDe(ctx)}*! Entrega *#${entrega.id}* do desafio "${entrega.titulo}" ` +
    `aguardando aprovação do líder 👑 (vale ${entrega.pontos} kamenis 🪙). Ele vê com *!aprovacoes*.`;
}

// "há 5 min" / "há 2h" / "há 1d" a partir do timestamp; sem timestamp, vazio.
function espera(iso) {
  const t = Date.parse(iso || '');
  if (!t) return '';
  const min = Math.max(0, Math.floor((Date.now() - t) / 60000));
  if (min < 1) return ' · agora mesmo';
  if (min < 60) return ` · há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return ` · há ${h}h${min % 60 ? ' ' + (min % 60) + 'min' : ''}`;
  return ` · há ${Math.floor(h / 24)}d`;
}

// !aprovacoes — lista ÚNICA de tudo que espera aprovação (entregas de
// desafio, resgates de prêmio e ajudas AlmaHero), só pro cargo de líder 👑.
// /entregas é atalho pra mesma lista (também restrita).
function fmtAprovacoes(ctx) {
  if (!temLider()) return SEM_LIDER;
  if (!ehLider(ctx)) return SO_LIDER;
  const estado = lerEstado();
  const entregas = estado.entregas.filter((e) => e.chatId === ctx.chatId && e.status === 'pendente');
  const resgates = estado.resgates.filter((r) => r.chatId === ctx.chatId && r.status === 'pendente');
  const ajudas = pendentesAjuda(ctx.chatId);
  const total = entregas.length + resgates.length + ajudas.length;
  if (!total) return '✅ *Aprovações em dia!* Nada pendente nesta conversa, líder 👑.';
  const secoes = [];
  if (entregas.length) {
    let r = '📸 *Entregas de desafio*';
    for (const e of entregas) {
      r += `\n*${e.id}.* *${e.nome}* — "${e.titulo}" (${e.pontos} kamenis 🪙)${espera(e.criadoEm)}` +
        `\n   ✅ /aprovar ${e.id}   ❌ /recusar ${e.id} <motivo>`;
    }
    secoes.push(r);
  }
  if (resgates.length) {
    let r = '🎁 *Resgates de prêmio*';
    for (const g of resgates) {
      r += `\n*${g.id}.* *${g.nome}* — ${g.premio} (${g.pontos} kamenis 🪙 já descontados)${espera(g.criadoEm)}` +
        `\n   ✅ /aprovar resgate ${g.id}   ❌ /recusar resgate ${g.id} <motivo>`;
    }
    secoes.push(r);
  }
  if (ajudas.length) {
    let r = '🤝 *Ajudas AlmaHero*';
    for (const a of ajudas) {
      r += `\n*${a.id}.* *${a.paraNome}* ajudou *${a.deNome}* — ${a.tipoNome} (${a.pontos} AlmaHero)${espera(a.data)}` +
        `\n   ✅ /aprovar ajuda ${a.id}   ❌ /recusar ajuda ${a.id} <motivo>`;
    }
    secoes.push(r);
  }
  return `👑 *APROVAÇÕES PENDENTES* — ${total} item(ns) esperando o líder\n\n` +
    secoes.join('\n\n') + '\n\n_Copia o comando do item pra aprovar/recusar._';
}

function aprovar(resto, ctx, aprova) {
  if (norm(resto).split(/\s+/)[0] === 'ajuda') return decidirAjuda(resto, ctx, aprova);
  if (!temLider()) return SEM_LIDER;
  if (!ehLider(ctx)) return '🔒 Só quem tem o cargo de *líder* 👑 pode aprovar ou recusar.';
  const estado = lerEstado();
  const tokens = norm(resto).split(/\s+/).filter(Boolean);
  const ehResgate = tokens[0] === 'resgate';
  const id = parseInt(ehResgate ? tokens[1] : tokens[0], 10);
  const motivo = resto.trim().split(/\s+/).slice(ehResgate ? 2 : 1).join(' ');

  if (ehResgate) {
    const g = estado.resgates.find((r) => r.chatId === ctx.chatId && r.id === id && r.status === 'pendente');
    if (!g) return `Não achei resgate pendente #${id || '?'}. Vê com *!aprovacoes*.`;
    g.status = aprova ? 'aprovado' : 'recusado';
    if (!aprova) pontuar({ chatId: g.chatId, userId: g.userId, userName: g.nome }, g.pontos, false); // estorno
    salvarEstado(estado);
    return aprova
      ? `🎁 Resgate *#${g.id}* aprovado! *${g.nome}* ganhou: ${g.premio}. O líder 👑 entrega no jogo. 😉`
      : `❌ Resgate *#${g.id}* recusado${motivo ? ': ' + motivo : ''}. Os ${g.pontos} kamenis 🪙 voltaram pro saldo de *${g.nome}*.`;
  }

  // Entrega: por número ou @pessoa (primeira pendente dela)
  let entrega = null;
  if (id) entrega = estado.entregas.find((e) => e.chatId === ctx.chatId && e.id === id && e.status === 'pendente');
  else {
    const alvo = digitos(resto);
    if (alvo) entrega = estado.entregas.find((e) => e.chatId === ctx.chatId && e.status === 'pendente' &&
      digitos(String(e.userId).split('@')[0]) === alvo);
  }
  if (!entrega) return 'Não achei entrega pendente com esse número/pessoa. Vê com *!aprovacoes*.';
  entrega.status = aprova ? 'aprovado' : 'recusado';
  const reg = ((estado.desafios[entrega.chatId] || {})[entrega.userId]);
  if (reg && reg.data === entrega.data) reg.status = aprova ? 'aprovado' : 'recusado';
  if (aprova) pontuar({ chatId: entrega.chatId, userId: entrega.userId, userName: entrega.nome }, entrega.pontos, true);
  salvarEstado(estado);
  return aprova
    ? `✅ Entrega *#${entrega.id}* aprovada! *${entrega.nome}* completou "${entrega.titulo}" e ganhou *+${entrega.pontos} kamenis 🪙*. 🏅`
    : `❌ Entrega *#${entrega.id}* de *${entrega.nome}* recusada${motivo ? ': ' + motivo : ''}. Pode mandar outro print com *!entregar*.`;
}

function premios() {
  const lista = (lerJSON(PREMIOS_PATH, { premios: [] }).premios || []);
  if (!lista.length) return '🎁 Nenhum prêmio cadastrado ainda (data/premios.json).';
  return '🎁 *Tabela de prêmios* — troca teus kamenis por prêmio no Dofus!\n' +
    lista.map((p, i) => `\n*${i + 1}.* ${p.nome} — *${p.pontos} kamenis 🪙*${p.descricao ? '\n   ' + p.descricao : ''}`).join('\n') +
    '\n\nResgata com *!resgatar <número>* (desconta na hora; o líder 👑 confirma a entrega no jogo).' +
    '\nKamenis vêm de *!desafio* e dos jogos. Teu saldo aparece no *!placar*.';
}

function resgatar(resto, ctx) {
  const lista = (lerJSON(PREMIOS_PATH, { premios: [] }).premios || []);
  const n = parseInt(resto, 10);
  if (!n || !lista[n - 1]) return 'Uso: *!resgatar <número do prêmio>* — vê a tabela com *!premios*.';
  const premio = lista[n - 1];
  const saldo = saldoDe(ctx);
  if (saldo < premio.pontos) {
    return `💸 Saldo insuficiente, *${nomeDe(ctx)}*: tu tem *${saldo} kamenis 🪙* e "${premio.nome}" custa *${premio.pontos} kamenis 🪙*.\n` +
      'Junta mais com *!desafio <nível>* e os jogos (!quiz, !forca...).';
  }
  pontuar(ctx, -premio.pontos, false); // desconta já; estorna se o líder recusar
  const estado = lerEstado();
  estado.seqResgate += 1;
  const reg = {
    id: estado.seqResgate, chatId: ctx.chatId, userId: ctx.userId, nome: nomeDe(ctx),
    premio: premio.nome, pontos: premio.pontos, status: 'pendente', data: diaAtual(), criadoEm: new Date().toISOString(),
  };
  estado.resgates.push(reg);
  salvarEstado(estado);
  return `🎁 Pedido registrado, *${nomeDe(ctx)}*! Resgate *#${reg.id}*: ${premio.nome} (-${premio.pontos} kamenis 🪙, saldo agora ${saldoDe(ctx)} kamenis 🪙).\n` +
    'Aguardando o líder 👑 aprovar e entregar no jogo. Se recusar, os kamenis voltam.';
}

// Retorna a resposta (string) ou null se não for comando de desafio.
async function tratarDesafios(texto, ctx) {
  const t = (texto || '').trim();
  // Print com legenda contendo !entregar (a legenda pode ter texto junto).
  if (ctx && ctx.imagem && /(^|\s)\/entregar\b/i.test(t)) return entregar(ctx);
  if (!t.startsWith('!')) return null;
  const partes = t.slice(1).split(/\s+/);
  const cmd = norm(partes[0]);
  const resto = partes.slice(1).join(' ');
  switch (cmd) {
    case 'desafio': case 'desafios': return desafio(resto, ctx);
    case 'entregar': return entregar(ctx);
    case 'aprovacoes': case 'entregas': return fmtAprovacoes(ctx);
    case 'aprovar': return aprovar(resto, ctx, true);
    case 'recusar': return aprovar(resto, ctx, false);
    case 'premios': case 'premio': return premios();
    case 'resgatar': return resgatar(resto, ctx);
    default: return null;
  }
}

// Status do desafio de hoje pro !perfil (null se não pegou desafio hoje).
function desafioDoDia(ctx) {
  const reg = ((lerEstado().desafios[ctx.chatId] || {})[ctx.userId]);
  if (!reg || reg.data !== diaAtual()) return null;
  return { titulo: reg.desafio.titulo, dificuldade: reg.desafio.dificuldade,
    pontos: PONTOS[reg.desafio.dificuldade], status: reg.status, nivel: reg.nivel };
}

module.exports = { tratarDesafios, desafioDoDia };
