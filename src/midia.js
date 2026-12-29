'use strict';
// Mídia: /musica <nome> (busca + confirmação) e /video <link>, via yt-dlp.
// Requer yt-dlp e ffmpeg instalados (ver README). Baixa só o que a pessoa
// tem direito de baixar; alguns sites (Instagram) podem bloquear.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const YTDLP = process.env.YTDLP_PATH || 'yt-dlp';
const MAX_DURACAO_MUSICA = 600; // 10 min
const MAX_AUDIO_MB = 16; // limite prático de áudio no WhatsApp
const MAX_VIDEO_MB = 60; // limite prático de vídeo no WhatsApp
const EXPIRA_MS = 2 * 60 * 1000; // confirmação vale 2 minutos

let execImpl = null; // só para teste (mock)
function _setExecForTest(fn) { execImpl = fn; }

function rodar(args, timeoutMs) {
  if (execImpl) return execImpl(args);
  return new Promise((resolve, reject) => {
    execFile(YTDLP, args, { timeout: timeoutMs || 180000, maxBuffer: 16 * 1024 * 1024 },
      (erro, stdout, stderr) => {
        if (erro) { erro.stderr = stderr; reject(erro); } else resolve(stdout);
      });
  });
}

const pendentes = new Map(); // chave chat|usuario -> {opcoes, expira}
const chave = (ctx) => `${ctx.chatId || ''}|${ctx.userId || ''}`;

function fmtDuracao(seg) {
  if (!seg && seg !== 0) return '?';
  const m = Math.floor(seg / 60); const s = Math.floor(seg % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

async function buscarMusicas(termo) {
  const saida = await rodar(['--dump-json', '--flat-playlist', '--no-warnings',
    `ytsearch5:${termo}`], 60000);
  return saida.trim().split('\n').filter(Boolean).map((linha) => {
    const j = JSON.parse(linha);
    return {
      titulo: j.title || 'sem título',
      canal: j.channel || j.uploader || '?',
      duracao: j.duration || null,
      url: j.url || (j.id ? `https://www.youtube.com/watch?v=${j.id}` : null),
    };
  }).filter((o) => o.url);
}

function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'fenix-midia-')); }
function limpar(dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* ok */ } }
function arquivoBaixado(dir) {
  const arquivos = fs.readdirSync(dir).filter((f) => !f.endsWith('.part'));
  return arquivos.length ? path.join(dir, arquivos[0]) : null;
}

async function baixarAudio(opcao, ctx) {
  if (opcao.duracao && opcao.duracao > MAX_DURACAO_MUSICA) {
    return ctx.enviar({ text: `⏱️ Essa tem ${fmtDuracao(opcao.duracao)} e meu limite é 10 min. Escolhe outra com */musica <nome>*.` });
  }
  await ctx.enviar({ text: `⬇️ Baixando *${opcao.titulo}*...` });
  const dir = tmpDir();
  try {
    await rodar(['-x', '--audio-format', 'mp3', '--audio-quality', '5',
      '--max-filesize', `${MAX_AUDIO_MB}M`, '--no-playlist', '--no-warnings',
      '-o', path.join(dir, '%(title).60s.%(ext)s'), opcao.url]);
    const arquivo = arquivoBaixado(dir);
    if (!arquivo) throw new Error('arquivo não gerado');
    await ctx.enviar({ audio: { url: arquivo }, mimetype: 'audio/mpeg', fileName: path.basename(arquivo) });
  } catch (e) {
    await ctx.enviar({ text: '😕 Não consegui baixar essa música. Pode ser bloqueio do site ou arquivo grande demais. Tenta outra opção.' });
  } finally { limpar(dir); }
}

async function baixarVideo(url, ctx) {
  await ctx.enviar({ text: '⬇️ Baixando vídeo (até 720p)... pode demorar um pouco.' });
  const dir = tmpDir();
  const tentar = (altura) => rodar([
    '-f', `bv*[height<=${altura}]+ba/b[height<=${altura}]/b`,
    '--merge-output-format', 'mp4', '--max-filesize', `${MAX_VIDEO_MB}M`,
    '--no-playlist', '--no-warnings',
    '-o', path.join(dir, '%(title).60s.%(ext)s'), url]);
  try {
    try { await tentar(720); } catch (e) {
      limpar(dir); fs.mkdirSync(dir, { recursive: true });
      await ctx.enviar({ text: '📦 Em 720p ficou grande/falhou, tentando em 360p...' });
      await tentar(360);
    }
    const arquivo = arquivoBaixado(dir);
    if (!arquivo) throw new Error('arquivo não gerado');
    await ctx.enviar({ video: { url: arquivo }, mimetype: 'video/mp4', fileName: path.basename(arquivo) });
  } catch (e) {
    await ctx.enviar({ text: '😕 Não consegui baixar esse vídeo. O site pode ter bloqueado (Instagram bloqueia bastante) ou ele passa de 60MB. Se for música, tenta */musica <nome>* pra pegar só o áudio.' });
  } finally { limpar(dir); }
}

// Retorna true se tratou a mensagem (comando de mídia ou confirmação pendente).
async function tratarMidia(texto, ctx) {
  const t = (texto || '').trim();
  const norm = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  // Resposta de confirmação pendente (mensagem sem !)
  const pendente = pendentes.get(chave(ctx));
  if (pendente && !t.startsWith('/')) {
    if (Date.now() > pendente.expira) { pendentes.delete(chave(ctx)); return false; }
    if (norm === 'cancelar') {
      pendentes.delete(chave(ctx));
      await ctx.enviar({ text: '👍 Cancelado, nada baixado.' });
      return true;
    }
    const n = parseInt(t, 10);
    if (n >= 1 && n <= pendente.opcoes.length) {
      pendentes.delete(chave(ctx));
      await baixarAudio(pendente.opcoes[n - 1], ctx);
      return true;
    }
    return false; // outra conversa qualquer: ignora, pendente segue até expirar
  }

  if (norm.startsWith('/musica')) {
    const termo = t.slice('/musica'.length).trim();
    if (!termo) { await ctx.enviar({ text: 'Uso: */musica <nome>* — ex.: /musica tipo pain mhrap' }); return true; }
    await ctx.enviar({ text: `🔎 Buscando *${termo}*...` });
    try {
      const opcoes = await buscarMusicas(termo);
      if (!opcoes.length) { await ctx.enviar({ text: '😕 Não achei nada com esse nome.' }); return true; }
      pendentes.set(chave(ctx), { opcoes, expira: Date.now() + EXPIRA_MS });
      const lista = opcoes.map((o, i) =>
        `${i + 1}. *${o.titulo}*\n   ${o.canal} • ${fmtDuracao(o.duracao)}`).join('\n');
      await ctx.enviar({ text: `🎵 Achei estas:\n\n${lista}\n\nResponde com o *número* pra baixar o MP3, ou *cancelar*. Vale por 2 minutos.\n_Baixa só o que tu tem direito de baixar._` });
    } catch (e) {
      await ctx.enviar({ text: '😕 A busca falhou. Confere se o yt-dlp tá instalado (README) e tenta de novo.' });
    }
    return true;
  }

  if (norm.startsWith('/video')) {
    const url = t.slice('/video'.length).trim();
    if (!/^https?:\/\/\S+$/.test(url)) {
      await ctx.enviar({ text: 'Uso: */video <link>* — cola o link do YouTube, Instagram ou TikTok.' });
      return true;
    }
    await baixarVideo(url, ctx);
    return true;
  }

  return false;
}

module.exports = { tratarMidia, buscarMusicas, _setExecForTest, pendentes };
