'use strict';
// Login sem QR: código de pareamento (pairing code) do Baileys.
// Pra quem só tem um celular: o Termux mostra um código de 8 caracteres
// e a pessoa digita no próprio WhatsApp, sem precisar escanear nada.

// Normaliza o número digitado para só dígitos com DDI.
// Aceita "+55 (69) 99999-9999", "5569999999999" e, se vier sem DDI
// (10 ou 11 dígitos, padrão Brasil), acrescenta o 55.
// Retorna null se não parecer um número válido.
function normalizarNumero(entrada) {
  if (entrada == null) return null;
  const bruto = String(entrada).trim();
  if (!bruto) return null;
  if (/[a-zA-Z]/.test(bruto)) return null; // letra no meio = não é número
  let digitos = bruto.replace(/\D/g, '');
  if (digitos.startsWith('00')) digitos = digitos.slice(2); // 0055... -> 55...
  if (digitos.startsWith('0')) digitos = digitos.slice(1); // 069... -> 69...
  if (digitos.length === 10 || digitos.length === 11) digitos = '55' + digitos;
  if (digitos.length < 12 || digitos.length > 15) return null;
  return digitos;
}

// Decide o método a partir do que a pessoa digitou no terminal:
// - vazio (só Enter)  -> { tipo: 'qr' }
// - número válido     -> { tipo: 'codigo', numero }
// - qualquer outra    -> { tipo: 'invalido' }
function escolherMetodo(entrada) {
  if (entrada == null || String(entrada).trim() === '') return { tipo: 'qr' };
  const numero = normalizarNumero(entrada);
  if (!numero) return { tipo: 'invalido' };
  return { tipo: 'codigo', numero };
}

// "ABCD1234" -> "ABCD-1234" (do jeito que o WhatsApp mostra)
function formatarCodigo(codigo) {
  const limpo = String(codigo || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return limpo.length === 8 ? limpo.slice(0, 4) + '-' + limpo.slice(4) : limpo;
}

function textoCodigo(codigo) {
  return [
    '',
    '╔══════════════════════════════════════╗',
    '   🔑 CÓDIGO DE PAREAMENTO DO FÊNIX BOT',
    '',
    '        ' + formatarCodigo(codigo),
    '',
    '╚══════════════════════════════════════╝',
    'No WhatsApp do número do bot, faz assim:',
    '1. Configurações → Aparelhos conectados',
    '2. Conectar aparelho',
    '3. Toca em "Conectar com número de telefone"',
    '4. Digita o código acima',
    '',
    '⏰ O código expira rápido! Se expirar ou der erro,',
    '   fecha o bot (Ctrl + C), roda npm start de novo',
    '   e usa o código novo que aparecer.',
    '',
  ].join('\n');
}

// Pede o código ao Baileys e mostra no terminal. Não lança erro:
// se falhar, avisa em português e retorna null (sem crash).
async function pedirCodigoPareamento(sock, numero, log) {
  const imprimir = log || console.log;
  try {
    const codigo = await sock.requestPairingCode(numero);
    imprimir(textoCodigo(codigo));
    return codigo;
  } catch (e) {
    imprimir('\n⚠️ Não consegui gerar o código de pareamento agora.');
    imprimir('Confere se o número tá certo (DDI + DDD + número, ex.: 5569999999999),');
    imprimir('fecha com Ctrl + C e roda npm start de novo pra tentar outra vez.');
    imprimir('Se preferir QR, aperta só Enter quando ele pedir o número.\n');
    return null;
  }
}

module.exports = { normalizarNumero, escolherMetodo, formatarCodigo, textoCodigo, pedirCodigoPareamento };
