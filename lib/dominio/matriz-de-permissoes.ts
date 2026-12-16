/**
 * A tabela de permissões por perfil (spec 044, item 11): o que cada célula da tela significa na matriz do banco.
 *
 * ⚠️ NENHUMA CÉLULA É ENFEITE. `chave` é um par `recurso:acao` que alguma policy ou função consulta (pgTAP 165 confere um a um no
 *    banco). O que o sistema não separa aparece travado, com o motivo: `junto` repete a célula de que depende, `sempre` vale para
 *    todos e `nao` não existe.
 * ⚠️ «Excluir» e «arquivar» não são ações novas. As funções de exclusão consultam «criar», e arquivar consulta `desativar` ou o
 *    recurso próprio de arquivamento. Criar uma ação que ninguém lê daria um interruptor sem efeito.
 * ⚠️ O que é só do Admin e o que o alcance de EAD nega vêm do banco (`travas_da_matriz`), e não daqui.
 */
export const COLUNAS = [
  { chave: "ver", rotulo: "Visualizar" },
  { chave: "criar", rotulo: "Criar" },
  { chave: "editar", rotulo: "Editar" },
  { chave: "excluir", rotulo: "Excluir" },
  { chave: "arquivar", rotulo: "Arquivar" },
] as const;
export type Coluna = (typeof COLUNAS)[number]["chave"];

export type Celula =
  | { readonly tipo: "chave"; readonly chave: string }
  | { readonly tipo: "junto"; readonly chave: string; readonly motivo: string }
  | { readonly tipo: "sempre"; readonly motivo: string }
  | { readonly tipo: "so_admin"; readonly motivo: string }
  | { readonly tipo: "nao"; readonly motivo: string };

export type Modulo = { readonly rotulo: string; readonly ajuda?: string } & Readonly<
  Record<Coluna, Celula>
>;

const chave = (c: string): Celula => ({ tipo: "chave", chave: c });
const junto = (c: string, motivo: string): Celula => ({ tipo: "junto", chave: c, motivo });
const nao = (motivo = "Esta ação não existe neste módulo."): Celula => ({ tipo: "nao", motivo });
const sempre = (motivo = "Todo usuário vê."): Celula => ({ tipo: "sempre", motivo });
const soAdmin = (motivo = "Só o Admin."): Celula => ({ tipo: "so_admin", motivo });

const EXCLUI_QUEM_CRIA = "Quem cria também exclui: é a mesma permissão.";
const NA_MESMA_PERMISSAO = "É a mesma permissão de editar.";

export const MODULOS: readonly Modulo[] = [
  {
    rotulo: "Cursos",
    ver: chave("cursos:ler"),
    criar: chave("cursos:criar"),
    editar: chave("cursos:editar"),
    excluir: nao("Curso não se exclui: arquiva-se."),
    arquivar: chave("cursos:desativar"),
  },
  {
    rotulo: "Currículos",
    ajuda: "Editar é corrigir o currículo que já tem turma.",
    ver: junto("cursos:ler", "Vê o currículo quem vê o curso."),
    criar: junto("cursos:editar", "Cria currículo quem edita o curso."),
    editar: chave("correcao_de_curriculo:editar"),
    excluir: nao("Currículo não se exclui: arquiva-se."),
    arquivar: chave("arquivamento_de_curriculo:editar"),
  },
  {
    rotulo: "Disciplinas e unidades de ensino",
    ver: chave("disciplinas:ler"),
    criar: chave("disciplinas:criar"),
    editar: chave("disciplinas:editar"),
    excluir: junto("disciplinas:criar", EXCLUI_QUEM_CRIA),
    arquivar: nao("Disciplina não se arquiva sozinha: arquiva-se o currículo."),
  },
  {
    rotulo: "Regimes de horário",
    ver: junto("cursos:ler", "Vê o regime quem vê o curso."),
    criar: chave("horarios:criar"),
    editar: chave("horarios:editar"),
    excluir: junto("horarios:criar", EXCLUI_QUEM_CRIA),
    arquivar: chave("horarios:desativar"),
  },
  {
    rotulo: "Turmas",
    ajuda: "Excluir vale só para a turma sem lançamento.",
    ver: chave("turmas:ler"),
    criar: chave("turmas:criar"),
    editar: chave("turmas:editar"),
    excluir: junto("turmas:criar", EXCLUI_QUEM_CRIA),
    arquivar: chave("arquivamento_de_turma:editar"),
  },
  {
    rotulo: "Turmas com lançamentos",
    ver: junto("turmas:ler", "É a mesma permissão de ver turmas."),
    criar: nao(),
    editar: nao(),
    excluir: chave("exclusao_de_turma_com_registros:editar"),
    arquivar: junto("arquivamento_de_turma:editar", "É a mesma permissão de arquivar turmas."),
  },
  {
    rotulo: "DSA",
    ver: chave("registros_aula:ler"),
    criar: chave("registros_aula:criar"),
    editar: chave("registros_aula:editar"),
    excluir: nao("Lançamento do DSA não se exclui: cancela-se, com a permissão de editar."),
    arquivar: nao(),
  },
  {
    rotulo: "DSA: publicar",
    ajuda: "Publicar a semana e a alteração. Salvar é do DSA.",
    ver: junto("registros_aula:ler", "Vê quem vê o DSA."),
    criar: junto("publicacao_do_dsa:editar", NA_MESMA_PERMISSAO),
    editar: chave("publicacao_do_dsa:editar"),
    excluir: nao("Publicação não se exclui."),
    arquivar: nao(),
  },
  {
    rotulo: "TA fora do DSA",
    ver: junto("registros_aula:ler", "Vê quem vê o DSA."),
    criar: junto("ta_fora_do_dsa:editar", NA_MESMA_PERMISSAO),
    editar: chave("ta_fora_do_dsa:editar"),
    excluir: nao("Não se exclui: desfaz-se, com a permissão de editar."),
    arquivar: nao(),
  },
  {
    rotulo: "Previsto no PROENS",
    ver: sempre("Vê quem alcança a turma."),
    criar: junto("previsto_proens:editar", NA_MESMA_PERMISSAO),
    editar: chave("previsto_proens:editar"),
    excluir: nao(),
    arquivar: nao(),
  },
  {
    rotulo: "Avaliações",
    ver: chave("avaliacoes:ler"),
    criar: chave("avaliacoes:criar"),
    editar: chave("avaliacoes:editar"),
    excluir: nao("Avaliação não se exclui: cancela-se, com a permissão de editar."),
    arquivar: nao(),
  },
  {
    rotulo: "Avaliações: quantidade arbitrada",
    ver: junto("avaliacoes:ler", "Vê quem vê as avaliações."),
    criar: junto("avaliacoes_curriculo_arbitrado:editar", NA_MESMA_PERMISSAO),
    editar: chave("avaliacoes_curriculo_arbitrado:editar"),
    excluir: nao(),
    arquivar: nao(),
  },
  {
    rotulo: "Avaliações: juntar numa aplicação",
    ver: junto("avaliacoes:ler", "Vê quem vê as avaliações."),
    criar: junto("avaliacoes_juntar_sessao:editar", NA_MESMA_PERMISSAO),
    editar: chave("avaliacoes_juntar_sessao:editar"),
    excluir: nao(),
    arquivar: nao(),
  },
  {
    rotulo: "Instrutores",
    ajuda: "Marcar as disciplinas habilitadas, também no cadastro novo, é Editar.",
    ver: chave("instrutores:ler"),
    criar: chave("instrutores:criar"),
    editar: chave("instrutores:editar"),
    excluir: junto("instrutores:criar", EXCLUI_QUEM_CRIA),
    arquivar: junto("instrutores:editar", "Desativa quem edita: é a mesma permissão."),
  },
  {
    rotulo: "Habilitar instrutor pela turma",
    ver: junto("instrutores:ler", "Vê quem vê os instrutores."),
    criar: chave("habilitacao_pela_turma:criar"),
    editar: nao(),
    excluir: nao("A habilitação se retira na ficha do instrutor."),
    arquivar: nao(),
  },
  {
    rotulo: "Atividades das turmas",
    ver: chave("atividades_nao_letivas:ler"),
    criar: chave("atividades_nao_letivas:criar"),
    editar: chave("atividades_nao_letivas:editar"),
    excluir: nao("Atividade não se exclui: cancela-se, com a permissão de editar."),
    arquivar: nao(),
  },
  {
    rotulo: "Atividades de todas as turmas",
    ver: junto("atividades_nao_letivas:ler", "Vê quem vê as atividades."),
    criar: chave("atividades_globais:criar"),
    editar: junto("atividades_globais:criar", "Quem cria também edita: é a mesma permissão."),
    excluir: nao("Atividade não se exclui: cancela-se."),
    arquivar: nao(),
  },
  {
    rotulo: "Atividades previstas",
    ajuda: "APOINST planejada e marcação à mão.",
    ver: junto("atividades_nao_letivas:ler", "Vê quem vê as atividades."),
    criar: junto("planejamento_de_atividades:editar", NA_MESMA_PERMISSAO),
    editar: chave("planejamento_de_atividades:editar"),
    excluir: nao(),
    arquivar: nao(),
  },
  {
    rotulo: "APOINST do PROENS",
    ver: junto("atividades_nao_letivas:ler", "Vê quem vê as atividades."),
    criar: junto("apoinst_eventos:editar", NA_MESMA_PERMISSAO),
    editar: chave("apoinst_eventos:editar"),
    excluir: nao("APOINST não se exclui: cancela-se."),
    arquivar: nao(),
  },
  {
    rotulo: "Calendário",
    ver: sempre(),
    criar: chave("calendario:criar"),
    editar: chave("calendario:editar"),
    excluir: soAdmin("Só o Admin exclui linha do calendário."),
    arquivar: nao(),
  },
  {
    rotulo: "Licença de todas as turmas",
    ajuda: "Editar é desfazer. Parar parte do dia pede também Atividades das turmas: Criar.",
    ver: sempre(),
    criar: chave("licenca_de_todas_as_turmas:criar"),
    editar: chave("licenca_de_todas_as_turmas:editar"),
    excluir: nao("A licença se desfaz, com a permissão de editar."),
    arquivar: nao(),
  },
  {
    rotulo: "Cronograma",
    ajuda: "Levar o período à turma pede também Disciplinas: Editar.",
    ver: chave("cronograma:ler"),
    criar: junto("cronograma:editar", NA_MESMA_PERMISSAO),
    editar: chave("cronograma:editar"),
    excluir: nao(),
    arquivar: nao(),
  },
  {
    rotulo: "Salas, tipos de atividade e alertas",
    ver: sempre(),
    criar: chave("parametros:criar"),
    editar: chave("parametros:editar"),
    excluir: junto("parametros:criar", EXCLUI_QUEM_CRIA),
    arquivar: junto("parametros:editar", "Desativa quem edita: é a mesma permissão."),
  },
  {
    rotulo: "Auditoria",
    ver: chave("auditoria:ler"),
    criar: nao("A auditoria só o sistema escreve."),
    editar: nao("A auditoria não se altera."),
    excluir: nao("A auditoria não se apaga."),
    arquivar: nao(),
  },
  {
    rotulo: "Usuários",
    ver: chave("usuarios:ler"),
    criar: soAdmin(),
    editar: soAdmin(),
    excluir: soAdmin(),
    arquivar: soAdmin(),
  },
  {
    rotulo: "Permissões dos perfis",
    ver: sempre("Todo usuário vê esta tabela."),
    criar: nao(),
    editar: soAdmin(),
    excluir: nao(),
    arquivar: nao(),
  },
];

/** Os pares da matriz que nenhuma tela oferece, e por quê. Par novo na matriz sem linha aqui nem em `MODULOS` falha no teste. */
export const PARES_SEM_CELULA: Readonly<Record<string, string>> = {
  "planejamento_anual:ler": "a tabela existe, e nenhuma tela a usa",
  "planejamento_anual:criar": "a tabela existe, e nenhuma tela a usa",
  "planejamento_anual:editar": "a tabela existe, e nenhuma tela a usa",
  "horarios:ler": "nenhuma policy consulta: o regime se lê com `cursos:ler`",
  "usuarios:criar": "a policy consulta o perfil Admin, e não a matriz",
  "usuarios:editar": "a policy consulta o perfil Admin, e não a matriz",
  "usuarios:desativar": "a policy consulta o perfil Admin, e não a matriz",
};

/**
 * A permissão que só tem efeito junto com outra, porque o BANCO confere as duas (além de «visualizar», que toda escrita pede).
 *
 * ⚠️ Lido das policies e das funções em 16/12/2026. O pgTAP 165 confere que nenhum perfil nasce com a primeira sem a segunda, e a
 *    unidade, que a lista de lá é esta.
 */
export const DEPENDE_DE: Readonly<Record<string, readonly string[]>> = {
  /* `app.habilitar_na_turma` põe o instrutor na turma, que é `disciplinas:editar`. */
  "habilitacao_pela_turma:criar": ["disciplinas:editar"],
  /* A correção é um gatilho sobre a edição: sem ela, não há o que corrigir. */
  "correcao_de_curriculo:editar": ["disciplinas:editar"],
  /* A quantidade arbitrada é linha de `avaliacoes_curriculo`. */
  "avaliacoes_curriculo_arbitrado:editar": ["disciplinas:editar"],
  /* Juntar grava a sessão de aplicação. */
  "avaliacoes_juntar_sessao:editar": ["avaliacoes:editar"],
  /* O curso nasce com o regime de horário. */
  "cursos:criar": ["horarios:criar"],
  /* Arquivar o curso ou o regime é uma edição dele, conferida a mais por gatilho. */
  "cursos:desativar": ["cursos:editar"],
  "horarios:desativar": ["horarios:editar"],
  /* A atividade de todas as turmas passa antes pela permissão da atividade comum. */
  "atividades_globais:criar": ["atividades_nao_letivas:criar", "atividades_nao_letivas:editar"],
};

/** As chaves que a tela grava. */
export const CHAVES_DA_TELA: readonly string[] = [
  ...new Set(
    MODULOS.flatMap((m) => COLUNAS.map((c) => m[c.chave])).flatMap((c) =>
      c.tipo === "chave" ? [c.chave] : [],
    ),
  ),
];

export type Concedidas = ReadonlySet<string>;
/** `recurso:acao` → por que o perfil não pode tê-la mudada. */
export type Travas = ReadonlyMap<string, string>;

const MOTIVO_DA_TRAVA: Readonly<Record<string, string>> = {
  admin: "O Admin tem todas as permissões, e elas não mudam.",
  so_admin: "Só o Admin muda isto.",
  escopo_ead: "Vale para todas as turmas, e este perfil só alcança EAD e semipresencial.",
};

export type EstadoDaCelula = {
  readonly ligada: boolean;
  /** Ausente quando a célula se edita. */
  readonly motivo?: string;
  /** A ação existe no módulo? `false` desenha um traço, e não uma célula desligada. */
  readonly existe: boolean;
  readonly chave?: string;
};

export function estadoDaCelula(
  celula: Celula,
  concedidas: Concedidas,
  travas: Travas,
  ehAdmin: boolean,
): EstadoDaCelula {
  switch (celula.tipo) {
    case "nao":
      return { ligada: false, existe: false, motivo: celula.motivo };
    case "sempre":
      return { ligada: true, existe: true, motivo: celula.motivo };
    case "so_admin":
      return { ligada: ehAdmin, existe: true, motivo: celula.motivo };
    case "junto":
      return { ligada: concedidas.has(celula.chave), existe: true, motivo: celula.motivo };
    case "chave": {
      const trava = travas.get(celula.chave);
      const ligada = concedidas.has(celula.chave);
      return trava === undefined
        ? { ligada, existe: true, chave: celula.chave }
        : { ligada, existe: true, motivo: MOTIVO_DA_TRAVA[trava] ?? "Esta permissão não muda." };
    }
  }
}

const chaveDe = (c: Celula) => (c.tipo === "chave" || c.tipo === "junto" ? c.chave : null);
/** As chaves do módulo fora de «visualizar». */
const escritasDe = (m: Modulo) =>
  COLUNAS.flatMap((c) => {
    const celula = m[c.chave];
    return c.chave !== "ver" && celula.tipo === "chave" ? [celula.chave] : [];
  });

/** Tudo de que a permissão precisa para valer: visualizar o módulo e as de `DEPENDE_DE`. */
export function requisitosDe(alvo: string): readonly string[] {
  const deVer = MODULOS.flatMap((m) => {
    const ver = chaveDe(m.ver);
    return ver !== null && escritasDe(m).includes(alvo) ? [ver] : [];
  });
  return [...deVer, ...(DEPENDE_DE[alvo] ?? [])];
}

/**
 * Liga ou desliga uma permissão e o que vem junto: ligar liga tudo de que ela depende, e desligar desliga tudo o que depende dela.
 *
 * Sem isso a pessoa teria o botão de editar numa tela que não abre, ou uma permissão ligada que o banco recusa.
 */
export function mudarPermissao(
  concedidas: Concedidas,
  travas: Travas,
  alvo: string,
  ligar: boolean,
): Concedidas {
  if (travas.has(alvo)) return concedidas;
  const nova = new Set(concedidas);
  const pendentes = [alvo];
  const vistas = new Set<string>();
  for (let c = pendentes.pop(); c !== undefined; c = pendentes.pop()) {
    if (vistas.has(c)) continue;
    vistas.add(c);
    if (!travas.has(c)) {
      if (ligar) nova.add(c);
      else nova.delete(c);
    }
    const atual = c;
    pendentes.push(
      ...(ligar
        ? requisitosDe(atual)
        : CHAVES_DA_TELA.filter((outra) => requisitosDe(outra).includes(atual))),
    );
  }
  return nova;
}

/** «Só visualização» e «Todas as permissões»: o que está travado fica como está. */
export function aplicarConjunto(
  concedidas: Concedidas,
  travas: Travas,
  qual: "so_ver" | "todas",
): Concedidas {
  const deVer = new Set(MODULOS.map((m) => chaveDe(m.ver)));
  const nova = new Set(concedidas);
  for (const c of CHAVES_DA_TELA) {
    if (travas.has(c)) continue;
    if (qual === "todas" || deVer.has(c)) nova.add(c);
    else nova.delete(c);
  }
  return nova;
}

/** O que muda de um conjunto para o outro, só nas chaves da tela. */
export function diferencas(antes: Concedidas, depois: Concedidas) {
  return CHAVES_DA_TELA.filter((c) => antes.has(c) !== depois.has(c)).map((c) => ({
    chave: c,
    permitido: depois.has(c),
  }));
}

/** O nome que a pessoa lê para uma chave: «Turmas: Arquivar». */
export function nomeDaChave(alvo: string): string {
  for (const m of MODULOS)
    for (const c of COLUNAS) {
      const celula = m[c.chave];
      if (celula.tipo === "chave" && celula.chave === alvo) return `${m.rotulo}: ${c.rotulo}`;
    }
  return alvo;
}
