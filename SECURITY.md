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
- **Vínculo de profissional criado pelo dono**: ao cadastrar/atualizar
  profissional com e-mail, o dono grava `professional_accounts/{email}`.
  Ninguém se auto-vincula a um salão alheio; o auto-cadastro pela tela
  de convite não concede mais acesso sozinho (convite seguro é etapa
  seguinte).
- **Servidor WhatsApp com token**: rotas `send|status|qr|pair-code|logout`
  exigem `MARCAI_WHATSAPP_SERVER_TOKEN` (variável de ambiente do
  servidor). Sem a variável, as rotas respondem 503 (fechadas). O dono
  informa o token na tela de pareamento; fica só no aparelho dele.

## Antes de publicar (conferir, sem pressa)

1. **Confira qual regra está publicada hoje**: Firebase Console →
   projeto do Marcai → Firestore Database → aba **Regras**. Se estiver
   `allow read, write: if true`, o banco está aberto para qualquer
   pessoa até publicar as regras novas.
2. **Teste com salão fictício** (nunca com salão de cliente):
   `npm run test:rules` roda as regras no emulador local com salão
   fictício — visitante não lê financeiro/clientes/custo, cria pedido
   `pending` válido, não cria `confirmed` nem campo extra, dono acessa
   o próprio salão e outro usuário não acessa salão alheio.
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
   - Publicar as regras **antes** do código quebra a página pública
     antiga (ela lia o salão inteiro). Código primeiro, regras depois,
     na mesma janela.
4. **Volta atrás**: se algo quebrar, republicar a regra anterior no
   console reabre o banco — use só como emergência e por pouco tempo,
   porque a regra antiga libera tudo para qualquer pessoa.

## Pendências conhecidas (próximas etapas)

- Servidor (`server.ts`) grava produtos no Firestore com o SDK de
  cliente sem login: com as regras novas, essa gravação é recusada.
  Migrar para Firebase Admin SDK com conta de serviço no servidor.
- Convite de profissional com link assinado/expirável (hoje o acesso
  nasce do cadastro feito pelo dono).
- Push de verdade com o app fechado (hoje o aviso é interno/WhatsApp).
- Trava de horário com transação (dois pedidos no mesmo horário ainda
  podem nascer `pending`; o dono confirma um e recusa o outro).
- Fidelidade/cupom por cliente na página pública foi desligado de
  propósito: validar exigia ler agendamentos/clientes de todo mundo.
