'use strict';
// Almanax do Dofus Touch: busca na página do Guidactik (atualiza à meia-noite de Paris),
// cache diário em data/almanax-cache.json, entrada manual em data/almanax.json vence.
// Virada do dia: meia-noite em Paris = 19h em America/Boa_Vista no inverno (20h no verão europeu).
const fs = require('fs');
const path = require('path');

const URL_FONTE = 'https://guidactik.com/guides/calendrier-almanax-dofus-touch-offrandes-quetes-kamas-dolmanax-tout-savoir/';
const CACHE = path.join(__dirname, '..', 'data', 'almanax-cache.json');
const MANUAL = path.join(__dirname, '..', 'data', 'almanax.json');

const MESES_FR = { janvier: 1, 'février': 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, 'août': 8, aout: 8, septembre: 9, octobre: 10, novembre: 11, 'décembre': 12, decembre: 12 };

// Traduções frequentes FR -> PT (oferenda/bônus). O que não estiver aqui fica como veio.
const TRADUCAO = [
  [/Seigle/g, 'Centeio'], [/Riz/g, 'Arroz'], [/Graine sombre/g, 'Semente sombria'],
  [/Jungle Obscure/g, 'Selva Obscura'], [/Boulanger/g, 'Padeiro'], [/Boucher/g, 'Açougueiro'],
  [/Poissonnier/g, 'Peixeiro'], [/Bricoleur/g, 'Fabricante de Chaves'],
  [/Métier\s*:/g, 'Profissão:'], [/Récolte abondante/g, 'Colheita aumentada'],
  [/Augmentation du butin récupéré de (\d+)% dans la/g, 'Drop +$1% em'],
  [/Augmentation du butin récupéré de (\d+)%/g, 'Drop +$1%'],
  [/Bonus XP de (\d+)% pour tous les/g, 'XP de profissão +$1% para'],
  [/pour le/g, 'de'], [/et le/g, 'e'], [/ et /g, ' e '],
];
function traduzir(s) { let r = s; for (const [re, sub] of TRADUCAO) r = r.replace(re, sub); return r.trim(); }

// Data "de hoje" no relógio de Paris (é ela que manda no Almanax).
function dataParis(deslocamentoDias = 0) {
  const agora = new Date(Date.now() + deslocamentoDias * 86400000);
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
  return partes; // YYYY-MM-DD
}

function lerJSON(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }

function extrair(html) {
  const texto = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
  const resultado = {}; // "DD-MM" -> {oferenda, bonus}
  const re = /(\d{1,2})\s+(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)\s+(\d+x\s+[^:]{2,60}?)\s+(DROP\s*:|EXP\s*:|Métier\s*:|Challenge\s*:|Indispensable\s*:|Économie[^:]*:)(.*?)(?=\d{1,2}\s+(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+\d+x|Les prochains|Tout l'Almanax|$)/gi;
  let m;
  while ((m = re.exec(texto)) !== null) {
    const dia = String(parseInt(m[1], 10)).padStart(2, '0');
    const mes = String(MESES_FR[m[2].toLowerCase()] || 0).padStart(2, '0');
    const chave = `${dia}-${mes}`;
    if (!resultado[chave]) {
      resultado[chave] = {
        oferenda: traduzir(m[3]),
        bonus: traduzir(`${m[4]} ${m[5]}`.replace(/\s+/g, ' ')
          .replace(/\s*Prévisions des Almanax à venir.*$/i, '')
          .replace(/^DROP\s*:\s*/i, '')).slice(0, 220),
      };
    }
  }
  return resultado;
}

async function buscar() {
  const res = await fetch(URL_FONTE, { headers: { 'User-Agent': 'Mozilla/5.0 (FenixBot)' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const dias = extrair(await res.text());
  if (!Object.keys(dias).length) throw new Error('nada extraído da página');
  fs.writeFileSync(CACHE, JSON.stringify({ buscadoEm: new Date().toISOString(), dias }, null, 2));
  return dias;
}

// Retorna {data, oferenda, bonus, fonte} ou null.
async function almanax(deslocamentoDias = 0) {
  const data = dataParis(deslocamentoDias);
  const manual = lerJSON(MANUAL);
  if (manual && manual.manual && manual.manual[data]) {
    return { data, ...manual.manual[data], fonte: 'manual' };
  }
  const chave = `${data.slice(8, 10)}-${data.slice(5, 7)}`;
  const cache = lerJSON(CACHE);
  const cacheValido = cache && cache.dias && cache.dias[chave] &&
    (Date.now() - new Date(cache.buscadoEm).getTime()) < 12 * 3600000;
  if (cacheValido) return { data, ...cache.dias[chave], fonte: 'cache' };
  try {
    const dias = await buscar();
    if (dias[chave]) return { data, ...dias[chave], fonte: 'guidactik' };
  } catch (e) { /* cai pro cache velho / null */ }
  if (cache && cache.dias && cache.dias[chave]) return { data, ...cache.dias[chave], fonte: 'cache-antigo' };
  return null;
}

module.exports = { almanax, dataParis, extrair, URL_FONTE };
