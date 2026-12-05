// Ajustes → Horário de atendimento: dias da semana, início/fim e almoço. Salva a cada mudança.
import { useState } from 'preact/hooks';
import type { Expediente } from '../../dominio/tipos';
import { gerarHorarios, validarExpediente } from '../../dominio/agenda';
import { salvarRegistro } from '../acoes/agenda';
import { useDadosAgenda } from '../dadosAgenda';
import { useEstado } from '../estado';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const HORAS = [...gerarHorarios('05:00', '23:30'), '23:30'];

function SeletorHora({ valor, aoMudar, rotulo }: { valor: string; aoMudar: (h: string) => void; rotulo: string }) {
  return (
    <select class="campo campo-hora-sel" aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.currentTarget.value)}>
      {HORAS.map((h) => (
        <option key={h} value={h}>
          {h}
        </option>
      ))}
    </select>
  );
}

export function CartaoHorario() {
  const { expediente } = useDadosAgenda();
  const { avisar } = useEstado();
  const [erros, setErros] = useState<string[]>([]);

  async function mudar(parcial: Partial<Expediente>) {
    const novo = { ...expediente, ...parcial };
    const problemas = validarExpediente(novo);
    setErros(problemas);
    if (problemas.length) return;
    const desfazer = await salvarRegistro('expediente', novo);
    avisar({ texto: 'Horário de atendimento salvo', desfazer });
  }

  const alternarDia = (d: number) =>
    mudar({ dias: expediente.dias.includes(d) ? expediente.dias.filter((x) => x !== d) : [...expediente.dias, d].sort() });
  const temAlmoco = !!(expediente.almoco_inicio && expediente.almoco_fim);

  return (
    <section class="cartao">
      <h2>Horário de atendimento</h2>
      <div class="horario">
        <div>
          <span class="rotulo-campo">Dias de atendimento</span>
          <div class="dias-semana">
            {DIAS.map((nome, d) => (
              <button key={d} type="button" aria-pressed={expediente.dias.includes(d)} onClick={() => alternarDia(d)}>
                {nome}
              </button>
            ))}
          </div>
          <p class="dica">Para atender num domingo ou segunda específicos, abra o dia direto na agenda (“Abrir este dia”).</p>
        </div>

        <div>
          <span class="rotulo-campo">Horário</span>
          <div class="linha">
            das <SeletorHora rotulo="Início" valor={expediente.inicio} aoMudar={(inicio) => mudar({ inicio })} /> às{' '}
            <SeletorHora rotulo="Fim" valor={expediente.fim} aoMudar={(fim) => mudar({ fim })} />
          </div>
          <p class="dica">Os horários são de 30 em 30 minutos.</p>
        </div>

        <div>
          <label class="interruptor">
            <input
              type="checkbox"
              checked={temAlmoco}
              onChange={(e) => mudar(e.currentTarget.checked ? { almoco_inicio: '12:00', almoco_fim: '13:00' } : { almoco_inicio: null, almoco_fim: null })}
            />
            <span>Intervalo de almoço</span>
          </label>
          {temAlmoco && (
            <div class="linha" style={{ marginTop: '10px' }}>
              das <SeletorHora rotulo="Início do almoço" valor={expediente.almoco_inicio!} aoMudar={(almoco_inicio) => mudar({ almoco_inicio })} /> às{' '}
              <SeletorHora rotulo="Fim do almoço" valor={expediente.almoco_fim!} aoMudar={(almoco_fim) => mudar({ almoco_fim })} />
            </div>
          )}
        </div>

        {erros.length > 0 && (
          <ul class="erros" role="alert">
            {erros.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
