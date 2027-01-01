# 🦉 Fênix Bot — ajuda de Dofus Touch no WhatsApp (Fase 1)

Bot de grupo com comandos de Almanax, profissões, calabouços, sucessos, missões e rota por nível. Roda no **Termux** do celular Android, com Node.js.

## ⚠️ Avisos importantes (lê antes)

1. **Usa um número separado só pro bot.** A biblioteca de conexão não é oficial do WhatsApp e existe risco de ban do número. Nunca usa teu número principal nem teu WhatsApp Business.
2. **Deixa o Termux acordado:** roda `termux-wake-lock` antes de iniciar o bot, senão o Android dorme e o bot cai. Também tira o Termux da economia de bateria nas configurações do celular.
3. A pasta `auth/` guarda a sessão do número do bot. Não compartilha ela com ninguém.

## Instalação no Termux

1. Instala o Termux oficial pelo F-Droid (não o da Play Store): https://f-droid.org/packages/com.termux/
2. Abre o Termux e roda, um por um:

```bash
pkg update && pkg upgrade
pkg install nodejs git python ffmpeg
termux-setup-storage
```

3. Baixa o bot (zip ou git) e entra na pasta:

```bash
cd ~/storage/downloads
unzip fenix-bot-fase1.zip
cd fenix-bot
```

(Se não tiver `unzip`: `pkg install unzip`.)

4. Instala o yt-dlp (pros comandos de música/vídeo) e as dependências:

```bash
pip install yt-dlp
npm install
termux-wake-lock
npm start
```

5. **Conectar sem QR (um celular só):** na primeira vez, o bot pergunta no terminal o número do WhatsApp dele. Digita com DDI + DDD, só dígitos (ex.: `5569999999999`) e aperta Enter. Vai aparecer um **código de pareamento** de 8 caracteres bem grande na tela. Aí, no próprio celular: WhatsApp do número do bot → Configurações → **Aparelhos conectados** → **Conectar aparelho** → **"Conectar com número de telefone"** → digita o código. Não precisa de outro aparelho pra escanear nada. Detalhes na seção "Ativação em um celular só" logo abaixo.
   - Se preferir o QR code tradicional (com outro celular), aperta só **Enter** quando ele pedir o número, que o QR aparece na tela.
6. Pronto: manda `/menu` num grupo com o bot e ele responde. Pra parar: `Ctrl + C`. Pra religar depois: `cd` na pasta e `npm start` (a sessão fica salva em `auth/`, não precisa conectar de novo).

> O `npm install` pode demorar alguns minutos na primeira vez. Se der erro de rede, roda de novo.

## Ativação em um celular só (código de pareamento, sem QR)

Pra quem só tem o celular onde roda o Termux e o WhatsApp — não dá pra escanear o próprio QR, então o login é por **código de pareamento**:

1. Roda `npm start` na pasta do bot.
2. Quando ele pedir, digita o **número do WhatsApp do bot** com DDI + DDD, só dígitos (ex.: `5569999999999`) e aperta Enter. Também aceita colar formatado, tipo `+55 (69) 99999-9999`. Se digitar errado, ele avisa e pede de novo, sem fechar.
3. Espera uns segundos: aparece um código de 8 caracteres bem grande no terminal, tipo `ABCD-1234`.
4. Sem fechar o Termux, abre o WhatsApp do número do bot → Configurações → **Aparelhos conectados** → **Conectar aparelho** → **"Conectar com número de telefone"** → digita o código.
5. O bot conecta e mostra `✅ Fênix Bot conectado!`. Testa com `/menu` num grupo.

**O código expira rápido** (é questão de minutos). Se expirar ou o WhatsApp recusar, fecha o bot com `Ctrl + C`, roda `npm start` de novo e usa o código novo. O número digitado não é salvo em arquivo nenhum — ele só é pedido na primeira conexão; depois a sessão fica guardada na pasta `auth/`.

Atalho pra quem não quer digitar toda vez que apagar a sessão: `NUMERO_BOT=5569999999999 npm start` ou `node index.js 5569999999999`. E o QR continua existindo: apertar só Enter no pedido do número mostra o QR pra escanear com outro aparelho.

## Comandos

| Comando | O que faz |
|---|---|
| `/menu` | menu com todos os comandos |
| `/almanax` / `/almanax amanha` | oferenda e bônus do dia (busca automática, vira às 19h de Rondônia) |
| `/evento` | eventos ativos e prazos |
| `/profissoes` | lista as profissões |
| `/profissao cacador` | como pegar + regras |
| `/upar cacador 50` | plano da faixa de 10 em 10 (50→60): itens, carne, animal, onde, dica |
| `/missao` | segundo menu: todas as missões por nível recomendado e ordem alfabética |
| `/calabouco skeunk` | entrada, salas e mecânica |
| `/sucesso skeunk` | sucessos da masmorra |
| `/missao bambeli` | passo a passo da missão |
| `/rota 120` | o que fazer no teu nível |
| `/musica <nome>` | busca no YouTube, mostra lista numerada; responde o número pra baixar o MP3 (ou `cancelar`) |
| `/video <link>` | baixa vídeo de YouTube/Instagram/TikTok (até 720p, máx. ~60MB) |
| `/registrar nome_classe_lvl` | cria uma ficha de personagem, até 5 por pessoa (ex.: `/registrar Hikary-Chan_osamodas_185`) |
| `/personagens` | lista tuas fichas; `/principal <número>` troca o principal ⭐; `/apagar personagem <número>` apaga uma (com confirmação) |
| `/atualizar perfil` | atualização do dia guiada: nível, set, kamas 💰 e Almanax, +10 kamenis 🪙 uma vez por dia; atalhos `/kamas <nº> <qtd>` e `/set <nº> <nome>` |
| `/perfil` ou `!perfil` | só consulta: fichas, kamenis 🪙, AlmaHero 🤝, desafio do dia e Almanax feito ou não |
| `/jogos on/off/status` | (só ADM do grupo ou líder 👑) liga/desliga os jogos da conversa |
| `/conversa on/off/status` | (só ADM do grupo ou líder 👑) liga/desliga o modo conversa: ligado, o bot só responde quando chamam ele no fim da mensagem com `fênix?.` (com ou sem acento) |
| `!dica <texto>` / `!bug <texto>` / `!sugestao <texto>` / `!comentario <texto>` | manda dica, bug, sugestão ou comentário pra Mônica e pros líderes; o bot confirma com o número do relato |
| `!relatos` / `!relatos todos` / `!relato <número>` / `!resolver relato <número>` | (só a Mônica 👑 e líderes) lista relatos abertos ou todos, abre um relato e marca como resolvido |
| `/ajuda` | como usar |

Sem acento e com maiúscula funciona igual (`!CALABOUCO SKEUNK`).

## Dicas, bugs, sugestões e comentários 📝

Qualquer pessoa pode mandar `!dica <texto>`, `!bug <texto>`, `!sugestao <texto>` ou `!comentario <texto>` (acentos também funcionam). O bot guarda tipo, texto, autor, data/hora e origem, e confirma com o número do relato. Os relatos ficam em `data/relatos.json`, arquivo de runtime preservado nas atualizações.

Só a **Mônica** 👑 e os líderes nomeados veem e gerenciam: `!relatos` lista os abertos, `!relatos todos` lista tudo, `!relatos resolvidos` lista os resolvidos, `!relato <número>` abre o detalhe e `!resolver relato <número>` marca como resolvido.

## Música e vídeo

`/musica <nome>` busca 5 opções e **só baixa depois da confirmação** (número em até 2 minutos; `cancelar` desiste). Limites: música até 10 min / 16MB em MP3; vídeo até 720p / ~60MB (se passar, tenta 360p). Baixa só conteúdo que tu tem direito de baixar. Instagram bloqueia download com frequência — se falhar, o bot avisa honestamente.

## Almanax automático

O bot busca oferenda/bônus na página do calendário Almanax do Dofus Touch do Guidactik (atualiza à meia-noite de Paris = 19h em Rondônia no inverno) e guarda cache diário em `data/almanax-cache.json`. Se a busca falhar, ele responde honestamente pedindo pra conferir no jogo. Se quiser corrigir um dia na mão, edita `data/almanax.json` (formato explicado no arquivo) — entrada manual vence a busca.

## Estrutura (pra expandir na Fase 2)

```
fenix-bot/
├── index.js            # conexão WhatsApp (Baileys): código de pareamento ou QR
├── teste.js            # testa os comandos sem conectar: npm run teste
├── src/
│   ├── comandos.js     # comandos e formatação das respostas
│   ├── almanax.js      # busca/cache do Almanax
│   ├── midia.js        # /musica / /video via yt-dlp
│   ├── jogos.js        # jogos, placar de kamenis e /jogos on/off (ADM)
│   ├── desafios.js     # desafios diários, prêmios e /aprovacoes (líder)
│   ├── almahero.js     # pontos de quem ajuda outros players
│   ├── perfil.js       # fichas (até 5), /perfil, /atualizar perfil e bônus diário
│   ├── conversa.js     # modo conversa 💬: responde quando chamam "fênix?." via Gemini gratuito
│   ├── relatos.js      # dicas, bugs, sugestões e comentários (runtime em data/relatos.json)
│   └── login.js        # login sem QR: código de pareamento (um celular só)
└── data/               # conteúdo em JSON, fácil de ampliar
    ├── profissoes.json
    ├── calaboucos.json
    ├── missoes.json
    ├── rotas.json
    └── almanax.json    # entrada manual opcional
```

Pra adicionar conteúdo novo, é só acrescentar um item no JSON da categoria (copia um existente e troca os textos). Não precisa mexer no código.

## Limitações honestas da Fase 1

- Conteúdo inicial: Caçador completo; outras profissões com resumo (rota detalhada na Fase 2). 8 calabouços, 4 missões.
- Nomes/condições exatos dos sucessos de desafio não estão cadastrados (só os genéricos) pra não inventar — confere na aba de sucessos no jogo.
- Itens marcados "confere no jogo" não foram verificados em fonte exclusiva do Touch atual.
- Sem preço de HdV (depende do servidor, sem fonte pública).
- O bot só responde enquanto o Termux estiver rodando no celular.

## Desafios diários 🏅 (valendo kamenis 🪙)

Os pontos do bot se chamam **kamenis** 🪙 — valem pros desafios, pros jogos, pro `/placar` e pra tabela de prêmios.

- `/desafio <teu nível de verdade>` — a pessoa digita o nível dela (ex.: `/desafio 70`, `/desafio 184`; vale de 1 a 200) e o bot monta o desafio do dia pra faixa dela (1–50, 51–100, 101–150, 151–200). A resposta mostra o nível informado e a faixa. **Um por pessoa por dia**, virada às 19h de Rondônia (igual ao Almanax). Repetir o comando mostra o desafio atual.
- **REGRA DE OURO dos desafios:** desafio é **somente masmorra/calabouço**, **nunca impossível de fazer sozinho** naquela faixa de nível e **nunca exigindo set do nível** — set atrasado/abaixo do nível tem que dar conta. Na prática, cada faixa recebe masmorra de nível recomendado bem abaixo do topo da faixa (ex.: faixa 51–100 recebe masmorra nv.50–70, não nv.100) e nada de chefe com mecânica que exige grupo. Quem editar `data/desafios.json` tem que respeitar essa regra.
- Entrega: a pessoa manda o **print com a legenda `/entregar`** na mesma mensagem. O bot registra como pendente — ele não "vê" o print, quem confere é o **líder** 👑.
- `/aprovacoes` — **(só líder 👑)** lista única de TUDO que espera aprovação: entregas de desafio, resgates de prêmio e ajudas AlmaHero, organizada por tipo, com quem, o quê, valor, tempo de espera e o comando exato de aprovar/recusar de cada item pra só copiar. `/entregas` é atalho pra mesma lista (também só líder).
- Líder 👑: `/aprovar <número>` credita os kamenis (fácil 20, médio 40, difícil 70) no mesmo placar dos jogos; `/recusar <número> <motivo>` recusa e a pessoa pode entregar outro print. Também aceita `/aprovar @número`.
- `/premios` — tabela de troca de kamenis por prêmios dentro do Dofus. `/resgatar <número>` desconta os kamenis na hora e cria o pedido; o líder 👑 aprova com `/aprovar resgate <número>` (e entrega no jogo) ou recusa com `/recusar resgate <número>`, e aí os kamenis são estornados.

**Cargo de líder 👑 (obrigatório pra aprovar):** o cargo se chama **líder** e é único — quem tem o cargo aprova/recusa entregas de desafio, resgates de prêmio e ajudas AlmaHero, e é o único que vê o `/aprovacoes`. São líderes todos os números nestes campos de `data/config.json` (só dígitos, com DDI+DDD, ex.: `5569999999999`):
- `"dono"` — número do dono do bot.
- `"liderDesafios"` — número do líder dos desafios. **Quando o Hikary passar o contato, cola o número aqui** e reinicia o bot.
- `"admins"` — outros números de líderes, se quiser.

Sem ninguém configurado, o bot recusa aprovar qualquer coisa e o `/aprovacoes` pede a configuração. Quem não é líder recebe recusa educada.

**Cargo de MÔNICA 👑:** o campo `"liderSupremo"` de `data/config.json` (já preenchido com o número do Hikary) tem **acesso a tudo**: tudo que o líder pode (`/aprovacoes`, aprovar/recusar) **e** tudo que ADM de grupo pode (`/jogos on/off`, `/conversa on/off`), em **qualquer grupo, mesmo sem ser ADM dele**. O `/perfil` dele mostra o cargo. O bot reconhece o número com ou sem o 9 depois do DDD (`556992655740` = `5569992655740`). Limitação: se o WhatsApp entregar só o LID (identificador interno, sem o número de telefone) e o Baileys não entregar o número alternativo, o bot não tem como reconhecer o cargo naquela mensagem — nesse caso, mandar de novo costuma resolver.

**Editar prêmios e desafios:** prêmios em `data/premios.json` (troca nome/preço em kamenis pelos que tu vai entregar de verdade); desafios em `data/desafios.json` (pool por faixa, respeitando a regra de ouro). Estado/histórico fica em `data/desafios-estado.json`, criado sozinho.

## AlmaHero 🤝 (pontos de quem ajuda)

**AlmaHero** é a reputação de quem ajuda outros players — moeda **separada dos kamenis** (não mistura no `/placar`; o ranking AlmaHero é próprio).

**Como ganha:** quem foi ajudado registra a ajuda, e o líder 👑 aprova:
- `/ajudou @pessoa <tipo/descrição>` — marca a pessoa com @ (ou cola o número dela) e diz o tipo, ex.: `/ajudou @amigo masmorra, me ajudou a fechar o Skeunk`. Cria um registro **pendente**.
- O líder 👑 (cargo único, mesmo `data/config.json` dos desafios) confere tudo na lista única `/aprovacoes` e aprova com `/aprovar ajuda <número>` — pode ajustar o valor: `/aprovar ajuda <número> <valor>`. Recusa com `/recusar ajuda <número> <motivo>`. A aprovação existe pra não dar farm combinando entre amigos.
- Anti-abuso: não pode registrar ajuda pra si mesmo e cada pessoa tem limite de registros pendentes (padrão 3, editável).

**Tabela de valores** (editável em `data/almahero.json`; `/almahero tabela` mostra no grupo):
| Tipo de ajuda | AlmaHero |
|---|---|
| Tirar dúvida / responder no grupo | 5 |
| Ensinar build / profissão / mecânica | 10 |
| Ajudar numa masmorra | 15 |
| Doar item / chave / recurso | 20 |
| Carregar / fechar masmorra difícil pra alguém | 30 |
| Ajuda geral (sem tipo indicado) | 10 |

**Títulos por faixa** (também editáveis no JSON): 0–49 Ajudante 🌱 · 50–149 Herói 🛡️ · 150–299 AlmaHero 🤝 · 300+ Lenda 👑.

**Comandos:** `/almahero` (teu saldo, título e posição) · `/almahero tabela` · `/almahero top` (ranking top 10 com medalhas). Saldo/histórico em `data/almahero-estado.json`, criado sozinho.

## Registro e perfil 👤 (até 5 personagens, bônus diário de kamenis 🪙)

Cada pessoa pode ter **até 5 fichas de personagens** (quem tem vários personagens no jogo registra todos).

- `/registrar nome_classe_lvl` — cria uma **ficha nova**. Exemplo: `/registrar Hikary-Chan_osamodas_185`. O nome pode ter hífen (e underline); a classe é validada contra a lista do Dofus (Osamodas, Iop, Cra, Eniripsa, Feca, Sacrier, Sadida, Ecaflip, Enutrof, Sram, Xelor, Pandawa, Roque, Zobal, Steamer, Eliotropo, Hipermago, Ouginak, Beléfone — aceita com/sem acento e apelidos tipo `osa`, `eni`, `panda`); nível de 1 a 200. A primeira ficha nasce **principal ⭐**. Já tem 5? O bot recusa, mostra as fichas e ensina a apagar/trocar.
- `/personagens` — lista tuas fichas numeradas, com o principal marcado ⭐.
- `/principal <número>` — escolhe qual ficha é o personagem principal.
- `/apagar personagem <número>` — apaga uma ficha, **com confirmação** (responder `sim` ou repetir o comando; `não` cancela).
- `/perfil` (ou `!perfil`) — **só consulta**, não pergunta nem credita nada: mostra todas as fichas (principal em destaque), **kamenis 🪙** e posição no `/placar`, **AlmaHero 🤝** com título e posição, status do desafio do dia e se o Almanax de hoje já foi feito. Se o bônus do dia ainda não foi pego, ele lembra de usar o `/atualizar perfil`.
- Cada ficha guarda também **kamas 💰** (quantidade no personagem; começa "não informado") e **set atual** (texto livre). No `/perfil` e no `/personagens`, os kamas aparecem na frente de cada personagem, com o total informado somado.
- `/atualizar perfil` (também `/atualizarperfil` ou `/atualizar`) — a **atualização do dia guiada**, perguntas curtas em sequência (resposta vale por alguns minutos e só pra quem foi perguntado; conversa normal não é consumida; `pular` pula a pergunta, `cancelar` encerra):
  1. **Subiu de nível?** Sim → qual ficha e novo nível (ex.: `1 186`; só o nível = principal ⭐).
  2. **Trocou de set?** Sim → qual ficha e nome do set (ex.: `1 Minotot`).
  3. **Quantas kamas você tem?** (opcional) Responde a ficha e o total atual (ex.: `1 210393` ou `1 210k`; aceita `210k` = 210 mil, `1.5kk`/`1,5kk` = 1,5 milhão, `2.314.041` com pontos). O valor informado **substitui** o total da ficha; `pular`/deixar em branco mantém o valor antigo.
  4. **Fez o Almanax de hoje?** Sim marca com sequência de dias (streak 🔥); não anota e lembra oferenda/bônus do dia (do cache, se tiver).
  - No fim ele mostra o **resumo do que mudou** e credita o bônus diário. Já confirmado o Almanax hoje, a pergunta 4 é pulada sozinha.
  - Atalhos diretos, sem fluxo: `/atualizar perfil <número> <novo_nível>` sobe o nível de uma ficha; `/atualizar perfil nome_classe_lvl` atualiza a principal ⭐; `/kamas <número> <quantidade>` define quantas kamas a ficha tem (total, substitui); `/set <número> <nome do set>` troca o set (`/set 1 nenhum` limpa).
- **Bônus diário +10 kamenis 🪙:** uma vez por dia **por pessoa** (não por ficha), ao terminar o `/atualizar perfil`, ou no primeiro `/registrar` do dia. O dia vira às 19h de Rondônia (igual ao Almanax). Não credita duas vezes no mesmo dia.
- Perfis ficam em `data/perfis.json` (criado sozinho, por conversa). Perfil antigo de uma ficha só migra sozinho pra lista de 1 ficha principal — ninguém perde nada.

## Modo conversa 💬 (o bot conversa e responde dúvidas)

Com o modo conversa **ligado**, o Fênix Bot conversa com a galera e responde dúvidas usando uma IA — mas **só responde quando chamam ele pelo nome no fim da mensagem: `fênix?.`**, pra não sair respondendo tudo que falam no grupo:

- `como consigo o item asas de scarafolhas vermelho fênix?.` → o bot responde 💬
- Aceita com ou sem acento e maiúscula/minúscula: `fenix?.`, `Fênix?.`, e também `fênix?` ou `fênix.`
- `como consigo esse item.` (sem o nome no fim) → silêncio 🤫
- Nome no meio da frase, sem estar no fim → silêncio também
- Comandos com `!` continuam funcionando normal e não entram no modo conversa.

**Ativar/desativar:** `/conversa on` / `/conversa off` / `/conversa status`. **Em grupo, só ADM do grupo ou o líder 👑 do bot** pode ligar/desligar (mesmo padrão do `/jogos`); jogador comum é barrado. Em conversa privada, a própria pessoa decide. O estado é por conversa, salvo em `data/config-grupos.json`, e o **padrão é desligado** — grupo novo não recebe papo sem ADM ligar.

**O cérebro: Gemini gratuito do Google (só colar a chave).** O bot já vem configurado pro plano **grátis** do Gemini em `data/config.json` (modelo `gemini-3.5-flash-lite`). Pra pegar a chave, sem cartão:

1. Entra em **aistudio.google.com** com tua conta Google
2. Clica em **Get API key** → **Create API key** (criar chave)
3. Copia a chave e cola em `data/config.json`, no campo `"ia"`, onde tá `"cola-tua-chave-do-gemini-aqui"`
4. Reinicia o bot (`Ctrl + C` e `npm start`)

```json
"ia": {
  "url": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  "chave": "cola-tua-chave-do-gemini-aqui",
  "modelo": "gemini-3.5-flash-lite"
}
```

- **Limite do plano grátis:** 15 respostas por minuto e **500 respostas por dia** nesse modelo — bem mais que os 20/dia do Flash comum, sobra pra grupo. O limite vira à **meia-noite do Pacífico** (04h de Rondônia no inverno dos EUA). Se estourar, o bot avisa amigavelmente que o limite do dia acabou e volta depois.
- **Aviso:** no plano grátis, o conteúdo das conversas pode ser usado pelo Google pra melhorar os produtos deles. Não manda nada sigiloso pelo modo conversa.
- **Não compartilha o `config.json` depois de colar a chave** — quem tiver ela usa no teu nome.
- Sem a chave colada, ligar o modo conversa funciona, mas ao responder o bot avisa que falta configurar. Se a API falhar (sem internet, chave errada), ele responde "tô sem cérebro agora, tenta de novo" em vez de travar.

**Comportamento:** respostas curtas e diretas em português, com memória curta da conversa (últimas ~10 mensagens, só enquanto o bot tá ligado) pra entender o contexto do papo. Ele foi instruído a **não inventar** mecânica/coordenada do Dofus Touch: se não tiver certeza, diz que não sabe e aponta pros comandos (`/menu`, `/missao`, `/calabouco`...). Anti-spam: cada pessoa tem cooldown de 5 segundos entre respostas, chamar só `fênix?.` sem pergunta é ignorado e a resposta tem tamanho máximo.

## Jogos 🎮
- `/ppt pedra` desafia o grupo (próximo que responder joga); `/ppt bot pedra` contra o bot
- `/sorteio a, b, c` / `/sorteio numero 1 100` / `/sorteio grupo`
- `/forca` + `/forca <letra>` (grupo todo chuta; `/forca cancelar`)
- `/quiz` + `/quiz <número>` — Dofus/anime valendo kamenis 🪙
- `/numero` + `/numero <chute>` — adivinhe de 1 a 100
- `/dado` / `/dado <aposta>` — dado valendo kamenis 🪙 do placar
- `/placar` — ranking da conversa (salvo em `data/placar.json`)

**Ativação dos jogos por ADM:** `/jogos on` / `/jogos off` / `/jogos status` liga e desliga os jogos (ppt, sorteio, forca, quiz, número e dado) naquela conversa. **Em grupo, só ADM do grupo** (o bot confere no `groupMetadata` do WhatsApp) **ou o líder 👑 do bot** pode mudar; jogador comum é barrado. Com jogos desligados, comando de jogo responde curto avisando. O `/placar` continua visível. Em conversa privada, a própria pessoa decide. Estado por conversa em `data/config-grupos.json` (criado sozinho; padrão é ligado).
