# Studio LS — Especificação (proposta inicial)

> Versão 0.2 · 05/12/2026 · Status: **primeira versão montada (surpresa para a designer)** — ajustar depois da conversa com ela

---

## 0. Decisões tomadas

| # | Tema | Decisão |
|---|---|---|
| D1 | Para quê | Agenda de atendimentos de uma designer de sobrancelhas (uso individual: só ela) |
| D2 | Aparelho | **Celular primeiro** (retrato); depois **tablet**. Legibilidade no celular é prioridade |
| D3 | Horários | Atendimento em blocos de **30 em 30 minutos** |
| D4 | Offline | Funciona **sem internet** (dados ficam no aparelho) |
| D5 | Google | **Depois.** Quando ela der acesso à conta Gmail dela, ligamos a planilha (backup + celular e tablet juntos) já na conta dela — sem precisar transferir nada |
| D6 | Visual | Cor e ícone **provisórios** (roxo); trocar quando chegar a identidade da marca |
| D7 | Hospedagem | GitHub Pages, num endereço só do app (ver ARQUITETURA.md) |
| D8 | Marca | Fundo preto + rose gold (`#b76e79`); tema escuro por padrão; abertura animada ao abrir o app |
| D9 | Serviços iniciais | Design simples (30 min), Design com henna (1h), Micropigmentação (2h) — durações **estimadas**, valores **em branco** (editáveis em Serviços) |
| D10 | Horário padrão | Terça a sábado, 8h às 19h, de 30 em 30 min, almoço 12h–13h — tudo editável em Ajustes |
| D11 | Dias extras | Domingo/segunda ocasionais: “Abrir este dia” na agenda (sem mudar o horário fixo) |
| D12 | Profissionais | Uma designer só: dois atendimentos não podem se sobrepor |
| D13 | Bloquear dia | Botão no dia. Se já houver agendamentos, pergunta: cancelar os agendamentos ou bloquear só os horários livres |
| D14 | Mês | Bolinha **rose gold** = dia com vaga; **cinza** = sem vaga (lotado, folga ou bloqueado); número = atendimentos |
| D15 | Valores | Podem ficar ocultos (Ajustes → Mostrar valores), para quando a cliente olha a tela |

---

## 1. Modelo de dados

### 1.1 PROCEDIMENTOS (o "cardápio" de serviços)
| Campo | Tipo | Obrig. | Descrição |
|---|---|---|---|
| nome | texto | ✔ | Ex.: Design simples, Design com henna, Micropigmentação |
| duracao_min | número | ✔ | Múltiplo de 30 (30, 60, 90, 120…) |
| valor | dinheiro | ✔ | Preço atual |
| cor | cor | ✔ | Para reconhecer o procedimento de longe na agenda |
| ativo | sim/não | ✔ | Procedimento desativado some da lista de escolha, mas os atendimentos antigos continuam |

### 1.2 CLIENTES
| Campo | Tipo | Obrig. | Descrição |
|---|---|---|---|
| nome | texto | ✔ | |
| telefone | texto | | WhatsApp (para o botão "Confirmar pelo WhatsApp") |
| observacoes | texto | | Ex.: alergia à henna, preferência de formato |

### 1.3 ATENDIMENTOS
| Campo | Tipo | Obrig. | Descrição |
|---|---|---|---|
| data | data | ✔ | |
| inicio | hora | ✔ | Sempre em ponto ou meia (09:00, 09:30…) |
| procedimento_id | → PROCEDIMENTOS | ✔ | |
| cliente_id | → CLIENTES | ✔ | Pode ser criada na hora, só com o nome |
| duracao_min | número | ✔ | Vem do procedimento; pode ser ajustada naquele atendimento |
| valor | dinheiro | ✔ | Vem do procedimento; pode ser ajustado (desconto, combo) |
| situacao | lista | ✔ | Agendado · Concluído · Faltou · Cancelado |
| observacao | texto | | |

### 1.4 CONFIGURAÇÃO
- **Horário de trabalho** por dia da semana (ex.: ter–sex 9h–18h, sáb 8h–13h, dom/seg folga).
- **Bloqueios**: almoço, folga, compromisso pessoal (horários que aparecem riscados na agenda).

---

## 2. Regras de negócio

- **RN01** — A grade do dia é dividida em blocos de 30 min, dentro do horário de trabalho daquele dia.
- **RN02** — Um atendimento ocupa `duracao_min / 30` blocos seguidos (ex.: micropigmentação de 2h = 4 blocos).
- **RN03** — Não deixar marcar dois atendimentos no mesmo horário (a pergunta 6.3 confirma se isso vale).
- **RN04** — Marcar fora do horário de trabalho ou num bloqueio é permitido, mas com **aviso**.
- **RN05** — O valor do atendimento é **copiado** do procedimento no momento de marcar. Mudar o preço da tabela
  não altera atendimentos já marcados.
- **RN06** — Nada é apagado sem volta: cancelar ou excluir mostra **Desfazer**.
- **RN07** — Totais: **previsto** (agendados + concluídos) e **realizado** (só concluídos), por dia, semana e mês.
  "Faltou" e "Cancelado" não entram nos totais.

---

## 3. Telas — pensadas para o celular

Princípio: **no celular, nunca mostrar a semana como grade de 7 colunas** (fica ilegível). Cada visão usa o
formato que cabe numa tela estreita. No tablet, a semana vira grade.

### 3.1 Dia (tela inicial)
```
┌───────────────────────────────┐
│ ‹  Sexta, 5 de dezembro   ›   │  ← setas ou deslizar o dedo troca o dia
│ 4 atendimentos · R$ 420       │
├───────────────────────────────┤
│ 09:00 ▌Ana Souza              │  ← faixa com a cor do procedimento
│       ▌Design com henna  R$ 60│
│ 09:30   livre              +  │  ← toque para marcar
│ 10:00 ▌Carla Lima             │
│       ▌Micropigmentação       │
│ 10:30 ▌  (continua)           │
│ 11:00 ▌  (continua)           │
│ 11:30   livre              +  │
│ 12:00 ░░ almoço ░░░░░░░░░░░░░ │
└───────────────────────────────┘
        [Dia] [Semana] [Mês]
```
- Hora **grande** à esquerda; nome da cliente em destaque; procedimento e valor embaixo.
- Cada linha com no mínimo 56 px de altura (fácil de tocar e de ler).
- A tela abre já rolada para o **horário atual**, com uma linha marcando "agora".
- Tocar num atendimento abre o painel: ver/editar, **Concluir**, **Faltou**, **Cancelar**, **WhatsApp**.

### 3.2 Semana
- **Celular:** lista de dias (seg → dom). Cada dia mostra cabeçalho "Ter 9 · 5 atendimentos · R$ 380" e, abaixo,
  uma linha curta por atendimento: `09:00 Ana — Henna`. Tocar no dia → vai para a visão Dia.
- **Tablet (futuro):** grade com 7 colunas e os horários na vertical, como numa agenda de papel.

### 3.3 Mês
- Calendário do mês; em cada dia, o **número de atendimentos** (bolinha) — nada de texto pequeno.
- Dias de folga aparecem acinzentados.
- Embaixo do calendário: total do mês (previsto e realizado) e quantidade por procedimento.
- Tocar num dia → vai para a visão Dia.

### 3.4 Marcar atendimento (painel)
Na ordem em que ela pensa:
1. **Cliente** — digitar o nome; aparecem as já cadastradas; se for nova, cria na hora.
2. **Procedimento** — botões grandes com cor e preço (não uma lista suspensa).
3. **Dia e hora** — já vêm preenchidos se ela tocou num horário livre.
4. Valor e observação (opcionais) → **Salvar**.

### 3.5 Outras telas
- **Clientes**: lista com busca; ao abrir, histórico de atendimentos da cliente.
- **Ajustes**: procedimentos e preços, horário de trabalho, bloqueios, tema claro/escuro.

---

## 4. Legibilidade no celular (regras para todas as telas)

1. Texto principal ≥ 17 px; horas e valores com algarismos de largura igual (alinhados).
2. Nada de grade com mais de 1–2 colunas de texto no celular.
3. Cor do procedimento sempre acompanhada do **nome** (não depender só da cor).
4. Contraste alto; tema escuro opcional.
5. Testar sempre em 375×812 (celular) e conferir que nada passa da largura nem fica cortado.

---

## 5. Fases

1. **Agenda local** — procedimentos, clientes, marcar/editar atendimentos, telas Dia/Semana/Mês. Ela testa no celular.
2. **Ajustes finos** depois da conversa com ela (bloqueios, WhatsApp, totais).
3. **Google** — planilha na conta dela (backup + vários aparelhos).
4. **Tablet** — semana em grade, menu lateral.

---

## 6. Perguntas em aberto (para conversar com ela)

> Já decidido na versão 0.2: 2 (horário), 3 (uma designer), 4 (cadastro de clientes com telefone e histórico), 5 (botão WhatsApp) e 8 (ocultar valores).

1. **Lista de procedimentos**: quais são, quanto custa e **quanto tempo dura** cada um?
2. **Horário de trabalho**: quais dias e horários? Tem intervalo de almoço fixo?
3. Ela atende **uma cliente por vez**, ou às vezes duas ao mesmo tempo (ex.: enquanto a henna age)?
4. Precisa **cadastro de clientes** (telefone, histórico) ou basta o nome?
5. Quer um botão para **confirmar pelo WhatsApp** (abre a conversa com a mensagem pronta)?
6. **Retoque da micropigmentação** (geralmente 30–40 dias depois): quer que o app sugira/lembre?
7. Ela cobra **sinal/adiantamento**? Quer registrar forma de pagamento (Pix, dinheiro, cartão)?
8. Os **valores** devem aparecer na agenda? (Se a cliente olhar a tela, pode não ser desejável — dá para ter
   um botão "ocultar valores".)
9. Hoje ela usa o quê? (caderno, Google Agenda, WhatsApp) — dá para importar algo?
10. Nome e identidade visual: **Studio LS** está certo? Cores e logo da marca.
