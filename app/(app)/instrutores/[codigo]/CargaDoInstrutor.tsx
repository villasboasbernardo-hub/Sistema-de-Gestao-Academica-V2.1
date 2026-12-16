/**
 * A carga horária do instrutor no ano corrente — somente leitura (`FR-014`, `FR-015`, `RF-INSTR-13`).
 *
 * ⚠️ SEM MARCADOR DE CLIENTE, E SEM CAMPO. As duas grandezas são calculadas pelo banco: a ministrada vem
 * dos lançamentos, e a prevista das atribuições ativas, pela fórmula da T011 (decisão de Bernardo
 * Villas Boas, 15/09/2026) — ano pela data de início prevista, rateio pelo `RN-MAT-05`.
 *
 * ⚠️ A MÉDIA SEMANAL APARECE POR ATRIBUIÇÃO, E NÃO SOMADA. A soma é por semana ISO, só das atribuições
 * que cobrem a mesma semana (decisão de Bernardo Villas Boas, 15/09/2026), e vive em
 * `lib/dominio/carga-semanal.ts`; o alerta de faixa sai no topo da ficha, nomeando a semana.
 *
 * ⚠️ FALHA DE LEITURA É "—", NÃO ZERO (`RN-DEG-01`). Zero afirmaria que não houve aula nem atribuição.
 */
import { semanasEmTexto } from "@/lib/dominio/cronograma/carga-do-instrutor";
import { dataParaLeitura } from "@/lib/formato/data";

export type AtribuicaoPrevista = {
  readonly id: string;
  /**
   * A janela da carga (`janelaDaCarga`, spec 029 `FR-004`): a previsão recortada pelo período da turma — é o que a
   * coluna «Janela prevista» mostra, e não a previsão crua da view.
   */
  readonly inicio: string | null;
  readonly termino: string | null;
  readonly tempos: number;
  readonly semanas: number | null;
  readonly mediaSemanal: number | null;
  /** A média saiu da janela (CH ÷ semanas da janela), por falta de semanas cadastradas — `RN-DIST-02`. */
  readonly mediaDaJanela: boolean;
};

/** Uma disciplina de uma turma: o previsto da atribuição (quando há) e o ministrado, no DSA e fora dele (specs 039 e 040). */
export type LinhaDaCargaDoInstrutor = {
  readonly chave: string;
  readonly disciplina: string;
  readonly curso: string;
  readonly turma: string;
  /** `null` = ministrada sem designação na ficha da turma. */
  readonly atribuicao: AtribuicaoPrevista | null;
  /** `null` quando a leitura dos lançamentos falhou. */
  readonly ministrado: number | null;
  /** Quanto do ministrado é de fora do DSA — dito na célula. */
  readonly foraDoDsa: number;
  /** As segundas-feiras das semanas dadas. */
  readonly semanasDadas: readonly string[];
};

/**
 * A frase junto da CH prevista (FR-013.4 da spec 016; Q-7 e NQ-4, Bernardo Villas Boas, 17/10/2026).
 * ⚠️ Texto fixo, nunca dado: é a regra (`RN-INST-04`) dita a quem lê a lista de habilitações como carga.
 */
export const FRASE_DA_CH_PREVISTA =
  "Habilitação não gera CH prevista; a CH prevista vem da atribuição na turma (Disciplinas da turma).";

const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export function CargaDoInstrutor({
  ano,
  ministrada,
  prevista,
  avisoForaDoDsa,
  linhas,
  soEad = false,
}: {
  readonly ano: number;
  readonly ministrada: number | null;
  readonly prevista: number | null;
  /** De onde são os TA fora do DSA contados aqui (Bernardo Villas Boas, 15/12/2026); `null` quando não há nenhum. */
  readonly avisoForaDoDsa: string | null;
  /** `null` quando a leitura das atribuições falhou. */
  readonly linhas: readonly LinhaDaCargaDoInstrutor[] | null;
  /** A conta só alcança EAD e semipresencial: a carga mostrada é só a dessas turmas (Bloco 25, D-1). */
  readonly soEad?: boolean;
}) {
  const somaPrevista = (linhas ?? []).reduce((s, l) => s + (l.atribuicao?.tempos ?? 0), 0);
  const somaMinistrada = (linhas ?? []).some((l) => l.ministrado === null)
    ? null
    : (linhas ?? []).reduce((s, l) => s + (l.ministrado ?? 0), 0);
  const naoDetalhado =
    ministrada === null || somaMinistrada === null ? 0 : ministrada - somaMinistrada;
  return (
    <section
      aria-labelledby="carga-do-instrutor"
      className="border-borda rounded-ciaara flex flex-col gap-3 border p-4 text-sm"
      data-slot="carga-do-instrutor"
    >
      <h2 id="carga-do-instrutor" className="text-texto font-semibold">
        Carga horária de {ano}
      </h2>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <div>
          <dt className="text-texto-suave">Ministrada no ano</dt>
          <dd className="text-texto" data-slot="carga-ministrada">
            {ministrada === null ? "—" : `${numero(ministrada)} TA`}
          </dd>
        </div>
        <div>
          <dt className="text-texto-suave">Prevista no ano</dt>
          <dd className="text-texto" data-slot="carga-prevista">
            {prevista === null ? "—" : `${numero(prevista)} TA`}
          </dd>
        </div>
      </dl>
      {avisoForaDoDsa ? (
        <p className="text-texto-suave" role="status" data-slot="aviso-fora-do-dsa">
          {avisoForaDoDsa}
        </p>
      ) : null}
      <p className="text-texto-suave text-xs" data-slot="explica-ch-prevista">
        {FRASE_DA_CH_PREVISTA}
      </p>
      {soEad ? (
        <p className="text-texto-suave text-xs" data-slot="carga-so-ead">
          O seu acesso é só a EAD e semipresencial: a carga em turma presencial não aparece aqui.
        </p>
      ) : null}

      {linhas === null ? (
        <p className="text-texto-suave" role="status">
          Não foi possível ler as atribuições deste instrutor.
        </p>
      ) : linhas.length === 0 && naoDetalhado === 0 ? (
        <p className="text-texto-suave" data-slot="sem-atribuicao">
          {soEad
            ? "Nenhuma atribuição ativa nem tempo lançado no ano em turma EAD ou semipresencial."
            : "Nenhuma atribuição ativa nem tempo lançado no ano."}
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {/* Fora da caixa que rola: em tela estreita a legenda quebra em vez de ser cortada (TC-023). */}
          <p id="legenda-da-carga" className="text-texto-suave text-xs">
            Por disciplina e turma: o previsto da atribuição e o que foi ministrado: o lançado no
            DSA (aula, atividade que conta como CHD, prova e vista) e o TA fora do DSA
          </p>
          <div className="overflow-x-auto">
            <table
              className="w-full border-collapse text-sm"
              data-slot="atribuicoes-previstas"
              aria-labelledby="legenda-da-carga"
            >
              <thead>
                <tr className="text-texto-suave text-left">
                  <th className="border-borda border-b px-2 py-1 font-medium">Disciplina</th>
                  <th className="border-borda border-b px-2 py-1 text-right font-medium">
                    Previsto (TA)
                  </th>
                  <th className="border-borda border-b px-2 py-1 text-right font-medium">
                    Ministrado (TA)
                  </th>
                  <th className="border-borda border-b px-2 py-1 font-medium">Turma</th>
                  <th className="border-borda border-b px-2 py-1 font-medium">Janela prevista</th>
                  <th className="border-borda border-b px-2 py-1 text-right font-medium">
                    Semanas previstas
                  </th>
                  <th className="border-borda border-b px-2 py-1 text-right font-medium">
                    Semanas dadas
                  </th>
                  <th className="border-borda border-b px-2 py-1 text-right font-medium">
                    Média semanal prevista
                  </th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.chave} className="border-borda border-b" data-slot="linha-da-carga">
                    <td className="text-texto px-2 py-1">
                      {l.disciplina} ({l.curso})
                      {l.atribuicao === null ? (
                        <span className="text-texto-suave ml-1 text-xs" data-slot="sem-designacao">
                          (sem designação na ficha da turma)
                        </span>
                      ) : null}
                    </td>
                    <td
                      className="text-texto px-2 py-1 text-right tabular-nums"
                      data-slot="previsto-da-disciplina"
                    >
                      {l.atribuicao ? numero(l.atribuicao.tempos) : "—"}
                    </td>
                    <td
                      className="text-texto px-2 py-1 text-right font-semibold tabular-nums"
                      data-slot="ministrado-da-disciplina"
                    >
                      {l.ministrado === null ? "—" : numero(l.ministrado)}
                      {l.ministrado !== null && l.foraDoDsa > 0 ? (
                        <span
                          className="text-texto-suave block text-xs font-normal"
                          data-slot="ministrado-fora-do-dsa"
                        >
                          {numero(l.foraDoDsa)} fora do DSA
                        </span>
                      ) : null}
                    </td>
                    <td className="text-texto px-2 py-1">{l.turma}</td>
                    <td className="text-texto px-2 py-1">
                      {l.atribuicao
                        ? `${dataParaLeitura(l.atribuicao.inicio)} a ${dataParaLeitura(l.atribuicao.termino)}`
                        : "—"}
                    </td>
                    <td className="text-texto px-2 py-1 text-right tabular-nums">
                      {l.atribuicao?.semanas ?? "—"}
                    </td>
                    <td
                      className="text-texto px-2 py-1 text-right tabular-nums"
                      data-slot="semanas-dadas"
                    >
                      {l.ministrado === null ? "—" : l.semanasDadas.length}
                      {l.semanasDadas.length > 0 ? (
                        <span className="text-texto-suave block min-w-48 text-xs">
                          {semanasEmTexto(l.semanasDadas)}
                        </span>
                      ) : null}
                    </td>
                    <td
                      className="text-texto px-2 py-1 text-right tabular-nums"
                      data-slot="media-semanal"
                    >
                      {l.atribuicao?.mediaSemanal == null ? "—" : numero(l.atribuicao.mediaSemanal)}
                      {l.atribuicao?.mediaDaJanela ? (
                        <span
                          className="text-texto-suave ml-1 text-xs"
                          title="Sem semanas cadastradas na disciplina: a carga dividida pelas semanas da janela (RN-DIST-02)."
                        >
                          (pela janela)
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {/* ⚠️ A soma tem de fechar com «Ministrada no ano»; se não fechar, a diferença aparece, nunca some. */}
                {naoDetalhado !== 0 ? (
                  <tr className="border-borda border-b" data-slot="ministrado-nao-detalhado">
                    <td className="text-atrasado-tinta px-2 py-1" colSpan={2}>
                      Contado em «Ministrada no ano» e não encontrado por disciplina
                    </td>
                    <td className="text-atrasado-tinta px-2 py-1 text-right tabular-nums">
                      {numero(naoDetalhado)}
                    </td>
                    <td colSpan={5} />
                  </tr>
                ) : null}
              </tbody>
              <tfoot>
                <tr className="text-texto font-semibold" data-slot="total-da-carga">
                  <td className="px-2 py-1">Total do ano</td>
                  <td className="px-2 py-1 text-right tabular-nums" data-slot="total-previsto">
                    {numero(somaPrevista)}
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums" data-slot="total-ministrado">
                    {somaMinistrada === null ? "—" : numero(somaMinistrada + naoDetalhado)}
                  </td>
                  <td colSpan={5} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/*
        veste: a dica que diz de onde vêm os números — texto fixo, nunca dado. ⚠️ A ordem da janela é a da
        `janelaDaCarga` (spec 029, item 4, FR-004): a previsão, recortada pelo período da turma.
      */}
      <p className="text-texto-tenue text-xs">
        Calculadas a partir do que foi lançado, no DSA e fora dele, e das atribuições ativas; não
        são digitadas. A prevista usa a janela da atribuição — o período da disciplina na turma,
        senão o do currículo, senão o da turma, e nunca fora do período da turma — e reparte a carga
        entre os instrutores designados.
      </p>
    </section>
  );
}
