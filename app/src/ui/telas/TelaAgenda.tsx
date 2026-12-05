// Agenda: visões Dia (horários de 30 em 30 min), Semana (lista de dias) e Mês (calendário com bolinhas de vaga).
// Pensada primeiro para o celular: nada de grade de 7 colunas com texto pequeno.
import { useEffect, useRef } from 'preact/hooks';
import {
  datasDoCalendario,
  fimDoAtendimento,
  formatarDuracao,
  formatarValor,
  gradeDoDia,
  ocupaHorario,
  PASSO,
  paraMinutos,
  resumoDoDia,
  situacaoDoDia,
  totais,
  type Bloco,
  type SituacaoDia,
} from '../../dominio/agenda';
import { deDataISO, hojeISO, inicioDaSemana, paraHora, somarDias, somarMeses } from '../../dominio/datas';
import type { Atendimento } from '../../dominio/tipos';
import { useAgora, useConfig } from '../../dados/ganchos';
import { mudarAgenda, useDadosAgenda, useEstadoAgenda, type ModoAgenda } from '../dadosAgenda';
import { abrirDia, bloquearDia, liberarDia, temAtendimentos } from '../acoes/agenda';
import { useEstado } from '../estado';
import { IconeAvancar, IconeCadeado, IconeCalendario, IconeCheck, IconeMais, IconeVoltar } from '../icones';

type Dados = ReturnType<typeof useDadosAgenda>;

const fmtDiaMes = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });
const fmtSemanaLonga = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const fmtSemanaCurta = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const fmtMesAno = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const fmtDiaMesCurto = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });

const limpar = (t: string) => t.replace('.', '');
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const MODOS: { valor: ModoAgenda; rotulo: string }[] = [
  { valor: 'dia', rotulo: 'Dia' },
  { valor: 'semana', rotulo: 'Semana' },
  { valor: 'mes', rotulo: 'Mês' },
];

export function TelaAgenda() {
  const agora = useAgora(30_000);
  const hoje = hojeISO(agora);
  const horaAtual = paraHora(agora);
  const { data: escolhida, modo } = useEstadoAgenda();
  const data = escolhida ?? hoje;
  const config = useConfig();
  const dados = useDadosAgenda();

  const passo = (n: number) => {
    const nova = modo === 'dia' ? somarDias(data, n) : modo === 'semana' ? somarDias(data, 7 * n) : somarMeses(data, n);
    mudarAgenda({ data: nova });
  };

  // Deslizar o dedo para os lados troca de dia/semana/mês
  const toque = useRef<{ x: number; y: number } | null>(null);
  const aoTocar = (e: TouchEvent) => (toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const aoSoltar = (e: TouchEvent) => {
    if (!toque.current) return;
    const dx = e.changedTouches[0].clientX - toque.current.x;
    const dy = e.changedTouches[0].clientY - toque.current.y;
    toque.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) passo(dx < 0 ? 1 : -1);
  };

  const ehAtual =
    modo === 'dia' ? data === hoje : modo === 'semana' ? inicioDaSemana(data, config.primeiro_dia_semana) === inicioDaSemana(hoje, config.primeiro_dia_semana) : data.slice(0, 7) === hoje.slice(0, 7);

  let titulo: string;
  let subtitulo: string;
  if (modo === 'dia') {
    const d = deDataISO(data);
    titulo = fmtDiaMes.format(d);
    subtitulo = data === hoje ? 'Hoje' : data === somarDias(hoje, 1) ? 'Amanhã' : maiuscula(fmtSemanaLonga.format(d));
  } else if (modo === 'semana') {
    const ini = inicioDaSemana(data, config.primeiro_dia_semana);
    titulo = `${limpar(fmtDiaMesCurto.format(deDataISO(ini)))} a ${limpar(fmtDiaMesCurto.format(deDataISO(somarDias(ini, 6))))}`;
    subtitulo = 'Semana';
  } else {
    titulo = maiuscula(fmtMesAno.format(deDataISO(data)).replace(' de ', ' '));
    subtitulo = 'Mês';
  }

  return (
    <>
      <header class="agenda-topo">
        <div class="segmentado" role="radiogroup" aria-label="Visão da agenda">
          {MODOS.map((m) => (
            <button key={m.valor} type="button" role="radio" aria-checked={modo === m.valor} onClick={() => mudarAgenda({ modo: m.valor })}>
              {m.rotulo}
            </button>
          ))}
        </div>
        <div class="agenda-nav">
          <button class="botao-icone" onClick={() => passo(-1)} aria-label="Anterior">
            <IconeVoltar />
          </button>
          <div class="agenda-titulo">
            <strong>{titulo}</strong>
            <span>
              {subtitulo}
              {!ehAtual && (
                <button class="chip-hoje" onClick={() => mudarAgenda({ data: null })}>
                  {modo === 'dia' ? 'Ir para hoje' : modo === 'semana' ? 'Esta semana' : 'Este mês'}
                </button>
              )}
            </span>
          </div>
          <button class="botao-icone" onClick={() => passo(1)} aria-label="Próximo">
            <IconeAvancar />
          </button>
        </div>
      </header>
      <div class="conteudo agenda" onTouchStart={aoTocar} onTouchEnd={aoSoltar}>
        {modo === 'dia' && <VisaoDia data={data} hoje={hoje} horaAtual={horaAtual} dados={dados} mostrarValores={config.mostrar_valores} />}
        {modo === 'semana' && <VisaoSemana data={data} hoje={hoje} horaAtual={horaAtual} dados={dados} primeiro={config.primeiro_dia_semana} />}
        {modo === 'mes' && (
          <VisaoMes data={data} hoje={hoje} horaAtual={horaAtual} dados={dados} primeiro={config.primeiro_dia_semana} mostrarValores={config.mostrar_valores} />
        )}
      </div>
    </>
  );
}

/* ====================================== DIA ====================================== */

interface PropsVisao {
  data: string;
  hoje: string;
  horaAtual: string;
  dados: Dados;
}

/** Junta horários seguidos de almoço/fechado numa linha só ("12:00 – 13:00 Almoço"). */
type Linha = { tipo: 'bloco'; bloco: Bloco } | { tipo: 'faixa'; de: string; ate: string; qual: 'almoco' | 'fechado' };

function linhasDoDia(blocos: Bloco[]): Linha[] {
  const linhas: Linha[] = [];
  for (const b of blocos) {
    if (b.tipo === 'continua') continue;
    if (b.tipo === 'almoco' || b.tipo === 'fechado') {
      const ultima = linhas.at(-1);
      const ate = somarMeia(b.hora);
      if (ultima?.tipo === 'faixa' && ultima.qual === b.tipo && ultima.ate === b.hora) ultima.ate = ate;
      else linhas.push({ tipo: 'faixa', de: b.hora, ate, qual: b.tipo });
    } else linhas.push({ tipo: 'bloco', bloco: b });
  }
  return linhas;
}

const somarMeia = (h: string) => {
  const t = paraMinutos(h) + PASSO;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const ROTULO_SITUACAO: Record<string, string> = { concluido: 'Concluído', faltou: 'Faltou' };

function VisaoDia({ data, hoje, horaAtual, dados, mostrarValores }: PropsVisao & { mostrarValores: boolean }) {
  const { abrirPainel } = useEstado();
  const lista = useRef<HTMLDivElement>(null);
  const especial = dados.especiais.get(data);
  const situacao = situacaoDoDia(data, dados.expediente, especial);
  const blocos = gradeDoDia(data, dados.expediente, especial, dados.atendimentos);
  const doDia = dados.atendimentos.filter((a) => a.data === data && ocupaHorario(a));
  const passado = data < hoje;
  const vagas = blocos.filter((b) => b.tipo === 'livre' && (data > hoje || (data === hoje && b.hora >= horaAtual))).length;
  const t = totais(doDia);

  // Hoje: a lista abre rolada no horário atual
  useEffect(() => {
    if (data !== hoje) return;
    lista.current?.querySelector('.agora')?.scrollIntoView({ block: 'center' });
  }, [data]);

  const resumo = [
    doDia.length ? plural(doDia.length, 'atendimento', 'atendimentos') : 'Nenhum atendimento',
    situacao === 'aberto' && !passado ? plural(vagas, 'vaga', 'vagas') : null,
    mostrarValores && t.previsto > 0 ? formatarValor(t.previsto) : null,
  ].filter(Boolean);

  const ehAgora = (hora: string) => data === hoje && horaAtual >= hora && horaAtual < somarMeia(hora);

  return (
    <div ref={lista}>
      <div class="dia-resumo">
        <span>{resumo.join(' · ')}</span>
        {!passado && <AcaoDoDia data={data} situacao={situacao} temEspecial={!!especial} dados={dados} />}
      </div>

      {situacao === 'bloqueado' && <p class="faixa-aviso">Dia bloqueado{doDia.length ? ': só os atendimentos já marcados' : ''}.</p>}

      {situacao !== 'aberto' && doDia.length === 0 ? (
        <div class="vazio">
          {situacao === 'bloqueado' ? <IconeCadeado /> : <IconeCalendario />}
          <strong>{situacao === 'bloqueado' ? 'Dia bloqueado' : 'Folga'}</strong>
          {situacao === 'bloqueado'
            ? 'Nenhum horário disponível neste dia.'
            : 'Este dia não está entre os dias de atendimento. Se for atender, toque em “Abrir este dia”.'}
        </div>
      ) : (
        <ul class="slots">
          {linhasDoDia(blocos).map((l) => {
            if (l.tipo === 'faixa') {
              return (
                <li key={l.de} class={`slot slot-faixa ${l.qual}`}>
                  <span class="slot-hora">{l.de}</span>
                  <span class="slot-corpo">
                    {l.qual === 'almoco' ? 'Almoço' : situacao === 'bloqueado' ? 'Bloqueado' : 'Fechado'}
                    <small>até {l.ate}</small>
                  </span>
                </li>
              );
            }
            const b = l.bloco;
            if (b.tipo === 'atendimento' && b.atendimento) {
              return (
                <li key={b.hora}>
                  <CartaoAtendimento a={b.atendimento} dados={dados} mostrarValores={mostrarValores} agora={ehAgora(b.hora)} />
                </li>
              );
            }
            const jaPassou = passado || (data === hoje && somarMeia(b.hora) <= horaAtual);
            return (
              <li key={b.hora}>
                <button
                  class={`slot slot-livre${jaPassou ? ' passado' : ''}${ehAgora(b.hora) ? ' agora' : ''}`}
                  onClick={() => abrirPainel({ tipo: 'atendimento', data, hora: b.hora })}
                >
                  <span class="slot-hora">{b.hora}</span>
                  <span class="slot-corpo">Livre</span>
                  <IconeMais />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CartaoAtendimento({ a, dados, mostrarValores, agora }: { a: Atendimento; dados: Dados; mostrarValores: boolean; agora: boolean }) {
  const { abrirPainel } = useEstado();
  const p = dados.procPorId.get(a.procedimento_id);
  const c = dados.cliPorId.get(a.cliente_id);
  const blocos = Math.max(1, a.duracao_min / PASSO);
  const detalhes = [p?.nome ?? 'Procedimento', formatarDuracao(a.duracao_min), mostrarValores && a.valor > 0 ? formatarValor(a.valor) : null].filter(Boolean);
  return (
    <button
      class={`slot slot-atendimento ${a.situacao}${agora ? ' agora' : ''}`}
      style={{ '--cor': p?.cor ?? 'var(--primaria)', '--blocos': blocos }}
      onClick={() => abrirPainel({ tipo: 'atendimento', id: a.id })}
    >
      <span class="slot-hora">
        {a.inicio}
        <small>até {fimDoAtendimento(a)}</small>
      </span>
      <span class="slot-corpo">
        <strong>{c?.nome ?? 'Cliente'}</strong>
        <small>{detalhes.join(' · ')}</small>
        {ROTULO_SITUACAO[a.situacao] && (
          <span class={`selo ${a.situacao}`}>
            {a.situacao === 'concluido' && <IconeCheck />}
            {ROTULO_SITUACAO[a.situacao]}
          </span>
        )}
      </span>
    </button>
  );
}

/** Botão do dia: bloquear / desbloquear / abrir dia de folga / fechar dia aberto. */
function AcaoDoDia({ data, situacao, temEspecial, dados }: { data: string; situacao: SituacaoDia; temEspecial: boolean; dados: Dados }) {
  const { avisar, perguntar } = useEstado();
  const nomeDia = limpar(fmtDiaMesCurto.format(deDataISO(data)));

  async function bloquear() {
    if (!temAtendimentos(data, dados.atendimentos)) {
      const r = await perguntar(`Bloquear o dia ${nomeDia}?`, [{ valor: 'sim', rotulo: 'Bloquear', estilo: 'primario' }], 'Nenhum horário ficará disponível neste dia.');
      if (!r) return;
      avisar({ texto: 'Dia bloqueado', desfazer: await bloquearDia(data, dados.atendimentos, false) });
      return;
    }
    const n = dados.atendimentos.filter((a) => a.data === data && a.situacao === 'agendado').length;
    const r = await perguntar(
      `Bloquear o dia ${nomeDia}?`,
      [
        { valor: 'restantes', rotulo: 'Só os horários livres', estilo: 'primario' },
        { valor: 'todos', rotulo: n ? `Cancelar ${plural(n, 'agendamento', 'agendamentos')}` : 'Bloquear tudo', estilo: 'perigo' },
      ],
      'Este dia já tem atendimentos marcados. Você quer cancelar os agendamentos já feitos ou bloquear apenas os horários restantes?',
    );
    if (!r) return;
    const desfazer = await bloquearDia(data, dados.atendimentos, r === 'todos');
    avisar({ texto: r === 'todos' ? 'Dia bloqueado e agendamentos cancelados' : 'Horários livres bloqueados', desfazer });
  }

  if (situacao === 'bloqueado') {
    return (
      <button class="botao pequeno" onClick={async () => avisar({ texto: 'Dia desbloqueado', desfazer: await liberarDia(data) })}>
        Desbloquear
      </button>
    );
  }
  if (situacao === 'folga') {
    return (
      <button class="botao pequeno" onClick={async () => avisar({ texto: 'Dia aberto para atendimento', desfazer: await abrirDia(data) })}>
        Abrir este dia
      </button>
    );
  }
  return (
    <span class="linha">
      {temEspecial && (
        <button class="botao pequeno fantasma" onClick={async () => avisar({ texto: 'Dia voltou a ser folga', desfazer: await liberarDia(data) })}>
          Fechar
        </button>
      )}
      <button class="botao pequeno" onClick={bloquear}>
        <IconeCadeado /> Bloquear dia
      </button>
    </span>
  );
}

/* ====================================== SEMANA ====================================== */

function VisaoSemana({ data, hoje, horaAtual, dados, primeiro }: PropsVisao & { primeiro: 0 | 1 }) {
  const ini = inicioDaSemana(data, primeiro);
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(ini, i));
  return (
    <ul class="semana">
      {dias.map((d) => {
        const r = resumoDoDia(d, dados.expediente, dados.especiais, dados.atendimentos, hoje, horaAtual);
        const lista = dados.atendimentos.filter((a) => a.data === d && ocupaHorario(a)).sort((a, b) => a.inicio.localeCompare(b.inicio));
        const estado =
          r.situacao === 'folga' ? 'Folga' : r.situacao === 'bloqueado' ? 'Bloqueado' : d < hoje ? '' : r.vagas ? plural(r.vagas, 'vaga', 'vagas') : 'Sem vagas';
        return (
          <li key={d}>
            <button class={`dia-semana${d === hoje ? ' hoje' : ''}${d < hoje ? ' passado' : ''} ${r.situacao}`} onClick={() => mudarAgenda({ data: d, modo: 'dia' })}>
              <span class="dia-semana-topo">
                <strong>
                  {maiuscula(limpar(fmtSemanaCurta.format(deDataISO(d))))}, {Number(d.slice(8))}
                  {d === hoje && <em> · hoje</em>}
                </strong>
                <span class="dia-semana-estado">
                  {r.situacao === 'aberto' && d >= hoje && <i class={`bola ${r.vagas ? 'com-vaga' : 'sem-vaga'}`} />}
                  {estado}
                </span>
              </span>
              {lista.length > 0 && (
                <span class="dia-semana-lista">
                  {lista.map((a) => (
                    <span key={a.id} class={a.situacao}>
                      <i class="bolinha" style={{ background: dados.procPorId.get(a.procedimento_id)?.cor }} />
                      <b>{a.inicio}</b> {dados.cliPorId.get(a.cliente_id)?.nome ?? 'Cliente'} — {dados.procPorId.get(a.procedimento_id)?.nome ?? ''}
                    </span>
                  ))}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ====================================== MÊS ====================================== */

const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function VisaoMes({ data, hoje, horaAtual, dados, primeiro, mostrarValores }: PropsVisao & { primeiro: 0 | 1; mostrarValores: boolean }) {
  const mes = data.slice(0, 7);
  const datas = datasDoCalendario(data, primeiro);
  const doMes = dados.atendimentos.filter((a) => a.data.startsWith(mes));
  const t = totais(doMes);
  const porProcedimento = dados.procedimentos
    .map((p) => ({ p, n: doMes.filter((a) => a.procedimento_id === p.id && (a.situacao === 'agendado' || a.situacao === 'concluido')).length }))
    .filter((x) => x.n > 0);
  const letras = [...LETRAS.slice(primeiro), ...LETRAS.slice(0, primeiro)];

  return (
    <>
      <div class="mes" role="grid">
        {letras.map((l, i) => (
          <span key={i} class="mes-letra" aria-hidden="true">
            {l}
          </span>
        ))}
        {datas.map((d) => {
          const fora = !d.startsWith(mes);
          if (fora) return <span key={d} class="mes-dia fora" />;
          const r = resumoDoDia(d, dados.expediente, dados.especiais, dados.atendimentos, hoje, horaAtual);
          const futuro = d >= hoje;
          const bola = !futuro ? '' : r.situacao === 'aberto' && r.vagas > 0 ? 'com-vaga' : 'sem-vaga';
          const descricao = `${Number(d.slice(8))}: ${r.atendimentos ? plural(r.atendimentos, 'atendimento', 'atendimentos') : 'sem atendimentos'}${
            futuro ? (bola === 'com-vaga' ? ', com vaga' : ', sem vaga') : ''
          }`;
          return (
            <button key={d} class={`mes-dia${d === hoje ? ' hoje' : ''}${futuro ? '' : ' passado'}`} aria-label={descricao} onClick={() => mudarAgenda({ data: d, modo: 'dia' })}>
              <span class="mes-numero">{Number(d.slice(8))}</span>
              {bola ? <i class={`bola ${bola}`}>{r.atendimentos || ''}</i> : r.atendimentos ? <small>{r.atendimentos}</small> : <i class="bola vazia" />}
            </button>
          );
        })}
      </div>

      <div class="mes-legenda">
        <span>
          <i class="bola com-vaga" /> Com vaga
        </span>
        <span>
          <i class="bola sem-vaga" /> Sem vaga
        </span>
        <span class="dica">O número é a quantidade de atendimentos.</span>
      </div>

      <section class="cartao mes-totais">
        <h2>Resumo do mês</h2>
        <p>
          <strong>{plural(t.quantidade, 'atendimento', 'atendimentos')}</strong>
          {mostrarValores && t.previsto > 0 && (
            <>
              {' '}
              · previsto {formatarValor(t.previsto)} · realizado {formatarValor(t.realizado)}
            </>
          )}
        </p>
        {porProcedimento.length > 0 && (
          <ul class="mes-procedimentos">
            {porProcedimento.map(({ p, n }) => (
              <li key={p.id}>
                <i class="bolinha" style={{ background: p.cor }} /> {p.nome}: <strong>{n}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
