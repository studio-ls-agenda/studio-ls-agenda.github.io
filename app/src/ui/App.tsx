import type { JSX } from 'preact';
import { useTela, type Tela } from './rotas';
import { MenuLateral } from './layout/MenuLateral';
import { PainelLateral } from './layout/PainelLateral';
import { BotaoNovo, type OpcaoNovo } from './layout/BotaoNovo';
import { AvisoAtualizacao } from './layout/AvisoAtualizacao';
import { AvisoDesfazer } from './componentes/AvisoDesfazer';
import { Dialogo } from './componentes/Dialogo';
import { Abertura } from './componentes/Abertura';
import { ProvedorEstado, useEstado, type Painel } from './estado';
import { TelaAgenda } from './telas/TelaAgenda';
import { TelaClientes, TelaServicos } from './telas/TelaCadastros';
import { TelaAjustes } from './telas/TelaAjustes';
import { FormAtendimento } from './paineis/FormAtendimento';
import { FormCliente } from './paineis/FormCliente';
import { FormProcedimento } from './paineis/FormProcedimento';
import { IconeCalendario, IconeEquipe, IconeSobrancelha } from './icones';
import { useEstadoAgenda } from './dadosAgenda';

/** ► Nova tela: acrescente aqui (e em TELAS/MENU, em rotas.ts). */
const TELA: Record<Tela, () => JSX.Element> = {
  agenda: TelaAgenda,
  clientes: TelaClientes,
  servicos: TelaServicos,
  config: TelaAjustes,
};

/** ► Novo painel: título e conteúdo de cada tipo declarado em estado.tsx. */
function tituloPainel(p: Painel): string {
  switch (p.tipo) {
    case 'atendimento':
      return p.id ? 'Atendimento' : 'Marcar horário';
    case 'cliente':
      return p.id ? 'Cliente' : 'Nova cliente';
    case 'procedimento':
      return p.id ? 'Serviço' : 'Novo serviço';
  }
}

function ConteudoPainel({ painel }: { painel: Painel }) {
  switch (painel.tipo) {
    case 'atendimento':
      return <FormAtendimento id={painel.id} data={painel.data} hora={painel.hora} cliente_id={painel.cliente_id} />;
    case 'cliente':
      return <FormCliente id={painel.id} />;
    case 'procedimento':
      return <FormProcedimento id={painel.id} />;
  }
}

function Estrutura() {
  const tela = useTela();
  const { painel, abrirPainel, fecharPainel } = useEstado();
  const agenda = useEstadoAgenda();
  const Conteudo = TELA[tela];

  /** O "+" de cada tela cria o que faz sentido nela. */
  const opcoesNovo: Record<Tela, OpcaoNovo[]> = {
    agenda: [{ rotulo: 'Marcar horário', Icone: IconeCalendario, acao: () => abrirPainel({ tipo: 'atendimento', data: agenda.data ?? undefined }) }],
    clientes: [{ rotulo: 'Nova cliente', Icone: IconeEquipe, acao: () => abrirPainel({ tipo: 'cliente' }) }],
    servicos: [{ rotulo: 'Novo serviço', Icone: IconeSobrancelha, acao: () => abrirPainel({ tipo: 'procedimento' }) }],
    config: [],
  };

  return (
    <div class="estrutura">
      <MenuLateral atual={tela} />
      <main class="principal">
        <Conteudo />
        <BotaoNovo opcoes={opcoesNovo[tela]} />
      </main>
      {painel && (
        <PainelLateral titulo={tituloPainel(painel)} aoFechar={fecharPainel}>
          <ConteudoPainel painel={painel} />
        </PainelLateral>
      )}
    </div>
  );
}

export function App() {
  return (
    <ProvedorEstado>
      <Estrutura />
      {/* Fora da Estrutura: continuam funcionando se o app ganhar telas fora dela (ex.: login, tela de bloqueio) */}
      <AvisoDesfazer />
      <AvisoAtualizacao />
      <Dialogo />
      <Abertura />
    </ProvedorEstado>
  );
}
