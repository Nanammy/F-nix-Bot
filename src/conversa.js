'use strict';
// Modo conversa 💬: quando ligado na conversa (!conversa on, só ADM do
// grupo ou líder 👑), o bot responde dúvidas — mas SÓ mensagens que
// terminam com "." (ponto final), pra não sair respondendo tudo.
// Mensagem sem ponto final = silêncio. Comandos com ! não entram aqui.
// Cérebro: API de IA compatível com OpenAI (chat completions), configurada
// em data/config.json no campo "ia": { url, chave, modelo }. Sem chave,
// o bot avisa honestamente que o dono precisa configurar.
// Estado por conversa em data/config-grupos.json (mesmo arquivo do !jogos);
// padrão DESLIGADO. Memória curta por conversa (últimas ~10 mensagens),
// só em RAM — reiniciou o bot, esqueceu o papo.
const fs = require('fs');
const path = require('path');
const { ehLider: ehLiderBot } = require('./cargos');

const GRUPOS_PATH = process.env.FENIX_CONFIG_GRUPOS || path.join(__dirname, '..', 'data', 'config-grupos.json');
const CONFIG_PATH = process.env.FENIX_CONFIG || path.join(__dirname, '..', 'data', 'config.json');
const digitos = (s) => String(s || '').replace(/\D/g, '');
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const nomeDe = (ctx) => ctx.userName || ('@' + String(ctx.userId || '').split('@')[0]);

const COOLDOWN_MS = 5 * 1000; // por usuário, anti-spam
const MAX_RESPOSTA = 1000; // caracteres
const MAX_MEMORIA = 10; // mensagens guardadas por conversa
const TIMEOUT_MS = Number(process.env.FENIX_IA_TIMEOUT_MS) || 30000;

const SYSTEM_PROMPT = [
  'Tu é o Fênix Bot 🦉, ajudante de Dofus Touch num grupo de WhatsApp.',
  'Responde sempre em português, curto e direto (poucas linhas), com bom humor leve.',
  'Tu ajuda com dúvidas de Dofus Touch (missões, calabouços, profissões, builds, Almanax) e conversa geral do grupo.',
  'IMPORTANTE: só afirma mecânica, valor de item ou coordenada do Dofus Touch se tiver certeza.',
  'Se não tiver certeza, diz honestamente que não sabe/não tem certeza e sugere conferir no jogo ou usar os comandos do bot (!menu, !missao, !calabouco, !almanax) — nunca inventa número, coordenada nem mecânica.',
  'Não confunde Dofus Touch com Dofus PC/3/Retro: valores e mecânicas mudam entre versões.',
  'Se pedirem preço de HdV/mercado, diz que depende do servidor e tu não tem acesso ao mercado do jogo.',
].join(' ');

// ---------- estado por conversa ----------
function lerGrupos() {
  try { return JSON.parse(fs.readFileSync(GRUPOS_PATH, 'utf8')); } catch (e) { return {}; }
}
function conversaLigada(chatId) {
  const g = lerGrupos()[chatId];
  return Boolean(g && g.conversa === true); // padrão: desligado
}
function definirConversa(chatId, ligado) {
  const grupos = lerGrupos();
  grupos[chatId] = { ...(grupos[chatId] || {}), conversa: ligado };
  try { fs.writeFileSync(GRUPOS_PATH, JSON.stringify(grupos, null, 1)); } catch (e) { /* ok */ }
}

// ---------- configuração da IA / líder ----------
function config() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch (e) { return {}; }
}
function configIA() {
  const ia = config().ia || {};
  // Chave em arquivo separado (data/chave-gemini.txt): a atualização do
  // GitHub sobrescreve o config.json, mas não toca nesse arquivo.
  let chaveArquivo = '';
  try { chaveArquivo = fs.readFileSync(path.join(__dirname, '..', 'data', 'chave-gemini.txt'), 'utf8').trim(); } catch (e) { /* sem arquivo */ }
  const chaveConfig = /cola-tua-chave/i.test(String(ia.chave || '')) ? '' : String(ia.chave || '').trim();
  return {
    url: String(ia.url || '').trim() || 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    chave: chaveArquivo || chaveConfig,
    modelo: String(ia.modelo || '').trim() || 'gemini-3.5-flash-lite',
  };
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

const AVISO_SEM_CHAVE =
  '💬🧠 Modo conversa tá ligado, mas eu tô sem cérebro: falta colar a chave gratuita ' +
  'do Gemini em *data/config.json* (campo "ia", em "chave") e reiniciar o bot. ' +
  'Passo a passo no README, seção "Modo conversa" (aistudio.google.com → Get API key).';
const AVISO_LIMITE =
  '💬😴 Meu limite gratuito de respostas de hoje acabou! Volta depois que ' +
  'eu descanso e respondo de novo (o limite vira de madrugada). Os comandos com ! seguem normais. 😉';
const AVISO_ERRO =
  '💬😵 Tô sem cérebro agora, tenta de novo daqui a pouco. ' +
  'Se continuar, o dono confere a chave/modelo da IA no *data/config.json*.';

// ---------- comando !conversa on/off/status ----------
async function comandoConversa(resto, ctx) {
  const sub = norm(resto).split(/\s+/)[0];
  const ehGrupo = String(ctx.chatId || '').endsWith('@g.us');
  if (!sub || sub === 'status') {
    if (!conversaLigada(ctx.chatId)) {
      return '💬 Modo conversa *desligado* nesta conversa. Um ADM pode ligar com *!conversa on*';
    }
    return configIA().chave
      ? '💬 Modo conversa *ligado*! Me chama no fim da mensagem: *fênix?.* (com ou sem acento) que eu respondo. Sem meu nome no fim, fico quieto. 🤫'
      : '💬 Modo conversa *ligado*, mas sem chave de IA configurada ainda.\n' + AVISO_SEM_CHAVE;
  }
  if (!['on', 'off', 'ligar', 'desligar', 'ativa', 'ativar', 'desativa', 'desativar'].includes(sub)) {
    return 'Uso: *!conversa on* (liga) · *!conversa off* (desliga) · *!conversa status*';
  }
  const ligar = ['on', 'ligar', 'ativa', 'ativar'].includes(sub);
  // Em grupo: só ADM do grupo ou líder do bot. No privado: a própria pessoa.
  if (ehGrupo && !ehLiderBot(ctx) && !(await ehAdmDoGrupo(ctx))) {
    return '🔒 Só *ADM do grupo* (ou a Mônica 👑 do bot) pode ligar/desligar o modo conversa aqui.';
  }
  definirConversa(ctx.chatId, ligar);
  if (!ligar) return '💬🔕 Modo conversa *desligado*. Pra religar: *!conversa on* (ADM)';
  let r = '💬✅ Modo conversa *ligado*! Agora eu converso e respondo dúvidas — ' +
    'mas só quando me chamam no fim da mensagem com *fênix?.* (com ou sem acento), pra não responder tudo. ' +
    'Ex.: "como consigo o item asas de scarafolhas vermelho fênix?."';
  if (!configIA().chave) r += '\n\n⚠️ ' + AVISO_SEM_CHAVE;
  return r;
}

// ---------- conversa (mensagem terminando chamando "fênix?.") ----------
const memoria = new Map(); // chatId -> [{role, content}]
const ultimoUso = new Map(); // chatId|userId -> timestamp

async function perguntarIA(texto, ctx) {
  const ia = configIA();
  if (!ia.chave) return AVISO_SEM_CHAVE;
  const historico = memoria.get(ctx.chatId) || [];
  const mensagens = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...historico,
    { role: 'user', content: `${nomeDe(ctx)}: ${texto}` },
  ];
  let resposta;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const resp = await fetch(ia.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ia.chave}`,
        },
        body: JSON.stringify({ model: ia.modelo, messages: mensagens, max_tokens: 300, temperature: 0.7 }),
        signal: ctrl.signal,
      });
      if (resp.status === 429) return AVISO_LIMITE;
      if (!resp.ok) {
        const detalhe = await resp.text().catch(() => '');
        console.log('[conversa] Gemini respondeu', resp.status, detalhe.slice(0, 300));
        return AVISO_ERRO;
      }
      const dados = await resp.json();
      resposta = dados && dados.choices && dados.choices[0] &&
        dados.choices[0].message && dados.choices[0].message.content;
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    console.log('[conversa] erro de rede:', e && e.message);
    return AVISO_ERRO;
  }
  resposta = String(resposta || '').trim();
  if (!resposta) return AVISO_ERRO;
  if (resposta.length > MAX_RESPOSTA) resposta = resposta.slice(0, MAX_RESPOSTA).trimEnd() + '…';
  // Memória curta: guarda a troca e corta pras últimas ~10 mensagens.
  historico.push({ role: 'user', content: `${nomeDe(ctx)}: ${texto}` });
  historico.push({ role: 'assistant', content: resposta });
  memoria.set(ctx.chatId, historico.slice(-MAX_MEMORIA));
  return resposta;
}

// Retorna a resposta (string) ou null (silêncio / não é com o modo conversa).
async function tratarConversa(texto, ctx) {
  if (!ctx || !ctx.chatId) return null;
  const t = (texto || '').trim();
  if (!t) return null;
  // Comando de ativação.
  if (t.startsWith('!')) {
    const partes = t.slice(1).split(/\s+/);
    if (norm(partes[0]) === 'conversa') return comandoConversa(partes.slice(1).join(' '), ctx);
    return null; // outros comandos não entram no modo conversa
  }
  if (t.startsWith('!')) return null;
  // Conversa: só com o modo ligado E mensagem terminando chamando ele:
  // "fênix?." / "fenix?." / "Fênix?" / "fênix." (nome no FIM da mensagem).
  if (!conversaLigada(ctx.chatId)) return null;
  const m = t.match(/(?:^|[\s,;:])f[eê]nix\s*[?.]*\s*$/i);
  if (!m) return null; // sem o nome no fim (ou nome só no meio) = silêncio
  const pergunta = t.slice(0, m.index).trim();
  if (pergunta.replace(/[^\p{L}\p{N}]/gu, '').length < 2) return null; // só "fênix?." sem pergunta
  // Cooldown por usuário (anti-spam): dentro do cooldown, silêncio.
  const chaveUso = ctx.chatId + '|' + ctx.userId;
  const agora = Date.now();
  if (agora - (ultimoUso.get(chaveUso) || 0) < COOLDOWN_MS) return null;
  ultimoUso.set(chaveUso, agora);
  return perguntarIA(t, ctx);
}

module.exports = {
  tratarConversa, conversaLigada,
  _internos: { memoria, ultimoUso, definirConversa, SYSTEM_PROMPT },
};
