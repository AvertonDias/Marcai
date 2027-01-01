# Segurança do Marcai — como publicar sem quebrar

## O que mudou

- **Regras do Firestore fechadas por salão** (`firestore.rules`): dono
  (UID do salão) e profissional vinculado acessam o salão; visitante
  sem login lê **só** `salons/{id}/public_data/profile` e cria pedido
  `pending` validado em `appointments`. Financeiro, clientes, produtos
  com custo, estoque e notificações não saem do salão.
- **Documento público enxuto**: o app do dono republica
  `public_data/profile` sem custo, comissão, e-mail/telefone de
  profissional, telefone de cliente ou token de WhatsApp. Horários
  ocupados vão sem nome/telefone (`busySlots`).
- **Pedido público nasce aguardando confirmação** (`pending`), sem
  WhatsApp de confirmado. O aviso ao cliente sai quando o dono
  confirma na agenda (botão Confirmar).
- **Convite de profissional com link expirável**: cadastrar o
  profissional (com e-mail) **não** libera acesso. Na tela Equipe, o
  dono toca **Convidar** e gera um link com token aleatório forte,
  válido por **7 dias**, de **uso único** e vinculado a
  salão+profissional+e-mail. No Firestore fica só o **hash SHA-256**
  do token (`professional_invites/{hash}`); o token puro vai apenas no
  link (no fragmento `#convite=...`) e não fica salvo. O profissional
  abre o link, entra/cria conta **com o e-mail convidado** (precisa
  estar verificado; conta Google já vem verificada) e aceita — só
  então o vínculo `professional_accounts/{email}` é criado, no mesmo
  lote que marca o convite como usado. As regras recusam convite
  expirado, já usado, revogado ou aceito por outro e-mail, e visitante
  não lê convites. Gerar um convite novo cancela o pendente anterior
  do mesmo profissional; o dono também pode cancelar na hora. Não
  existe mais link genérico do salão nem auto-cadastro que libere
  acesso. Trocar o e-mail ou excluir o profissional remove o vínculo
  do e-mail antigo.
- **Trava de horário** (`slot_locks/{professionalId}__{date}`): um
  documento por profissional+data com os intervalos ocupados
  (horário/duração/id, sem dado de cliente). Pedido público, criação
  manual, reagendamento e confirmação gravam agendamento + trava na
  mesma transação conferindo sobreposição (duração + margens): dois
  pedidos no mesmo horário não nascem — o segundo recebe "Esse
  horário acabou de ser reservado". Ocupam: `pending`, `scheduled`,
  `confirmed`, `in_progress`. Cancelar, recusar (`rejected`),
  concluir ou `no_show` remove a entrada e libera o horário. As
  regras impedem o visitante de apagar/alterar entrada alheia, criar
  pedido sem entrada na trava ou entrada sem pedido `pending`
  correspondente. Agendamento antigo sem trava ganha a entrada
  quando o dono abre o app (backfill de futuros que ocupam); se dois
  antigos se sobrepõem, confirmar o segundo recusa até cancelar/
  recusar um deles.
- **Servidor WhatsApp com token**: rotas `send|status|qr|pair-code|logout`
  exigem `MARCAI_WHATSAPP_SERVER_TOKEN` (variável de ambiente do
  servidor). Sem a variável, as rotas respondem 503 (fechadas). O dono
  informa o token na tela de pareamento; fica só no aparelho dele.
  A rota da Vercel `api/whatsapp/send.ts` exige o mesmo token — definir
  a variável também na Vercel, senão ela responde 503 e o app cai no
  link `wa.me`.

- **Confirmação e recusa do pedido**: na agenda o dono **confirma** ou
  **recusa** (com motivo opcional); nos dois casos o cliente é avisado
  no WhatsApp (servidor/API quando configurado, senão link `wa.me` com
  a mensagem pronta) e fica notificação interna. Recusado vira
  `rejected` (≠ `cancelled`), libera o horário na página pública e,
  como todo finalizado, não muda mais de status — trava no app
  (`src/utils/appointmentStatus.ts`) e nas regras
  (`isValidAppointmentTransition`).

## Antes de publicar (conferir, sem pressa)

1. **Confira qual regra está publicada hoje**: Firebase Console →
   projeto do Marcai → Firestore Database → aba **Regras**. Se estiver
   `allow read, write: if true`, o banco está aberto para qualquer
   pessoa até publicar as regras novas.
2. **Teste com salão fictício** (nunca com salão de cliente):
   `npm run test:rules` roda as regras no emulador local com salão
   fictício — visitante não lê financeiro/clientes/custo, cria pedido
   `pending` válido, não cria `confirmed` nem campo extra, dono acessa
   o próprio salão e outro usuário não acessa salão alheio. Inclui o
   convite: válido aceita uma vez, expirado/usado/revogado/e-mail
   diferente/não verificado recusa, visitante não lê convites.
3. **Ordem segura de publicação**:
   1. Mesclar este PR e publicar o **código** (site/servidor) com a
      variável `MARCAI_WHATSAPP_SERVER_TOKEN` definida no servidor.
   2. Entrar como dono uma vez para o app republicar
      `public_data/profile` de cada salão ativo.
   3. Só então publicar as **regras novas** no console (colar o
      conteúdo de `firestore.rules` e Publicar).
   4. Testar na hora com salão fictício: abrir o link público sem
      login, fazer um pedido, conferir que ele nasce "Aguardando
      confirmação" na agenda e que confirmar dispara o WhatsApp.
      Testar também o convite: cadastrar profissional fictício com
      e-mail, gerar o link em Equipe → Convidar, abrir em outro
      navegador/aparelho, entrar com esse e-mail, aceitar e conferir
      que a área do profissional abre; abrir o mesmo link de novo e
      conferir que ele já foi usado.
   - Profissional que já tinha vínculo antigo continua acessando.
     Quem ainda não tinha vínculo agora precisa do convite — cadastrar
     sozinho não libera mais. Convite só funciona com as regras novas
     publicadas (antes disso a coleção de convites não existe nas
     regras antigas).
      Tentar o mesmo horário de novo: tem que mostrar ocupado e
      recusar com "Esse horário acabou de ser reservado".
   - Publicar as regras **antes** do código quebra a página pública
     antiga (ela lia o salão inteiro). Código primeiro, regras depois,
     na mesma janela.
   - Testar também a recusa: recusar um pedido fictício dispara o
     WhatsApp de recusa e libera o horário na página pública.
4. **Volta atrás**: se algo quebrar, republicar a regra anterior no
   console reabre o banco — use só como emergência e por pouco tempo,
   porque a regra antiga libera tudo para qualquer pessoa.

## Pendências conhecidas (próximas etapas)

- Push de verdade com o app fechado (hoje o aviso é interno/WhatsApp).
- Fidelidade/cupom por cliente na página pública foi desligado de
  propósito: validar exigia ler agendamentos/clientes de todo mundo.

## Servidor WhatsApp e Firestore (Admin SDK)

O `server.ts` acessa o Firestore somente pelo Firebase Admin SDK, com
conta de serviço. A credencial vem de variável de ambiente do servidor,
nunca do código nem do repositório:

- `FIREBASE_SERVICE_ACCOUNT_JSON`: conteúdo JSON da chave da conta de
  serviço; ou
- `GOOGLE_APPLICATION_CREDENTIALS`: caminho do arquivo JSON no servidor.
- `FIRESTORE_DATABASE_ID` (opcional): só se o banco tiver nome próprio;
  sem ela, usa o banco padrão.

Sem credencial configurada, a persistência de produtos, movimentações de
estoque e catálogo fica desligada (fail-closed) e o servidor avisa no
log; as rotas do WhatsApp continuam funcionando. Não há acesso ao
Firestore sem login pelo servidor.

Para configurar: Firebase Console → Configurações do projeto → Contas de
serviço → Gerar nova chave privada. Cole o JSON gerado como valor de
`FIREBASE_SERVICE_ACCOUNT_JSON` nas variáveis de ambiente do servidor
(nunca no chat, nunca commitado). Com as regras novas publicadas, o
Admin SDK continua gravando porque ele não passa pelas regras do
Firestore — por isso a chave é segredo e fica só no servidor.
