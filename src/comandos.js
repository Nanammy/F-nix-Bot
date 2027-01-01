'use strict';
const profissoes = require('../data/profissoes.json');
const calaboucos = require('../data/calaboucos.json');
const missoes = require('../data/missoes.json');
const rotas = require('../data/rotas.json');
const monstros = require('../data/monstros.json');
const sets = require('../data/sets.json');
const classes = require('../data/classes.json');
const montarias = require('../data/montarias.json');
const mecanicas = require('../data/mecanicas.json');
const cargos = require('./cargos');
const mascotes = require('../data/mascotes.json');
const mascoteMec = require('../data/mascote-mec.json');
const dofusLista = require('../data/dofus.json');
const conquistasLista = require('../data/conquistas.json');
const { almanax } = require('./almanax');
const { definirAviso, avisoLigado } = require('./aviso-almanax');
const { tratarMidia } = require('./midia');
const { tratarJogos } = require('./jogos');
const { tratarDesafios } = require('./desafios');
const { tratarAlmaHero } = require('./almahero');
const { tratarPerfil } = require('./perfil');
const { tratarConversa } = require('./conversa');
const relatos = require('./relatos');

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

function buscar(dicionario, termo) {
  const t = norm(termo);
  if (!t) return null;
  for (const item of Object.values(dicionario)) {
    if (norm(item.nome) === t || (item.aliases || []).some((a) => norm(a) === t)) return item;
  }
  for (const item of Object.values(dicionario)) {
    if (norm(item.nome).includes(t) || (item.aliases || []).some((a) => norm(a).includes(t) || t.includes(norm(a)))) return item;
  }
  return null;
}
const lista = (d) => Object.values(d).map((i) => i.nome).join(', ');

const MENU = `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
   🦉 *FÊNIX BOT*
_Dofus Touch_

🔥 *Guia Fênix chegou!* 🔥
Tudo do Dofus Touch num lugar só, em português e verificado: 382 missões, 92 calabouços, profissões, monstros, sets, classes e mecânicas, com busca rápida.
A diferença pro bot: aqui tu navega, filtra por nível, favorita e marca o que já fez, sem esperar resposta no grupo. O Almanax do dia já aparece na tela inicial.
👇👇👇
*https://muse.ai/s/guia-fenix-publico-leve-xob7uxy3gxfqxss/g0vCFesk5OK97S3ceSFIVGPRALDKNMhFFQl7Ha9LQQw*
👆👆👆

🌷 *TODO DIA*
*!menudia*

🌻 *PERFIL*
*!menuperfil*

🌺 *MISSÕES E ROTAS*
*!menumissoes*

🌹 *CALABOUÇOS*
*!menucalaboucos*

🌼 *PROFISSÕES*
*!menuprofissoes*

💐 *DESAFIOS DIÁRIOS*
*!menudesafios*

🌸 *ALMAHERO*
*!menualmahero*

🌷 *CONVERSA*
*!menuconversa*

📝 *DICAS E BUGS*
*!menurelatos*

🌼 *MECÂNICAS DOFUS*
*!menumecanicas*

🌻 *MÍDIA*
*!menumidia*

🌺 *LÍDER*
*!menulider*

🌹 *JOGOS*
*!menujogos*

🌼 *!ajuda*
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`;

const SUBMENUS = {
  menudia: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *TODO DIA*
*!almanax*
_!almanax amanha_

*!avisoalmanax*
_!avisoalmanax on_

*!evento*
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menuperfil: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *PERFIL*
*!registrar*
_!registrar Hikary-Chan_osamodas_185_f_

*!personagens*
_!principal 1_

*!atualizar perfil*

*!kamas*
_!kamas 1 210393_

*!set*
_!set 1 Minotot_

*!perfil*

*!ping perfil*
_!ping perfil iop feminina_

*!png*
_!png (marcando uma imagem)_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menumissoes: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *MISSÕES E ROTAS*
*!missao*
_!missao serrando para bambeli_

*!rota*
_!rota 120_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menucalaboucos: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *CALABOUÇOS*
*!calabouco*
_!calabouco skeunk_

*!sucesso*
_!sucesso skeunk_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menuprofissoes: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *PROFISSÕES*
*!profissoes*

*!profissao*
_!profissao caçador_

*!upar*
_!upar caçador 50_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menudesafios: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *DESAFIOS DIÁRIOS*
*!desafio*
_!desafio 184_

*!entregar*

*!premios*

*!resgatar*
_!resgatar 1_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menualmahero: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *ALMAHERO*
*!ajudou*
_!ajudou @pessoa masmorra_

*!almahero*
_!almahero tabela_
_!almahero top_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menuconversa: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *CONVERSA*
*!conversa on*

*!conversa off*
_como consigo asas de scarafolhas fênix?._
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menurelatos: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
📝 *DICAS E BUGS*
*!dica*
_!dica tua dica pro Guia ou pro bot_

*!bug*
_!bug o que deu errado e onde_

*!sugestao*
_!sugestao tua ideia_

*!comentario*
_!comentario o que tu achou_

_A Mônica e os líderes recebem e organizam os relatos._
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menumecanicas: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *MECÂNICAS DOFUS*
*!bonusexp*
_!bonusexp_

*!prospeccao*
_!prospeccao_

*!resistencias*
_!resistencias_

*!trava-fuga*
_!trava-fuga_

*!pa-pm*
_!pa-pm_

*!critico*
_!critico_

*!iniciativa*
_!iniciativa_

*!sabedoria*
_!sabedoria_

*!desafios*
_!desafios_

*!invocacoes*
_!invocacoes_

*!xp-profissao*
_!xp-profissao_

*!mascotemec*
_!mascotemec_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menumidia: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *MÍDIA*
*!musica*
_!musica nome da música_

*!video*
_!video link do vídeo_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menulider: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *LÍDER*
*!aprovacoes*
_!aprovacoes_

*!relatos*
_!relatos todos_

*!relato*
_!relato 1_

*!resolver relato*
_!resolver relato 1_

*!lider*
_!lider @pessoa_

*!lideres*
_!lideres_

*!tirarlider*
_!tirarlider @pessoa_
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`,
  menujogos: `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🌷 *JOGOS*
*!ppt*
_!ppt pedra_

*!sorteio*
_!sorteio pizza, lanche, sushi_

*!forca*

*!quiz*

*!numero*

*!dado*
_!dado 50_

*!placar*

*!jogos on*

*!jogos off*
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`
};

const AJUDA = `ℹ️ *Como usar*
• !menu — todos os comandos
• !almanax / !almanax amanha
• !profissao cacador — como pegar + regras
• !upar cacador 50 — plano da faixa 50→60 (de 10 em 10)
• !missao — lista todas as missões por nível
• !calabouco skeunk — mecânica da masmorra
• !sucesso skeunk — sucessos dela
• !missao bambeli — passo a passo
• !rota 120 — o que fazer no nível 120
• !musica <nome> — escolhe o número e baixa o MP3
• !video <link> — baixa o vídeo do link
• !ppt pedra / !sorteio / !forca / !quiz / !numero / !dado / !placar — jogos
• !desafio 100 — desafio do dia pra tua faixa; entrega o print com legenda !entregar
• !premios / !resgatar 1 — troca kamenis 🪙 por prêmio no jogo
• !ajudou @amigo masmorra — registra quem te ajudou (líder aprova e credita AlmaHero 🤝)
• !almahero / !almahero tabela / !almahero top — saldo, valores e ranking de ajuda
• !aprovacoes — (só líder 👑) lista única de entregas, resgates e ajudas pendentes, com o comando de aprovar/recusar de cada um
• !dica <texto> / !bug <texto> / !sugestao <texto> / !comentario <texto> — manda um relato pra Mônica e pros líderes; o bot confirma com o número dele
• !relatos / !relato <número> / !resolver relato <número> — (só a Mônica 👑 e líderes) lista, abre e resolve relatos
• !registrar nome_classe_lvl — cria uma ficha de personagem (até 5 por pessoa; ex.: !registrar Hikary-Chan_osamodas_185)
• !personagens — lista tuas fichas; !principal <número> escolhe o principal ⭐; !apagar personagem <número> apaga uma (pede confirmação)
• !atualizar perfil — atualização do dia guiada, pergunta em sequência: subiu de nível? trocou de set? quantas kamas você tem? (opcional) fez o Almanax? (pular pula; no fim +10 kamenis 🪙 uma vez por dia e resumo). Atalhos: !atualizar perfil <número> <novo_nível>, !kamas <número> <quantidade> (50k, 1.5kk, 2.314.041), !set <número> <nome do set>
• !perfil (ou !perfil) — só consulta: fichas, kamenis 🪙, AlmaHero 🤝, desafio do dia e Almanax feito ou não
• !jogos on / !jogos off / !jogos status — (só ADM do grupo ou líder 👑) liga/desliga os jogos da conversa
• !conversa on / !conversa off / !conversa status — (só ADM do grupo ou líder 👑) liga/desliga o modo conversa; ligado, eu só respondo quando me chamam no fim da mensagem com fênix?. (com ou sem acento), ex.: "como consigo o item asas de scarafolhas vermelho fênix?." — sem meu nome no fim, fico quieto
Sem acento e maiúscula funciona igual. 😉`;

function fmtProfissao(p) {
  let r = `🛠️ *${p.nome}* (${p.tipo})`;
  if (p.comoPegar) r += `\n\n*Como pegar:*\n` + p.comoPegar.map((s, i) => `${i + 1}. ${s}`).join('\n');
  if (p.regras) r += `\n\n*Regras:*\n` + p.regras.map((s) => `• ${s}`).join('\n');
  if (p.resumo) r += `\n${p.resumo}`;
  if (p.faixas && p.faixas.length) r += `\n\nPra rota de up: *!upar ${norm(p.nome)} <teu nível>*`;
  if (p.nota) r += `\n\n_${p.nota}_`;
  return r;
}

function fmtUpar(p, nivel) {
  if (!p.faixas || !p.faixas.length) return `🛠️ *${p.nome}*: rota de up detalhada entra na Fase 2.\n${p.resumo || ''}`;
  const n = parseInt(nivel, 10);
  if (!n || n < 1) return `Uso: !upar ${norm(p.nome)} <teu nível> — ex.: !upar ${norm(p.nome)} 50`;
  if (n >= 100) return `🏆 *${p.nome} nível ${n}*: já tá no máximo, parabéns! 🎉`;
  const faixa = p.faixas.find((f) => n >= f.de && n < f.ate) || p.faixas[p.faixas.length - 1];
  let r = `🛠️ *Upar ${p.nome}: ${faixa.de} → ${faixa.ate}*\n`;
  if (n !== faixa.de) r += `_Tu tá no ${n}; este é o plano da faixa inteira ${faixa.de}→${faixa.ate}, então falta menos que o total._\n`;
  if (faixa.itens) r += `\n📦 Itens na faixa: *${faixa.itens}*`;
  if (faixa.xpPorItem) r += ` (${faixa.xpPorItem} XP cada)`;
  r += `\n📦 Fazer/coletar: ${faixa.oQue}`;
  if (faixa.animal) r += `\n🐾 Animal: ${faixa.animal}`;
  r += `\n📍 Onde: ${faixa.onde}`;
  if (faixa.dica) r += `\n💡 ${faixa.dica}`;
  r += `\n\nOutra faixa: !upar ${norm(p.nome)} <nível>`;
  return r;
}

function fmtCalabouco(c) {
  let r = `🏰 *${c.nome}* — nível ${c.nivel}\n📍 Entrada: ${c.entrada}`;
  if (c.salas) r += `\n🚪 Salas: ${c.salas}`;
  r += `\n\n*Mecânica:*\n` + c.mecanica.map((s) => `• ${s}`).join('\n');
  if (c.recompensa) r += `\n\n🎁 ${c.recompensa}`;
  if (c.missoes && c.missoes.length) {
    r += `\n\n🗺️ *Missões que pedem este calabouço* (pega antes da run se quiser):\n` +
      c.missoes.map((m) => `• *${m.missao}*${m.nivel ? ` (nv.~${m.nivel})` : ''}`).join('\n');
  }
  r += `\n\nSucessos: *!sucesso ${norm(c.nome.split(' ').pop())}*`;
  if (c.nota) r += `\n_${c.nota}_`;
  return r;
}

function fmtSucesso(c) {
  return `🏆 *Sucessos — ${c.nome}*\n` + c.sucessos.map((s) => `⭐ ${s}`).join('\n') +
    `\n\n💡 Mecânica completa: !calabouco ${norm(c.nome.split(' ').pop())}` +
    `\n_Nomes/condições exatos dos desafios: confere na aba de sucessos no jogo._`;
}

function fmtMissao(m) {
  let r = `🗺️ *Missão: ${m.nome}*`;
  if (m.nivel) r += ` (nível ~${m.nivel})`;
  r += `\n` + m.passos.map((s, i) => `${i + 1}. ${s}`).join('\n');
  if (m.nota) r += `\n_${m.nota}_`;
  return r;
}

function fmtMenuMissoes() {
  const ordenadas = Object.values(missoes).slice().sort((a, b) =>
    (a.nivel || 999) - (b.nivel || 999) || a.nome.localeCompare(b.nome, 'pt-BR'));
  let r = `╔══════════════════════╗\n   🗺️ *MISSÕES — FÊNIX BOT*\n╚══════════════════════╝\n` +
    `Por nível recomendado. Pra abrir uma: *!missao <nome>*\n`;
  let faixaAtual = null;
  for (const m of ordenadas) {
    const faixa = m.nivel ? Math.floor(m.nivel / 50) * 50 : null;
    if (faixa !== faixaAtual) {
      faixaAtual = faixa;
      r += `\n📍 *Nível ${faixa === null ? '?' : faixa + '–' + (faixa + 49)}*\n`;
    }
    const chamada = norm(m.nome).split(' ').slice(0,3).join(' ');
    r += `• nv.~${m.nivel || '?'} *${m.nome}* → !missao ${chamada}\n`;
  }
  r += `\n_Nível é recomendado/estimativa; confere no jogo. Missão nova entra na Fase 2 — pede pro Hikary!_`;
  return r;
}

function fmtMenuCalaboucos() {
  const ordenados = Object.values(calaboucos).slice().sort((a, b) =>
    (typeof a.nivel === 'number' ? a.nivel : 999) - (typeof b.nivel === 'number' ? b.nivel : 999) ||
    a.nome.localeCompare(b.nome, 'pt-BR'));
  let r = `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*\n🌷 *CALABOUÇOS* (${ordenados.length})\n` +
    `Toca no comando pra abrir. Sucessos: *!sucesso <nome>*\n`;
  let faixaAtual = null;
  for (const c of ordenados) {
    const faixa = typeof c.nivel === 'number' ? Math.floor(c.nivel / 50) * 50 : null;
    if (faixa !== faixaAtual) {
      faixaAtual = faixa;
      r += `\n📍 *Nível ${faixa === null ? '?' : faixa + '–' + (faixa + 49)}*\n`;
    }
    const chamada = norm(c.nome).replace(/^calabouco d[aeo]s? /, '').split(' ').slice(0, 3).join(' ');
    r += `• nv.${c.nivel} *${c.nome}* → !calabouco ${chamada}\n`;
  }
  r += `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`;
  return r;
}

function fmtMonstro(m) {
  let r = `👹 *${m.nome}* — nível ${m.nivel}\n📍 Onde: ${m.onde}`;
  if (m.resistencias) r += `\n🛡️ Resistências: ${m.resistencias}`;
  if (m.drops && m.drops.length) r += `\n🎁 Drops: ${m.drops.join(', ')}`;
  if (m.nota) r += `\n_${m.nota}_`;
  return r;
}

function fmtSets(nivel) {
  const n = parseInt(nivel, 10);
  if (!n) return 'Uso: !set <nível> — ex.: !set 150';
  const faixa = sets.faixas.find((f) => n >= f.de && n <= f.ate) || sets.faixas[sets.faixas.length - 1];
  let r = `🎽 *Sets nível ${n}* (${faixa.de}–${faixa.ate})\n`;
  for (const st of faixa.sets) {
    r += `\n• *${st.nome}* (nv.${st.nivel}) — ${st.foco}`;
    if (st.pecas) r += `\n  Peças: ${st.pecas}`;
    if (st.onde) r += `\n  Onde: ${st.onde}`;
  }
  r += `\n_Confere preço no HdV do teu servidor._`;
  return r;
}

function fmtClasse(c) {
  let r = `⚔️ *${c.nome}*\n${c.papel}`;
  for (const cam of c.caminhos || []) {
    r += `\n\n🔸 *${cam.elemento}* — ${cam.descricao}`;
    if (cam.feiticos && cam.feiticos.length) r += `\n` + cam.feiticos.map((f) => `• ${f}`).join('\n');
  }
  if (c.dica) r += `\n\n💡 ${c.dica}`;
  return r;
}

function fmtMontarias() {
  let r = `🐉 *Montarias do Touch*\n`;
  for (const m of montarias.montarias || []) {
    r += `\n• *${m.nome}* — ${m.bonus}`;
    if (m.como) r += `\n  ${m.como}`;
  }
  if (montarias.criacao && montarias.criacao.length) {
    r += `\n\n🏡 *Criação:*\n` + montarias.criacao.map((p, i) => `${i + 1}. ${p}`).join('\n');
  }
  if (montarias.dicas && montarias.dicas.length) {
    r += `\n\n💡 *Dicas:*\n` + montarias.dicas.map((d) => `• ${d}`).join('\n');
  }
  return r;
}

const BONUSEXP = `⭐ *Bônus de XP — como funciona*

Itens como o Dofus Cenowa dão *bônus de XP de potência 1*: somam *+25% do XP base* da luta no teu ganho.

O XP base é o valor "limpo" da luta, antes de qualquer bônus. O item pega esse valor, calcula 25% dele e adiciona por cima.

*Exemplo:* luta valendo *100.000 de XP base*
• Sem o Cenowa: 100.000
• Com o Cenowa: 100.000 + 25.000 = *125.000 de XP*

A cada 4 lutas com ele, tu ganha o equivalente a 5 sem ele.

*Detalhe:* o bônus é sobre o XP base, não sobre o total final. Ele não multiplica os outros bônus, só soma a parte dele.

De quebra, o Cenowa dá *+25 em Força, Sorte, Inteligência e Agilidade*.`;

const GUIA = `*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*
🔥 *FÊNIX BOT — guia de Dofus Touch*

*Intenções*
Reunir no WhatsApp tudo o que um jogador de Dofus Touch precisa consultar no dia a dia, sem sair do jogo nem procurar em site. A expectativa final é ser um guia completo de Dofus Touch: missões, calabouços, profissões, monstros, sets, classes e montarias, tudo verificado na versão Touch atual e em português, do nível 1 ao 200.

*📅 Todo dia*
• *!almanax* — oferenda e bônus de hoje (*!almanax amanha*)
• *!avisoalmanax on* — aviso automático no grupo às 9h, 13h e 19h
• *!evento* — eventos ativos

*👤 Perfil*
• *!registrar nome_classe_lvl_sexo* — registra personagem (até 5)
• *!perfil* — personagens, kamas, kamenis, AlmaHero e foto da classe
• *!ping perfil* — escolhe a foto de classe do perfil
• *!png* — foto tua no perfil
• *!atualizar perfil* — atualiza nível, set, kamas e Almanax (+kamenis)

*🗺️ Missões e rotas*
• *!missao* — lista por nível; *!missao <nome>* mostra os passos
• *!rota <nível>* — farm de XP e kamas da tua faixa

*🏰 Calabouços*
• *!menucalaboucos* — todos os 92 por nível
• *!calabouco <nome>* — entrada, mecânica e missões que pedem ele
• *!sucesso <nome>* — sucessos do calabouço

*🛠️ Profissões*
• *!profissoes* — as 23 profissões do Touch
• *!profissao <nome>* — como pegar e resumo
• *!upar <profissão> <nível>* — rota de up da faixa

*🏅 Desafios diários*
• *!desafio <nível>* — desafio solo-viável pagando kamenis
• *!entregar* — entrega com print pro líder aprovar
• *!premios* e *!resgatar* — troca kamenis por prêmios

*🤝 AlmaHero*
• *!ajudou @pessoa <tipo>* — registra ajuda a outro jogador
• *!almahero* — pontos, título e ranking

*👹 Guia do jogo*
• *!monstro <nome>* — onde fica, resistências e drops
• *!sets <nível>* — conjuntos da faixa de nível
• *!classe <nome>* — caminhos de elemento e feitiços
• *!montarias* — Dragoperus, bônus e criação

*💬 Conversa*
• *!conversa on* — a Fênix responde mensagens terminadas em "fênix?."

*📝 Dicas e bugs*
• *!dica <texto>* — manda uma dica
• *!bug <texto>* — relata um erro do Guia ou do bot
• *!sugestao <texto>* — manda uma ideia
• *!comentario <texto>* — deixa um comentário
• *!relatos* — a Mônica e os líderes veem e organizam tudo

*🎵 Mídia*
• *!musica <nome>* — baixa MP3
• *!video <link>* — baixa vídeo

*👑 Líder*
• *!aprovacoes* — tudo que espera aprovação

*🎮 Jogos*
• *!ppt* *!forca* *!quiz* *!numero* *!dado* *!sorteio* *!placar*
*🌺ᬽ     •ᯏꪶ⳹  🐦‍🔥  ⳼ꫂᯟ•     🌺ᬽ*`;

function fmtRota(nivel) {
  const n = parseInt(nivel, 10);
  if (!n) return 'Uso: !rota <nível> — ex.: !rota 120';
  const faixa = rotas.faixas.find((f) => n >= f.de && n <= f.ate) || rotas.faixas[rotas.faixas.length - 1];
  let r = `🗺️ *Rota nível ${n}* (${faixa.de}–${faixa.ate})`;
  if (faixa.xp) r += `\n\n⭐ *XP:* ${faixa.xp}`;
  if (faixa.kamas) r += `\n\n💰 *Kamas:* ${faixa.kamas}`;
  if (faixa.dicas && faixa.dicas.length) r += `\n\n💡 *Dicas:*\n` + faixa.dicas.map((d) => `• ${d}`).join('\n');
  if (rotas.nota) r += `\n_${rotas.nota}_`;
  return r;
}

const EVENTOS = `🎉 *Eventos ativos* (confere as datas no jogo)
• Ilha de Nowel: até 26/jan/2027, nível 50+, barco Hector Nowel [8,-6]
• Ilha da Ascensão (inverno): trio, níveis 100–200, até 26/jan/2027
• Contador de Beléfones: mascotes grátis na loja até 05/jan/2027
_Datas conferidas em dez/2026; evento novo entra na Fase 2._`;

async function fmtAlmanax(amanha) {
  const a = await almanax(amanha ? 1 : 0);
  const quando = amanha ? 'de amanhã' : 'de hoje';
  if (!a) {
    return `📅 *Almanax ${quando}*: não consegui buscar agora 😕\n` +
      `Confere no jogo (Bibliotemplo [-4,-24]) ou tenta de novo daqui a pouco.\n` +
      `_O dia do Almanax vira às 19h no horário de Rondônia._`;
  }
  const [ano, mes, dia] = a.data.split('-');
  return `📅 *Almanax ${quando}* (${dia}/${mes})\n` +
    `🎁 Oferenda: *${a.oferenda}*\n✨ Bônus: ${a.bonus}\n` +
    `📍 Entregar no Bibliotemplo [-4,-24]\n_Vira às 19h (horário de Rondônia)._`;
}

// Recebe o texto da mensagem; retorna a resposta ou null (ignora).
async function responder(texto, ctx) {
  const t = (texto || '').trim();
  if (!t.startsWith('!')) return null;
  const partes = t.slice(1).split(/\s+/);
  const cmd = norm(partes[0]);
  const resto = partes.slice(1).join(' ');
  switch (cmd) {
    case 'menu': return MENU;
    case 'menudia': return SUBMENUS.menudia;
    case 'menuperfil': return SUBMENUS.menuperfil;
    case 'menumissoes': return SUBMENUS.menumissoes;
    case 'menucalaboucos': case 'calaboucos': return fmtMenuCalaboucos();
    case 'menuprofissoes': return SUBMENUS.menuprofissoes;
    case 'menudesafios': return SUBMENUS.menudesafios;
    case 'menualmahero': return SUBMENUS.menualmahero;
    case 'menuconversa': return SUBMENUS.menuconversa;
    case 'menurelatos': return SUBMENUS.menurelatos;
    case 'dica': case 'bug': case 'sugestao': case 'comentario': {
      const tipo = relatos.TIPOS[cmd];
      if (!resto.trim()) {
        return 'Uso: *!' + cmd + ' <texto>* — ex.: !' + cmd + ' conta aqui o que aconteceu.';
      }
      const relato = relatos.criarRelato(cmd, resto, ctx);
      if (relato && relato.erro === 'texto-longo') {
        return '📝 Esse relato ficou grande demais. Resume em até *' + relato.limite + ' caracteres* e manda de novo.';
      }
      return '✅ Recebido! ' + tipo.emoji + ' *' + tipo.rotulo + ' #' + relato.numero +
        '* guardada pra Mônica e pros líderes. Obrigado! 🐦‍🔥';
    }
    case 'relatos': {
      if (!relatos.podeGerenciar(ctx)) return '🔒 Só a *Mônica* 👑 e os líderes podem ver os relatos.';
      const arg = norm(resto);
      const filtro = arg === 'todos' || arg === 'todas'
        ? 'todos'
        : arg === 'resolvidos' || arg === 'resolvidas'
          ? 'resolvidos'
          : 'abertos';
      return relatos.formatarLista(relatos.listarRelatos(filtro), filtro);
    }
    case 'relato': {
      if (!relatos.podeGerenciar(ctx)) return '🔒 Só a *Mônica* 👑 e os líderes podem ver os relatos.';
      const numero = parseInt(resto, 10);
      if (!numero) return 'Uso: *!relato <número>* — ex.: !relato 1';
      const relato = relatos.obterRelato(numero);
      return relato ? relatos.formatarDetalhe(relato) : '📝 Não achei o relato *#' + numero + '*. Lista: *!relatos todos*';
    }
    case 'resolver': {
      if (!relatos.podeGerenciar(ctx)) return '🔒 Só a *Mônica* 👑 e os líderes podem resolver relatos.';
      const numero = parseInt(norm(resto).replace(/^relato\s+/, ''), 10);
      if (!numero) return 'Uso: *!resolver relato <número>* — ex.: !resolver relato 1';
      const resultado = relatos.resolverRelato(numero, ctx);
      if (!resultado) return '📝 Não achei o relato *#' + numero + '*. Lista: *!relatos todos*';
      if (resultado.jaResolvido) return '✅ O relato *#' + numero + '* já estava resolvido.';
      const tipo = relatos.TIPOS[resultado.relato.tipo];
      return '✅ Pronto! ' + tipo.emoji + ' *' + tipo.rotulo + ' #' + numero + '* marcada como resolvida.';
    }
    case 'menumecanicas': case 'mecanicas': return SUBMENUS.menumecanicas;
    case 'bonusexp': case 'bonusxp': return BONUSEXP;
    case 'prospeccao': case 'trava-fuga': case 'resistencias': case 'pa-pm':
    case 'critico': case 'iniciativa': case 'sabedoria': case 'invocacoes':
    case 'desafios': case 'xp-profissao':
      return mecanicas[cmd] ? mecanicas[cmd].texto : null;
    case 'mascotemec': return mascoteMec.texto;
    case 'mascotes': {
      const nomes = Object.values(mascotes).map((m) => m.nome);
      return `🐾 *Mascotes do Dofus Touch* (${nomes.length})\n${nomes.join(', ')}\n\nDetalhe: !mascote <nome> · Mecânica: !mascotemec`;
    }
    case 'mascote': {
      const m = buscar(mascotes, resto);
      if (!m) return `Não achei esse mascote. Lista: !mascotes`;
      return `🐾 *${m.nome}*\n🍽️ Come: ${m.come}\n⭐ Atributos: ${m.atributos}\n🏁 Estágio final: ${m.final}`;
    }
    case 'dofus': {
      if (!resto) {
        const nomes = Object.values(dofusLista).map((d) => d.nome);
        return `🥚 *Dofus do Dofus Touch* (${nomes.length})\n${nomes.join(', ')}\n\nDetalhe: !dofus <nome>`;
      }
      const d = buscar(dofusLista, resto);
      if (!d) return 'Não achei esse Dofus. Lista: !dofus';
      return `🥚 *${d.nome}* (nv. ${d.nivel})\n⭐ Efeito: ${d.efeito}\n📍 Onde pega: ${d.onde}`;
    }
    case 'conquistas': {
      const faixas = {};
      for (const c of Object.values(conquistasLista)) (faixas[c.faixa] = faixas[c.faixa] || []).push(c);
      let txt = '🏆 *Conquistas fáceis (kamas/XP)*\n_Recompensa exata: confere no jogo._';
      for (const f of Object.keys(faixas)) {
        txt += `\n\n*Nível ${f}*`;
        for (const c of faixas[f]) txt += `\n• ${c.nome} — ${c.como}`;
      }
      return txt;
    }
    case 'menumidia': return SUBMENUS.menumidia;
    case 'menulider': return SUBMENUS.menulider;
    case 'lider': {
      if (!cargos.ehLiderSupremo(ctx)) return '🔒 Só a *Mônica* 👑 pode dar cargo de líder.';
      const alvo = (ctx.mencoes && ctx.mencoes[0]) || '';
      const numero = cargos.digitos(String(alvo).split('@')[0]);
      if (!numero) return 'Uso: *!lider @pessoa* — marca a pessoa na mensagem.';
      const lista = cargos.lideresNomeados();
      if (lista.some((n) => cargos.mesmoNumero(n, numero))) return '👑 Essa pessoa já é líder.';
      lista.push(numero);
      cargos.salvarLideres(lista);
      return `👑 Pronto! @${numero} agora é *líder* do Fênix Bot.`;
    }
    case 'tirarlider': {
      if (!cargos.ehLiderSupremo(ctx)) return '🔒 Só a *Mônica* 👑 pode tirar cargo de líder.';
      const alvo = (ctx.mencoes && ctx.mencoes[0]) || '';
      const numero = cargos.digitos(String(alvo).split('@')[0]);
      if (!numero) return 'Uso: *!tirarlider @pessoa* — marca a pessoa na mensagem.';
      const lista = cargos.lideresNomeados().filter((n) => !cargos.mesmoNumero(n, numero));
      cargos.salvarLideres(lista);
      return `👑 @${numero} não é mais líder.`;
    }
    case 'lideres': {
      const lista = cargos.lideresNomeados();
      if (!lista.length) return '👑 Nenhum líder nomeado ainda. A Mônica nomeia com *!lider @pessoa*.';
      return '👑 *Líderes do Fênix Bot*\n' + lista.map((n) => '• @' + n).join('\n');
    }
    case 'menujogos': return SUBMENUS.menujogos;
    case 'ajuda': case 'help': return AJUDA;
    case 'almanax': return fmtAlmanax(norm(resto).startsWith('amanha'));
    case 'monstro': case 'monstros': {
      if (!resto.trim()) return `👹 Tenho ${Object.keys(monstros).length} monstros. Uso: *!monstro <nome>* — ex.: !monstro skeunk`;
      const m = buscar(monstros, resto);
      return m ? fmtMonstro(m) : `Não achei esse monstro. Tenta outro nome, ex.: !monstro minotot`;
    }
    case 'sets': case 'conjunto': case 'conjuntos': return fmtSets(resto);
    case 'classe': case 'classes': {
      if (!resto.trim()) return `⚔️ *Classes do Touch:* ${Object.values(classes).map((c) => c.nome).join(', ')}\nDetalhe: *!classe <nome>*`;
      const c = buscar(classes, resto);
      return c ? fmtClasse(c) : `Não achei essa classe. As 16 do Touch: ${Object.values(classes).map((x) => x.nome).join(', ')}`;
    }
    case 'montaria': case 'montarias': case 'dragoperu': return fmtMontarias();
    case 'guia': case 'sobre': return GUIA;
    case 'evento': case 'eventos': return EVENTOS;
    case 'profissoes': return `🛠️ *Profissões*\n${lista(profissoes)}\n\nDetalhe: !profissao <nome>`;
    case 'profissao': {
      const p = buscar(profissoes, resto);
      return p ? fmtProfissao(p) : `Não achei essa profissão. Tenho: ${lista(profissoes)}`;
    }
    case 'upar': {
      const tokens = resto.split(/\s+/);
      const nivel = tokens[tokens.length - 1];
      const nome = tokens.slice(0, -1).join(' ') || resto;
      const p = buscar(profissoes, nome);
      return p ? fmtUpar(p, nivel) : `Uso: !upar <profissão> <nível> — ex.: !upar cacador 40\nTenho: ${lista(profissoes)}`;
    }
    case 'calabouco': case 'masmorra': case 'dg': {
      if (!resto.trim()) return fmtMenuCalaboucos();
      const c = buscar(calaboucos, resto);
      return c ? fmtCalabouco(c) : `Não achei esse calabouço. Lista completa: *!menucalaboucos*`;
    }
    case 'sucesso': case 'sucessos': {
      const c = buscar(calaboucos, resto);
      return c ? fmtSucesso(c) : `Uso: !sucesso <masmorra> — ex.: !sucesso skeunk\nTenho: ${lista(calaboucos)}`;
    }
    case 'missao': case 'quest': case 'missoes': {
      if (!resto.trim()) return fmtMenuMissoes();
      const m = buscar(missoes, resto);
      return m ? fmtMissao(m) : `Não achei essa missão ainda (Fase 2 amplia). Digita *!missao* pra ver todas as que tenho.`;
    }
    case 'rota': return fmtRota(resto);
    default: return `Não conheço *!${cmd}* ainda. Digita *!menu* pra ver os comandos.`;
  }
}

// Ponto de entrada do index.js: mídia (com estado) primeiro, resto é texto.
async function tratarMensagem(texto, ctx) {
  if (ctx && ctx.enviar && /^!menu\s*$/i.test((texto || '').trim())) {
    const fs = require('fs'); const path = require('path');
    const img = path.join(__dirname, '..', 'assets', 'menu-principal.jpg');
    if (fs.existsSync(img)) {
      await ctx.enviar({ image: fs.readFileSync(img), caption: MENU });
      return null;
    }
  }
  if (ctx && ctx.enviar && await tratarMidia(texto, ctx)) return null;
  if (ctx) { const des = await tratarDesafios(texto, ctx); if (des) return des; }
  if (ctx) { const alma = await tratarAlmaHero(texto, ctx); if (alma) return alma; }
  if (ctx) { const jogo = await tratarJogos(texto, ctx); if (jogo) return jogo; }
  if (ctx) { const perf = await tratarPerfil(texto, ctx); if (perf) return perf; }
  // Modo conversa por último: só pega !conversa e mensagem terminando com "fênix?."
  // que nenhum fluxo pendente (confirmação, perfil) consumiu.
  if (ctx && /^!avisoalmanax\b/i.test((texto || '').trim())) {
    const arg = norm((texto || '').trim().split(/\s+/)[1] || '');
    if (arg === 'on') { definirAviso(ctx.chatId, true); return '📅 Aviso do Almanax ligado aqui! Todo dia às 9h, 13h e 19h eu mando a oferenda e o bônus neste grupo.'; }
    if (arg === 'off') { definirAviso(ctx.chatId, false); return '📅 Aviso do Almanax desligado aqui.'; }
    return `📅 Aviso do Almanax aqui: *${avisoLigado(ctx.chatId) ? 'ligado' : 'desligado'}* (9h, 13h e 19h).\nUsa *!avisoalmanax on* ou *!avisoalmanax off*.`;
  }
  if (ctx) { const conv = await tratarConversa(texto, ctx); if (conv) return conv; }
  return responder(texto, ctx);
}

module.exports = { responder, tratarMensagem, MENU };
