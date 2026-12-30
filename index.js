'use strict';
// Fênix Bot — Fase 1. Roda no Termux (Android) com Node.js.
// Conexão WhatsApp via Baileys; sessão salva em auth/ (não compartilhar essa pasta).
const path = require('path');
const readline = require('readline');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  downloadMediaMessage,
} = require('@whiskeysockets/baileys');
const { tratarMensagem } = require('./src/comandos');

// Silencia o spam de "Failed to decrypt" do libsignal (sessões antigas);
// o bot continua funcionando normalmente.
const _log = console.log.bind(console);
const _err = console.error.bind(console);
const ehSpamDecrypt = (args) => args.some((a) => typeof a === 'string' &&
  (a.includes('Failed to decrypt') || a.includes('Session error') || a.includes('MessageCounterError')));
console.log = (...args) => { if (!ehSpamDecrypt(args)) _log(...args); };
console.error = (...args) => { if (!ehSpamDecrypt(args)) _err(...args); };
const { escolherMetodo, pedirCodigoPareamento } = require('./src/login');
const { iniciarAvisoAlmanax } = require('./src/aviso-almanax');
const { deveReconectar, proximaEsperaMs } = require('./src/reconexao');

// Reconexão com espera crescente (ver src/reconexao.js): sem loop de
// conectar-e-cair a noite toda. Zera quando a conexão abre de verdade.
let tentativasReconexao = 0;
let reconexaoAgendada = false;

// Método escolhido na primeira vez (vale pras reconexões, sem perguntar de novo).
// O número fica só na memória: não é salvo em arquivo nenhum.
let metodoLogin = null;

function perguntar(texto) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(texto, (resposta) => { rl.close(); resolve(resposta); }));
}

// Sem sessão salva: pergunta o número do bot pra gerar código de pareamento
// (login sem QR, pra quem só tem um celular). Enter sem número = QR normal.
// Também aceita: NUMERO_BOT=5569999999999 npm start  ou  node index.js 5569999999999
async function escolherLogin() {
  const informado = process.env.NUMERO_BOT || process.argv[2];
  if (informado) {
    const escolha = escolherMetodo(informado);
    if (escolha.tipo === 'codigo') return escolha;
    console.log('⚠️ Número informado inválido, vou perguntar no terminal.');
  }
  console.log('\n🦉 Primeira vez? Vamos conectar o Fênix Bot SEM QR code.');
  console.log('Digita o número do WhatsApp do bot com DDI + DDD, só dígitos.');
  console.log('Exemplo: 5569999999999');
  console.log('(Se preferir escanear QR com outro celular, aperta só Enter.)');
  for (;;) {
    const escolha = escolherMetodo(await perguntar('\nNúmero do bot: '));
    if (escolha.tipo !== 'invalido') return escolha;
    console.log('⚠️ Esse número não parece válido. Confere o DDI + DDD e tenta de novo,');
    console.log('   ou aperta só Enter pra usar QR code.');
  }
}

async function iniciar() {
  const { state, saveCreds } = await useMultiFileAuthState(path.join(__dirname, 'auth'));
  if (!state.creds.registered && !metodoLogin) metodoLogin = await escolherLogin();
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['Mac OS', 'Chrome', '14.4.1'],
    // Ping mais frequente pra sessão não esfriar dormindo no Android.
    keepAliveIntervalMs: 15000,
    connectTimeoutMs: 60000,
  });

  sock.ev.on('creds.update', saveCreds);

  // Login por código: pede o código de pareamento logo após conectar.
  // (O QR continua sendo gerado por baixo, mas não é mostrado nesse modo.)
  let codigoPedido = false;
  sock.ev.on('connection.update', async ({ qr }) => {
    if (!qr || codigoPedido) return;
    if (sock.authState.creds.registered) return;
    if (!metodoLogin || metodoLogin.tipo !== 'codigo') return;
    codigoPedido = true;
    try { await pedirCodigoPareamento(sock, metodoLogin.numero); }
    catch (e) { codigoPedido = false; console.log('⚠️ Não consegui pedir o código, tentando de novo...'); }
  });

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr && (!metodoLogin || metodoLogin.tipo === 'qr')) {
      console.log('\n📱 Escaneia este QR com o WhatsApp do NÚMERO SEPARADO do bot:\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      tentativasReconexao = 0;
      console.log('✅ Fênix Bot conectado! Digita !menu num grupo pra testar.');
      iniciarAvisoAlmanax(sock);
    }
    if (connection === 'close') {
      const codigo = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output
        ? lastDisconnect.error.output.statusCode : 0;
      if (!deveReconectar(codigo)) {
        console.log('❌ Sessão encerrada pelo WhatsApp (código ' + codigo + '). Não vou insistir sozinho: ' +
          'desconecta o aparelho no WhatsApp, apaga a pasta auth/ e roda de novo pra parear outra vez.');
        metodoLogin = null;
      } else if (!reconexaoAgendada) {
        // Uma reconexão por vez: quedas repetidas não empilham timers.
        reconexaoAgendada = true;
        tentativasReconexao += 1;
        const espera = proximaEsperaMs(tentativasReconexao, codigo);
        console.log('🔄 Conexão caiu (código ' + codigo + '), tentativa ' + tentativasReconexao +
          ': reconectando em ' + Math.round(espera / 1000) + 's...');
        setTimeout(() => { reconexaoAgendada = false; iniciar(); }, espera);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      try {
        if (!msg.message || msg.key.fromMe) continue;
        const imagem = msg.message.imageMessage || null;
        const texto =
          msg.message.conversation ||
          (msg.message.extendedTextMessage && msg.message.extendedTextMessage.text) ||
          (imagem && imagem.caption) || '';
        const ctx = {
          imagem: Boolean(imagem),
          mencoes: (msg.message.extendedTextMessage &&
            msg.message.extendedTextMessage.contextInfo &&
            msg.message.extendedTextMessage.contextInfo.mentionedJid) || [],
          chatId: msg.key.remoteJid,
          // Identidade estável: se o WhatsApp entregar LID + número real
          // (participantAlt), usa o número real como userId — perfil,
          // kamenis e AlmaHero não se dividem entre as duas identidades.
          userId: (msg.key.participantAlt && String(msg.key.participant || '').endsWith('@lid'))
            ? msg.key.participantAlt
            : (msg.key.participant || msg.key.remoteJid),
          userIdAlt: msg.key.participantAlt || msg.key.remoteJidAlt || undefined,
          userName: msg.pushName || undefined,
          participantes: async () => {
            if (!msg.key.remoteJid.endsWith('@g.us')) return null;
            const meta = await sock.groupMetadata(msg.key.remoteJid);
            return meta.participants.map((p) => '@' + p.id.split('@')[0]);
          },
          // Participantes com flag de ADM (pro !jogos on/off).
          participantesDetalhados: async () => {
            if (!msg.key.remoteJid.endsWith('@g.us')) return null;
            const meta = await sock.groupMetadata(msg.key.remoteJid);
            return meta.participants.map((p) => ({
              id: p.id,
              admin: p.admin === 'admin' || p.admin === 'superadmin',
            }));
          },
          // Quem mandou é ADM deste grupo? (admin/superadmin no groupMetadata)
          ehAdmGrupo: async () => {
            if (!msg.key.remoteJid.endsWith('@g.us')) return false;
            const meta = await sock.groupMetadata(msg.key.remoteJid);
            const remetente = msg.key.participant || msg.key.remoteJid;
            const alt = msg.key.participantAlt || null;
            const eu = meta.participants.find((p) =>
              p.id === remetente || (alt && p.id === alt) ||
              (p.lid && (p.lid === remetente || p.lid === alt)));
            return Boolean(eu && (eu.admin === 'admin' || eu.admin === 'superadmin'));
          },
          baixarImagem: async () => {
            const ext = msg.message.extendedTextMessage;
            const citada = ext && ext.contextInfo && ext.contextInfo.quotedMessage;
            const alvo = imagem ? msg
              : (citada && citada.imageMessage)
                ? { key: { remoteJid: msg.key.remoteJid, id: ext.contextInfo.stanzaId, participant: ext.contextInfo.participant }, message: citada }
                : null;
            if (!alvo) return null;
            try { return await downloadMediaMessage(alvo, 'buffer', {}); }
            catch (e) { return null; }
          },
          enviar: (payload) => sock.sendMessage(msg.key.remoteJid, payload, { quoted: msg }),
        };
        if (/^!(l[ií]der|tirarl[ií]der|aprova[cç][oõ]es|conversa|jogos)/i.test(texto)) {
          console.log('[cargo]', texto.split(' ')[0], 'de', ctx.userId, 'alt', ctx.userIdAlt || '-');
        }
        const resposta = await tratarMensagem(texto, ctx);
        if (resposta) {
          await sock.sendMessage(msg.key.remoteJid, { text: resposta }, { quoted: msg });
        }
      } catch (e) {
        console.error('Erro ao responder:', e.message);
      }
    }
  });
}

// Erros internos do Baileys (ex.: bad-request ao reenviar mensagem) não derrubam o bot.
process.on('unhandledRejection', (e) => console.error('Erro ignorado (bot continua):', e && e.message));
process.on('uncaughtException', (e) => console.error('Erro ignorado (bot continua):', e && e.message));

iniciar().catch((e) => { console.error('Erro fatal:', e); process.exit(1); });
