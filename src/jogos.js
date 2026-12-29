'use strict';
// Jogos: ppt, sorteio, forca, quiz, adivinhe o número, dado com aposta.
// Estado por conversa (forca/quiz/número) e por conversa+usuário (ppt desafio),
// sempre com expiração. Placar persistido em data/placar.json.
// Ativação por conversa: !jogos on/off/status — em grupo só ADM do grupo
// (groupMetadata do Baileys, via ctx) ou o líder 👑 do bot; em conversa
// privada a própria pessoa decide. Estado em data/config-grupos.json.
const fs = require('fs');
const path = require('path');
const palavras = require('../data/palavras-forca.json');
const { ehLider: ehLiderBot } = require('./cargos');

const PLACAR_PATH = process.env.FENIX_PLACAR || path.join(__dirname, '..', 'data', 'placar.json');
const GRUPOS_PATH = process.env.FENIX_CONFIG_GRUPOS || path.join(__dirname, '..', 'data', 'config-grupos.json');
const CONFIG_PATH = process.env.FENIX_CONFIG || path.join(__dirname, '..', 'data', 'config.json');
const digitos = (s) => String(s || '').replace(/\D/g, '');
const EXPIRA_MS = 5 * 60 * 1000;
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const sortear = (arr) => arr[Math.floor(Math.random() * arr.length)];
const nomeDe = (ctx) => ctx.userName || ('@' + String(ctx.userId || '').split('@')[0]);

// ---------- placar ----------
function lerPlacar() {
  try { return JSON.parse(fs.readFileSync(PLACAR_PATH, 'utf8')); } catch (e) { return {}; }
}
function pontuar(ctx, pontos, vitoria) {
  const placar = lerPlacar();
  const chat = placar[ctx.chatId] || (placar[ctx.chatId] = {});
  const eu = chat[ctx.userId] || (chat[ctx.userId] = { nome: nomeDe(ctx), pontos: 0, vitorias: 0 });
  eu.nome = nomeDe(ctx);
  eu.pontos += pontos;
  if (vitoria) eu.vitorias += 1;
  try { fs.writeFileSync(PLACAR_PATH, JSON.stringify(placar, null, 1)); } catch (e) { /* ok */ }
  return eu;
}
function fmtPlacar(ctx) {
  const chat = lerPlacar()[ctx.chatId] || {};
  const linhas = Object.values(chat).sort((a, b) => b.pontos - a.pontos).slice(0, 10);
  if (!linhas.length) return '🏆 *Placar de kamenis 🪙* vazio ainda. Joga um !ppt, !forca ou !quiz, ou faz o !desafio do dia!';
  const medalha = ['🥇', '🥈', '🥉'];
  return '🏆 *Placar de kamenis 🪙 da conversa*\n' + linhas.map((p, i) =>
    `${medalha[i] || (i + 1) + '.'} *${p.nome}* — ${p.pontos} kamenis 🪙 (${p.vitorias} vitórias)`).join('\n');
}

// ---------- pedra papel tesoura ----------
const PPT = { pedra: '🪨', papel: '📄', tesoura: '✂️' };
const ganhaDe = { pedra: 'tesoura', tesoura: 'papel', papel: 'pedra' };
const desafios = new Map(); // chatId -> {userId, nome, jogada, expira}

function pptContraBot(jogada, ctx) {
  const bot = sortear(Object.keys(PPT));
  let r = `${PPT[jogada]} Tu: *${jogada}* × Eu: *${bot}* ${PPT[bot]}\n`;
  if (jogada === bot) r += '🤝 Empate! De novo: !ppt pedra';
  else if (ganhaDe[jogada] === bot) { pontuar(ctx, 10, true); r += '🎉 Tu ganhou! +10 kamenis 🪙'; }
  else r += '😎 Eu ganhei dessa vez!';
  return r;
}
function pptDesafio(jogada, ctx) {
  const atual = desafios.get(ctx.chatId);
  if (atual && Date.now() < atual.expira && atual.userId !== ctx.userId) {
    desafios.delete(ctx.chatId);
    let r = `⚔️ *${atual.nome}* ${PPT[atual.jogada]} × *${nomeDe(ctx)}* ${PPT[jogada]}\n`;
    if (atual.jogada === jogada) r += '🤝 Empate entre vocês!';
    else {
      const vencedor = ganhaDe[atual.jogada] === jogada ? atual : { userId: ctx.userId, nome: nomeDe(ctx) };
      pontuar({ chatId: ctx.chatId, userId: vencedor.userId, userName: vencedor.nome }, 15, true);
      r += `🎉 *${vencedor.nome}* ganhou!  +15 kamenis 🪙`;
    }
    return r;
  }
  desafios.set(ctx.chatId, { userId: ctx.userId, nome: nomeDe(ctx), jogada, expira: Date.now() + EXPIRA_MS });
  return `⚔️ *${nomeDe(ctx)}* desafiou o grupo no pedra-papel-tesoura!\n` +
    `Quem aceita? Responde *!ppt pedra*, *!ppt papel* ou *!ppt tesoura* (vale 5 min).\n` +
    `_Pra jogar contra mim: !ppt bot pedra_`;
}

// ---------- sorteio ----------
async function sorteio(resto, ctx) {
  const t = resto.trim();
  if (norm(t) === 'grupo') {
    if (ctx.participantes) {
      try {
        const lista = await ctx.participantes();
        if (lista && lista.length) {
          const escolhido = sortear(lista);
          return `🎲 Sorteio do grupo (${lista.length} pessoas)...\n🏆 O escolhido é: *${escolhido}* 🎉`;
        }
      } catch (e) { /* cai no aviso */ }
    }
    return '🎲 Sorteio de grupo só funciona dentro de grupo. Ou usa: !sorteio opção1, opção2, opção3';
  }
  const m = norm(t).match(/^numero\s+(-?\d+)\s+(-?\d+)$/);
  if (m) {
    let [min, max] = [parseInt(m[1], 10), parseInt(m[2], 10)];
    if (min > max) [min, max] = [max, min];
    return `🎲 Número sorteado entre ${min} e ${max}: *${min + Math.floor(Math.random() * (max - min + 1))}*`;
  }
  const opcoes = t.split(',').map((s) => s.trim()).filter(Boolean);
  if (opcoes.length >= 2) return `🎲 Entre ${opcoes.length} opções, saiu: *${sortear(opcoes)}* 🎉`;
  return 'Uso:\n• !sorteio pizza, lanche, sushi\n• !sorteio numero 1 100\n• !sorteio grupo';
}

// ---------- forca ----------
const forcas = new Map(); // chatId -> estado
function desenho(erros) {
  const p = [' O ', '/|\\', '/ \\'];
  const linhas = ['┌───┐', '│   ' + (erros > 0 ? p[0] : ''), '│   ' + (erros > 1 ? p[1] : ''), '│   ' + (erros > 3 ? p[2] : ''), '┴'];
  return '```\n' + linhas.join('\n') + '\n```';
}
function fmtForca(e, titulo) {
  const mascara = e.palavra.split('').map((l) => (e.acertos.includes(l) ? l : '_')).join(' ');
  return `${titulo}\n${desenho(e.erros)}\n*${mascara}*\n💡 Dica (${e.tema}): ${e.dica}\n` +
    `❌ Erros: ${e.erros}/6${e.erradas.length ? ' (' + e.erradas.join(' ') + ')' : ''}\nChuta: *!forca <letra>*`;
}
function forca(resto, ctx) {
  const arg = norm(resto).toUpperCase();
  const atual = forcas.get(ctx.chatId);
  if (arg === 'CANCELAR') {
    if (!atual) return 'Não tem forca rolando. Começa com *!forca*';
    forcas.delete(ctx.chatId);
    return `🏳️ Forca cancelada. A palavra era *${atual.palavra}*.`;
  }
  if (!arg || arg.length > 1) {
    if (atual && Date.now() < atual.expira && arg.length !== 1) return fmtForca(atual, '🪢 *Forca rolando!* Qualquer um pode chutar.');
    const tema = sortear(Object.keys(palavras));
    const item = sortear(palavras[tema]);
    const e = { palavra: item.palavra, dica: item.dica, tema, acertos: [], erradas: [], erros: 0, expira: Date.now() + EXPIRA_MS * 3 };
    forcas.set(ctx.chatId, e);
    return fmtForca(e, '🪢 *Forca nova!* Adivinha a palavra, grupo!');
  }
  if (!atual || Date.now() > atual.expira) { forcas.delete(ctx.chatId); return 'Não tem forca rolando (ou expirou). Começa com *!forca*'; }
  const letra = arg;
  if (atual.acertos.includes(letra) || atual.erradas.includes(letra)) return `A letra *${letra}* já foi! Tenta outra.`;
  if (atual.palavra.includes(letra)) {
    atual.acertos.push(letra);
    const venceu = atual.palavra.split('').every((l) => atual.acertos.includes(l));
    if (venceu) {
      forcas.delete(ctx.chatId);
      pontuar(ctx, 20, true);
      return `🎉 *${nomeDe(ctx)}* fechou a palavra: *${atual.palavra}*! +20 kamenis 🪙`;
    }
    return fmtForca(atual, `✅ Tem *${letra}*! Boa, ${nomeDe(ctx)}.`);
  }
  atual.erradas.push(letra); atual.erros += 1;
  if (atual.erros >= 6) {
    forcas.delete(ctx.chatId);
    return `${desenho(6)}\n💀 Enforcado! A palavra era *${atual.palavra}*.\nDe novo: *!forca*`;
  }
  return fmtForca(atual, `❌ Não tem *${letra}*, ${nomeDe(ctx)}.`);
}

// ---------- quiz ----------
const QUIZ = [
  { p: 'No Dofus Touch, o Dofus Cenowa dá o quê?', o: ['60 de Sabedoria', '+25 em cada elemento e bônus de XP', '+100 de Vitalidade'], c: 1 },
  { p: 'Qual é a prioridade na sala final do Skeunk?', o: ['Bater no Skeunk', 'A Boneca Faminta', 'Fugir'], c: 1 },
  { p: 'Como se mata a Boneca Faminta?', o: ['Dano direto', 'Alimentando ela com invocações', 'Empurrando na parede'], c: 1 },
  { p: 'No Moon, o totem azul anda quando...', o: ['É empurrado', 'É atingido em linha por feitiço de Água', 'O Darkli manda'], c: 1 },
  { p: 'Caçador ganha XP de profissão quando...', o: ['Coleta a carne', 'Prepara/conserva a carne', 'Vende a carne'], c: 1 },
  { p: 'O Baú Animado do Enutrof aumenta drop?', o: ['Sim, muito', 'Não, desde a atualização 1.54', 'Só em masmorra'], c: 1 },
  { p: 'Sabedoria ainda aumenta o XP no Touch?', o: ['Sim', 'Não, saiu da fórmula na 1.60', 'Só com Premium'], c: 1 },
  { p: 'Sorte aumenta dano de qual elemento?', o: ['Fogo', 'Água', 'Ar'], c: 1 },
  { p: 'Quem é o Kazekage da areia?', o: ['Gaara', 'Kankuro', 'Shikamaru'], c: 0 },
  { p: 'Qual leque a Temari usa?', o: ['Leque das Três Luas', 'Leque de Papel', 'Leque do Vento Sul'], c: 0 },
  { p: 'O dia do Almanax vira que horas em Rondônia (inverno)?', o: ['Meia-noite', '19h', '6h da manhã'], c: 1 },
  { p: 'Quantos Dofus primordiais existem na lenda?', o: ['4', '6', '10'], c: 1 },
];
const quizzes = new Map(); // chatId -> {pergunta, expira}
function quiz(resto, ctx) {
  const atual = quizzes.get(ctx.chatId);
  const n = parseInt(resto, 10);
  if (atual && n >= 1 && n <= atual.pergunta.o.length) {
    quizzes.delete(ctx.chatId);
    if (n - 1 === atual.pergunta.c) {
      pontuar(ctx, 15, true);
      return `🎉 *${nomeDe(ctx)}* acertou! Resposta: *${atual.pergunta.o[atual.pergunta.c]}*  +15 kamenis 🪙`;
    }
    return `❌ Errou, ${nomeDe(ctx)}! Era *${atual.pergunta.o[atual.pergunta.c]}*.\nOutra: *!quiz*`;
  }
  if (atual && Date.now() < atual.expira && !resto.trim()) return fmtQuiz(atual.pergunta);
  const pergunta = sortear(QUIZ);
  quizzes.set(ctx.chatId, { pergunta, expira: Date.now() + EXPIRA_MS });
  return fmtQuiz(pergunta);
}
function fmtQuiz(q) {
  return `🧠 *Quiz!* ${q.p}\n` + q.o.map((o, i) => `${i + 1}. ${o}`).join('\n') +
    `\nResponde *!quiz <número>* — primeiro que acertar leva  +15 kamenis 🪙!`;
}

// ---------- adivinhe o número ----------
const numeros = new Map(); // chatId -> {alvo, tentativas, expira}
function numero(resto, ctx) {
  const atual = numeros.get(ctx.chatId);
  const chute = parseInt(resto, 10);
  if (!atual || Date.now() > atual.expira || !chute) {
    const e = { alvo: 1 + Math.floor(Math.random() * 100), tentativas: 0, expira: Date.now() + EXPIRA_MS * 2 };
    numeros.set(ctx.chatId, e);
    return '🔢 Pensei num número de *1 a 100*. Chuta com *!numero <chute>* — grupo todo pode tentar!';
  }
  atual.tentativas += 1;
  if (chute === atual.alvo) {
    numeros.delete(ctx.chatId);
    const pts = Math.max(5, 30 - atual.tentativas * 2);
    pontuar(ctx, pts, true);
    return `🎉 *${nomeDe(ctx)}* acertou: era *${atual.alvo}*, em ${atual.tentativas} tentativas! +${pts} kamenis 🪙`;
  }
  return chute < atual.alvo ? `⬆️ Maior que ${chute}...` : `⬇️ Menor que ${chute}...`;
}

// ---------- dado com aposta ----------
function dado(resto, ctx) {
  const aposta = parseInt(resto, 10);
  const meu = 1 + Math.floor(Math.random() * 6);
  const dele = 1 + Math.floor(Math.random() * 6);
  const faces = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  let r = `🎲 Tu: ${faces[meu]} ${meu} × Eu: ${faces[dele]} ${dele}\n`;
  if (aposta > 0) {
    const saldo = (lerPlacar()[ctx.chatId] || {})[ctx.userId];
    if (!saldo || saldo.pontos < aposta) return r + `💸 Tu não tem ${aposta} kamenis 🪙 pra apostar. Joga sem aposta: *!dado*`;
    if (meu > dele) { pontuar(ctx, aposta, true); r += `🎉 Ganhou a aposta: +${aposta} kamenis 🪙!`; }
    else if (meu < dele) { pontuar(ctx, -aposta, false); r += `😎 Perdeu a aposta: -${aposta} kamenis 🪙.`; }
    else r += '🤝 Empate, aposta devolvida.';
    return r;
  }
  if (meu > dele) { pontuar(ctx, 5, true); r += '🎉 Tu ganhou! +5 kamenis 🪙. Quer apostar kamenis? *!dado <aposta>*'; }
  else if (meu < dele) r += '😎 Eu ganhei!';
  else r += '🤝 Empate!';
  return r;
}

// ---------- ativação dos jogos por conversa (!jogos on/off/status) ----------
function lerGrupos() {
  try { return JSON.parse(fs.readFileSync(GRUPOS_PATH, 'utf8')); } catch (e) { return {}; }
}
function jogosLigados(chatId) {
  const g = lerGrupos()[chatId];
  return !g || g.jogos !== false; // padrão: ligado
}
function definirJogos(chatId, ligado) {
  const grupos = lerGrupos();
  grupos[chatId] = { ...(grupos[chatId] || {}), jogos: ligado };
  try { fs.writeFileSync(GRUPOS_PATH, JSON.stringify(grupos, null, 1)); } catch (e) { /* ok */ }
}
// Líder 👑/supremo do bot: cargos.js (supremo pode tudo, mesmo sem ADM do grupo).
// ADM do grupo via ctx (index.js usa groupMetadata do Baileys).
async function ehAdmDoGrupo(ctx) {
  if (typeof ctx.ehAdmGrupo === 'function') {
    try { return Boolean(await ctx.ehAdmGrupo()); } catch (e) { return false; }
  }
  if (typeof ctx.participantesDetalhados === 'function') {
    try {
      const lista = await ctx.participantesDetalhados();
      if (!lista) return false;
      const eu = digitos(String(ctx.userId || '').split('@')[0]);
      return lista.some((p) => p && p.admin &&
        (p.id === ctx.userId || digitos(String(p.id || '').split('@')[0]) === eu));
    } catch (e) { return false; }
  }
  return false;
}
async function comandoJogos(resto, ctx) {
  const sub = norm(resto).split(/\s+/)[0];
  const ehGrupo = String(ctx.chatId || '').endsWith('@g.us');
  if (!sub || sub === 'status') {
    return jogosLigados(ctx.chatId)
      ? '🎮 Jogos *ligados* nesta conversa. Manda ver: !forca, !quiz, !ppt pedra...'
      : '🎮 Jogos *desligados* neste grupo. Um ADM pode ligar com *!jogos on*';
  }
  if (!['on', 'off', 'ligar', 'desligar', 'ativa', 'ativar', 'desativa', 'desativar'].includes(sub)) {
    return 'Uso: *!jogos on* (liga) · *!jogos off* (desliga) · *!jogos status*';
  }
  const ligar = ['on', 'ligar', 'ativa', 'ativar'].includes(sub);
  // Em grupo: só ADM do grupo ou líder do bot. No privado: a própria pessoa.
  if (ehGrupo && !ehLiderBot(ctx) && !(await ehAdmDoGrupo(ctx))) {
    return '🔒 Só *ADM do grupo* (ou o líder 👑/líder supremo do bot) pode ligar/desligar os jogos aqui.';
  }
  definirJogos(ctx.chatId, ligar);
  return ligar
    ? '🎮✅ Jogos *ligados* nesta conversa! !ppt, !sorteio, !forca, !quiz, !numero e !dado valendo kamenis 🪙'
    : '🎮🔕 Jogos *desligados* neste grupo. Pra religar: *!jogos on* (ADM)';
}
const COMANDOS_JOGO = ['ppt', 'sorteio', 'forca', 'quiz', 'numero', 'dado'];

// Retorna a resposta (string) ou null se não for comando de jogo.
async function tratarJogos(texto, ctx) {
  const t = (texto || '').trim();
  if (!t.startsWith('!')) return null;
  const partes = t.slice(1).split(/\s+/);
  const cmd = norm(partes[0]);
  const resto = partes.slice(1).join(' ');
  if (cmd === 'jogos') return comandoJogos(resto, ctx);
  if (COMANDOS_JOGO.includes(cmd) && !jogosLigados(ctx.chatId)) {
    return '🎮 Jogos desligados neste grupo. Um ADM pode ligar com *!jogos on*';
  }
  switch (cmd) {
    case 'ppt': {
      const args = norm(resto).split(/\s+/).filter(Boolean);
      const jogada = args.find((a) => PPT[a]);
      if (!jogada) return 'Uso: *!ppt pedra* (desafia o grupo) ou *!ppt bot pedra* (contra mim)';
      return args.includes('bot') ? pptContraBot(jogada, ctx) : pptDesafio(jogada, ctx);
    }
    case 'sorteio': return sorteio(resto, ctx);
    case 'forca': return forca(resto, ctx);
    case 'quiz': return quiz(resto, ctx);
    case 'numero': return numero(resto, ctx);
    case 'dado': return dado(resto, ctx);
    case 'placar': return fmtPlacar(ctx);
    default: return null;
  }
}

function saldoDe(ctx) {
  const eu = (lerPlacar()[ctx.chatId] || {})[ctx.userId];
  return eu ? eu.pontos : 0;
}
// Posição no ranking de kamenis da conversa (pro /perfil).
function rankingDe(ctx) {
  const chat = lerPlacar()[ctx.chatId] || {};
  const ordenado = Object.entries(chat)
    .map(([userId, p]) => ({ userId, nome: p.nome, pontos: p.pontos, vitorias: p.vitorias || 0 }))
    .sort((a, b) => b.pontos - a.pontos);
  const pos = ordenado.findIndex((p) => p.userId === ctx.userId);
  return { posicao: pos >= 0 ? pos + 1 : null, total: ordenado.length, pontos: pos >= 0 ? ordenado[pos].pontos : 0 };
}

module.exports = { tratarJogos, pontuar, saldoDe, nomeDe, rankingDe, jogosLigados, _internos: { forcas, quizzes, numeros, desafios } };
