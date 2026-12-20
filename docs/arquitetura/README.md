# Arquitetura

- `adr/`: decisões difíceis de reverter ou que mudam uma fronteira (modelo em `adr/0000-modelo.md`).
- `revisoes/`: revisões de impacto de pedidos sem spec; com spec, ficam em `specs/<feature>/arquitetura.md`.
- `divida-tecnica.md`: o que se deixou para depois, a dor que causa e quando vale pagar.
- `mapa-de-modulos.md`: os módulos e suas fronteiras (nasce na primeira execução do `/arquitetar`).
- O Arquiteto entra antes do Desenvolvedor se o pedido toca banco, RLS/permissões, autenticação, fronteira de módulo ou contrato entre camadas, e quando o Crítico ou o Fluxo apontam limite estrutural ou gargalo.
