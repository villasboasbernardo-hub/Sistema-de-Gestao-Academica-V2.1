/** O carregamento da LIQ impressa (`RN-DEG-01`): uma frase, e o CSS da rota, que tira a faixa de ambiente. */
import "./impressao.css";

export default function CarregandoALiq() {
  return (
    <p role="status" data-slot="carregando-impressao">
      Montando a LIQ…
    </p>
  );
}
