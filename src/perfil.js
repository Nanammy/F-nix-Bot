'use strict';
// Registro e perfil 👤 — até 5 fichas de personagens por pessoa:
//   !registrar nome_classe_lvl (ex.: !registrar Hikary-Chan_osamodas_185)
//     cria uma ficha nova se houver vaga (máx. 5).
//   !personagens — lista as fichas numeradas, principal marcada com ⭐.
//   !principal <número> — escolhe o personagem principal.
//   !apagar personagem <número> — apaga uma ficha (pede confirmação:
//     responder "sim" ou repetir o comando).
//   !perfil ou !perfil — só CONSULTA: todas as fichas (principal em
//     destaque), kamenis 🪙, AlmaHero 🤝, desafio do dia e Almanax feito
//     ou não. Não pergunta nem credita nada.
//   !atualizar perfil (também /atualizarperfil / !atualizar) — fluxo
//     guiado curto: subiu de nível? trocou de set? quantas kamas tem?
//     (opcional, total da ficha) fez o
//     Almanax? ("pular" pula a pergunta). No fim credita o bônus diário
//     e mostra o resumo. Atalhos:
//       !atualizar perfil <número> <novo_nível>
//       !atualizar perfil nome_classe_lvl   (mexe na ficha principal)
//       !kamas <número> <quantidade>  (define o total de kamas da ficha)
//       !set <número> <nome do set>   (troca o set da ficha)
// Cada ficha guarda kamas 💰 (null = não informado) e set atual.
// Bônus diário: +10 kamenis 🪙 uma vez por dia por PESSOA (não por ficha),
// via !atualizar perfil (ao responder sim/não) ou primeiro !registrar do dia.
// Streak do Almanax também é por pessoa.
// Dia = data de Paris (vira 19h em Rondônia no inverno, igual ao Almanax).
// Perfis em data/perfis.json (runtime, fora do zip). Formato antigo (uma
// ficha só, nome/classe/nivel no topo) migra sozinho pra lista de 1 ficha.
const fs = require('fs');
const path = require('path');
const { pontuar, saldoDe, nomeDe, rankingDe } = require('./jogos');
const { saldoAlmaHero, creditarAlmaHero } = require('./almahero');
const { desafioDoDia } = require('./desafios');
const { dataParis } = require('./almanax');
const { ehLiderSupremo, ehLider } = require('./cargos');

const PERFIS_PATH = process.env.FENIX_PERFIS || path.join(__dirname, '..', 'data', 'perfis.json');
const MAX_FICHAS = 5;
const BONUS_DIARIO = 10;
const EXPIRA_MS = 5 * 60 * 1000;
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// Classes do Dofus (nome exibido + apelidos aceitos, com/sem acento).
const CLASSES = [
  ['Osamodas', ['osamodas', 'osa']],
  ['Iop', ['iop']],
  ['Cra', ['cra']],
  ['Eniripsa', ['eniripsa', 'eni']],
  ['Feca', ['feca']],
  ['Sacrier', ['sacrier', 'sacri']],
  ['Sadida', ['sadida', 'sadi']],
  ['Ecaflip', ['ecaflip', 'eca']],
  ['Enutrof', ['enutrof', 'enu']],
  ['Sram', ['sram']],
  ['Xelor', ['xelor', 'xel']],
  ['Pandawa', ['pandawa', 'panda']],
  ['Ladino', ['ladino', 'roque', 'roublard', 'rogue']],
  ['Zobal', ['zobal', 'masqueraider', 'mascara']],
  ['Steamer', ['steamer', 'foggernaut', 'fogger']],
  ['Beléfone', ['belefone', 'bellaphone', 'bele']],
];
function classeValida(texto) {
  const t = norm(texto);
  const achada = CLASSES.find(([, aliases]) => aliases.includes(t));
  return achada ? achada[0] : null;
}
const LISTA_CLASSES = CLASSES.map(([nome]) => nome).join(', ');

function lerJSON(p, padrao) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return padrao; } }
function lerPerfis() { return lerJSON(PERFIS_PATH, {}); }
function salvarPerfis(p) { try { fs.writeFileSync(PERFIS_PATH, JSON.stringify(p, null, 1)); } catch (e) { /* ok */ } }

// Migração: perfil antigo tinha nome/classe/nivel no topo (uma ficha só).
// Vira lista de 1 ficha, que já nasce principal. Idempotente.
function normalizar(perfil) {
  if (!perfil) return null;
  if (!Array.isArray(perfil.personagens)) {
    perfil.personagens = perfil.nome
      ? [{ nome: perfil.nome, classe: perfil.classe, nivel: perfil.nivel,
           registradoEm: perfil.registradoEm || null, atualizadoEm: perfil.atualizadoEm || null }]
      : [];
    perfil.principal = 0;
    delete perfil.nome; delete perfil.classe; delete perfil.nivel;
  }
  for (const f of perfil.personagens) { // migração: kamas/set novos
    if (f.kamas === undefined) f.kamas = null;
    if (f.set === undefined) f.set = null;
  }
  if (typeof perfil.principal !== 'number' || perfil.principal < 0 ||
      perfil.principal >= Math.max(perfil.personagens.length, 1)) perfil.principal = 0;
  perfil.almanax = perfil.almanax || { ultimoDia: null, streak: 0 };
  if (perfil.bonusDia === undefined) perfil.bonusDia = null;
  return perfil;
}
function perfilDe(perfis, ctx) { return normalizar((perfis[ctx.chatId] || {})[ctx.userId] || null); }
function garantirPerfil(perfis, ctx) {
  const chat = perfis[ctx.chatId] || (perfis[ctx.chatId] = {});
  if (!chat[ctx.userId]) {
    chat[ctx.userId] = { personagens: [], principal: 0,
      almanax: { ultimoDia: null, streak: 0 }, bonusDia: null,
      registradoEm: new Date().toISOString() };
  }
  return normalizar(chat[ctx.userId]);
}
function fichaPrincipal(p) { return p && p.personagens.length ? p.personagens[p.principal] : null; }
function nomePessoa(ctx, p) { const f = fichaPrincipal(p); return f ? f.nome : nomeDe(ctx); }

// Dia do Almanax/desafio/bônus: data em Paris (vira 19h em Rondônia no inverno).
function diaHoje() { return dataParis(0); }
function diaAnterior(data) {
  const d = new Date(data + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Credita o bônus diário uma única vez por dia por pessoa. true se creditou.
function creditarBonusDiario(ctx, perfil) {
  const hoje = diaHoje();
  if (perfil.bonusDia === hoje) return false;
  perfil.bonusDia = hoje;
  pontuar(ctx, BONUS_DIARIO, false);
  return true;
}
const MSG_BONUS = `\n🎁 Bônus diário: *+${BONUS_DIARIO} kamenis 🪙* por atualizar tuas informações hoje!`;

// ---------- fichas: parse, lista ----------
// nome_classe_lvl -> {nome, classe, nivel} ou {erro}
function parseFicha(token, uso) {
  let partes = (token || '').split('_').filter(Boolean);
  let sexo = 'm';
  const ultimo = norm(partes[partes.length - 1] || '');
  if (ultimo === 'f' || ultimo === 'm') { sexo = ultimo; partes = partes.slice(0, -1); }
  if (partes.length < 3) return { erro: uso };
  const nivelTxt = partes[partes.length - 1];
  const classeTxt = partes[partes.length - 2];
  const nome = partes.slice(0, -2).join('_');
  if (!nome || !/^\d+$/.test(nivelTxt)) return { erro: uso };
  const nivel = parseInt(nivelTxt, 10);
  if (nivel < 1 || nivel > 200) return { erro: `⚠️ Nível tem que ser de *1 a 200* (tu colocou ${nivel}).\n` + uso };
  const classe = classeValida(classeTxt);
  if (!classe) return { erro: `⚠️ Não conheço a classe "*${classeTxt}*". Classes válidas:\n${LISTA_CLASSES}\n` + uso };
  return { nome, classe, nivel, sexo };
}
const fmtNum = (n) => Math.round(n).toLocaleString('pt-BR');
// "50000" | "50k" (mil) | "50kk"/"1.5kk"/"1,5kk" (milhão) | "2.314.041"
function parseKamas(texto) {
  let t = norm(texto).replace(/\s+/g, '').replace(/kamas?$/, '');
  if (!t) return null;
  let mult = 1;
  if (t.endsWith('kk')) { mult = 1000000; t = t.slice(0, -2); }
  else if (t.endsWith('k')) { mult = 1000; t = t.slice(0, -1); }
  let valor;
  if (mult > 1) valor = parseFloat(t.replace(',', '.')) * mult;
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) valor = parseInt(t.replace(/\./g, ''), 10);
  else valor = parseFloat(t.replace(',', '.'));
  if (!isFinite(valor) || valor < 0) return null;
  return Math.round(valor);
}
function fmtFichas(p) {
  return p.personagens.map((f, i) =>
    `${i + 1}. ${i === p.principal ? '⭐ ' : ''}*${f.nome}* — ${f.classe} nível ${f.nivel}` +
    (i === p.principal ? ' (principal)' : '') +
    ` · 💰 ${f.kamas == null ? 'kamas: não informado' : fmtNum(f.kamas) + ' kamas'}` +
    (f.set ? ` · set ${f.set}` : '')).join('\n');
}
function totalKamas(p) {
  const informados = p.personagens.filter((f) => f.kamas != null);
  return informados.length ? informados.reduce((a, f) => a + f.kamas, 0) : null;
}
const USO_REGISTRAR = 'Uso: *!registrar nome_classe_lvl_sexo* — ex.: *!registrar Hikary-Chan_osamodas_185_f* (f = feminino, m = masculino)\n' +
  'Nome pode ter hífen; classe e nível (1 a 200) separados por underline (_). ' +
  `Cada pessoa pode ter até *${MAX_FICHAS} fichas* de personagens.`;
const SEM_PERFIL = (ctx) => `👤 Tu ainda não tem perfil, *${nomeDe(ctx)}*!\n` +
  'Registra assim: *!registrar nome_classe_lvl_sexo* — ex.: *!registrar Hikary-Chan_osamodas_185_f*\n' +
  `Dá pra ter até *${MAX_FICHAS} personagens*. Depois o *!perfil* mostra tudo.`;

// ---------- !registrar nome_classe_lvl (cria ficha nova) ----------
function registrar(resto, ctx) {
  const token = (resto || '').trim().split(/\s+/)[0] || '';
  const ficha = parseFicha(token, USO_REGISTRAR);
  if (ficha.erro) return ficha.erro;
  const perfis = lerPerfis();
  const p = garantirPerfil(perfis, ctx);
  if (p.personagens.length >= MAX_FICHAS) {
    return `⚠️ Tu já tem *${MAX_FICHAS} fichas* (o máximo), *${nomePessoa(ctx, p)}*:\n${fmtFichas(p)}\n` +
      'Pra trocar: apaga uma com *!apagar personagem <número>* ou atualiza uma existente ' +
      'com *!atualizar perfil <número> <novo_nível>* (ou *!atualizar perfil nome_classe_lvl* pra principal).';
  }
  const agora = new Date().toISOString();
  p.personagens.push({ nome: ficha.nome, classe: ficha.classe, nivel: ficha.nivel, sexo: ficha.sexo, kamas: null, set: null,
    registradoEm: agora, atualizadoEm: agora });
  const numero = p.personagens.length;
  if (numero === 1) p.principal = 0;
  p.atualizadoEm = agora;
  const creditou = creditarBonusDiario(ctx, p);
  const premio = premio200(ctx, p.personagens[p.personagens.length - 1]);
  salvarPerfis(perfis);
  let r = numero === 1
    ? `✅ Registrado, *${ficha.nome}*! *${ficha.classe} nível ${ficha.nivel}* — bem-vindo(a) ao grupo! 🎉\n` +
      `É teu personagem principal ⭐. Dá pra registrar até ${MAX_FICHAS} fichas.`
    : `✅ Ficha ${numero}/${MAX_FICHAS} criada: *${ficha.nome}* — *${ficha.classe} nível ${ficha.nivel}*.\n` +
      `Principal continua sendo ⭐ *${fichaPrincipal(p).nome}* (troca com *!principal ${numero}*).`;
  if (creditou) r += MSG_BONUS + ` (saldo: ${saldoDe(ctx)} kamenis 🪙)`;
  r += premio + '\nVê tudo com *!perfil* ou *!personagens*.';
  return r;
}

// ---------- !personagens / !principal / !apagar personagem ----------
function personagens(ctx) {
  const p = perfilDe(lerPerfis(), ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  return `👥 *Personagens de ${nomePessoa(ctx, p)}* (${p.personagens.length}/${MAX_FICHAS})\n${fmtFichas(p)}\n` +
    '⭐ = principal · troca com *!principal <número>* · apaga com *!apagar personagem <número>*\n' +
    'Nova ficha: *!registrar nome_classe_lvl*';
}
function principal(resto, ctx) {
  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  const n = parseInt((resto || '').trim(), 10);
  if (!n) {
    return `⭐ Teu principal é *${fichaPrincipal(p).nome}* (ficha ${p.principal + 1}).\n` +
      `Pra trocar: *!principal <número>*\n${fmtFichas(p)}`;
  }
  if (n < 1 || n > p.personagens.length) {
    return `⚠️ Não tem ficha ${n} — tu tem ${p.personagens.length}:\n${fmtFichas(p)}`;
  }
  p.principal = n - 1;
  salvarPerfis(perfis);
  const f = fichaPrincipal(p);
  return `⭐ Principal agora é *${f.nome}* — ${f.classe} nível ${f.nivel} (ficha ${n}).`;
}

// Pendências por usuário: {tipo:'almanax'} ou {tipo:'apagar', indice, nome...}
const pendentes = new Map(); // chatId|userId -> {tipo, dia?, indice?, nome?, expira}
const chavePendente = (ctx) => ctx.chatId + '|' + ctx.userId;

function apagarPersonagem(resto, ctx) {
  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  const tokens = norm(resto).split(/\s+/).filter(Boolean);
  const numTxt = tokens.find((t) => /^\d+$/.test(t));
  const n = numTxt ? parseInt(numTxt, 10) : NaN;
  if (!n || n < 1 || n > p.personagens.length) {
    return `Uso: *!apagar personagem <número>*\n${fmtFichas(p)}`;
  }
  const ficha = p.personagens[n - 1];
  const pendente = pendentes.get(chavePendente(ctx));
  const confirmando = pendente && pendente.tipo === 'apagar' &&
    pendente.indice === n - 1 && pendente.nome === ficha.nome && Date.now() <= pendente.expira;
  if (!confirmando) {
    pendentes.set(chavePendente(ctx), { tipo: 'apagar', indice: n - 1, nome: ficha.nome,
      expira: Date.now() + EXPIRA_MS });
    return `🗑️ Apagar a ficha ${n}, *${ficha.nome}* (${ficha.classe} nível ${ficha.nivel})` +
      (n - 1 === p.principal ? ' — é teu principal ⭐' : '') +
      `?\nResponde *sim* pra confirmar (ou repete *!apagar personagem ${n}*). *não* cancela.`;
  }
  pendentes.delete(chavePendente(ctx));
  return executarApagar(ctx, perfis, p, n - 1);
}
function executarApagar(ctx, perfis, p, indice) {
  const [removida] = p.personagens.splice(indice, 1);
  if (indice < p.principal) p.principal -= 1;
  if (p.principal >= p.personagens.length) p.principal = 0;
  salvarPerfis(perfis);
  let r = `🗑️ Ficha apagada: *${removida.nome}* (${removida.classe} nível ${removida.nivel}).`;
  if (p.personagens.length) {
    r += `\nRestam ${p.personagens.length}/${MAX_FICHAS}:\n${fmtFichas(p)}`;
  } else {
    r += '\nTu ficou sem fichas — registra de novo com *!registrar nome_classe_lvl*.';
  }
  return r;
}

// ---------- !perfil e !perfil (só consulta) ----------
const FOTOS_DIR = process.env.FENIX_FOTOS || path.join(__dirname, '..', 'data', 'fotos-perfil');
const CLASSES_DIR = process.env.FENIX_CLASSES || path.join(__dirname, '..', 'assets', 'classes');
const slugClasse = (c) => norm(c).replace(/\s+/g, '-');
// Ficha que manda na foto: maior nível; empate = primeira registrada.
function fichaFoto(p) {
  if (p.fotoEscolhida != null && p.personagens[p.fotoEscolhida]) return p.personagens[p.fotoEscolhida];
  let melhor = null;
  for (const f of p.personagens) if (!melhor || f.nivel > melhor.nivel) melhor = f;
  return melhor;
}
function fotoClasse(ficha) {
  if (!ficha) return null;
  const base = slugClasse(ficha.classe) + (ficha.sexo === 'f' ? '-f' : '');
  const candidatos = ficha.nivel >= 200
    ? [base + '-angelical.jpg', base + '.jpg', slugClasse(ficha.classe) + '-angelical.jpg', slugClasse(ficha.classe) + '.jpg']
    : [base + '.jpg', slugClasse(ficha.classe) + '.jpg'];
  for (const nome of candidatos) {
    const caminho = path.join(CLASSES_DIR, nome);
    if (fs.existsSync(caminho)) return caminho;
  }
  return null;
}
// Nível 200: foto angelical + 100 AlmaHero (uma vez por ficha).
function premio200(ctx, ficha) {
  if (!ficha || ficha.nivel < 200 || ficha.premio200) return '';
  ficha.premio200 = true;
  const saldo = creditarAlmaHero(ctx, 100, ficha.nome);
  return `\n👼 *${ficha.nome}* chegou ao nível 200! Ganhou a foto angelical da classe e *+100 AlmaHero* 🤝 (saldo: ${saldo}).`;
}
function caminhoFoto(ctx) {
  const id = String(ctx.userId || '').replace(/[^0-9]/g, '');
  return id ? path.join(FOTOS_DIR, id + '.jpg') : null;
}
async function png(ctx) {
  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  if (!ctx.baixarImagem) return '📸 Manda a imagem com a legenda *!png* ou responde uma imagem com *!png*.';
  const buf = await ctx.baixarImagem();
  if (!buf) return '📸 Não achei imagem aí. Manda a imagem com a legenda *!png* ou responde (marca) uma imagem com *!png*.';
  const destino = caminhoFoto(ctx);
  fs.mkdirSync(FOTOS_DIR, { recursive: true });
  fs.writeFileSync(destino, buf);
  return `🖼️ Foto do perfil de *${fichaPrincipal(p).nome}* atualizada! Manda *!perfil* pra ver.`;
}
// !ping perfil <classe> [feminina|masculino|angelical] — escolhe a foto do perfil
// entre as fichas registradas. Angelical só com ficha nível 200.
async function pingPerfil(resto, ctx) {
  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  const tokens = norm(resto).split(/\s+/).filter(Boolean);
  if (tokens[0] === 'perfil') tokens.shift();
  const uso = 'Uso: *!ping perfil <classe> [feminina|masculino]* — ex.: *!ping perfil iop feminina*\n' +
    'A foto angelical entra sozinha quando a ficha chega no nível 200.';
  if (!tokens.length) {
    const atual = fichaFoto(p);
    return `🖼️ Foto atual do perfil: *${atual.nome}* — ${atual.classe} nível ${atual.nivel}${atual.nivel >= 200 ? ' 👼 angelical' : ''}.\n` +
      `Tu pode escolher entre tuas fichas:\n${fmtFichas(p)}\n` + uso;
  }
  const querAngelical = tokens.includes('angelical');
  const sexoTxt = tokens.find((t) => ['feminina','feminino','f','masculina','masculino','m'].includes(t));
  const sexo = sexoTxt ? (sexoTxt.startsWith('f') ? 'f' : 'm') : null;
  const classeTxt = tokens.find((t) => !['angelical','feminina','feminino','f','masculina','masculino','m'].includes(t));
  const classe = classeTxt ? classeValida(classeTxt) : null;
  if (!classe) return `⚠️ Não conheço essa classe. Classes válidas:\n${LISTA_CLASSES}\n` + uso;
  const candidatas = p.personagens.map((f, i) => ({ f, i })).filter(({ f }) =>
    f.classe === classe && (!sexo || (f.sexo || 'm') === sexo));
  if (!candidatas.length) {
    return `⚠️ Tu não tem ficha de *${classe}*${sexo ? (sexo === 'f' ? ' feminina' : ' masculina') : ''} registrada.\n` +
      `Tuas fichas:\n${fmtFichas(p)}\nRegistra com *!registrar nome_classe_lvl_sexo*.`;
  }
  candidatas.sort((a, b) => b.f.nivel - a.f.nivel);
  const { f: ficha, i: indice } = candidatas[0];
  if (querAngelical && ficha.nivel < 200) {
    return `👼 A foto angelical de *${classe}* só libera no nível 200 — tua ficha *${ficha.nome}* tá no ${ficha.nivel}.\n` +
      `Posso deixar a foto normal dela por enquanto: *!ping perfil ${norm(classe)}${sexo ? (sexo === 'f' ? ' feminina' : ' masculino') : ''}*`;
  }
  p.fotoEscolhida = indice;
  salvarPerfis(perfis);
  const foto = fotoClasse(ficha);
  const msg = `🖼️ Foto do perfil agora é a de *${ficha.nome}* — ${ficha.classe} nível ${ficha.nivel}` +
    (ficha.nivel >= 200 ? ' 👼 angelical' : '') + `! Manda *!perfil* pra ver.`;
  if (ctx.enviar && foto && fs.existsSync(foto)) {
    await ctx.enviar({ image: fs.readFileSync(foto), caption: msg });
    return null;
  }
  return msg;
}

async function perfil(ctx) {
  const p = perfilDe(lerPerfis(), ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  const hoje = diaHoje();
  const kam = rankingDe(ctx);
  const alma = saldoAlmaHero(ctx);
  const desafio = desafioDoDia(ctx);
  const principalFicha = fichaPrincipal(p);
  const cargo = ehLiderSupremo(ctx) ? '👑 *LÍDER SUPREMO*\n'
    : ehLider(ctx) ? '👑 *Líder* do Fênix Bot\n' : '';
  let r = `👤 Perfil de *${principalFicha.nome}*\n` + cargo +
    `👥 Personagens (${p.personagens.length}/${MAX_FICHAS}):\n${fmtFichas(p)}\n` +
    (totalKamas(p) != null ? `💰 Kamas total informado: *${fmtNum(totalKamas(p))} kamas*\n` : '') +
    `🪙 Kamenis: *${saldoDe(ctx)}*` +
    (kam.posicao ? ` (${kam.posicao}º de ${kam.total} no !placar)` : '') + '\n' +
    `🤝 AlmaHero: *${alma.pontos}* — título *${alma.titulo}*` +
    (alma.posicao ? ` (${alma.posicao}º de ${alma.total})` : '') + '\n';
  if (desafio) {
    const st = { pendente: '⏳ aguardando teu print (!entregar)', entregue: '📸 entregue, aguardando o líder 👑',
      aprovado: '✅ aprovado!', recusado: '❌ recusado — pode reentregar' }[desafio.status];
    r += `🏅 Desafio do dia: *${desafio.titulo}* (${desafio.pontos} kamenis 🪙) — ${st}\n`;
  } else {
    r += `🏅 Desafio do dia: ainda não pegou — *!desafio ${principalFicha.nivel}*\n`;
  }
  const alm = p.almanax || {};
  if (alm.ultimoDia === hoje) {
    r += `✅ Almanax de hoje feito!` + (alm.streak > 1 ? ` Sequência: *${alm.streak} dias* 🔥` : '');
  } else if (p.almanaxRespondeuDia === hoje) {
    r += '📅 Almanax de hoje: ainda não feito. Bônus/oferenda: *!almanax* · fez depois? *!atualizar perfil*';
  } else {
    r += '📅 Almanax de hoje: ainda não confirmado — *!atualizar perfil* pra confirmar.';
  }
  if (p.bonusDia !== hoje) {
    r += `\n🎁 Usa *!atualizar perfil* pra pegar teus +${BONUS_DIARIO} kamenis 🪙 de hoje!`;
  }
  const pessoal = caminhoFoto(ctx);
  const foto = (pessoal && fs.existsSync(pessoal)) ? pessoal : fotoClasse(fichaFoto(p));
  if (ctx.enviar && foto && fs.existsSync(foto)) {
    await ctx.enviar({ image: fs.readFileSync(foto), caption: r });
    return null;
  }
  return r;
}

// ---------- !atualizar perfil (fluxo guiado) + atalhos !kamas//set ----------
const USO_ATUALIZAR = 'Uso:\n' +
  '• *!atualizar perfil* — atualização do dia guiada: nível, set, kamas e Almanax (+10 kamenis 🪙)\n' +
  '• *!atualizar perfil <número> <novo_nível>* — sobe o nível de uma ficha\n' +
  '• *!atualizar perfil nome_classe_lvl* — atualiza a ficha principal ⭐\n' +
  '• *!kamas <número> <quantidade>* — define quantas kamas a ficha tem (ex.: !kamas 1 210393)\n' +
  '• *!set <número> <nome do set>* — troca o set da ficha (ex.: !set 1 Minotot)';

const PERGUNTAS = {
  nivel: '⬆️ *1/4 — Subiu de nível* em algum personagem? Responde *sim*, *não* ou *pular*.',
  set: '🎽 *2/4 — Trocou de set* em algum personagem? Responde *sim*, *não* ou *pular*.',
  kamas: '💰 *3/4 — Quantas kamas você tem?* (opcional — responde a ficha e o total, ex.: *1 210393* ou *1 210k*; *pular* deixa como está)',
};
const DETALHES = {
  nivel: 'Qual ficha e qual o novo nível? Ex.: *1 186* (só o nível = principal ⭐). *pular* pula.',
  set: 'Qual ficha e qual o set novo? Ex.: *1 Minotot* (só o nome = principal ⭐). *pular* pula.',
  kamas: 'Qual ficha e quantas kamas ela tem no total? Ex.: *1 210393* (vale 210k, 1.5kk, 2.314.041; só a quantidade = principal ⭐). *pular* deixa como está.',
};
const ORDEM = ['nivel', 'set', 'kamas', 'almanax'];

function perguntaAlmanax(p) {
  return '📅 *4/4 — Tu já fez o Almanax de hoje?* Responde *sim*, *não* ou *pular*' +
    (p.bonusDia !== diaHoje() ? ` (terminar a atualização rende o bônus de ${BONUS_DIARIO} kamenis 🪙)` : '');
}
// Avança o fluxo a partir de `etapa`; devolve a próxima pergunta ou finaliza.
function avancar(ctx, perfis, p, pendente, etapa, prefixo) {
  const hoje = diaHoje();
  let e = etapa;
  if (e === 'almanax' && p.almanax.ultimoDia === hoje) {
    pendente.mudancas.push('✅ Almanax de hoje já estava marcado' +
      (p.almanax.streak > 1 ? ` (sequência de ${p.almanax.streak} dias 🔥)` : ''));
    e = 'fim';
  }
  if (e === 'fim') return finalizarAtualizacao(ctx, perfis, p, pendente, prefixo);
  pendente.etapa = e;
  pendente.expira = Date.now() + EXPIRA_MS;
  pendentes.set(chavePendente(ctx), pendente);
  salvarPerfis(perfis);
  return (prefixo ? prefixo + '\n' : '') + (e === 'almanax' ? perguntaAlmanax(p) : PERGUNTAS[e]);
}
function iniciarAtualizacao(ctx, perfis, p, prefixo, mudancas, etapaInicial) {
  const pendente = { tipo: 'atualizar', etapa: etapaInicial || 'nivel',
    mudancas: mudancas || [], expira: Date.now() + EXPIRA_MS };
  const cab = '🔄 *Atualização do dia* — responde curtinho, *pular* pula a pergunta.';
  return avancar(ctx, perfis, p, pendente, pendente.etapa,
    (prefixo ? prefixo + '\n' : '') + cab);
}
function finalizarAtualizacao(ctx, perfis, p, pendente, prefixo) {
  pendentes.delete(chavePendente(ctx));
  const creditou = creditarBonusDiario(ctx, p);
  const premio = premio200(ctx, p.personagens[p.personagens.length - 1]);
  salvarPerfis(perfis);
  let r = (prefixo ? prefixo + '\n' : '') + '✅ *Atualização concluída!*';
  if (pendente.mudancas.length) r += '\n' + pendente.mudancas.map((m) => '• ' + m).join('\n');
  else r += '\n• Nada mudou hoje — tá tudo igual.';
  if (creditou) r += MSG_BONUS + ` (saldo: ${saldoDe(ctx)} kamenis 🪙)`;
  else r += `\n🎁 Bônus diário de hoje já tinha sido pego (saldo: ${saldoDe(ctx)} kamenis 🪙).`;
  r += '\nVê como ficou com *!perfil*.';
  return r;
}

function atualizar(resto, ctx) {
  let tokens = (resto || '').trim().split(/\s+/).filter(Boolean);
  if (tokens.length && norm(tokens[0]) === 'perfil') tokens = tokens.slice(1);
  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);

  if (!tokens.length) return iniciarAtualizacao(ctx, perfis, p, '', []);
  // !atualizar perfil <número> <novo_nível> | <número> nome_classe_lvl
  if (/^\d+$/.test(tokens[0])) {
    const n = parseInt(tokens[0], 10);
    if (n < 1 || n > p.personagens.length || tokens.length < 2) {
      return `⚠️ Ficha inválida ou faltou o novo nível.\n${USO_ATUALIZAR}\n${fmtFichas(p)}`;
    }
    const ficha = p.personagens[n - 1];
    const antes = ficha.nivel;
    if (/^\d+$/.test(tokens[1])) {
      const nivel = parseInt(tokens[1], 10);
      if (nivel < 1 || nivel > 200) return `⚠️ Nível tem que ser de *1 a 200* (tu colocou ${nivel}).`;
      ficha.nivel = nivel;
    } else {
      const nova = parseFicha(tokens[1], USO_ATUALIZAR);
      if (nova.erro) return nova.erro;
      ficha.nome = nova.nome; ficha.classe = nova.classe; ficha.nivel = nova.nivel; ficha.sexo = nova.sexo;
    }
    ficha.atualizadoEm = new Date().toISOString();
    p.atualizadoEm = ficha.atualizadoEm;
    return iniciarAtualizacao(ctx, perfis, p, '',
      [`⬆️ *${ficha.nome}*: nível ${antes} → ${ficha.nivel}` + premio200(ctx, ficha)], 'set');
  }
  // !atualizar perfil nome_classe_lvl -> ficha principal
  const nova = parseFicha(tokens[0], USO_ATUALIZAR);
  if (nova.erro) return nova.erro;
  const ficha = fichaPrincipal(p);
  ficha.nome = nova.nome; ficha.classe = nova.classe; ficha.nivel = nova.nivel; ficha.sexo = nova.sexo;
  ficha.atualizadoEm = new Date().toISOString();
  p.atualizadoEm = ficha.atualizadoEm;
  return iniciarAtualizacao(ctx, perfis, p, '',
    [`⭐ Principal atualizado: *${ficha.nome}* — ${ficha.classe} nível ${ficha.nivel}` + premio200(ctx, ficha)], 'set');
}

// Atalhos diretos: !kamas <número> <quantidade> | !kamas <quantidade>
//                  !set <número> <nome> | !set <nome>
function atalhoKamas(resto, ctx) {
  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  const tokens = (resto || '').trim().split(/\s+/).filter(Boolean);
  let indice = p.principal, qtdTxt = tokens[0];
  if (tokens.length >= 2 && /^\d+$/.test(tokens[0])) { indice = parseInt(tokens[0], 10) - 1; qtdTxt = tokens[1]; }
  const ficha = p.personagens[indice];
  const qtd = parseKamas(qtdTxt || '');
  if (!ficha || qtd == null) {
    return 'Uso: *!kamas <número da ficha> <quantidade>* — define quantas kamas a ficha tem, ex.: *!kamas 1 210393* (vale 210k, 1.5kk, 2.314.041).\n' + fmtFichas(p);
  }
  ficha.kamas = qtd;
  ficha.atualizadoEm = new Date().toISOString();
  salvarPerfis(perfis);
  return `💰 *${ficha.nome}*: *${fmtNum(ficha.kamas)} kamas*.`;
}
function atalhoSet(resto, ctx) {
  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p || !p.personagens.length) return SEM_PERFIL(ctx);
  const tokens = (resto || '').trim().split(/\s+/).filter(Boolean);
  let indice = p.principal, nomeTokens = tokens;
  if (tokens.length >= 2 && /^\d+$/.test(tokens[0])) { indice = parseInt(tokens[0], 10) - 1; nomeTokens = tokens.slice(1); }
  const ficha = p.personagens[indice];
  const nome = nomeTokens.join(' ').trim();
  if (!ficha || !nome) {
    return 'Uso: *!set <número da ficha> <nome do set>* — ex.: *!set 1 Minotot* (!set 1 nenhum limpa).\n' + fmtFichas(p);
  }
  ficha.set = norm(nome) === 'nenhum' ? null : nome;
  ficha.atualizadoEm = new Date().toISOString();
  salvarPerfis(perfis);
  return ficha.set
    ? `🎽 *${ficha.nome}* agora tá de set *${ficha.set}*.`
    : `🎽 Set de *${ficha.nome}* limpo.`;
}

// Bônus/oferenda de hoje só do cache/manual (sem buscar na rede).
function almanaxDoCache() {
  const hoje = diaHoje();
  const manual = lerJSON(path.join(__dirname, '..', 'data', 'almanax.json'), null);
  if (manual && manual.manual && manual.manual[hoje]) return manual.manual[hoje];
  const cache = lerJSON(path.join(__dirname, '..', 'data', 'almanax-cache.json'), null);
  const chave = `${hoje.slice(8, 10)}-${hoje.slice(5, 7)}`;
  return (cache && cache.dias && cache.dias[chave]) || null;
}
function marcarAlmanax(ctx, p, sim, mudancas) {
  const hoje = diaHoje();
  if (sim) {
    if (p.almanax.ultimoDia !== hoje) {
      p.almanax.streak = p.almanax.ultimoDia === diaAnterior(hoje) ? (p.almanax.streak || 0) + 1 : 1;
      p.almanax.ultimoDia = hoje;
    }
    mudancas.push('✅ Almanax de hoje marcado' +
      (p.almanax.streak > 1 ? ` — sequência de ${p.almanax.streak} dias 🔥` : ''));
  } else {
    p.almanaxRespondeuDia = hoje;
    let m = '📅 Almanax de hoje: ainda não feito';
    const a = almanaxDoCache();
    if (a) m += ` (oferenda *${a.oferenda}* · bônus: ${a.bonus})`;
    else m += ' (confere com *!almanax*)';
    mudancas.push(m);
  }
}

// Resposta a uma pendência (fluxo de atualização ou apagar ficha).
// Retorna null se não houver pendência pra esta pessoa ou se a mensagem
// não for uma resposta válida (conversa normal não é consumida).
function responderPendente(texto, ctx) {
  const pendente = pendentes.get(chavePendente(ctx));
  if (!pendente) return null;
  if (Date.now() > pendente.expira) { pendentes.delete(chavePendente(ctx)); return null; }
  const t = norm(texto);
  const sim = ['sim', 's', 'fiz', 'ja fiz', 'feito', '✅'].includes(t);
  const nao = ['nao', 'n', 'ainda nao', 'nao fiz', '❌'].includes(t);
  const pular = ['pular', 'pula', 'skip', 'passa'].includes(t);

  const perfis = lerPerfis();
  const p = perfilDe(perfis, ctx);
  if (!p) { pendentes.delete(chavePendente(ctx)); return null; }

  if (pendente.tipo === 'apagar') {
    if (!sim && !nao && t !== 'cancelar') return null;
    pendentes.delete(chavePendente(ctx));
    const ficha = p.personagens[pendente.indice];
    if (!ficha || ficha.nome !== pendente.nome) return '⚠️ Essa ficha já mudou — vê com *!personagens*.';
    if (!sim) return `Beleza, *${ficha.nome}* continua na tua lista. Nada apagado. 😉`;
    return executarApagar(ctx, perfis, p, pendente.indice);
  }
  if (pendente.tipo !== 'atualizar') return null;

  if (t === 'cancelar') {
    pendentes.delete(chavePendente(ctx));
    salvarPerfis(perfis);
    return '🔄 Atualização cancelada — o que já tinha mudado ficou salvo. ' +
      'Quando quiser, *!atualizar perfil* de novo.';
  }
  const etapa = pendente.etapa;
  const proxima = ORDEM[ORDEM.indexOf(etapa.replace('_detalhe', '')) + 1] || 'fim';

  // Perguntas sim/não/pular (nivel/set/almanax); kamas é opcional e
  // aceita direto "1 210393" / só a quantidade (total da ficha).
  if (!etapa.endsWith('_detalhe')) {
    if (etapa === 'kamas') {
      const emBranco = ['deixar em branco', 'em branco', 'branco', 'deixa', 'deixar', 'tanto faz'].includes(t);
      if (pular || nao || emBranco) return avancar(ctx, perfis, p, pendente, proxima, '');
      if (sim) {
        pendente.etapa = 'kamas_detalhe';
        pendente.expira = Date.now() + EXPIRA_MS;
        pendentes.set(chavePendente(ctx), pendente);
        return DETALHES.kamas + `\n${fmtFichas(p)}`;
      }
      // valor direto: reaproveita o tratamento de detalhe abaixo
      if (!/^[\d.,kK+\s-]+$/.test(t)) return null; // conversa normal
      pendente.etapa = 'kamas_detalhe';
    } else if (!sim && !nao && !pular) return null; // conversa normal, não consome
    if (etapa === 'kamas') {
      // cai no tratamento de detalhe logo abaixo
    } else if (etapa === 'almanax') {
      if (!pular) marcarAlmanax(ctx, p, sim, pendente.mudancas);
      return avancar(ctx, perfis, p, pendente, 'fim', '');
    } else if (sim) {
      pendente.etapa = etapa + '_detalhe';
      pendente.expira = Date.now() + EXPIRA_MS;
      pendentes.set(chavePendente(ctx), pendente);
      return DETALHES[etapa] + `\n${fmtFichas(p)}`;
    }
    if (etapa !== 'kamas') return avancar(ctx, perfis, p, pendente, proxima, '');
  }

  // Detalhes: "1 186" / "1 Minotot" / "1 50kk" (sem número = principal)
  if (pular || nao) return avancar(ctx, perfis, p, pendente, proxima, '');
  const bruto = (texto || '').trim();
  const tokens = bruto.split(/\s+/).filter(Boolean);
  let indice = p.principal, restoTokens = tokens;
  if (tokens.length >= 2 && /^\d+$/.test(tokens[0])) {
    indice = parseInt(tokens[0], 10) - 1;
    restoTokens = tokens.slice(1);
  }
  const ficha = p.personagens[indice];
  const base = etapa.replace('_detalhe', '');
  if (!ficha) return `⚠️ Não tem ficha ${indice + 1} — tu tem ${p.personagens.length}. Tenta de novo ou *pular*.\n${fmtFichas(p)}`;

  if (base === 'nivel') {
    if (!/^\d+$/.test(restoTokens[0] || '')) return null; // não parece resposta
    const nivel = parseInt(restoTokens[0], 10);
    if (nivel < 1 || nivel > 200) return `⚠️ Nível tem que ser de *1 a 200*. Tenta de novo ou *pular*.`;
    const antes = ficha.nivel;
    ficha.nivel = nivel;
    pendente.mudancas.push(`⬆️ *${ficha.nome}*: nível ${antes} → ${nivel}` + premio200(ctx, ficha));
  } else if (base === 'set') {
    const nome = restoTokens.join(' ').trim();
    if (!nome) return null;
    ficha.set = norm(nome) === 'nenhum' ? null : nome;
    pendente.mudancas.push(ficha.set
      ? `🎽 *${ficha.nome}* trocou pro set *${ficha.set}*`
      : `🎽 *${ficha.nome}* ficou sem set anotado`);
  } else if (base === 'kamas') {
    const qtd = parseKamas(restoTokens[0] || '');
    if (qtd == null) {
      if (/^[\d.,kK+-]+$/.test(restoTokens[0] || '')) {
        return '⚠️ Não entendi a quantidade. Ex.: *1 210393*, *210k*, *1.5kk*, *2.314.041* — ou *pular*.';
      }
      return null;
    }
    ficha.kamas = qtd;
    pendente.mudancas.push(`💰 *${ficha.nome}*: ${fmtNum(ficha.kamas)} kamas`);
  }
  ficha.atualizadoEm = new Date().toISOString();
  p.atualizadoEm = ficha.atualizadoEm;
  return avancar(ctx, perfis, p, pendente, proxima, '');
}

// Retorna a resposta (string) ou null se não for registro/perfil/resposta.
async function tratarPerfil(texto, ctx) {
  const t = (texto || '').trim();
  if (!t.startsWith('!') && !t.startsWith('!')) return responderPendente(t, ctx);
  const partes = t.slice(1).split(/\s+/);
  const cmd = norm(partes[0]);
  const resto = partes.slice(1).join(' ');
  switch (cmd) {
    case 'registrar': case 'registro': return registrar(resto, ctx);
    case 'personagens': case 'personagem': case 'fichas': return personagens(ctx);
    case 'principal': return principal(resto, ctx);
    case 'apagar': return apagarPersonagem(resto, ctx);
    case 'atualizar': case 'atualizarperfil': return atualizar(resto, ctx);
    case 'kamas': return atalhoKamas(resto, ctx);
    case 'set': return atalhoSet(resto, ctx);
    case 'perfil': return perfil(ctx);
    case 'png': case 'foto': return png(ctx);
    case 'ping': return pingPerfil(resto, ctx);
    default: return null;
  }
}

module.exports = { tratarPerfil, _internos: { pendentes, classeValida, CLASSES, normalizar, MAX_FICHAS, parseKamas, fmtNum } };
