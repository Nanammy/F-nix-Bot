'use strict';
// Canal de dicas, bugs, sugestões e comentários do Fênix Bot 📝
// Os relatos ficam em data/relatos.json, arquivo de runtime criado na
// primeira utilização e preservado nas atualizações pelo tarball.
const fs = require('fs');
const path = require('path');
const cargos = require('./cargos');

const RELATOS_PATH = process.env.FENIX_RELATOS || path.join(__dirname, '..', 'data', 'relatos.json');
const TIPOS = {
  dica: { rotulo: 'Dica', emoji: '💡' },
  bug: { rotulo: 'Bug', emoji: '🐛' },
  sugestao: { rotulo: 'Sugestão', emoji: '✨' },
  comentario: { rotulo: 'Comentário', emoji: '💬' },
};
const LIMITE_TEXTO = 1000;

function estadoVazio() {
  return { proximoNumero: 1, relatos: [] };
}

function lerEstado() {
  try {
    const estado = JSON.parse(fs.readFileSync(RELATOS_PATH, 'utf8'));
    if (!estado || !Array.isArray(estado.relatos)) return estadoVazio();
    const maior = estado.relatos.reduce((m, r) => Math.max(m, Number(r.numero) || 0), 0);
    estado.proximoNumero = Math.max(Number(estado.proximoNumero) || 1, maior + 1);
    return estado;
  } catch (e) {
    return estadoVazio();
  }
}

function salvarEstado(estado) {
  fs.mkdirSync(path.dirname(RELATOS_PATH), { recursive: true });
  const temporario = RELATOS_PATH + '.tmp-' + process.pid;
  fs.writeFileSync(temporario, JSON.stringify(estado, null, 1));
  fs.renameSync(temporario, RELATOS_PATH);
}

function autorDe(ctx) {
  const nome = String((ctx && ctx.userName) || '').trim();
  const id = String((ctx && (ctx.userId || ctx.userIdAlt)) || '').trim();
  return { nome: nome || null, id: id || null };
}

function origemDe(ctx) {
  const chatId = String((ctx && ctx.chatId) || '').trim();
  return {
    chatId: chatId || null,
    tipo: chatId.endsWith('@g.us') ? 'grupo' : (chatId ? 'privado' : 'desconhecida'),
  };
}

function criarRelato(tipo, texto, ctx, agora) {
  if (!TIPOS[tipo]) throw new Error('Tipo de relato inválido: ' + tipo);
  const limpo = String(texto || '').trim();
  if (!limpo) return null;
  if (limpo.length > LIMITE_TEXTO) return { erro: 'texto-longo', limite: LIMITE_TEXTO };

  const estado = lerEstado();
  const relato = {
    numero: estado.proximoNumero,
    tipo,
    texto: limpo,
    autor: autorDe(ctx),
    origem: origemDe(ctx),
    criadoEm: (agora || new Date()).toISOString(),
    status: 'aberto',
    resolvidoEm: null,
    resolvidoPor: null,
  };
  estado.proximoNumero += 1;
  estado.relatos.push(relato);
  salvarEstado(estado);
  return relato;
}

function listarRelatos(filtro) {
  const relatos = lerEstado().relatos.slice().sort((a, b) => a.numero - b.numero);
  if (filtro === 'todos') return relatos;
  if (filtro === 'resolvidos') return relatos.filter((r) => r.status === 'resolvido');
  return relatos.filter((r) => r.status !== 'resolvido');
}

function obterRelato(numero) {
  const n = Number(numero);
  if (!Number.isInteger(n) || n < 1) return null;
  return lerEstado().relatos.find((r) => r.numero === n) || null;
}

function resolverRelato(numero, ctx, agora) {
  const n = Number(numero);
  if (!Number.isInteger(n) || n < 1) return null;
  const estado = lerEstado();
  const relato = estado.relatos.find((r) => r.numero === n);
  if (!relato) return null;
  if (relato.status === 'resolvido') return { relato, jaResolvido: true };
  relato.status = 'resolvido';
  relato.resolvidoEm = (agora || new Date()).toISOString();
  relato.resolvidoPor = autorDe(ctx);
  salvarEstado(estado);
  return { relato, jaResolvido: false };
}

function podeGerenciar(ctx) {
  return cargos.ehLiderSupremo(ctx) || cargos.ehLider(ctx);
}

function formatarData(iso) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Boa_Vista',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(data);
}

function nomeAutor(autor) {
  if (!autor) return 'autor desconhecido';
  if (autor.nome) return autor.nome;
  const numero = cargos.digitos(String(autor.id || '').split('@')[0]);
  return numero ? '@' + numero : 'autor desconhecido';
}

function resumoTexto(texto, limite) {
  const limpo = String(texto || '').replace(/\s+/g, ' ').trim();
  return limpo.length > limite ? limpo.slice(0, limite - 1) + '…' : limpo;
}

function formatarLista(relatos, filtro) {
  const titulo = filtro === 'todos'
    ? '📝 *Relatos — todos*'
    : filtro === 'resolvidos'
      ? '✅ *Relatos resolvidos*'
      : '📝 *Relatos abertos*';
  if (!relatos.length) {
    return titulo + '\nNenhum relato por aqui. 🎉';
  }
  const exibidos = relatos.slice(0, 30);
  let texto = titulo + ' (' + relatos.length + ')\n';
  for (const r of exibidos) {
    const tipo = TIPOS[r.tipo] || { rotulo: r.tipo, emoji: '📝' };
    const status = r.status === 'resolvido' ? '✅' : '🟡';
    texto += '\n' + status + ' *#' + r.numero + '* ' + tipo.emoji + ' ' + tipo.rotulo +
      ' — ' + resumoTexto(r.texto, 90) +
      '\n   _' + nomeAutor(r.autor) + ' · ' + formatarData(r.criadoEm) + '_';
  }
  if (relatos.length > exibidos.length) {
    texto += '\n\n_Mostrando os 30 primeiros de ' + relatos.length + '._';
  }
  texto += '\n\nDetalhe: *!relato <número>*\nResolver: *!resolver relato <número>*';
  if (filtro !== 'todos') texto += '\nTodos: *!relatos todos*';
  return texto;
}

function formatarDetalhe(r) {
  const tipo = TIPOS[r.tipo] || { rotulo: r.tipo, emoji: '📝' };
  let texto = '📝 *Relato #' + r.numero + '* — ' + tipo.emoji + ' ' + tipo.rotulo +
    '\nStatus: *' + (r.status === 'resolvido' ? 'resolvido ✅' : 'aberto 🟡') + '*' +
    '\nAutor: ' + nomeAutor(r.autor) +
    '\nData: ' + formatarData(r.criadoEm) +
    '\nOrigem: ' + ((r.origem && r.origem.tipo) || 'desconhecida') +
    '\n\n' + r.texto;
  if (r.status === 'resolvido') {
    texto += '\n\n✅ Resolvido em ' + formatarData(r.resolvidoEm) +
      ' por ' + nomeAutor(r.resolvidoPor) + '.';
  } else {
    texto += '\n\nResolver: *!resolver relato ' + r.numero + '*';
  }
  return texto;
}

module.exports = {
  TIPOS,
  LIMITE_TEXTO,
  RELATOS_PATH,
  criarRelato,
  listarRelatos,
  obterRelato,
  resolverRelato,
  podeGerenciar,
  formatarLista,
  formatarDetalhe,
};
