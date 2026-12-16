/**
 * A ficha do instrutor em leitura, com as seções da v2.0 (`RF-INSTR-10`, `FR-023`, `FR-027.2` e
 * `FR-031` da spec 006; specs 016 e 025 da v2.0).
 *
 * ⚠️ SEM MARCADOR DE CLIENTE, e sem campo nenhum. É a ficha que **todo** perfil que lê instrutor vê;
 * o formulário de edição vem abaixo, na página, só para quem edita. A saída em PDF e a rota de
 * impressão ficam para o Épico 11 (`FR-031`).
 *
 * ⚠️ AS QUATRO SEÇÕES SÃO AS DO FORMULÁRIO — identificação, lotação e vínculo, formação e
 * capacitação, avaliação e preferências —, na mesma ordem. Ler numa ordem e editar noutra faria a
 * pessoa procurar o campo duas vezes.
 *
 * ⚠️ SEM DADO PESSOAL. Identificação civil e residência aparecem só no formulário, e só para quem o
 * banco entrega a visão com porteiro (`FR-032`).
 *
 * ⚠️ O NOME SAI POR `NomeInstrutor`, com o nome de guerra em negrito dentro do nome completo
 * (`FR-019`, `FR-027.2`). Campo vazio é "—", nunca espaço em branco que pareça dado faltando na tela.
 */
import { NomeInstrutor } from "@/components/ciaara/nome-instrutor";
import { rotuloDoRegime } from "@/lib/constantes/instrutor";
import { rotuloDaCategoria } from "@/lib/dominio/categoria-de-instrutor";
import {
  OPCOES_DE_RESERVA,
  opcoesDeEspecialidade,
} from "@/lib/dominio/opcoes-do-cadastro-de-instrutor";
import { partesDaSigla } from "@/lib/dominio/sigla-do-instrutor";
import { CAPACITACOES_DIDATICAS, rotuloDasCapacitacoes } from "@/lib/dominio/capacitacao-didatica";
import type { GradeSemanal } from "@/lib/dominio/disponibilidade-semanal";
import { emBlocosPorCurso } from "@/lib/dominio/habilitacao-por-curso";
import { dataParaLeitura } from "@/lib/formato/data";

import type { ValoresFuncionais } from "../campos";
import { classeDaCelula, ConteudoDaCelula, TabelaDaSemana } from "../TabelaDaSemana";

type Item = { readonly rotulo: string; readonly valor: React.ReactNode };

const texto = (v: string) => (v.trim() === "" ? "—" : v);

function Secao({ titulo, itens }: { readonly titulo: string; readonly itens: readonly Item[] }) {
  return (
    <section className="border-borda rounded-ciaara flex flex-col gap-2 border p-4 text-sm">
      <h2 className="text-texto font-semibold">{titulo}</h2>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {itens.map((item) => (
          <div key={item.rotulo}>
            <dt className="text-texto-suave">{item.rotulo}</dt>
            <dd className="text-texto whitespace-pre-line">{item.valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function GradeEmLeitura({ grade }: { readonly grade: GradeSemanal }) {
  if (Object.keys(grade).length === 0) return "Indiferente em todos os dias";
  return (
    <TabelaDaSemana
      celula={(chave) => (
        <span className={classeDaCelula(grade[chave])}>
          <ConteudoDaCelula disposicao={grade[chave]} />
        </span>
      )}
    />
  );
}

export function FichaEmLeitura({
  id,
  valores: v,
  habilitadas,
  disponibilidade,
}: {
  readonly id: string;
  readonly valores: ValoresFuncionais;
  /** `null` quando o banco ainda não tem a grade, ou a leitura falhou (RN-DEG-01). */
  readonly disponibilidade: GradeSemanal | null;
  /** Disciplinas com vínculo ativo; `null` quando a leitura falhou (`RN-DEG-01`). */
  readonly habilitadas:
    | readonly {
        readonly chave: string;
        readonly nome: string;
        readonly sigla: string;
        /** Sem atribuição que conte no ano mostrado (FR-013.4 da spec 016; NQ-4). */
        readonly soHabilitado?: boolean;
      }[]
    | null;
}) {
  const sigla = partesDaSigla(v.esp_hab_obs);
  const especialidade =
    sigla.especialidade === ""
      ? ""
      : (opcoesDeEspecialidade([sigla.especialidade], v.posto_graduacao)[0]?.rotulo ?? "");
  const reserva = OPCOES_DE_RESERVA.find((o) => o.valor === sigla.reserva)?.rotulo ?? "";
  return (
    <div className="flex flex-col gap-3" data-slot="ficha-do-instrutor">
      <Secao
        titulo="Identificação"
        itens={[
          {
            rotulo: "Nome",
            valor: (
              <NomeInstrutor
                instrutor={{
                  id,
                  pg: v.posto_graduacao,
                  especialidade: v.esp_hab_obs,
                  nomeCompleto: v.nome_completo,
                  nomeDeGuerra: v.nome_guerra === "" ? null : v.nome_guerra,
                }}
              />
            ),
          },
          { rotulo: "Posto/Graduação", valor: texto(v.posto_graduacao) },
          { rotulo: "Especialidade/Habilitação", valor: texto(especialidade) },
          { rotulo: "Reserva ou Quadro Técnico", valor: texto(reserva) },
          { rotulo: "Nome de guerra", valor: texto(v.nome_guerra) },
          { rotulo: "Categoria", valor: texto(rotuloDaCategoria(v.categoria)) },
          { rotulo: "NIP", valor: texto(v.nip) },
          { rotulo: "Data de nascimento", valor: dataParaLeitura(v.data_nascimento) },
          { rotulo: "E-mail", valor: texto(v.email) },
        ]}
      />
      <Secao
        titulo="Lotação e vínculo"
        itens={[
          { rotulo: "Organização militar", valor: texto(v.om) },
          { rotulo: "Departamento/Divisão", valor: texto(v.dep_divisao) },
          { rotulo: "Assunção no setor", valor: dataParaLeitura(v.data_assuncao_setor) },
          { rotulo: "Regime de trabalho", valor: rotuloDoRegime(v.regime_trabalho) },
          { rotulo: "Antiguidade declarada", valor: texto(v.antiguidade_declarada) },
        ]}
      />
      <Secao
        titulo="Formação e capacitação"
        itens={[
          { rotulo: "Escolaridade", valor: texto(v.nivel_escolaridade) },
          { rotulo: "Área de conhecimento", valor: texto(v.area_conhecimento) },
          {
            rotulo: "Formação principal e secundária",
            valor: texto(v.formacao_principal_secundaria),
          },
          {
            rotulo: "Capacitação didática",
            valor: (
              <>
                {rotuloDasCapacitacoes(v.capacitacoes_didaticas.split(","))}
                {/* Spec 020 (C-11): o texto antigo que não casou fica guardado e pede correção à mão. */}
                {v.capacitacao_didatica_a_corrigir.trim() !== "" ? (
                  <span
                    role="status"
                    className="text-atrasado-tinta mt-1 block text-xs"
                    data-slot="capacitacao-a-corrigir"
                  >
                    Capacitação a corrigir: «{v.capacitacao_didatica_a_corrigir.trim()}» — não está
                    na lista ({CAPACITACOES_DIDATICAS.join(", ")}). Marque as capacitações em Editar
                    e apague o texto.
                  </span>
                ) : null}
              </>
            ),
          },
          {
            rotulo: "Início da docência na MB",
            valor: dataParaLeitura(v.data_inicio_docencia_mb),
          },
          {
            rotulo: "Início da docência no CIAARA",
            valor: dataParaLeitura(v.data_inicio_docencia_ciaara),
          },
        ]}
      />
      <Secao
        titulo="Avaliação e preferências"
        itens={[
          {
            rotulo: "Última avaliação de desempenho",
            valor: texto(v.ultima_avaliacao_desempenho),
          },
          { rotulo: "Data da avaliação", valor: dataParaLeitura(v.data_avaliacao_desempenho) },
          ...(disponibilidade === null
            ? []
            : [
                {
                  rotulo: "Preferências e restrições da semana",
                  valor: <GradeEmLeitura grade={disponibilidade} />,
                },
              ]),
          {
            rotulo:
              disponibilidade === null
                ? "Preferências e restrições gerais"
                : "Observações sobre as preferências e restrições",
            valor: texto(v.preferencia),
          },
        ]}
      />
      <section
        className="border-borda rounded-ciaara flex flex-col gap-2 border p-4 text-sm"
        data-slot="disciplinas-habilitadas"
      >
        <h2 className="text-texto font-semibold">Disciplinas habilitadas</h2>
        {habilitadas === null ? (
          <p className="text-texto-suave" role="status">
            Não foi possível ler as habilitações deste instrutor.
          </p>
        ) : habilitadas.length === 0 ? (
          <p className="text-texto-suave">—</p>
        ) : (
          /* Spec 044, item 7: por curso, só o nome da disciplina — sem currículo nem vigência ao lado. */
          emBlocosPorCurso(habilitadas).map(({ sigla, linhas }) => (
            <div key={sigla} data-slot="disciplinas-do-curso">
              <h3 className="text-texto-suave text-xs font-semibold">{sigla}</h3>
              <ul className="text-texto flex flex-col gap-0.5">
                {linhas.map((d) => (
                  <li key={d.chave}>
                    {d.nome}
                    {/* FR-013.4 · NQ-4: a habilitação sem atribuição no ano, por disciplina. */}
                    {d.soHabilitado ? (
                      <span className="text-texto-suave ml-2 text-xs" data-slot="so-habilitado">
                        só habilitado — não gera CH prevista
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
