/**
 * A folha da OS de Instrutoria — spec 048, `FR-011` e `FR-012`: cabeçalho Marinha/CIAARA, o título, o recorte, a tabela
 * por instrutor (mesclado nas linhas dele) e o espaço para o número e a assinatura.
 *
 * ⚠️ **NÃO HÁ MODELO OFICIAL DE OS NO ACERVO** (spec 028 da v2.0; `RF-PDF-06`): as colunas são as da tela de conferência
 *    da v2.0 mais *Tempos*, como a spec 048 pede. O documento passou a existir por decisão expressa (o pedido da spec 048).
 * Server Component: nenhum marcador de cliente.
 */
import type { OsDeInstrutoria } from "@/lib/dominio/os-de-instrutoria";

export type DocumentoDaOsProps = {
  readonly recorte: string;
  readonly parcial: string | null;
  readonly os: OsDeInstrutoria;
  /** O NIP só para quem emite a OS (agente de segurança, 17/12/2026, SG-03): quem só lê vê a prévia sem ele. */
  readonly comNip?: boolean;
};

export function DocumentoDaOs({ recorte, parcial, os, comNip = true }: DocumentoDaOsProps) {
  return (
    <article className="os-documento" data-slot="os-documento">
      <header className="os-cabecalho">
        <p>MARINHA DO BRASIL</p>
        <p>CENTRO DE INSTRUÇÃO E ADESTRAMENTO ALMIRANTE RADLER DE AQUINO</p>
        <h1>ORDEM DE SERVIÇO DE INSTRUTORIA</h1>
        <p className="os-numero">Nº ________ / ________</p>
        <p className="os-recorte" data-slot="os-recorte">
          {recorte}
        </p>
        {parcial ? (
          <p className="os-parcial" data-slot="os-parcial">
            ({parcial})
          </p>
        ) : null}
      </header>

      {os.blocos.length === 0 ? (
        <p data-slot="os-vazia">Nenhuma aula registrada no período.</p>
      ) : (
        <table className="os-tabela">
          <thead>
            <tr>
              <th>Posto/Grad.</th>
              {comNip ? <th>NIP</th> : null}
              <th>Nome</th>
              <th>Téc. de Ens.</th>
              <th>Início</th>
              <th>Término</th>
              <th>Curso</th>
              <th>Disciplina</th>
              <th>Tempos</th>
            </tr>
          </thead>
          {os.blocos.map((b, n) => (
            <tbody key={n} data-slot="os-instrutor" className="os-bloco">
              {b.linhas.map((l, m) => (
                <tr key={`${m}|${l.curso}|${l.disciplina}`}>
                  {m === 0 ? (
                    <>
                      <td rowSpan={b.linhas.length + 1}>{b.instrutor.pg}</td>
                      {comNip ? <td rowSpan={b.linhas.length + 1}>{b.instrutor.nip}</td> : null}
                      <th scope="rowgroup" rowSpan={b.linhas.length + 1} className="os-nome">
                        {b.instrutor.nome}
                      </th>
                      <td rowSpan={b.linhas.length + 1}>{b.instrutor.tecnicaDeEnsino}</td>
                    </>
                  ) : null}
                  <td>{l.inicio}</td>
                  <td>{l.termino}</td>
                  <td>{l.curso}</td>
                  <td>{l.disciplina}</td>
                  <td className="os-numero-da-celula">{l.tempos}</td>
                </tr>
              ))}
              <tr className="os-total">
                <td colSpan={4}>Total do instrutor</td>
                <td className="os-numero-da-celula" data-slot="os-total-do-instrutor">
                  {b.total}
                </td>
              </tr>
            </tbody>
          ))}
          {/* Num corpo, e não no pé: o pé da tabela se repete em cada página do papel (TC-003). */}
          <tbody>
            <tr className="os-total">
              <td colSpan={comNip ? 8 : 7}>Total geral</td>
              <td className="os-numero-da-celula" data-slot="os-total-geral">
                {os.totalGeral}
              </td>
            </tr>
          </tbody>
        </table>
      )}

      {os.temposSemInstrutor > 0 ? (
        <p className="os-aviso" data-slot="os-sem-instrutor">
          {os.temposSemInstrutor} tempos sem instrutor no período — não entram na OS.
        </p>
      ) : null}

      <footer className="os-assinatura">
        <p>Niterói, RJ, ____ de ____________ de ______.</p>
        <p className="os-linha-de-assinatura">Assinatura</p>
      </footer>
    </article>
  );
}
