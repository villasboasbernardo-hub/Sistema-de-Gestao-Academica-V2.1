/** O carregamento da OS impressa (`RN-DEG-01`): uma frase, e o CSS da rota, que tira a faixa de ambiente. */
import "./impressao.css";

export default function CarregandoAOs() {
  return (
    <p role="status" data-slot="carregando-impressao">
      Montando a OS de Instrutoria…
    </p>
  );
}
