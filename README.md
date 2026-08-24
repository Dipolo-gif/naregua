# Na Régua

Agenda para barbearia com motor de disponibilidade de verdade.

Não é uma lista de horários fixos com cara de sistema. Cada vaga oferecida ao cliente é
calculada na hora a partir da duração real do serviço, da folga de limpeza, do expediente
de cada barbeiro (incluindo almoço e bloqueios) e do que já está marcado na agenda.

## Rodando

```bash
npm install
npm run dev
```

Abre em <http://localhost:5175>.

O `.env` aponta para um projeto Supabase real, hoje **vazio**: sem barbearia, sem cliente,
sem agendamento. A primeira conta que se cadastrar monta a própria barbearia no onboarding.

A chave em `.env` é a publicável (`sb_publishable_...`), feita para ficar exposta no
navegador. Quem protege os dados é o RLS, não o segredo da chave.

Para subir uma barbearia de exemplo com agenda cheia e histórico, rode
`supabase/migrations/0002_seed_demo.sql` e preencha `VITE_DEMO_SLUG=domvito`. Com esse
valor vazio o site não mostra vitrine nem promete demonstração que não existe.

## As telas

| Rota | O que é |
| --- | --- |
| `/` | Site de vendas, com calculadora de cadeira parada |
| `/precos` | Planos por cadeira e comparativo |
| `/b/:slug` | Página pública de agendamento da barbearia (o link da bio) |
| `/meu-agendamento` | Cliente consulta, remarca ou cancela sozinho com código + WhatsApp |
| `/entrar` | Login e cadastro do dono da barbearia |
| `/painel` | Agenda visual do dia, por barbeiro, com arrastar para remarcar |
| `/painel/financeiro` | Faturamento, ocupação da cadeira, comissão e o que escorreu |
| `/painel/clientes` | Fichas, faltosos, fiéis e quem sumiu |
| `/painel/catalogo` | Serviços, equipe, expediente semanal |
| `/painel/config` | Regras da agenda e link público |

Não existe conta pré-criada. Em `/entrar` você cria a sua, confirma pelo e-mail e cai
direto no onboarding da barbearia.

## Como funciona por dentro

### O motor mora no banco

A disponibilidade não é calculada no navegador. `slots_range()` é uma função PL/pgSQL que,
para um intervalo de dias, gera os horários candidatos a partir dos turnos de cada
profissional, corta o que não cabe na duração do serviço e elimina o que colide com
agendamento existente ou bloqueio de agenda. Tudo em uma consulta.

O cliente nunca vê horário que não existe, e nenhuma tela precisa repetir essa lógica.

### A trava contra horário duplicado é uma restrição de dados

```sql
constraint bookings_no_overlap exclude using gist (
  professional_id with =,
  tstzrange(starts_at, ends_at) with &&
) where (status in ('pendente','confirmado','concluido'))
```

Dois celulares confirmando o mesmo horário no mesmo instante: um passa, o outro recebe
"esse horário acabou de ser ocupado". Não depende de validação de tela nem de ordem de
requisição.

### O anônimo não fala com as tabelas

Todas as tabelas têm RLS ligada com política de dono. O público só enxerga o banco através
de funções `security definer` com contrato estreito:

| Função | Para quem |
| --- | --- |
| `public_shop(slug)` | anônimo: dados da barbearia, serviços e equipe |
| `available_days(...)`, `available_slots(...)` | anônimo: só horários, nunca dados de outro cliente |
| `create_booking(...)` | anônimo: valida, escolhe o barbeiro menos carregado e grava |
| `booking_by_code(code, phone)` | anônimo: exige os dois, não dá para varrer |
| `cancel_booking_public`, `reschedule_booking_public` | anônimo: respeitam o prazo da barbearia |
| `day_gaps`, `shop_stats`, `staff_book`, `staff_move` | só dono autenticado |

Telefone de cliente nunca sai por listagem pública.

### Fuso é o da barbearia, não o de quem olha

`src/lib/tz.ts` converte instantes usando o `timezone` da loja via `Intl`, incluindo a volta
(dia local + minutos → instante UTC), usada no arrastar-e-soltar e no encaixe de balcão.

## Stack

React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Supabase (Postgres 17 + RLS
+ Realtime). Sem biblioteca de componentes, de gráficos ou de animação: o kit em
`src/components/ui.tsx` e as animações em CSS são do projeto.

## Decisões que valem explicar

- **Preço por cadeira, não por agendamento.** Comissão sobre o corte pune quem trabalha mais.
- **Escuro por padrão.** Barbeiro usa o painel no celular, no salão, muitas vezes com pouca luz.
- **Sem foto de banco de imagem.** Avatares são iniciais na cor do profissional, que é a mesma
  cor da coluna dele na agenda.
- **A régua como marca.** O traço de régua é o divisor, o indicador de passo e o eixo do tempo
  na agenda. A mesma ideia gráfica em três funções.
- **O cliente não cria conta.** Nome e WhatsApp. O código do agendamento é a chave dele.

## Limitações conhecidas

- Multi-unidade (plano Rede) está na tabela de preços, mas o painel ainda trabalha com uma
  barbearia por conta.
- Lembretes de WhatsApp são mensagens prontas para envio manual; não há disparo automático.
- O cadastro passa pela confirmação de e-mail do Supabase Auth. O envio funciona, mas usa
  o serviço interno do Supabase, que é limitado a poucos e-mails por hora e existe para
  desenvolvimento. Para volume real, configure SMTP próprio (Resend, SendGrid) no painel
  do Supabase.
- O deploy no GitHub Pages não reescreve rota: o app é servido também como `404.html`,
  então links diretos funcionam, mas respondem com status 404 para robôs.


## Publicando

O site vive num subdiretório no GitHub Pages, então o `base` do Vite e o `basename` do
roteador saem de `import.meta.env.BASE_URL`. Nada de caminho cravado: para montar link de
barbearia use `publicPath()` e `publicUrl()` de `src/lib/paths.ts`.

```bash
npm run build
npm run deploy
```

O build já gera `404.html` e `.nojekyll` dentro de `dist/`.
