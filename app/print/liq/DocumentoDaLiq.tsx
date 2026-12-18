/**
 * A folha da LIQ, no layout do modelo real (Anexo do Of nº 66/2026, LIQ do 3º trimestre de 2026) — spec 048, `FR-002`.
 *
 * ⚠️ **AS COLUNAS E A ORDEM SÃO AS DO MODELO**: seção 1 com oito colunas (P/G · NOME · OM/Dep./Divisão · Data de assunção
 *    no setor (tempo) · Formação Principal e Secundária · Disciplinas habilitadas · Carga Horária Nº Trimestre · Obs) e
 *    seção 2 com cinco (CURSO · DISCIPLINA · PERÍODO · INSTRUTOR(ES) · Observações), o curso mesclado no grupo.
 * ⚠️ **O CABEÇALHO DA TABELA SE REPETE A CADA PÁGINA** pelo `<thead>`, e o "Continuação do anexo…" e o "- x de y -" vêm das
 *    margens da página (`@page`), que só o papel tem.
 * ⚠️ **A OBS SAI VAZIA SEMPRE** (LIQ-2, regra 11): é escrita à mão depois de impressa.
 * Server Component: nenhum marcador de cliente — o documento é só leitura.
 */
import type { GrupoDosSelecionados, LinhaDosHabilitados, Periodo } from "@/lib/dominio/liq";
import { dataParaLeitura } from "@/lib/formato/data";

export type DocumentoDaLiqProps = {
  readonly trimestre: number;
  readonly periodo: Periodo;
  readonly oficio: string;
  readonly habilitados: readonly LinhaDosHabilitados[];
  readonly selecionados: readonly GrupoDosSelecionados[];
  readonly comandante: { readonly nome: string; readonly posto: string };
  /** Q3: com pendência a LIQ sai assim mesmo, como MINUTA, e os lugares vazios saem «a definir» (alerta, não bloqueio). */
  readonly minuta: boolean;
};

/** O texto vai para o `content` de uma regra CSS: aspas e barra invertida escapadas (o ofício já vem limpo). */
function textoCss(texto: string): string {
  return `"${texto.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export function DocumentoDaLiq({
  trimestre,
  periodo,
  oficio,
  habilitados,
  selecionados,
  comandante,
  minuta,
}: DocumentoDaLiqProps) {
  const anexo = `Anexo do Of nº ${oficio}, do CIAARA.`;
  const continuacao = `Continuação do anexo do Of nº ${oficio}, do CIAARA.`;
  return (
    <article className="liq-documento" data-slot="liq-documento">
      <style>{`@page liq { @top-right { content: ${textoCss(continuacao)}; } }
@page liq:first { @top-right { content: ${textoCss(anexo)}; } }`}</style>

      {minuta ? (
        <p className="liq-minuta" data-slot="liq-minuta" role="note">
          MINUTA — há pendências
        </p>
      ) : null}
      <p className="liq-anexo" data-slot="liq-anexo">
        {anexo}
      </p>
      <header className="liq-cabecalho">
        <p>MARINHA DO BRASIL</p>
        <p>CENTRO DE INSTRUÇÃO E ADESTRAMENTO ALMIRANTE RADLER DE AQUINO</p>
        <h1>LISTA DE INSTRUTORES QUALIFICADOS (LIQ)</h1>
      </header>

      <section data-slot="liq-secao-1">
        <h2>1 - Instrutores Habilitados:</h2>
        <table className="liq-tabela">
          <thead>
            <tr>
              <th>P/G</th>
              <th>NOME</th>
              <th>OM/ Dep. / Divisão</th>
              <th>Data de assunção no setor (tempo)</th>
              <th>Formação Principal e Secundária</th>
              <th>Disciplinas habilitadas</th>
              <th>Carga Horária {trimestre}º Trimestre</th>
              <th>Obs:</th>
            </tr>
          </thead>
          <tbody>
            {habilitados.map((h) => (
              <tr key={h.codigo} data-slot="liq-habilitado" data-codigo={h.codigo}>
                <td>{h.pg}</td>
                <td>{h.nome}</td>
                <td>{h.omDivisao}</td>
                <td>
                  {h.assuncao}
                  {h.tempoNoSetor ? (
                    <>
                      <br />({h.tempoNoSetor})
                    </>
                  ) : null}
                </td>
                <td>{h.formacao}</td>
                <td>{h.disciplinas}</td>
                <td>{h.carga}</td>
                <td data-slot="liq-obs">{h.obs}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="liq-notas">
          Notas:
          <br />
          CH - Carga Horária
          <br />
          HA - Hora-Aula
        </p>
      </section>

      <section className="liq-secao-2" data-slot="liq-secao-2">
        <h2>2 - Instrutores Selecionados:</h2>
        {selecionados.length === 0 ? (
          <p data-slot="liq-sem-curso">Sem curso no trimestre.</p>
        ) : (
          <table className="liq-tabela">
            <thead>
              <tr>
                <th>CURSO</th>
                <th>DISCIPLINA</th>
                <th>PERÍODO</th>
                <th>INSTRUTOR(ES)</th>
                <th>Observações</th>
              </tr>
            </thead>
            {selecionados.map((g) => (
              <tbody key={g.curso} className="liq-grupo" data-slot="liq-grupo" data-curso={g.curso}>
                {g.linhas.map((l, n) => (
                  <tr key={`${n}|${l.disciplina}`}>
                    {n === 0 ? (
                      <th scope="rowgroup" rowSpan={g.linhas.length} className="liq-curso">
                        {g.curso}
                      </th>
                    ) : null}
                    <td>{l.disciplina}</td>
                    <td className="liq-periodo">{l.periodo}</td>
                    <td>
                      {l.instrutores.map((i) => (
                        <span key={i.rotulo} className="liq-linha">
                          {i.rotulo}
                        </span>
                      ))}
                    </td>
                    <td>
                      {l.instrutores.map((i) => (
                        <span key={i.rotulo} className="liq-linha">
                          {i.om}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        )}
      </section>

      <footer className="liq-rodape" data-slot="liq-rodape">
        <p>
          A presente lista vigorará no período de {dataParaLeitura(periodo.inicio)} a{" "}
          {dataParaLeitura(periodo.termino)}.
        </p>
        <p className="liq-local">Niterói, RJ, na data da assinatura.</p>
        <div className="liq-assinatura" data-slot="liq-assinatura">
          <p className="liq-nome-do-comandante">{comandante.nome}</p>
          <p>{comandante.posto}</p>
          <p>Comandante</p>
        </div>
      </footer>
    </article>
  );
}
