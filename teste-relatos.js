'use strict';
// Simulação do canal de relatos sem conectar no WhatsApp:
//   node teste-relatos.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fenix-relatos-'));
const relatosPath = path.join(dir, 'relatos.json');
const configPath = path.join(dir, 'config.json');
const lideresPath = path.join(dir, 'lideres.json');

fs.writeFileSync(configPath, JSON.stringify({
  liderSupremo: '5511999990001',
  dono: '5511999990001',
  liderSupremoLid: '123456789012345',
}));
fs.writeFileSync(lideresPath, JSON.stringify(['5511999990002']));

process.env.FENIX_RELATOS = relatosPath;
process.env.FENIX_CONFIG = configPath;
process.env.FENIX_LIDERES = lideresPath;

const { responder, MENU } = require('./src/comandos');

const comum = {
  userId: '5511999990003@s.whatsapp.net',
  userName: 'Jogadora Teste',
  chatId: '120363000000000000@g.us',
};
const lider = {
  userId: '5511999990002@s.whatsapp.net',
  userName: 'Líder Teste',
  chatId: comum.chatId,
};
const monicaPorLid = {
  userId: '123456789012345@lid',
  userName: 'Mônica Teste',
  chatId: comum.chatId,
};

(async () => {
  assert.match(await responder('!dica usar o mapa antes da missão', comum), /Dica #1/);
  assert.match(await responder('!bug o botão de voltar travou', comum), /Bug #2/);
  assert.match(await responder('!sugestão colocar busca por coordenada', comum), /Sugestão #3/);
  assert.match(await responder('!comentário o Guia ficou muito bom', comum), /Comentário #4/);
  assert.match(await responder('!bug', comum), /Uso: \*!bug <texto>\*/);

  const negado = await responder('!relatos', comum);
  assert.match(negado, /Só a \*Mônica\*/);
  assert.doesNotMatch(negado, /botão de voltar/);
  assert.match(await responder('!relato 2', comum), /Só a \*Mônica\*/);
  assert.match(await responder('!resolver relato 2', comum), /Só a \*Mônica\*/);

  const lista = await responder('!relatos', lider);
  assert.match(lista, /Relatos abertos\* \(4\)/);
  assert.match(lista, /#1.*Dica/);
  assert.match(lista, /#2.*Bug/);
  assert.match(lista, /#3.*Sugestão/);
  assert.match(lista, /#4.*Comentário/);

  const detalhe = await responder('!relato 2', lider);
  assert.match(detalhe, /o botão de voltar travou/);
  assert.match(detalhe, /Jogadora Teste/);
  assert.match(detalhe, /Origem: grupo/);

  assert.match(await responder('!resolver relato 2', lider), /Bug #2.*resolvida/);
  assert.match(await responder('!resolver relato 2', lider), /já estava resolvido/);
  assert.doesNotMatch(await responder('!relatos', lider), /#2.*Bug/);
  assert.match(await responder('!relatos todos', monicaPorLid), /#2.*Bug/);
  assert.match(await responder('!relatos resolvidos', lider), /Relatos resolvidos\* \(1\)/);

  const salvo = JSON.parse(fs.readFileSync(relatosPath, 'utf8'));
  assert.strictEqual(salvo.proximoNumero, 5);
  assert.strictEqual(salvo.relatos.length, 4);
  assert.deepStrictEqual(salvo.relatos.map((r) => r.tipo), ['dica', 'bug', 'sugestao', 'comentario']);
  assert.strictEqual(salvo.relatos[1].status, 'resolvido');
  assert.strictEqual(salvo.relatos[1].autor.nome, 'Jogadora Teste');
  assert.strictEqual(salvo.relatos[1].origem.tipo, 'grupo');
  assert.ok(salvo.relatos[1].criadoEm);
  assert.ok(salvo.relatos[1].resolvidoEm);

  assert.match(MENU, /!menurelatos/);
  assert.match(MENU, /https:\/\/muse\.ai\/s\/guia-fenix-publico-leve-xob7uxy3gxfqxss\/g0vCFesk5OK97S3ceSFIVGPRALDKNMhFFQl7Ha9LQQw/);
  assert.match(await responder('!menurelatos', comum), /!sugestao/);
  assert.match(await responder('!ajuda', comum), /!resolver relato/);

  fs.rmSync(dir, { recursive: true, force: true });
  console.log('✅ Relatos: criação, permissão, lista, detalhe, resolução e persistência OK.');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
