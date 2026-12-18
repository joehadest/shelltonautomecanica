# Shellton Auto Mecânica

Site e painel administrativo para oficina mecânica: portfólio de serviços, agendamento online, fila pública em tempo real e dashboard admin.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS v4 + componentes estilo shadcn/ui
- Supabase (Postgres, Auth, Realtime)

## Rotas

| Rota | Descrição |
|------|-----------|
| `/` | Home — hero, sobre, diferenciais, serviços |
| `/agendamento` | Formulário de agendamento |
| `/fila` | Fila pública (nomes e placas mascarados) |
| `/admin/login` | Login do administrador |
| `/admin/dashboard` | Painel: agendamentos, fila, portfólio, estatísticas, rodapé |
| `/admin/dashboard/recepcao` | Lista de veículos, entradas, saídas, serviços e retornos em garantia |

## Instalação

```bash
git clone https://github.com/joehadest/shelltonautomecanica.git
cd shelltonautomecanica
npm install
```

Crie um arquivo `.env` na raiz do projeto (não é versionado):

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-chave-publica
```

As chaves ficam em **Supabase → Settings → API** (Project URL e Publishable/anon key).

Configure o banco de dados no SQL Editor do Supabase (schema, seed e políticas RLS). Habilite **Realtime** nas tabelas `agendamentos`, `fila_usuarios`, `servicos`, `estatisticas_site` e `configuracao_footer`.

Crie um usuário em **Authentication → Users** para acessar `/admin/login`.

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Scripts

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run start` | Servidor após o build |
| `npm run lint` | ESLint |
| `npm run test:recepcao` | Regras da recepção e transações em PostgreSQL local |

## Recepção

A lista de veículos abre na recepção e permite consultar o histórico, editar ou excluir um cadastro. Use **Registrar entrada** para abrir a primeira OS e **Registrar saída** quando o carro for entregue. Ao retornar, o veículo recebe outra OS no mesmo histórico. Para um retorno em garantia, selecione o item coberto no campo **Motivo da entrada**.

Execute `db/migrations/20261206_recepcao.sql` no SQL Editor do Supabase. A migração é repetível, cria as tabelas com RLS e o bucket privado `oficina-anexos`. Não é necessária uma chave de serviço no navegador.

Aplique também `db/migrations/20261208_excluir_servico.sql` para habilitar **Excluir** em cada serviço no histórico do veículo. O total da OS é recalculado após a exclusão e a visita mantém o km, as peças e os demais serviços.

Para habilitar **Excluir veículo**, aplique `db/migrations/20261208_excluir_veiculo.sql`. A exclusão remove o cadastro do veículo e seus atendimentos, lembretes e anexos na recepção. O cadastro do cliente é preservado. Arquivos pendentes são removidos na próxima abertura da recepção se houver falha de conexão com o Storage.

Para habilitar a lista, a data de saída e o vínculo entre retorno e garantia, aplique `db/migrations/20261209_controle_recepcao.sql` após as migrações anteriores. Entregas antigas conservam seu status. A nova data de saída é registrada a partir da migração.

Aplique `db/migrations/20261211_gerenciar_entradas.sql` para usar **Editar entrada** e **Excluir entrada** nas ordens de serviço. A exclusão remove a OS, seus itens e lembretes vinculados. Fotos e documentos ficam no veículo, assim como as outras entradas.

Aplique `db/migrations/20261218_gerenciar_lembretes.sql` para habilitar **Editar lembrete** (incluindo reabertura) e **Excluir lembrete** no acompanhamento de trocas de óleo e revisões.

A instalação autoriza as contas já existentes em `auth.users`. Novas contas precisam ser autorizadas pelo responsável do projeto, inserindo o UUID do usuário em `public.oficina_operadores`. O cadastro público de uma conta não concede acesso aos dados da recepção.

Os lembretes abrem o aplicativo WhatsApp com uma mensagem para o atendente revisar e enviar, mediante consentimento do cliente. Depois do envio, use **Marcar contato realizado**. Não há disparo automático.

O adesivo QR usa o endereço do site que gerou a imagem. Gere os adesivos no domínio definitivo publicado antes de entregá-los aos clientes. A leitura de placa/chassi acontece no navegador e exige confirmação do resultado. Documentos e fotos são enviados ao armazenamento privado somente ao anexá-los ao cadastro.

A opção de anonimização exige confirmação, remove os dados pessoais do cliente, as observações e os anexos associados, preservando o histórico técnico do veículo. Uma falha na remoção de anexos pode ser retomada pela mesma ação.

## Estrutura

```
shelltonautomecanica/
├── public/              # Imagens e assets estáticos
└── src/
    ├── app/
    │   ├── (public)/    # Páginas públicas
    │   └── admin/       # Login e dashboard
    ├── components/      # UI e blocos do site
    └── lib/
        ├── store.ts     # Dados + Realtime
        └── supabase/    # Cliente Supabase
```

## Deploy

Compatível com Vercel, Netlify ou qualquer host Node.js. Configure as mesmas variáveis do `.env` no painel do provedor.

## Licença

Projeto privado — Shellton Auto Mecânica.
