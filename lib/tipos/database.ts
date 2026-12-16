export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      acessos_de_conta: {
        Row: {
          id: string;
          ocorrido_em: string;
          usuario_id: string;
        };
        Insert: {
          id?: string;
          ocorrido_em?: string;
          usuario_id: string;
        };
        Update: {
          id?: string;
          ocorrido_em?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      aec_previstas_curriculo: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          disciplina_id: string | null;
          do_proens: boolean;
          editado_em: string | null;
          editado_por: string | null;
          fonte_arquivo: string | null;
          fonte_pagina: string | null;
          id: string;
          linhagem_id: string;
          nome: string;
          obrigatoria: boolean;
          observacao: string | null;
          ordem: number;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          ta_previstos: number | null;
          tipo_atividade_id: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id: string;
          curso_id: string;
          disciplina_id?: string | null;
          do_proens?: boolean;
          editado_em?: string | null;
          editado_por?: string | null;
          fonte_arquivo?: string | null;
          fonte_pagina?: string | null;
          id?: string;
          linhagem_id?: string;
          nome: string;
          obrigatoria?: boolean;
          observacao?: string | null;
          ordem?: number;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_previstos?: number | null;
          tipo_atividade_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id?: string;
          curso_id?: string;
          disciplina_id?: string | null;
          do_proens?: boolean;
          editado_em?: string | null;
          editado_por?: string | null;
          fonte_arquivo?: string | null;
          fonte_pagina?: string | null;
          id?: string;
          linhagem_id?: string;
          nome?: string;
          obrigatoria?: boolean;
          observacao?: string | null;
          ordem?: number;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_previstos?: number | null;
          tipo_atividade_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "aec_previstas_curriculo_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "aec_previstas_curriculo_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "aec_previstas_curriculo_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "aec_previstas_curriculo_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "aec_previstas_curriculo_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "aec_previstas_curriculo_tipo_atividade_id_fkey";
            columns: ["tipo_atividade_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "aec_previstas_do_curriculo_do_curso_fk";
            columns: ["curriculo_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "curriculos";
            referencedColumns: ["id", "curso_id"];
          },
        ];
      };
      ajustes_de_avaliacao: {
        Row: {
          autor_nome: string | null;
          avaliacao_curriculo_id: string | null;
          avaliacao_id: string | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          data_aplicacao: string | null;
          data_vista: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          justificativa: string;
          origem_migracao_v1: string | null;
          situacao: string;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Insert: {
          autor_nome?: string | null;
          avaliacao_curriculo_id?: string | null;
          avaliacao_id?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data_aplicacao?: string | null;
          data_vista?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          justificativa: string;
          origem_migracao_v1?: string | null;
          situacao: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Update: {
          autor_nome?: string | null;
          avaliacao_curriculo_id?: string | null;
          avaliacao_id?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data_aplicacao?: string | null;
          data_vista?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          justificativa?: string;
          origem_migracao_v1?: string | null;
          situacao?: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ajustes_de_avaliacao_avaliacao_curriculo_id_fkey";
            columns: ["avaliacao_curriculo_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes_curriculo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_avaliacao_id_fkey";
            columns: ["avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_avaliacao_id_fkey";
            columns: ["avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "vw_avaliacoes_situacao";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ajustes_de_avaliacao_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      alocacoes_de_sala: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          fim: string;
          id: string;
          importacao_id: string | null;
          inicio: string;
          observacao: string | null;
          origem: string;
          origem_migracao_v1: string | null;
          sala_id: string;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          fim: string;
          id?: string;
          importacao_id?: string | null;
          inicio: string;
          observacao?: string | null;
          origem?: string;
          origem_migracao_v1?: string | null;
          sala_id: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          fim?: string;
          id?: string;
          importacao_id?: string | null;
          inicio?: string;
          observacao?: string | null;
          origem?: string;
          origem_migracao_v1?: string | null;
          sala_id?: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "alocacoes_de_sala_importacao_id_fkey";
            columns: ["importacao_id"];
            isOneToOne: false;
            referencedRelation: "cronograma_importacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "alocacoes_de_sala_sala_id_fkey";
            columns: ["sala_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "alocacoes_de_sala_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "alocacoes_de_sala_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "alocacoes_de_sala_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "alocacoes_de_sala_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "alocacoes_de_sala_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "alocacoes_de_sala_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      apoinst_eventos: {
        Row: {
          ano: number;
          atividade: string;
          clg_m3: number | null;
          codigo: string;
          comissao: string;
          conjugada_com: number | null;
          criado_em: string;
          criado_por: string | null;
          curso_proens: string | null;
          custo_reais: number | null;
          dias: number | null;
          dias_de_mar: number | null;
          diretiva: string | null;
          editado_em: string | null;
          editado_por: string | null;
          epoca_fim: string;
          epoca_inicio: string;
          epoca_texto: string;
          fim_planejado: string | null;
          fonte: string | null;
          id: string;
          inicio_planejado: string | null;
          justificativa: string | null;
          meios: string | null;
          numero: number;
          observacoes: string | null;
          origem_migracao_v1: string | null;
          pernoite: boolean | null;
          prioridade: number | null;
          situacao_manual: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tipo: string;
        };
        Insert: {
          ano: number;
          atividade: string;
          clg_m3?: number | null;
          codigo?: string;
          comissao: string;
          conjugada_com?: number | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_proens?: string | null;
          custo_reais?: number | null;
          dias?: number | null;
          dias_de_mar?: number | null;
          diretiva?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          epoca_fim: string;
          epoca_inicio: string;
          epoca_texto: string;
          fim_planejado?: string | null;
          fonte?: string | null;
          id?: string;
          inicio_planejado?: string | null;
          justificativa?: string | null;
          meios?: string | null;
          numero: number;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          pernoite?: boolean | null;
          prioridade?: number | null;
          situacao_manual?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo: string;
        };
        Update: {
          ano?: number;
          atividade?: string;
          clg_m3?: number | null;
          codigo?: string;
          comissao?: string;
          conjugada_com?: number | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_proens?: string | null;
          custo_reais?: number | null;
          dias?: number | null;
          dias_de_mar?: number | null;
          diretiva?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          epoca_fim?: string;
          epoca_inicio?: string;
          epoca_texto?: string;
          fim_planejado?: string | null;
          fonte?: string | null;
          id?: string;
          inicio_planejado?: string | null;
          justificativa?: string | null;
          meios?: string | null;
          numero?: number;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          pernoite?: boolean | null;
          prioridade?: number | null;
          situacao_manual?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo?: string;
        };
        Relationships: [];
      };
      apoinst_eventos_turmas: {
        Row: {
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          evento_id: string;
          id: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Insert: {
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          evento_id: string;
          id?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Update: {
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          evento_id?: string;
          id?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "apoinst_eventos_turmas_evento_id_fkey";
            columns: ["evento_id"];
            isOneToOne: false;
            referencedRelation: "apoinst_eventos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_eventos_turmas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_eventos_turmas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_eventos_turmas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_eventos_turmas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_eventos_turmas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_eventos_turmas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      apoinst_planejadas: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          disciplina_id: string;
          editado_em: string | null;
          editado_por: string | null;
          evento_id: string | null;
          fim_previsto: string;
          id: string;
          inicio_previsto: string;
          instrutor_id: string;
          nome: string;
          observacao: string | null;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          ta_previstos: number;
          turma_id: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          evento_id?: string | null;
          fim_previsto: string;
          id?: string;
          inicio_previsto: string;
          instrutor_id: string;
          nome: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_previstos: number;
          turma_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          evento_id?: string | null;
          fim_previsto?: string;
          id?: string;
          inicio_previsto?: string;
          instrutor_id?: string;
          nome?: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_previstos?: number;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "apoinst_planejadas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_evento_id_fkey";
            columns: ["evento_id"];
            isOneToOne: false;
            referencedRelation: "apoinst_eventos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "apoinst_planejadas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      arquivo_avaliacoes_v1: {
        Row: {
          arquivado_em: string;
          arquivado_por: string | null;
          avaliacao_destino_codigo_v1: string | null;
          avaliacao_destino_id: string | null;
          codigo: string;
          conteudo_resumo_v1: string | null;
          data: string | null;
          disciplina_codigo_v1: string | null;
          id: string;
          instrutor_codigo_v1: string | null;
          local_v1: string | null;
          metodologia_v1: string | null;
          observacao_migracao: string | null;
          observacoes_v1: string | null;
          registrado_em_v1: string | null;
          registrado_por_v1: string | null;
          ta_inicial_v1: number | null;
          tempos_consumidos_v1: number | null;
          tipo_atividade_v1: string | null;
          turma_codigo_v1: string | null;
        };
        Insert: {
          arquivado_em?: string;
          arquivado_por?: string | null;
          avaliacao_destino_codigo_v1?: string | null;
          avaliacao_destino_id?: string | null;
          codigo: string;
          conteudo_resumo_v1?: string | null;
          data?: string | null;
          disciplina_codigo_v1?: string | null;
          id?: string;
          instrutor_codigo_v1?: string | null;
          local_v1?: string | null;
          metodologia_v1?: string | null;
          observacao_migracao?: string | null;
          observacoes_v1?: string | null;
          registrado_em_v1?: string | null;
          registrado_por_v1?: string | null;
          ta_inicial_v1?: number | null;
          tempos_consumidos_v1?: number | null;
          tipo_atividade_v1?: string | null;
          turma_codigo_v1?: string | null;
        };
        Update: {
          arquivado_em?: string;
          arquivado_por?: string | null;
          avaliacao_destino_codigo_v1?: string | null;
          avaliacao_destino_id?: string | null;
          codigo?: string;
          conteudo_resumo_v1?: string | null;
          data?: string | null;
          disciplina_codigo_v1?: string | null;
          id?: string;
          instrutor_codigo_v1?: string | null;
          local_v1?: string | null;
          metodologia_v1?: string | null;
          observacao_migracao?: string | null;
          observacoes_v1?: string | null;
          registrado_em_v1?: string | null;
          registrado_por_v1?: string | null;
          ta_inicial_v1?: number | null;
          tempos_consumidos_v1?: number | null;
          tipo_atividade_v1?: string | null;
          turma_codigo_v1?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "arquivo_avaliacoes_v1_avaliacao_destino_id_fkey";
            columns: ["avaliacao_destino_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "arquivo_avaliacoes_v1_avaliacao_destino_id_fkey";
            columns: ["avaliacao_destino_id"];
            isOneToOne: false;
            referencedRelation: "vw_avaliacoes_situacao";
            referencedColumns: ["id"];
          },
        ];
      };
      atividades_nao_letivas: {
        Row: {
          apoinst_evento_id: string | null;
          apoinst_id: string | null;
          atividade_prevista_id: string | null;
          bloqueia_aula: boolean;
          categoria_normativa: Database["public"]["Enums"]["categoria_normativa"];
          codigo: string;
          compoe_cht: boolean | null;
          conta_como: string | null;
          criado_em: string;
          criado_por: string | null;
          data: string;
          descricao: string | null;
          disciplina_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          escopo: Database["public"]["Enums"]["escopo_atividade"];
          id: string;
          instrutor_id: string | null;
          local: string | null;
          observacoes: string | null;
          origem_migracao_v1: string | null;
          outros_instrutores: string[];
          quantidade_alunos: number | null;
          rascunho_de: string | null;
          rascunho_exclui: boolean;
          responsavel_externo: string | null;
          responsavel_externo_om: string | null;
          salvo: boolean;
          status: Database["public"]["Enums"]["status_registro"];
          subtipo: string | null;
          ta_final: number | null;
          ta_inicial: number | null;
          tempos_consumidos: number | null;
          tipo_atividade_id: string | null;
          tipo_legado_v1: string | null;
          tipo_parada_id: string | null;
          turma_id: string | null;
        };
        Insert: {
          apoinst_evento_id?: string | null;
          apoinst_id?: string | null;
          atividade_prevista_id?: string | null;
          bloqueia_aula?: boolean;
          categoria_normativa: Database["public"]["Enums"]["categoria_normativa"];
          codigo: string;
          compoe_cht?: boolean | null;
          conta_como?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          data: string;
          descricao?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          escopo?: Database["public"]["Enums"]["escopo_atividade"];
          id?: string;
          instrutor_id?: string | null;
          local?: string | null;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          outros_instrutores?: string[];
          quantidade_alunos?: number | null;
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          responsavel_externo?: string | null;
          responsavel_externo_om?: string | null;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          subtipo?: string | null;
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
          tipo_atividade_id?: string | null;
          tipo_legado_v1?: string | null;
          tipo_parada_id?: string | null;
          turma_id?: string | null;
        };
        Update: {
          apoinst_evento_id?: string | null;
          apoinst_id?: string | null;
          atividade_prevista_id?: string | null;
          bloqueia_aula?: boolean;
          categoria_normativa?: Database["public"]["Enums"]["categoria_normativa"];
          codigo?: string;
          compoe_cht?: boolean | null;
          conta_como?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          data?: string;
          descricao?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          escopo?: Database["public"]["Enums"]["escopo_atividade"];
          id?: string;
          instrutor_id?: string | null;
          local?: string | null;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          outros_instrutores?: string[];
          quantidade_alunos?: number | null;
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          responsavel_externo?: string | null;
          responsavel_externo_om?: string | null;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          subtipo?: string | null;
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
          tipo_atividade_id?: string | null;
          tipo_legado_v1?: string | null;
          tipo_parada_id?: string | null;
          turma_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "atividades_nao_letivas_apoinst_evento_id_fkey";
            columns: ["apoinst_evento_id"];
            isOneToOne: false;
            referencedRelation: "apoinst_eventos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_apoinst_id_fkey";
            columns: ["apoinst_id"];
            isOneToOne: false;
            referencedRelation: "apoinst_planejadas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_atividade_prevista_id_fkey";
            columns: ["atividade_prevista_id"];
            isOneToOne: false;
            referencedRelation: "aec_previstas_curriculo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_rascunho_de_fkey";
            columns: ["rascunho_de"];
            isOneToOne: false;
            referencedRelation: "atividades_nao_letivas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_tipo_atividade_id_fkey";
            columns: ["tipo_atividade_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_tipo_parada_id_fkey";
            columns: ["tipo_parada_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "atividades_nao_letivas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      auditoria_de_conta: {
        Row: {
          acao: string;
          autor_id: string;
          conta_alvo_codigo: string;
          conta_alvo_id: string;
          id: string;
          ocorrido_em: string;
        };
        Insert: {
          acao: string;
          autor_id: string;
          conta_alvo_codigo: string;
          conta_alvo_id: string;
          id?: string;
          ocorrido_em?: string;
        };
        Update: {
          acao?: string;
          autor_id?: string;
          conta_alvo_codigo?: string;
          conta_alvo_id?: string;
          id?: string;
          ocorrido_em?: string;
        };
        Relationships: [];
      };
      avaliacoes: {
        Row: {
          avaliacao_curriculo_id: string | null;
          codigo: string;
          conciliacao_migracao: Database["public"]["Enums"]["conciliacao_migracao"] | null;
          conteudo_resumo: string | null;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          data_avaliacao: string;
          data_vista_prova: string | null;
          disciplina_id: string;
          editado_em: string | null;
          editado_por: string | null;
          fiscal_id: string | null;
          id: string;
          instrumento_id: string | null;
          instrutor_responsavel_id: string | null;
          item_planejado_id: string | null;
          local: string | null;
          local_vista: string | null;
          metodologia: string | null;
          nome_fiscal_externo: string | null;
          observacoes: string | null;
          origem_execucao_v1: string | null;
          origem_migracao_v1: string | null;
          outros_instrutores: string[];
          rascunho_de: string | null;
          rascunho_exclui: boolean;
          salvo: boolean;
          status: Database["public"]["Enums"]["status_avaliacao"];
          status_anterior: Database["public"]["Enums"]["status_avaliacao"] | null;
          ta_final: number | null;
          ta_final_vista: number | null;
          ta_inicial: number | null;
          ta_inicial_vista: number | null;
          tempos_consumidos: number | null;
          tempos_consumidos_vista: number | null;
          tipo_avaliacao: string | null;
          turma_id: string;
          ues_abordadas: string | null;
        };
        Insert: {
          avaliacao_curriculo_id?: string | null;
          codigo: string;
          conciliacao_migracao?: Database["public"]["Enums"]["conciliacao_migracao"] | null;
          conteudo_resumo?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          data_avaliacao: string;
          data_vista_prova?: string | null;
          disciplina_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fiscal_id?: string | null;
          id?: string;
          instrumento_id?: string | null;
          instrutor_responsavel_id?: string | null;
          item_planejado_id?: string | null;
          local?: string | null;
          local_vista?: string | null;
          metodologia?: string | null;
          nome_fiscal_externo?: string | null;
          observacoes?: string | null;
          origem_execucao_v1?: string | null;
          origem_migracao_v1?: string | null;
          outros_instrutores?: string[];
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_avaliacao"];
          status_anterior?: Database["public"]["Enums"]["status_avaliacao"] | null;
          ta_final?: number | null;
          ta_final_vista?: number | null;
          ta_inicial?: number | null;
          ta_inicial_vista?: number | null;
          tempos_consumidos?: number | null;
          tempos_consumidos_vista?: number | null;
          tipo_avaliacao?: string | null;
          turma_id: string;
          ues_abordadas?: string | null;
        };
        Update: {
          avaliacao_curriculo_id?: string | null;
          codigo?: string;
          conciliacao_migracao?: Database["public"]["Enums"]["conciliacao_migracao"] | null;
          conteudo_resumo?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          data_avaliacao?: string;
          data_vista_prova?: string | null;
          disciplina_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fiscal_id?: string | null;
          id?: string;
          instrumento_id?: string | null;
          instrutor_responsavel_id?: string | null;
          item_planejado_id?: string | null;
          local?: string | null;
          local_vista?: string | null;
          metodologia?: string | null;
          nome_fiscal_externo?: string | null;
          observacoes?: string | null;
          origem_execucao_v1?: string | null;
          origem_migracao_v1?: string | null;
          outros_instrutores?: string[];
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_avaliacao"];
          status_anterior?: Database["public"]["Enums"]["status_avaliacao"] | null;
          ta_final?: number | null;
          ta_final_vista?: number | null;
          ta_inicial?: number | null;
          ta_inicial_vista?: number | null;
          tempos_consumidos?: number | null;
          tempos_consumidos_vista?: number | null;
          tipo_avaliacao?: string | null;
          turma_id?: string;
          ues_abordadas?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "aval_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "aval_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "avaliacoes_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "avaliacoes_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_instrumento_id_fkey";
            columns: ["instrumento_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_item_da_disciplina";
            columns: ["avaliacao_curriculo_id", "disciplina_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes_curriculo";
            referencedColumns: ["id", "disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_item_planejado_id_fkey";
            columns: ["item_planejado_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes_planejadas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_rascunho_de_fkey";
            columns: ["rascunho_de"];
            isOneToOne: false;
            referencedRelation: "avaliacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_rascunho_de_fkey";
            columns: ["rascunho_de"];
            isOneToOne: false;
            referencedRelation: "vw_avaliacoes_situacao";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      avaliacoes_curriculo: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          disciplina_id: string;
          editado_em: string | null;
          editado_por: string | null;
          fonte_arquivo: string | null;
          fonte_pagina: number | null;
          id: string;
          instrumento_id: string;
          linhagem_id: string;
          numero: number;
          ordem: number;
          origem_item: string;
          origem_migracao_v1: string | null;
          origem_ta_aplicacao: string | null;
          origem_ta_vista: string | null;
          origem_ue: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          ta_aplicacao: number | null;
          ta_vista: number | null;
          ue_decidida_em: string | null;
          ues_abordadas: string | null;
          unidade_ensino_id: string | null;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          disciplina_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fonte_arquivo?: string | null;
          fonte_pagina?: number | null;
          id?: string;
          instrumento_id: string;
          linhagem_id?: string;
          numero: number;
          ordem: number;
          origem_item: string;
          origem_migracao_v1?: string | null;
          origem_ta_aplicacao?: string | null;
          origem_ta_vista?: string | null;
          origem_ue?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_aplicacao?: number | null;
          ta_vista?: number | null;
          ue_decidida_em?: string | null;
          ues_abordadas?: string | null;
          unidade_ensino_id?: string | null;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          disciplina_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fonte_arquivo?: string | null;
          fonte_pagina?: number | null;
          id?: string;
          instrumento_id?: string;
          linhagem_id?: string;
          numero?: number;
          ordem?: number;
          origem_item?: string;
          origem_migracao_v1?: string | null;
          origem_ta_aplicacao?: string | null;
          origem_ta_vista?: string | null;
          origem_ue?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_aplicacao?: number | null;
          ta_vista?: number | null;
          ue_decidida_em?: string | null;
          ues_abordadas?: string | null;
          unidade_ensino_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "avaliacoes_curriculo_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_instrumento_id_fkey";
            columns: ["instrumento_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_unidade_ensino_id_fkey";
            columns: ["unidade_ensino_id"];
            isOneToOne: false;
            referencedRelation: "unidades_ensino";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_unidade_ensino_id_fkey";
            columns: ["unidade_ensino_id"];
            isOneToOne: false;
            referencedRelation: "vw_unidades_ensino_execucao";
            referencedColumns: ["unidade_ensino_id"];
          },
          {
            foreignKeyName: "avc_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "avc_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "avc_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "avc_ue_da_disciplina";
            columns: ["unidade_ensino_id", "disciplina_id"];
            isOneToOne: false;
            referencedRelation: "unidades_ensino";
            referencedColumns: ["id", "disciplina_id"];
          },
          {
            foreignKeyName: "avc_ue_da_disciplina";
            columns: ["unidade_ensino_id", "disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_unidades_ensino_execucao";
            referencedColumns: ["unidade_ensino_id", "disciplina_id"];
          },
        ];
      };
      avaliacoes_curriculo_arbitragens: {
        Row: {
          antes: Json | null;
          autor_id: string | null;
          avaliacao_curriculo_id: string;
          curso_id: string;
          depois: Json;
          id: string;
          operacao: string;
          registrado_em: string;
          registro_id: string;
          tabela: string;
          turma_id: string | null;
        };
        Insert: {
          antes?: Json | null;
          autor_id?: string | null;
          avaliacao_curriculo_id: string;
          curso_id: string;
          depois: Json;
          id?: string;
          operacao: string;
          registrado_em?: string;
          registro_id: string;
          tabela: string;
          turma_id?: string | null;
        };
        Update: {
          antes?: Json | null;
          autor_id?: string | null;
          avaliacao_curriculo_id?: string;
          curso_id?: string;
          depois?: Json;
          id?: string;
          operacao?: string;
          registrado_em?: string;
          registro_id?: string;
          tabela?: string;
          turma_id?: string | null;
        };
        Relationships: [];
      };
      avaliacoes_curriculo_turma: {
        Row: {
          avaliacao_curriculo_id: string;
          confirmado_em: string | null;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          origem: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          ta_aplicacao: number | null;
          ta_vista: number | null;
          turma_id: string;
        };
        Insert: {
          avaliacao_curriculo_id: string;
          confirmado_em?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_aplicacao?: number | null;
          ta_vista?: number | null;
          turma_id: string;
        };
        Update: {
          avaliacao_curriculo_id?: string;
          confirmado_em?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_aplicacao?: number | null;
          ta_vista?: number | null;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "avaliacoes_curriculo_turma_avaliacao_curriculo_id_fkey";
            columns: ["avaliacao_curriculo_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes_curriculo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_curriculo_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      avaliacoes_planejadas: {
        Row: {
          carater: string | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          descricao_instrumentos: string | null;
          editado_em: string | null;
          editado_por: string | null;
          formula_mf: string | null;
          id: string;
          nome_disciplina: string;
          nome_normalizado: string | null;
          observacoes: string | null;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
        };
        Insert: {
          carater?: string | null;
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id: string;
          curso_id: string;
          descricao_instrumentos?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          formula_mf?: string | null;
          id?: string;
          nome_disciplina: string;
          nome_normalizado?: string | null;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
        };
        Update: {
          carater?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id?: string;
          curso_id?: string;
          descricao_instrumentos?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          formula_mf?: string | null;
          id?: string;
          nome_disciplina?: string;
          nome_normalizado?: string | null;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
        };
        Relationships: [
          {
            foreignKeyName: "avaliacoes_planejadas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_planejadas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "avaliacoes_planejadas_do_curriculo_do_curso_fk";
            columns: ["curriculo_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "curriculos";
            referencedColumns: ["id", "curso_id"];
          },
        ];
      };
      config_listas: {
        Row: {
          ativo: boolean;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          lista: string;
          metadados: Json;
          observacao: string | null;
          ordem: number;
          origem_migracao_v1: string | null;
          rotulo_exibicao: string;
          valor: string;
        };
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          lista: string;
          metadados?: Json;
          observacao?: string | null;
          ordem?: number;
          origem_migracao_v1?: string | null;
          rotulo_exibicao: string;
          valor: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          lista?: string;
          metadados?: Json;
          observacao?: string | null;
          ordem?: number;
          origem_migracao_v1?: string | null;
          rotulo_exibicao?: string;
          valor?: string;
        };
        Relationships: [];
      };
      config_parametros: {
        Row: {
          ano_vigencia: number | null;
          chave: string;
          criado_em: string;
          criado_por: string | null;
          descricao: string | null;
          editado_em: string | null;
          editado_por: string | null;
          editavel_por: Database["public"]["Enums"]["perfil_usuario"] | null;
          fundamento_normativo: string | null;
          id: string;
          natureza: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tipo: string;
          unidade: string | null;
          valor: string;
        };
        Insert: {
          ano_vigencia?: number | null;
          chave: string;
          criado_em?: string;
          criado_por?: string | null;
          descricao?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          editavel_por?: Database["public"]["Enums"]["perfil_usuario"] | null;
          fundamento_normativo?: string | null;
          id?: string;
          natureza?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo?: string;
          unidade?: string | null;
          valor: string;
        };
        Update: {
          ano_vigencia?: number | null;
          chave?: string;
          criado_em?: string;
          criado_por?: string | null;
          descricao?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          editavel_por?: Database["public"]["Enums"]["perfil_usuario"] | null;
          fundamento_normativo?: string | null;
          id?: string;
          natureza?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo?: string;
          unidade?: string | null;
          valor?: string;
        };
        Relationships: [];
      };
      configuracoes_horario: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          nome_config: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_config_horario"];
          substituida_por_id: string | null;
        };
        Insert: {
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          nome_config: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_config_horario"];
          substituida_por_id?: string | null;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          nome_config?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_config_horario"];
          substituida_por_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "configuracoes_horario_substituida_por_id_fkey";
            columns: ["substituida_por_id"];
            isOneToOne: false;
            referencedRelation: "configuracoes_horario";
            referencedColumns: ["id"];
          },
        ];
      };
      correcoes_de_curriculo: {
        Row: {
          acao: string;
          antes: Json | null;
          autor_id: string;
          campos: string[];
          curriculo_id: string;
          curso_id: string;
          depois: Json;
          feito_em: string;
          id: string;
          justificativa: string | null;
          registro_id: string;
          tabela: string;
        };
        Insert: {
          acao: string;
          antes?: Json | null;
          autor_id: string;
          campos: string[];
          curriculo_id: string;
          curso_id: string;
          depois: Json;
          feito_em?: string;
          id?: string;
          justificativa?: string | null;
          registro_id: string;
          tabela: string;
        };
        Update: {
          acao?: string;
          antes?: Json | null;
          autor_id?: string;
          campos?: string[];
          curriculo_id?: string;
          curso_id?: string;
          depois?: Json;
          feito_em?: string;
          id?: string;
          justificativa?: string | null;
          registro_id?: string;
          tabela?: string;
        };
        Relationships: [];
      };
      cronograma_alteracoes: {
        Row: {
          antes: Json | null;
          autor_id: string | null;
          campo: string;
          celula_id: string | null;
          depois: Json | null;
          id: string;
          importacao_id: string | null;
          linha_id: string;
          registrado_em: string;
          semana: string | null;
          turma_id: string;
        };
        Insert: {
          antes?: Json | null;
          autor_id?: string | null;
          campo: string;
          celula_id?: string | null;
          depois?: Json | null;
          id?: string;
          importacao_id?: string | null;
          linha_id: string;
          registrado_em?: string;
          semana?: string | null;
          turma_id: string;
        };
        Update: {
          antes?: Json | null;
          autor_id?: string | null;
          campo?: string;
          celula_id?: string | null;
          depois?: Json | null;
          id?: string;
          importacao_id?: string | null;
          linha_id?: string;
          registrado_em?: string;
          semana?: string | null;
          turma_id?: string;
        };
        Relationships: [];
      };
      cronograma_celulas: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          importacao_id: string | null;
          linha_id: string;
          origem_migracao_v1: string | null;
          semana: string;
          status: Database["public"]["Enums"]["status_registro"];
          ta: number;
          turma_id: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          importacao_id?: string | null;
          linha_id: string;
          origem_migracao_v1?: string | null;
          semana: string;
          status?: Database["public"]["Enums"]["status_registro"];
          ta: number;
          turma_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          importacao_id?: string | null;
          linha_id?: string;
          origem_migracao_v1?: string | null;
          semana?: string;
          status?: Database["public"]["Enums"]["status_registro"];
          ta?: number;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cronograma_celulas_importacao_id_fkey";
            columns: ["importacao_id"];
            isOneToOne: false;
            referencedRelation: "cronograma_importacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_celulas_linha_id_fkey";
            columns: ["linha_id"];
            isOneToOne: false;
            referencedRelation: "cronograma_linhas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_celulas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_celulas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_celulas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_celulas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_celulas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_celulas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      cronograma_importacoes: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          md5: string;
          nome_arquivo: string;
          origem_migracao_v1: string | null;
          resumo: Json;
          status: Database["public"]["Enums"]["status_registro"];
          tipo: Database["public"]["Enums"]["tipo_importacao_cronograma"];
          versao: string | null;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          md5: string;
          nome_arquivo: string;
          origem_migracao_v1?: string | null;
          resumo?: Json;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo: Database["public"]["Enums"]["tipo_importacao_cronograma"];
          versao?: string | null;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          md5?: string;
          nome_arquivo?: string;
          origem_migracao_v1?: string | null;
          resumo?: Json;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo?: Database["public"]["Enums"]["tipo_importacao_cronograma"];
          versao?: string | null;
        };
        Relationships: [];
      };
      cronograma_linhas: {
        Row: {
          ch_prevista: number | null;
          codigo: string;
          conta_na_numeracao: boolean;
          criado_em: string;
          criado_por: string | null;
          disciplina_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          importacao_id: string | null;
          linha_mae_id: string | null;
          ordem: number;
          origem_migracao_v1: string | null;
          parte: string | null;
          rotulo: string;
          sigla: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tipo: Database["public"]["Enums"]["tipo_linha_cronograma"];
          turma_disciplina_instrutor_id: string | null;
          turma_id: string;
        };
        Insert: {
          ch_prevista?: number | null;
          codigo?: string;
          conta_na_numeracao?: boolean;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          importacao_id?: string | null;
          linha_mae_id?: string | null;
          ordem: number;
          origem_migracao_v1?: string | null;
          parte?: string | null;
          rotulo: string;
          sigla?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo: Database["public"]["Enums"]["tipo_linha_cronograma"];
          turma_disciplina_instrutor_id?: string | null;
          turma_id: string;
        };
        Update: {
          ch_prevista?: number | null;
          codigo?: string;
          conta_na_numeracao?: boolean;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          importacao_id?: string | null;
          linha_mae_id?: string | null;
          ordem?: number;
          origem_migracao_v1?: string | null;
          parte?: string | null;
          rotulo?: string;
          sigla?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo?: Database["public"]["Enums"]["tipo_linha_cronograma"];
          turma_disciplina_instrutor_id?: string | null;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cronograma_linhas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_linhas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "cronograma_linhas_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "cronograma_linhas_importacao_id_fkey";
            columns: ["importacao_id"];
            isOneToOne: false;
            referencedRelation: "cronograma_importacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_linhas_linha_mae_id_fkey";
            columns: ["linha_mae_id"];
            isOneToOne: false;
            referencedRelation: "cronograma_linhas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_disciplina_instrutor_id_fkey";
            columns: ["turma_disciplina_instrutor_id"];
            isOneToOne: false;
            referencedRelation: "turma_disciplina_instrutor";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_disciplina_instrutor_id_fkey";
            columns: ["turma_disciplina_instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["atribuicao_id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_linhas_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      cronograma_pendencias: {
        Row: {
          aba: string | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          dados: Json;
          descricao: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          importacao_id: string;
          origem_migracao_v1: string | null;
          resolucao: Json | null;
          resolvida_em: string | null;
          resolvida_por: string | null;
          situacao: Database["public"]["Enums"]["situacao_pendencia_cronograma"];
          status: Database["public"]["Enums"]["status_registro"];
          tipo: string;
          turma_id: string | null;
        };
        Insert: {
          aba?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          dados?: Json;
          descricao: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          importacao_id: string;
          origem_migracao_v1?: string | null;
          resolucao?: Json | null;
          resolvida_em?: string | null;
          resolvida_por?: string | null;
          situacao?: Database["public"]["Enums"]["situacao_pendencia_cronograma"];
          status?: Database["public"]["Enums"]["status_registro"];
          tipo: string;
          turma_id?: string | null;
        };
        Update: {
          aba?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          dados?: Json;
          descricao?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          importacao_id?: string;
          origem_migracao_v1?: string | null;
          resolucao?: Json | null;
          resolvida_em?: string | null;
          resolvida_por?: string | null;
          situacao?: Database["public"]["Enums"]["situacao_pendencia_cronograma"];
          status?: Database["public"]["Enums"]["status_registro"];
          tipo?: string;
          turma_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cronograma_pendencias_importacao_id_fkey";
            columns: ["importacao_id"];
            isOneToOne: false;
            referencedRelation: "cronograma_importacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_pendencias_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cronograma_pendencias_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_pendencias_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_pendencias_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_pendencias_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "cronograma_pendencias_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      curriculos: {
        Row: {
          arquivado_em: string | null;
          arquivado_por: string | null;
          codigo: string;
          copiada_de: string | null;
          criado_em: string;
          criado_por: string | null;
          curriculo_modelo: string;
          curso_id: string;
          descricao: string | null;
          duracao_dias: number;
          duracao_semanas: number | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          origem_migracao_v1: string | null;
          pdf_caminho: string | null;
          pdf_carregado_em: string | null;
          proposito: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          versao: number;
          vigente_de: string;
        };
        Insert: {
          arquivado_em?: string | null;
          arquivado_por?: string | null;
          codigo?: string;
          copiada_de?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_modelo?: string;
          curso_id: string;
          descricao?: string | null;
          duracao_dias: number;
          duracao_semanas?: number | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          pdf_caminho?: string | null;
          pdf_carregado_em?: string | null;
          proposito?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          versao: number;
          vigente_de: string;
        };
        Update: {
          arquivado_em?: string | null;
          arquivado_por?: string | null;
          codigo?: string;
          copiada_de?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_modelo?: string;
          curso_id?: string;
          descricao?: string | null;
          duracao_dias?: number;
          duracao_semanas?: number | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          pdf_caminho?: string | null;
          pdf_carregado_em?: string | null;
          proposito?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          versao?: number;
          vigente_de?: string;
        };
        Relationships: [
          {
            foreignKeyName: "curriculos_copiada_de_fkey";
            columns: ["copiada_de"];
            isOneToOne: false;
            referencedRelation: "curriculos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "curriculos_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "curriculos_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      curso_regime_historico: {
        Row: {
          codigo: string;
          configuracao_horario_id: string | null;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          fundamento_curricular: string | null;
          hora_inicio_manha: string | null;
          hora_inicio_tarde: string | null;
          id: string;
          intervalo_manha_min: number;
          intervalo_tarde_min: number;
          limite_diario_ead_horas: number | null;
          motivo: string | null;
          origem_migracao_v1: string | null;
          regime_tempos: number;
          status: Database["public"]["Enums"]["status_vigencia"];
          ta_duracao_min: number;
          tipo_regime: Database["public"]["Enums"]["tipo_regime"];
          vigente_ate: string | null;
          vigente_de: string;
        };
        Insert: {
          codigo?: string;
          configuracao_horario_id?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fundamento_curricular?: string | null;
          hora_inicio_manha?: string | null;
          hora_inicio_tarde?: string | null;
          id?: string;
          intervalo_manha_min: number;
          intervalo_tarde_min: number;
          limite_diario_ead_horas?: number | null;
          motivo?: string | null;
          origem_migracao_v1?: string | null;
          regime_tempos: number;
          status?: Database["public"]["Enums"]["status_vigencia"];
          ta_duracao_min: number;
          tipo_regime: Database["public"]["Enums"]["tipo_regime"];
          vigente_ate?: string | null;
          vigente_de: string;
        };
        Update: {
          codigo?: string;
          configuracao_horario_id?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fundamento_curricular?: string | null;
          hora_inicio_manha?: string | null;
          hora_inicio_tarde?: string | null;
          id?: string;
          intervalo_manha_min?: number;
          intervalo_tarde_min?: number;
          limite_diario_ead_horas?: number | null;
          motivo?: string | null;
          origem_migracao_v1?: string | null;
          regime_tempos?: number;
          status?: Database["public"]["Enums"]["status_vigencia"];
          ta_duracao_min?: number;
          tipo_regime?: Database["public"]["Enums"]["tipo_regime"];
          vigente_ate?: string | null;
          vigente_de?: string;
        };
        Relationships: [
          {
            foreignKeyName: "curso_regime_historico_configuracao_horario_id_fkey";
            columns: ["configuracao_horario_id"];
            isOneToOne: false;
            referencedRelation: "configuracoes_horario";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "curso_regime_historico_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "curso_regime_historico_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      curso_sigla_historico: {
        Row: {
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          origem_migracao_v1: string | null;
          sigla_anterior: string;
          sigla_nova: string;
        };
        Insert: {
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          sigla_anterior: string;
          sigla_nova: string;
        };
        Update: {
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          sigla_anterior?: string;
          sigla_nova?: string;
        };
        Relationships: [
          {
            foreignKeyName: "curso_sigla_historico_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "curso_sigla_historico_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      cursos: {
        Row: {
          classificacao: Database["public"]["Enums"]["escopo_curso"];
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_modelo: string;
          curriculo_pdf_em: string | null;
          custo_composicao: string | null;
          custo_total: number | null;
          duracao_dias: number;
          duracao_semanas: number | null;
          editado_em: string | null;
          editado_por: string | null;
          estrangeiros_observacao: string | null;
          id: string;
          limite_turmas_ano: number;
          modalidade: Database["public"]["Enums"]["modalidade_ensino"] | null;
          nome_curso: string;
          nome_normalizado: string | null;
          ofertavel_estrangeiros: boolean | null;
          origem_migracao_v1: string | null;
          prioridade_alocacao: Database["public"]["Enums"]["criterio_prioridade_alocacao"];
          proposito: string | null;
          status: Database["public"]["Enums"]["status_registro"];
        };
        Insert: {
          classificacao: Database["public"]["Enums"]["escopo_curso"];
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_modelo?: string;
          curriculo_pdf_em?: string | null;
          custo_composicao?: string | null;
          custo_total?: number | null;
          duracao_dias: number;
          duracao_semanas?: number | null;
          editado_em?: string | null;
          editado_por?: string | null;
          estrangeiros_observacao?: string | null;
          id?: string;
          limite_turmas_ano: number;
          modalidade?: Database["public"]["Enums"]["modalidade_ensino"] | null;
          nome_curso: string;
          nome_normalizado?: string | null;
          ofertavel_estrangeiros?: boolean | null;
          origem_migracao_v1?: string | null;
          prioridade_alocacao?: Database["public"]["Enums"]["criterio_prioridade_alocacao"];
          proposito?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
        };
        Update: {
          classificacao?: Database["public"]["Enums"]["escopo_curso"];
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_modelo?: string;
          curriculo_pdf_em?: string | null;
          custo_composicao?: string | null;
          custo_total?: number | null;
          duracao_dias?: number;
          duracao_semanas?: number | null;
          editado_em?: string | null;
          editado_por?: string | null;
          estrangeiros_observacao?: string | null;
          id?: string;
          limite_turmas_ano?: number;
          modalidade?: Database["public"]["Enums"]["modalidade_ensino"] | null;
          nome_curso?: string;
          nome_normalizado?: string | null;
          ofertavel_estrangeiros?: boolean | null;
          origem_migracao_v1?: string | null;
          prioridade_alocacao?: Database["public"]["Enums"]["criterio_prioridade_alocacao"];
          proposito?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
        };
        Relationships: [];
      };
      dias_parados: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          data: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          motivo: string;
          origem_migracao_v1: string | null;
          prevista: boolean;
          status: Database["public"]["Enums"]["status_registro"];
          ta_inicial: number | null;
          tempos: number | null;
          tipo_parada_id: string;
          turma_id: string | null;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          motivo: string;
          origem_migracao_v1?: string | null;
          prevista?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_inicial?: number | null;
          tempos?: number | null;
          tipo_parada_id: string;
          turma_id?: string | null;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          motivo?: string;
          origem_migracao_v1?: string | null;
          prevista?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_inicial?: number | null;
          tempos?: number | null;
          tipo_parada_id?: string;
          turma_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "dias_parados_tipo_parada_id_fkey";
            columns: ["tipo_parada_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dias_parados_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dias_parados_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dias_parados_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dias_parados_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dias_parados_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dias_parados_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      disciplinas: {
        Row: {
          carga_horaria_tempos: number;
          ch_semanal: number | null;
          cod_disciplina: string;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          id_disciplina_legado: string | null;
          instrutores_atribuidos: string[];
          instrutores_atribuidos_legado_v1: string | null;
          linhagem_id: string;
          local_padrao: string | null;
          modo_atribuicao_padrao: Database["public"]["Enums"]["modo_atribuicao"];
          nome_disciplina: string;
          nome_no_dsa: string | null;
          nome_normalizado: string | null;
          ordem_sugerida: number | null;
          origem_migracao_v1: string | null;
          presencial: boolean;
          previsao_inicio: string | null;
          previsao_termino: string | null;
          prioridade_alocacao_peso: number | null;
          sem_unidades_ensino: boolean;
          semanas: number | null;
          status: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida: string | null;
        };
        Insert: {
          carga_horaria_tempos: number;
          ch_semanal?: number | null;
          cod_disciplina: string;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          id_disciplina_legado?: string | null;
          instrutores_atribuidos?: string[];
          instrutores_atribuidos_legado_v1?: string | null;
          linhagem_id?: string;
          local_padrao?: string | null;
          modo_atribuicao_padrao?: Database["public"]["Enums"]["modo_atribuicao"];
          nome_disciplina: string;
          nome_no_dsa?: string | null;
          nome_normalizado?: string | null;
          ordem_sugerida?: number | null;
          origem_migracao_v1?: string | null;
          presencial?: boolean;
          previsao_inicio?: string | null;
          previsao_termino?: string | null;
          prioridade_alocacao_peso?: number | null;
          sem_unidades_ensino?: boolean;
          semanas?: number | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida?: string | null;
        };
        Update: {
          carga_horaria_tempos?: number;
          ch_semanal?: number | null;
          cod_disciplina?: string;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id?: string;
          curso_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          id_disciplina_legado?: string | null;
          instrutores_atribuidos?: string[];
          instrutores_atribuidos_legado_v1?: string | null;
          linhagem_id?: string;
          local_padrao?: string | null;
          modo_atribuicao_padrao?: Database["public"]["Enums"]["modo_atribuicao"];
          nome_disciplina?: string;
          nome_no_dsa?: string | null;
          nome_normalizado?: string | null;
          ordem_sugerida?: number | null;
          origem_migracao_v1?: string | null;
          presencial?: boolean;
          previsao_inicio?: string | null;
          previsao_termino?: string | null;
          prioridade_alocacao_peso?: number | null;
          sem_unidades_ensino?: boolean;
          semanas?: number | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "disciplinas_curriculo_do_proprio_curso_fk";
            columns: ["curriculo_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "curriculos";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      dsa_eventos_da_semana: {
        Row: {
          ano: number;
          autor_id: string | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          justificativa: string | null;
          numero: number | null;
          ocorrido_em: string;
          origem_migracao_v1: string | null;
          retrato: Json | null;
          semana: number;
          tipo: string;
          turma_id: string;
        };
        Insert: {
          ano: number;
          autor_id?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          justificativa?: string | null;
          numero?: number | null;
          ocorrido_em?: string;
          origem_migracao_v1?: string | null;
          retrato?: Json | null;
          semana: number;
          tipo: string;
          turma_id: string;
        };
        Update: {
          ano?: number;
          autor_id?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          justificativa?: string | null;
          numero?: number | null;
          ocorrido_em?: string;
          origem_migracao_v1?: string | null;
          retrato?: Json | null;
          semana?: number;
          tipo?: string;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dsa_eventos_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dsa_eventos_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_eventos_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_eventos_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_eventos_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_eventos_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      dsa_regime_da_semana: {
        Row: {
          ano: number;
          codigo: string;
          configuracao_horario_id: string | null;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          hora_inicio_manha: string | null;
          hora_inicio_tarde: string | null;
          id: string;
          intervalo_manha_min: number | null;
          intervalo_tarde_min: number | null;
          origem: string;
          origem_migracao_v1: string | null;
          regime_de_horario_id: string | null;
          regime_tempos: number | null;
          semana: number;
          status: Database["public"]["Enums"]["status_registro"];
          ta_duracao_min: number | null;
          turma_id: string;
        };
        Insert: {
          ano: number;
          codigo?: string;
          configuracao_horario_id?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          hora_inicio_manha?: string | null;
          hora_inicio_tarde?: string | null;
          id?: string;
          intervalo_manha_min?: number | null;
          intervalo_tarde_min?: number | null;
          origem: string;
          origem_migracao_v1?: string | null;
          regime_de_horario_id?: string | null;
          regime_tempos?: number | null;
          semana: number;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_duracao_min?: number | null;
          turma_id: string;
        };
        Update: {
          ano?: number;
          codigo?: string;
          configuracao_horario_id?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          hora_inicio_manha?: string | null;
          hora_inicio_tarde?: string | null;
          id?: string;
          intervalo_manha_min?: number | null;
          intervalo_tarde_min?: number | null;
          origem?: string;
          origem_migracao_v1?: string | null;
          regime_de_horario_id?: string | null;
          regime_tempos?: number | null;
          semana?: number;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_duracao_min?: number | null;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dsa_regime_da_semana_configuracao_horario_id_fkey";
            columns: ["configuracao_horario_id"];
            isOneToOne: false;
            referencedRelation: "configuracoes_horario";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dsa_regime_da_semana_regime_de_horario_id_fkey";
            columns: ["regime_de_horario_id"];
            isOneToOne: false;
            referencedRelation: "regimes_de_horario";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dsa_regime_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dsa_regime_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_regime_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_regime_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_regime_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "dsa_regime_da_semana_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      exclusoes_registradas: {
        Row: {
          excluido_em: string;
          excluido_por: string;
          id: string;
          registro_codigo: string;
          registro_id: string;
          retrato: Json;
          tabela: string;
        };
        Insert: {
          excluido_em?: string;
          excluido_por: string;
          id?: string;
          registro_codigo: string;
          registro_id: string;
          retrato: Json;
          tabela: string;
        };
        Update: {
          excluido_em?: string;
          excluido_por?: string;
          id?: string;
          registro_codigo?: string;
          registro_id?: string;
          retrato?: Json;
          tabela?: string;
        };
        Relationships: [];
      };
      feriado_turma: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          feriado_id: string;
          id: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          feriado_id: string;
          id?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          feriado_id?: string;
          id?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feriado_turma_feriado_id_fkey";
            columns: ["feriado_id"];
            isOneToOne: false;
            referencedRelation: "feriados";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "feriado_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "feriado_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "feriado_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "feriado_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "feriado_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "feriado_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      feriados: {
        Row: {
          abrangencia: string | null;
          ano: number;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          data: string;
          descricao: string;
          editado_em: string | null;
          editado_por: string | null;
          excluido_em: string | null;
          excluido_por: string | null;
          id: string;
          impacto: Database["public"]["Enums"]["impacto_feriado"];
          origem_migracao_v1: string | null;
          origem_proens: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tipo_parada_id: string | null;
        };
        Insert: {
          abrangencia?: string | null;
          ano: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data: string;
          descricao: string;
          editado_em?: string | null;
          editado_por?: string | null;
          excluido_em?: string | null;
          excluido_por?: string | null;
          id?: string;
          impacto?: Database["public"]["Enums"]["impacto_feriado"];
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo_parada_id?: string | null;
        };
        Update: {
          abrangencia?: string | null;
          ano?: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data?: string;
          descricao?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          excluido_em?: string | null;
          excluido_por?: string | null;
          id?: string;
          impacto?: Database["public"]["Enums"]["impacto_feriado"];
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tipo_parada_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "feriados_tipo_parada_id_fkey";
            columns: ["tipo_parada_id"];
            isOneToOne: false;
            referencedRelation: "config_listas";
            referencedColumns: ["id"];
          },
        ];
      };
      horarios_tempos_aula: {
        Row: {
          configuracao_id: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          hora_fim: string;
          hora_inicio: string;
          id: string;
          intervalo_apos_min: number | null;
          origem_migracao_v1: string | null;
          periodo: Database["public"]["Enums"]["periodo_dia"];
          tempo_numero: number;
          tipo_tempo: Database["public"]["Enums"]["tipo_tempo"];
        };
        Insert: {
          configuracao_id: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          hora_fim: string;
          hora_inicio: string;
          id?: string;
          intervalo_apos_min?: number | null;
          origem_migracao_v1?: string | null;
          periodo: Database["public"]["Enums"]["periodo_dia"];
          tempo_numero: number;
          tipo_tempo?: Database["public"]["Enums"]["tipo_tempo"];
        };
        Update: {
          configuracao_id?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          hora_fim?: string;
          hora_inicio?: string;
          id?: string;
          intervalo_apos_min?: number | null;
          origem_migracao_v1?: string | null;
          periodo?: Database["public"]["Enums"]["periodo_dia"];
          tempo_numero?: number;
          tipo_tempo?: Database["public"]["Enums"]["tipo_tempo"];
        };
        Relationships: [
          {
            foreignKeyName: "horarios_tempos_aula_configuracao_id_fkey";
            columns: ["configuracao_id"];
            isOneToOne: false;
            referencedRelation: "configuracoes_horario";
            referencedColumns: ["id"];
          },
        ];
      };
      instrutor_disciplina: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          disciplina_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          instrutor_id: string;
          modo_atribuicao: Database["public"]["Enums"]["modo_atribuicao"];
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id: string;
          modo_atribuicao?: Database["public"]["Enums"]["modo_atribuicao"];
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string;
          modo_atribuicao?: Database["public"]["Enums"]["modo_atribuicao"];
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
        };
        Relationships: [
          {
            foreignKeyName: "instrutor_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      instrutores: {
        Row: {
          antiguidade_declarada: string | null;
          antiguidade_declarada_num: number | null;
          area_conhecimento: string | null;
          capacitacao_didatica: string | null;
          capacitacao_didatica_a_corrigir: string | null;
          capacitacoes_didaticas: Database["public"]["Enums"]["tipo_capacitacao_didatica"][];
          categoria: string;
          codigo: string;
          cpf: string | null;
          criado_em: string;
          criado_por: string | null;
          data_assuncao_setor: string | null;
          data_avaliacao_desempenho: string | null;
          data_inicio_docencia_ciaara: string | null;
          data_inicio_docencia_mb: string | null;
          data_nascimento: string | null;
          dep_divisao: string | null;
          disciplinas_ministradas_legado_v1: string | null;
          disponibilidade_semanal: Json;
          editado_em: string | null;
          editado_por: string | null;
          email: string | null;
          endereco_bairro: string | null;
          endereco_cep: string | null;
          endereco_cidade: string | null;
          endereco_complemento: string | null;
          endereco_estado: string | null;
          endereco_logradouro: string | null;
          endereco_numero: string | null;
          esp_hab_obs: string | null;
          formacao_principal_secundaria: string | null;
          foto_caminho: string | null;
          id: string;
          nip: string | null;
          nivel_escolaridade: string | null;
          nome_completo: string;
          nome_guerra: string | null;
          nome_normalizado: string | null;
          om: string;
          orgao_emissor: string | null;
          origem_migracao_v1: string | null;
          posto_graduacao: string;
          preferencia: string | null;
          regime_trabalho: Database["public"]["Enums"]["regime_trabalho_docente"] | null;
          retelma: string | null;
          rg: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          telefone: string | null;
          ultima_avaliacao_desempenho: string | null;
        };
        Insert: {
          antiguidade_declarada?: string | null;
          antiguidade_declarada_num?: number | null;
          area_conhecimento?: string | null;
          capacitacao_didatica?: string | null;
          capacitacao_didatica_a_corrigir?: string | null;
          capacitacoes_didaticas?: Database["public"]["Enums"]["tipo_capacitacao_didatica"][];
          categoria: string;
          codigo?: string;
          cpf?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          data_assuncao_setor?: string | null;
          data_avaliacao_desempenho?: string | null;
          data_inicio_docencia_ciaara?: string | null;
          data_inicio_docencia_mb?: string | null;
          data_nascimento?: string | null;
          dep_divisao?: string | null;
          disciplinas_ministradas_legado_v1?: string | null;
          disponibilidade_semanal?: Json;
          editado_em?: string | null;
          editado_por?: string | null;
          email?: string | null;
          endereco_bairro?: string | null;
          endereco_cep?: string | null;
          endereco_cidade?: string | null;
          endereco_complemento?: string | null;
          endereco_estado?: string | null;
          endereco_logradouro?: string | null;
          endereco_numero?: string | null;
          esp_hab_obs?: string | null;
          formacao_principal_secundaria?: string | null;
          foto_caminho?: string | null;
          id?: string;
          nip?: string | null;
          nivel_escolaridade?: string | null;
          nome_completo: string;
          nome_guerra?: string | null;
          nome_normalizado?: string | null;
          om: string;
          orgao_emissor?: string | null;
          origem_migracao_v1?: string | null;
          posto_graduacao: string;
          preferencia?: string | null;
          regime_trabalho?: Database["public"]["Enums"]["regime_trabalho_docente"] | null;
          retelma?: string | null;
          rg?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          telefone?: string | null;
          ultima_avaliacao_desempenho?: string | null;
        };
        Update: {
          antiguidade_declarada?: string | null;
          antiguidade_declarada_num?: number | null;
          area_conhecimento?: string | null;
          capacitacao_didatica?: string | null;
          capacitacao_didatica_a_corrigir?: string | null;
          capacitacoes_didaticas?: Database["public"]["Enums"]["tipo_capacitacao_didatica"][];
          categoria?: string;
          codigo?: string;
          cpf?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          data_assuncao_setor?: string | null;
          data_avaliacao_desempenho?: string | null;
          data_inicio_docencia_ciaara?: string | null;
          data_inicio_docencia_mb?: string | null;
          data_nascimento?: string | null;
          dep_divisao?: string | null;
          disciplinas_ministradas_legado_v1?: string | null;
          disponibilidade_semanal?: Json;
          editado_em?: string | null;
          editado_por?: string | null;
          email?: string | null;
          endereco_bairro?: string | null;
          endereco_cep?: string | null;
          endereco_cidade?: string | null;
          endereco_complemento?: string | null;
          endereco_estado?: string | null;
          endereco_logradouro?: string | null;
          endereco_numero?: string | null;
          esp_hab_obs?: string | null;
          formacao_principal_secundaria?: string | null;
          foto_caminho?: string | null;
          id?: string;
          nip?: string | null;
          nivel_escolaridade?: string | null;
          nome_completo?: string;
          nome_guerra?: string | null;
          nome_normalizado?: string | null;
          om?: string;
          orgao_emissor?: string | null;
          origem_migracao_v1?: string | null;
          posto_graduacao?: string;
          preferencia?: string | null;
          regime_trabalho?: Database["public"]["Enums"]["regime_trabalho_docente"] | null;
          retelma?: string | null;
          rg?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          telefone?: string | null;
          ultima_avaliacao_desempenho?: string | null;
        };
        Relationships: [];
      };
      janelas_curso: {
        Row: {
          ano: number;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          data_inicio_prevista: string | null;
          data_termino_prevista: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          origem_migracao_v1: string | null;
          origem_proens: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_prevista: string | null;
        };
        Insert: {
          ano: number;
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          data_inicio_prevista?: string | null;
          data_termino_prevista?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_prevista?: string | null;
        };
        Update: {
          ano?: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          data_inicio_prevista?: string | null;
          data_termino_prevista?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_prevista?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "janelas_curso_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "janelas_curso_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      limites_curriculo: {
        Row: {
          categoria: Database["public"]["Enums"]["categoria_normativa"];
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          fonte_arquivo: string;
          fonte_pagina: number;
          id: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tempos: number;
        };
        Insert: {
          categoria: Database["public"]["Enums"]["categoria_normativa"];
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fonte_arquivo: string;
          fonte_pagina: number;
          id?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos: number;
        };
        Update: {
          categoria?: Database["public"]["Enums"]["categoria_normativa"];
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id?: string;
          curso_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fonte_arquivo?: string;
          fonte_pagina?: number;
          id?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos?: number;
        };
        Relationships: [
          {
            foreignKeyName: "limites_curriculo_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "limites_curriculo_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "limites_curriculo_da_versao_do_curso_fk";
            columns: ["curriculo_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "curriculos";
            referencedColumns: ["id", "curso_id"];
          },
        ];
      };
      marcacoes_de_atividade: {
        Row: {
          apoinst_id: string | null;
          atividade_prevista_id: string | null;
          autor_nome: string | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          data_realizada: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          justificativa: string;
          origem_migracao_v1: string | null;
          situacao: string;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Insert: {
          apoinst_id?: string | null;
          atividade_prevista_id?: string | null;
          autor_nome?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data_realizada?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          justificativa: string;
          origem_migracao_v1?: string | null;
          situacao: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Update: {
          apoinst_id?: string | null;
          atividade_prevista_id?: string | null;
          autor_nome?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data_realizada?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          justificativa?: string;
          origem_migracao_v1?: string | null;
          situacao?: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "marcacoes_de_atividade_apoinst_id_fkey";
            columns: ["apoinst_id"];
            isOneToOne: false;
            referencedRelation: "apoinst_planejadas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "marcacoes_de_atividade_atividade_prevista_id_fkey";
            columns: ["atividade_prevista_id"];
            isOneToOne: false;
            referencedRelation: "aec_previstas_curriculo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "marcacoes_de_atividade_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "marcacoes_de_atividade_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "marcacoes_de_atividade_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "marcacoes_de_atividade_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "marcacoes_de_atividade_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "marcacoes_de_atividade_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      migracao_log: {
        Row: {
          acao: Database["public"]["Enums"]["acao_migracao"];
          codigo: string;
          destino_chave: string | null;
          destino_tabela: string | null;
          executado_em: string;
          executado_por: string | null;
          id: string;
          observacao: string | null;
          origem_chave: string | null;
          origem_tabela: string | null;
          regra_aplicada: string | null;
          valor_antes: string | null;
          valor_depois: string | null;
        };
        Insert: {
          acao: Database["public"]["Enums"]["acao_migracao"];
          codigo: string;
          destino_chave?: string | null;
          destino_tabela?: string | null;
          executado_em?: string;
          executado_por?: string | null;
          id?: string;
          observacao?: string | null;
          origem_chave?: string | null;
          origem_tabela?: string | null;
          regra_aplicada?: string | null;
          valor_antes?: string | null;
          valor_depois?: string | null;
        };
        Update: {
          acao?: Database["public"]["Enums"]["acao_migracao"];
          codigo?: string;
          destino_chave?: string | null;
          destino_tabela?: string | null;
          executado_em?: string;
          executado_por?: string | null;
          id?: string;
          observacao?: string | null;
          origem_chave?: string | null;
          origem_tabela?: string | null;
          regra_aplicada?: string | null;
          valor_antes?: string | null;
          valor_depois?: string | null;
        };
        Relationships: [];
      };
      palestras_do_proens: {
        Row: {
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          epoca_fim: string | null;
          epoca_inicio: string | null;
          id: string;
          prevista_id: string;
          secao: string;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Insert: {
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          epoca_fim?: string | null;
          epoca_inicio?: string | null;
          id?: string;
          prevista_id: string;
          secao: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Update: {
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          epoca_fim?: string | null;
          epoca_inicio?: string | null;
          id?: string;
          prevista_id?: string;
          secao?: string;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "palestras_do_proens_prevista_id_fkey";
            columns: ["prevista_id"];
            isOneToOne: false;
            referencedRelation: "aec_previstas_curriculo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "palestras_do_proens_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "palestras_do_proens_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "palestras_do_proens_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "palestras_do_proens_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "palestras_do_proens_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "palestras_do_proens_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      perfil_permissao: {
        Row: {
          acao: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          observacao: string | null;
          perfil: Database["public"]["Enums"]["perfil_usuario"];
          permitido: boolean;
          recurso: string;
        };
        Insert: {
          acao: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          observacao?: string | null;
          perfil: Database["public"]["Enums"]["perfil_usuario"];
          permitido?: boolean;
          recurso: string;
        };
        Update: {
          acao?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          observacao?: string | null;
          perfil?: Database["public"]["Enums"]["perfil_usuario"];
          permitido?: boolean;
          recurso?: string;
        };
        Relationships: [];
      };
      permissoes_alteracoes: {
        Row: {
          acao: string;
          autor_id: string | null;
          de: boolean;
          id: string;
          para: boolean;
          perfil: Database["public"]["Enums"]["perfil_usuario"];
          recurso: string;
          registrado_em: string;
        };
        Insert: {
          acao: string;
          autor_id?: string | null;
          de: boolean;
          id?: string;
          para: boolean;
          perfil: Database["public"]["Enums"]["perfil_usuario"];
          recurso: string;
          registrado_em?: string;
        };
        Update: {
          acao?: string;
          autor_id?: string | null;
          de?: boolean;
          id?: string;
          para?: boolean;
          perfil?: Database["public"]["Enums"]["perfil_usuario"];
          recurso?: string;
          registrado_em?: string;
        };
        Relationships: [];
      };
      planejamento_anual: {
        Row: {
          ano_letivo: number;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          data_inicio_semana: string;
          descricao: string | null;
          disciplina_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          gerado_em: string;
          gerado_por: string | null;
          id: string;
          observacoes: string | null;
          origem_linha: Database["public"]["Enums"]["origem_linha_planejamento"];
          origem_migracao_v1: string | null;
          rotulo_turma_prevista: string | null;
          salvo_em: string | null;
          salvo_por: string | null;
          semana_ano: number;
          status_previa: Database["public"]["Enums"]["status_planejamento"];
          tempos_alocados: number;
          tempos_alocados_motor: number | null;
          tipo_linha: Database["public"]["Enums"]["tipo_linha_planejamento"];
          turma_prevista_id: string | null;
          versao: number;
        };
        Insert: {
          ano_letivo: number;
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          data_inicio_semana: string;
          descricao?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          gerado_em?: string;
          gerado_por?: string | null;
          id?: string;
          observacoes?: string | null;
          origem_linha?: Database["public"]["Enums"]["origem_linha_planejamento"];
          origem_migracao_v1?: string | null;
          rotulo_turma_prevista?: string | null;
          salvo_em?: string | null;
          salvo_por?: string | null;
          semana_ano: number;
          status_previa?: Database["public"]["Enums"]["status_planejamento"];
          tempos_alocados: number;
          tempos_alocados_motor?: number | null;
          tipo_linha: Database["public"]["Enums"]["tipo_linha_planejamento"];
          turma_prevista_id?: string | null;
          versao: number;
        };
        Update: {
          ano_letivo?: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          data_inicio_semana?: string;
          descricao?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          gerado_em?: string;
          gerado_por?: string | null;
          id?: string;
          observacoes?: string | null;
          origem_linha?: Database["public"]["Enums"]["origem_linha_planejamento"];
          origem_migracao_v1?: string | null;
          rotulo_turma_prevista?: string | null;
          salvo_em?: string | null;
          salvo_por?: string | null;
          semana_ano?: number;
          status_previa?: Database["public"]["Enums"]["status_planejamento"];
          tempos_alocados?: number;
          tempos_alocados_motor?: number | null;
          tipo_linha?: Database["public"]["Enums"]["tipo_linha_planejamento"];
          turma_prevista_id?: string | null;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: "planejamento_anual_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "planejamento_anual_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "planejamento_anual_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "planejamento_anual_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "planejamento_anual_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "planejamento_anual_turma_prevista_id_fkey";
            columns: ["turma_prevista_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "planejamento_anual_turma_prevista_id_fkey";
            columns: ["turma_prevista_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "planejamento_anual_turma_prevista_id_fkey";
            columns: ["turma_prevista_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "planejamento_anual_turma_prevista_id_fkey";
            columns: ["turma_prevista_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "planejamento_anual_turma_prevista_id_fkey";
            columns: ["turma_prevista_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "planejamento_anual_turma_prevista_id_fkey";
            columns: ["turma_prevista_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      previstos_proens_alteracoes: {
        Row: {
          autor_id: string | null;
          categoria: Database["public"]["Enums"]["categoria_normativa"];
          id: string;
          previsto_id: string;
          registrado_em: string;
          tempos_antes: number | null;
          tempos_depois: number;
          turma_id: string;
        };
        Insert: {
          autor_id?: string | null;
          categoria: Database["public"]["Enums"]["categoria_normativa"];
          id?: string;
          previsto_id: string;
          registrado_em?: string;
          tempos_antes?: number | null;
          tempos_depois: number;
          turma_id: string;
        };
        Update: {
          autor_id?: string | null;
          categoria?: Database["public"]["Enums"]["categoria_normativa"];
          id?: string;
          previsto_id?: string;
          registrado_em?: string;
          tempos_antes?: number | null;
          tempos_depois?: number;
          turma_id?: string;
        };
        Relationships: [];
      };
      previstos_proens_turma: {
        Row: {
          categoria: Database["public"]["Enums"]["categoria_normativa"];
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          origem_migracao_v1: string | null;
          origem_proens: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tempos_previstos: number;
          turma_id: string;
        };
        Insert: {
          categoria: Database["public"]["Enums"]["categoria_normativa"];
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos_previstos: number;
          turma_id: string;
        };
        Update: {
          categoria?: Database["public"]["Enums"]["categoria_normativa"];
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos_previstos?: number;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "previstos_proens_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "previstos_proens_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "previstos_proens_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "previstos_proens_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "previstos_proens_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "previstos_proens_turma_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      regimes_de_horario: {
        Row: {
          codigo: string;
          configuracao_horario_id: string | null;
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          hora_inicio_manha: string;
          hora_inicio_tarde: string;
          id: string;
          intervalo_manha_min: number;
          intervalo_tarde_min: number;
          linhagem_id: string;
          nome: string;
          observacao: string | null;
          origem_migracao_v1: string | null;
          regime_tempos: number;
          status: Database["public"]["Enums"]["status_registro"];
          ta_duracao_min: number;
        };
        Insert: {
          codigo?: string;
          configuracao_horario_id?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          hora_inicio_manha: string;
          hora_inicio_tarde: string;
          id?: string;
          intervalo_manha_min: number;
          intervalo_tarde_min: number;
          linhagem_id?: string;
          nome: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          regime_tempos: number;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_duracao_min: number;
        };
        Update: {
          codigo?: string;
          configuracao_horario_id?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id?: string;
          curso_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          hora_inicio_manha?: string;
          hora_inicio_tarde?: string;
          id?: string;
          intervalo_manha_min?: number;
          intervalo_tarde_min?: number;
          linhagem_id?: string;
          nome?: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          regime_tempos?: number;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_duracao_min?: number;
        };
        Relationships: [
          {
            foreignKeyName: "regimes_de_horario_configuracao_horario_id_fkey";
            columns: ["configuracao_horario_id"];
            isOneToOne: false;
            referencedRelation: "configuracoes_horario";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "regimes_de_horario_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "regimes_de_horario_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "regimes_de_horario_do_curriculo_do_curso_fk";
            columns: ["curriculo_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "curriculos";
            referencedColumns: ["id", "curso_id"];
          },
        ];
      };
      registros_aula: {
        Row: {
          categoria_normativa: Database["public"]["Enums"]["categoria_registro_aula"];
          codigo: string;
          conteudo_resumo: string | null;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          data: string;
          disciplina_codigo_legado_v1: string | null;
          disciplina_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          instrutor_id: string | null;
          instrutores_adicionais: string[];
          local: string | null;
          metodologia: string | null;
          observacoes: string | null;
          origem_migracao_v1: string | null;
          outros_instrutores: string[];
          rascunho_de: string | null;
          rascunho_exclui: boolean;
          salvo: boolean;
          status: Database["public"]["Enums"]["status_registro"];
          ta_final: number | null;
          ta_inicial: number | null;
          tempos_consumidos: number | null;
          tipo_atividade: string | null;
          turma_id: string;
          unidade_ensino_id: string | null;
        };
        Insert: {
          categoria_normativa?: Database["public"]["Enums"]["categoria_registro_aula"];
          codigo: string;
          conteudo_resumo?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          data: string;
          disciplina_codigo_legado_v1?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string | null;
          instrutores_adicionais?: string[];
          local?: string | null;
          metodologia?: string | null;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          outros_instrutores?: string[];
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
          tipo_atividade?: string | null;
          turma_id: string;
          unidade_ensino_id?: string | null;
        };
        Update: {
          categoria_normativa?: Database["public"]["Enums"]["categoria_registro_aula"];
          codigo?: string;
          conteudo_resumo?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          data?: string;
          disciplina_codigo_legado_v1?: string | null;
          disciplina_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string | null;
          instrutores_adicionais?: string[];
          local?: string | null;
          metodologia?: string | null;
          observacoes?: string | null;
          origem_migracao_v1?: string | null;
          outros_instrutores?: string[];
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
          tipo_atividade?: string | null;
          turma_id?: string;
          unidade_ensino_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reg_aula_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_ue_do_curso";
            columns: ["unidade_ensino_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "unidades_ensino";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "reg_aula_ue_do_curso";
            columns: ["unidade_ensino_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_unidades_ensino_execucao";
            referencedColumns: ["unidade_ensino_id", "curso_id"];
          },
          {
            foreignKeyName: "registros_aula_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "registros_aula_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "registros_aula_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_rascunho_de_fkey";
            columns: ["rascunho_de"];
            isOneToOne: false;
            referencedRelation: "registros_aula";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_unidade_ensino_id_fkey";
            columns: ["unidade_ensino_id"];
            isOneToOne: false;
            referencedRelation: "unidades_ensino";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_unidade_ensino_id_fkey";
            columns: ["unidade_ensino_id"];
            isOneToOne: false;
            referencedRelation: "vw_unidades_ensino_execucao";
            referencedColumns: ["unidade_ensino_id"];
          },
        ];
      };
      reservas_proens: {
        Row: {
          ano: number;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          criterio: string | null;
          curso_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          origem_migracao_v1: string | null;
          origem_proens: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tempos_reservados: number;
          tipo_reserva: Database["public"]["Enums"]["tipo_reserva"];
        };
        Insert: {
          ano: number;
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          criterio?: string | null;
          curso_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos_reservados: number;
          tipo_reserva: Database["public"]["Enums"]["tipo_reserva"];
        };
        Update: {
          ano?: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          criterio?: string | null;
          curso_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          origem_proens?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos_reservados?: number;
          tipo_reserva?: Database["public"]["Enums"]["tipo_reserva"];
        };
        Relationships: [
          {
            foreignKeyName: "reservas_proens_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reservas_proens_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      responsaveis_curso: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curso_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          email_usuario: string | null;
          especialidade: string | null;
          exibir_no_dsa: boolean;
          funcao_descricao: string;
          id: string;
          instrutor_id: string | null;
          nip: string | null;
          nome_completo: string | null;
          nome_guerra: string | null;
          ordem: number;
          origem_migracao_v1: string | null;
          papel_assinatura: Database["public"]["Enums"]["papel_assinatura"];
          posto_graduacao: string | null;
          preenchimento: Database["public"]["Enums"]["modo_preenchimento_assinatura"];
          status: Database["public"]["Enums"]["status_registro"];
          usuario_id: string | null;
          vigente_ate: string | null;
          vigente_de: string;
        };
        Insert: {
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          email_usuario?: string | null;
          especialidade?: string | null;
          exibir_no_dsa?: boolean;
          funcao_descricao: string;
          id?: string;
          instrutor_id?: string | null;
          nip?: string | null;
          nome_completo?: string | null;
          nome_guerra?: string | null;
          ordem: number;
          origem_migracao_v1?: string | null;
          papel_assinatura: Database["public"]["Enums"]["papel_assinatura"];
          posto_graduacao?: string | null;
          preenchimento: Database["public"]["Enums"]["modo_preenchimento_assinatura"];
          status?: Database["public"]["Enums"]["status_registro"];
          usuario_id?: string | null;
          vigente_ate?: string | null;
          vigente_de: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          email_usuario?: string | null;
          especialidade?: string | null;
          exibir_no_dsa?: boolean;
          funcao_descricao?: string;
          id?: string;
          instrutor_id?: string | null;
          nip?: string | null;
          nome_completo?: string | null;
          nome_guerra?: string | null;
          ordem?: number;
          origem_migracao_v1?: string | null;
          papel_assinatura?: Database["public"]["Enums"]["papel_assinatura"];
          posto_graduacao?: string | null;
          preenchimento?: Database["public"]["Enums"]["modo_preenchimento_assinatura"];
          status?: Database["public"]["Enums"]["status_registro"];
          usuario_id?: string | null;
          vigente_ate?: string | null;
          vigente_de?: string;
        };
        Relationships: [
          {
            foreignKeyName: "responsaveis_curso_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "responsaveis_curso_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "responsaveis_curso_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "responsaveis_curso_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "responsaveis_curso_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "responsaveis_curso_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      sessoes_de_aplicacao: {
        Row: {
          avaliacao_id: string;
          avaliacao_juntada_antes: Json | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          data: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          juntada_de_avaliacao_id: string | null;
          juntada_em: string | null;
          juntada_por: string | null;
          local: string | null;
          numero: number;
          origem_migracao_v1: string | null;
          rascunho_de: string | null;
          rascunho_exclui: boolean;
          salvo: boolean;
          status: Database["public"]["Enums"]["status_registro"];
          ta_final: number | null;
          ta_inicial: number | null;
          tempos_consumidos: number | null;
        };
        Insert: {
          avaliacao_id: string;
          avaliacao_juntada_antes?: Json | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          juntada_de_avaliacao_id?: string | null;
          juntada_em?: string | null;
          juntada_por?: string | null;
          local?: string | null;
          numero: number;
          origem_migracao_v1?: string | null;
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
        };
        Update: {
          avaliacao_id?: string;
          avaliacao_juntada_antes?: Json | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          juntada_de_avaliacao_id?: string | null;
          juntada_em?: string | null;
          juntada_por?: string | null;
          local?: string | null;
          numero?: number;
          origem_migracao_v1?: string | null;
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "sessoes_de_aplicacao_avaliacao_id_fkey";
            columns: ["avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessoes_de_aplicacao_avaliacao_id_fkey";
            columns: ["avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "vw_avaliacoes_situacao";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessoes_de_aplicacao_juntada_de_avaliacao_id_fkey";
            columns: ["juntada_de_avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessoes_de_aplicacao_juntada_de_avaliacao_id_fkey";
            columns: ["juntada_de_avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "vw_avaliacoes_situacao";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessoes_de_aplicacao_rascunho_de_fkey";
            columns: ["rascunho_de"];
            isOneToOne: false;
            referencedRelation: "sessoes_de_aplicacao";
            referencedColumns: ["id"];
          },
        ];
      };
      ta_fora_do_dsa: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          data: string;
          disciplina_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          instrutor_id: string | null;
          observacao: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tempos: number;
          turma_disciplina_id: string;
          turma_id: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data: string;
          disciplina_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string | null;
          observacao: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos: number;
          turma_disciplina_id: string;
          turma_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          data?: string;
          disciplina_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string | null;
          observacao?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tempos?: number;
          turma_disciplina_id?: string;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ta_fora_do_dsa_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_turma_disciplina_id_fkey";
            columns: ["turma_disciplina_id"];
            isOneToOne: false;
            referencedRelation: "turma_disciplina";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ta_fora_do_dsa_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      turma_arquivamentos: {
        Row: {
          acao: string;
          autor_id: string | null;
          criado_em: string;
          id: string;
          observacao: string | null;
          ordem: number;
          turma_id: string;
        };
        Insert: {
          acao: string;
          autor_id?: string | null;
          criado_em?: string;
          id?: string;
          observacao?: string | null;
          ordem?: never;
          turma_id: string;
        };
        Update: {
          acao?: string;
          autor_id?: string | null;
          criado_em?: string;
          id?: string;
          observacao?: string | null;
          ordem?: never;
          turma_id?: string;
        };
        Relationships: [];
      };
      turma_disciplina: {
        Row: {
          ch_prevista_por_instrutor: number | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          disciplina_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          instrutor_id: string | null;
          origem_migracao_v1: string | null;
          origem_periodo: Database["public"]["Enums"]["origem_periodo"];
          previsao_inicio: string | null;
          previsao_termino: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Insert: {
          ch_prevista_por_instrutor?: number | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string | null;
          origem_migracao_v1?: string | null;
          origem_periodo?: Database["public"]["Enums"]["origem_periodo"];
          previsao_inicio?: string | null;
          previsao_termino?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
        };
        Update: {
          ch_prevista_por_instrutor?: number | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string | null;
          origem_migracao_v1?: string | null;
          origem_periodo?: Database["public"]["Enums"]["origem_periodo"];
          previsao_inicio?: string | null;
          previsao_termino?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "turma_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "turma_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      turma_disciplina_instrutor: {
        Row: {
          ch_prevista_tempos: number | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          instrutor_id: string;
          observacao: string | null;
          origem_migracao_v1: string | null;
          papel: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_disciplina_id: string;
        };
        Insert: {
          ch_prevista_tempos?: number | null;
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          papel?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_disciplina_id: string;
        };
        Update: {
          ch_prevista_tempos?: number | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          papel?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_disciplina_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_turma_disciplina_id_fkey";
            columns: ["turma_disciplina_id"];
            isOneToOne: false;
            referencedRelation: "turma_disciplina";
            referencedColumns: ["id"];
          },
        ];
      };
      turma_disciplina_unidade: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          disciplina_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          instrutor_id: string;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_disciplina_id: string;
          unidade_ensino_id: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_disciplina_id: string;
          unidade_ensino_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          disciplina_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          instrutor_id?: string;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_disciplina_id?: string;
          unidade_ensino_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tdu_da_turma_disciplina";
            columns: ["turma_disciplina_id", "disciplina_id"];
            isOneToOne: false;
            referencedRelation: "turma_disciplina";
            referencedColumns: ["id", "disciplina_id"];
          },
          {
            foreignKeyName: "tdu_da_unidade_ensino";
            columns: ["unidade_ensino_id", "disciplina_id"];
            isOneToOne: false;
            referencedRelation: "unidades_ensino";
            referencedColumns: ["id", "disciplina_id"];
          },
          {
            foreignKeyName: "tdu_da_unidade_ensino";
            columns: ["unidade_ensino_id", "disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_unidades_ensino_execucao";
            referencedColumns: ["unidade_ensino_id", "disciplina_id"];
          },
          {
            foreignKeyName: "tdu_do_instrutor_atribuido";
            columns: ["turma_disciplina_id", "instrutor_id"];
            isOneToOne: false;
            referencedRelation: "turma_disciplina_instrutor";
            referencedColumns: ["turma_disciplina_id", "instrutor_id"];
          },
          {
            foreignKeyName: "tdu_do_instrutor_atribuido";
            columns: ["turma_disciplina_id", "instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["turma_disciplina_id", "instrutor_id"];
          },
        ];
      };
      turma_regime_vigencia: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          origem_migracao_v1: string | null;
          regime_de_horario_id: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
          vigente_de: string;
        };
        Insert: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          regime_de_horario_id?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id: string;
          vigente_de: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          origem_migracao_v1?: string | null;
          regime_de_horario_id?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          turma_id?: string;
          vigente_de?: string;
        };
        Relationships: [
          {
            foreignKeyName: "turma_regime_vigencia_regime_de_horario_id_fkey";
            columns: ["regime_de_horario_id"];
            isOneToOne: false;
            referencedRelation: "regimes_de_horario";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_regime_vigencia_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_regime_vigencia_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_regime_vigencia_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_regime_vigencia_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_regime_vigencia_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_regime_vigencia_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      turma_trocas_de_situacao: {
        Row: {
          autor_id: string | null;
          criado_em: string;
          id: string;
          observacao: string | null;
          ordem: number;
          situacao_anterior: Database["public"]["Enums"]["status_turma"];
          situacao_nova: Database["public"]["Enums"]["status_turma"];
          turma_id: string;
        };
        Insert: {
          autor_id?: string | null;
          criado_em?: string;
          id?: string;
          observacao?: string | null;
          ordem?: never;
          situacao_anterior: Database["public"]["Enums"]["status_turma"];
          situacao_nova: Database["public"]["Enums"]["status_turma"];
          turma_id: string;
        };
        Update: {
          autor_id?: string | null;
          criado_em?: string;
          id?: string;
          observacao?: string | null;
          ordem?: never;
          situacao_anterior?: Database["public"]["Enums"]["status_turma"];
          situacao_nova?: Database["public"]["Enums"]["status_turma"];
          turma_id?: string;
        };
        Relationships: [];
      };
      turmas: {
        Row: {
          alunos: number | null;
          ano_letivo: number;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          data_inicio: string | null;
          data_termino: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          inicio_etapa_presencial: string | null;
          modalidade: Database["public"]["Enums"]["modalidade_ensino"];
          origem_migracao_v1: string | null;
          regime_de_horario_id: string | null;
          sala_alocada: string | null;
          status: Database["public"]["Enums"]["status_turma"];
          termino_etapa_presencial: string | null;
          turma: string | null;
        };
        Insert: {
          alunos?: number | null;
          ano_letivo: number;
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id: string;
          curso_id: string;
          data_inicio?: string | null;
          data_termino?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          inicio_etapa_presencial?: string | null;
          modalidade: Database["public"]["Enums"]["modalidade_ensino"];
          origem_migracao_v1?: string | null;
          regime_de_horario_id?: string | null;
          sala_alocada?: string | null;
          status: Database["public"]["Enums"]["status_turma"];
          termino_etapa_presencial?: string | null;
          turma?: string | null;
        };
        Update: {
          alunos?: number | null;
          ano_letivo?: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curriculo_id?: string;
          curso_id?: string;
          data_inicio?: string | null;
          data_termino?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          inicio_etapa_presencial?: string | null;
          modalidade?: Database["public"]["Enums"]["modalidade_ensino"];
          origem_migracao_v1?: string | null;
          regime_de_horario_id?: string | null;
          sala_alocada?: string | null;
          status?: Database["public"]["Enums"]["status_turma"];
          termino_etapa_presencial?: string | null;
          turma?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "turmas_curriculo_do_proprio_curso_fk";
            columns: ["curriculo_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "curriculos";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "turmas_regime_do_proprio_curriculo_fk";
            columns: ["regime_de_horario_id", "curriculo_id"];
            isOneToOne: false;
            referencedRelation: "regimes_de_horario";
            referencedColumns: ["id", "curriculo_id"];
          },
          {
            foreignKeyName: "turmas_regime_do_proprio_curso_fk";
            columns: ["regime_de_horario_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "regimes_de_horario";
            referencedColumns: ["id", "curso_id"];
          },
        ];
      };
      unidades_ensino: {
        Row: {
          ch_prevista_tempos: number;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          disciplina_id: string;
          editado_em: string | null;
          editado_por: string | null;
          fundamento_normativo: string | null;
          id: string;
          linhagem_id: string;
          numero_ue: number;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida: string | null;
          topico: string;
        };
        Insert: {
          ch_prevista_tempos: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          disciplina_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fundamento_normativo?: string | null;
          id?: string;
          linhagem_id?: string;
          numero_ue: number;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida?: string | null;
          topico: string;
        };
        Update: {
          ch_prevista_tempos?: number;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          disciplina_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          fundamento_normativo?: string | null;
          id?: string;
          linhagem_id?: string;
          numero_ue?: number;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida?: string | null;
          topico?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ue_curso_coerente";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "ue_curso_coerente";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "ue_curso_coerente";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "unidades_ensino_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unidades_ensino_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "unidades_ensino_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unidades_ensino_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "unidades_ensino_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
        ];
      };
      usuario_curso: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          observacao: string | null;
          origem_migracao_v1: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          usuario_id: string;
        };
        Insert: {
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          usuario_id: string;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          curso_id?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          status?: Database["public"]["Enums"]["status_registro"];
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "usuario_curso_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "usuario_curso_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "usuario_curso_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      usuarios: {
        Row: {
          auth_user_id: string | null;
          avatar_caminho: string | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          email: string;
          escopo_curso: Database["public"]["Enums"]["escopo_curso"];
          excluida_em: string | null;
          id: string;
          instrutor_id: string | null;
          nome: string;
          nome_exibicao: string | null;
          observacao: string | null;
          origem_migracao_v1: string | null;
          perfil: Database["public"]["Enums"]["perfil_usuario"];
          status: Database["public"]["Enums"]["status_registro"];
          ultimo_acesso: string | null;
        };
        Insert: {
          auth_user_id?: string | null;
          avatar_caminho?: string | null;
          codigo: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          email: string;
          escopo_curso?: Database["public"]["Enums"]["escopo_curso"];
          excluida_em?: string | null;
          id?: string;
          instrutor_id?: string | null;
          nome: string;
          nome_exibicao?: string | null;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          perfil: Database["public"]["Enums"]["perfil_usuario"];
          status?: Database["public"]["Enums"]["status_registro"];
          ultimo_acesso?: string | null;
        };
        Update: {
          auth_user_id?: string | null;
          avatar_caminho?: string | null;
          codigo?: string;
          criado_em?: string;
          criado_por?: string | null;
          editado_em?: string | null;
          editado_por?: string | null;
          email?: string;
          escopo_curso?: Database["public"]["Enums"]["escopo_curso"];
          excluida_em?: string | null;
          id?: string;
          instrutor_id?: string | null;
          nome?: string;
          nome_exibicao?: string | null;
          observacao?: string | null;
          origem_migracao_v1?: string | null;
          perfil?: Database["public"]["Enums"]["perfil_usuario"];
          status?: Database["public"]["Enums"]["status_registro"];
          ultimo_acesso?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "usuarios_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "usuarios_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "usuarios_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "usuarios_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      vistas_de_avaliacao: {
        Row: {
          avaliacao_id: string;
          codigo: string;
          conduz_instrutor_id: string | null;
          conduz_nome_externo: string | null;
          criado_em: string;
          criado_por: string | null;
          data: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          local: string | null;
          numero: number;
          origem_migracao_v1: string | null;
          rascunho_de: string | null;
          rascunho_exclui: boolean;
          salvo: boolean;
          status: Database["public"]["Enums"]["status_registro"];
          ta_final: number | null;
          ta_inicial: number | null;
          tempos_consumidos: number | null;
        };
        Insert: {
          avaliacao_id: string;
          codigo?: string;
          conduz_instrutor_id?: string | null;
          conduz_nome_externo?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          data: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          local?: string | null;
          numero: number;
          origem_migracao_v1?: string | null;
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
        };
        Update: {
          avaliacao_id?: string;
          codigo?: string;
          conduz_instrutor_id?: string | null;
          conduz_nome_externo?: string | null;
          criado_em?: string;
          criado_por?: string | null;
          data?: string;
          editado_em?: string | null;
          editado_por?: string | null;
          id?: string;
          local?: string | null;
          numero?: number;
          origem_migracao_v1?: string | null;
          rascunho_de?: string | null;
          rascunho_exclui?: boolean;
          salvo?: boolean;
          status?: Database["public"]["Enums"]["status_registro"];
          ta_final?: number | null;
          ta_inicial?: number | null;
          tempos_consumidos?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "vistas_de_avaliacao_avaliacao_id_fkey";
            columns: ["avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vistas_de_avaliacao_avaliacao_id_fkey";
            columns: ["avaliacao_id"];
            isOneToOne: false;
            referencedRelation: "vw_avaliacoes_situacao";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vistas_de_avaliacao_conduz_instrutor_id_fkey";
            columns: ["conduz_instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vistas_de_avaliacao_conduz_instrutor_id_fkey";
            columns: ["conduz_instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "vistas_de_avaliacao_conduz_instrutor_id_fkey";
            columns: ["conduz_instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vistas_de_avaliacao_conduz_instrutor_id_fkey";
            columns: ["conduz_instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vistas_de_avaliacao_rascunho_de_fkey";
            columns: ["rascunho_de"];
            isOneToOne: false;
            referencedRelation: "vistas_de_avaliacao";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      vw_acessos_por_conta: {
        Row: {
          primeiro_em: string | null;
          total: number | null;
          ultimo_em: string | null;
          usuario_id: string | null;
        };
        Relationships: [];
      };
      vw_apoinst_eventos_execucao: {
        Row: {
          evento_id: string | null;
          lancamentos: number | null;
          primeira_data: string | null;
          ta: number | null;
          turma_id: string | null;
          ultima_data: string | null;
        };
        Relationships: [];
      };
      vw_avaliacoes_situacao: {
        Row: {
          avaliacao_curriculo_id: string | null;
          cod_disciplina: string | null;
          codigo: string | null;
          conteudo_resumo: string | null;
          criado_em: string | null;
          criado_por: string | null;
          curso_id: string | null;
          data_avaliacao: string | null;
          disciplina_id: string | null;
          editado_em: string | null;
          editado_por: string | null;
          fiscal_id: string | null;
          id: string | null;
          instrutor_responsavel_id: string | null;
          item_planejado_id: string | null;
          local: string | null;
          metodologia: string | null;
          nome_disciplina: string | null;
          nome_fiscal_externo: string | null;
          observacoes: string | null;
          origem_migracao_v1: string | null;
          situacao: string | null;
          status: Database["public"]["Enums"]["status_avaliacao"] | null;
          status_anterior: Database["public"]["Enums"]["status_avaliacao"] | null;
          ta_final: number | null;
          ta_inicial: number | null;
          tempos_consumidos: number | null;
          tipo_avaliacao: string | null;
          turma_codigo: string | null;
          turma_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "aval_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "aval_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_disciplina_do_curso";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "aval_turma_do_curso";
            columns: ["turma_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id", "curso_id"];
          },
          {
            foreignKeyName: "avaliacoes_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "avaliacoes_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_fiscal_id_fkey";
            columns: ["fiscal_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_instrutor_responsavel_id_fkey";
            columns: ["instrutor_responsavel_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_item_da_disciplina";
            columns: ["avaliacao_curriculo_id", "disciplina_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes_curriculo";
            referencedColumns: ["id", "disciplina_id"];
          },
          {
            foreignKeyName: "avaliacoes_item_planejado_id_fkey";
            columns: ["item_planejado_id"];
            isOneToOne: false;
            referencedRelation: "avaliacoes_planejadas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "avaliacoes_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      vw_carga_horaria_turma: {
        Row: {
          ano_letivo: number | null;
          chd_executada: number | null;
          chr_curricular: number | null;
          cht_executada: number | null;
          curso_codigo: string | null;
          curso_id: string | null;
          nome_curso: string | null;
          status_turma: Database["public"]["Enums"]["status_turma"] | null;
          ta_aec: number | null;
          ta_apoio_individualizado: number | null;
          ta_atividade_na_disciplina: number | null;
          ta_aula: number | null;
          ta_avaliacao: number | null;
          ta_dias_parados: number | null;
          ta_estudo_individual: number | null;
          ta_extraclasse: number | null;
          ta_fora_do_dsa: number | null;
          ta_tad: number | null;
          ta_tr: number | null;
          ta_vista_prova: number | null;
          turma_codigo: string | null;
          turma_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      vw_carga_presencial_turma: {
        Row: {
          ch_presencial: number | null;
          disciplinas_presenciais: number | null;
          turma_id: string | null;
        };
        Relationships: [];
      };
      vw_chd_por_fato: {
        Row: {
          data: string | null;
          disciplina_id: string | null;
          origem: string | null;
          sem_posicao: boolean | null;
          tempos: number | null;
          turma_id: string | null;
        };
        Relationships: [];
      };
      vw_conformidade_tetos: {
        Row: {
          ano_letivo: number | null;
          categoria: string | null;
          ch_curricular: number | null;
          cumprido: number | null;
          curso_codigo: string | null;
          curso_id: string | null;
          limite_declarado: number | null;
          nome_curso: string | null;
          percentual_norma: number | null;
          previsto: number | null;
          turma_codigo: string | null;
          turma_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      vw_cronograma_fatos_por_instrutor: {
        Row: {
          categoria: string | null;
          data: string | null;
          disciplina_id: string | null;
          instrutor_id: string | null;
          origem: string | null;
          tempos: number | null;
          turma_id: string | null;
        };
        Relationships: [];
      };
      vw_cursos_regime_vigente: {
        Row: {
          classificacao: Database["public"]["Enums"]["escopo_curso"] | null;
          config_horario_excecao: string | null;
          config_horario_padrao: string | null;
          curso_codigo: string | null;
          curso_id: string | null;
          fundamento_excecao: string | null;
          hora_inicio_manha: string | null;
          hora_inicio_tarde: string | null;
          intervalo_padrao_manha_min: number | null;
          intervalo_padrao_tarde_min: number | null;
          limite_diario_ead_horas: number | null;
          modalidade: Database["public"]["Enums"]["modalidade_ensino"] | null;
          nome_curso: string | null;
          regime_excecao_tempos: number | null;
          regime_padrao_tempos: number | null;
          status: Database["public"]["Enums"]["status_registro"] | null;
          ta_excecao_duracao_min: number | null;
          ta_padrao_duracao_min: number | null;
        };
        Relationships: [];
      };
      vw_dias_parados_turma: {
        Row: {
          dias: number | null;
          tempos: number | null;
          tipo: string | null;
          turma_id: string | null;
        };
        Relationships: [];
      };
      vw_disciplinas_execucao: {
        Row: {
          ano_letivo: number | null;
          carga_horaria_tempos: number | null;
          cod_disciplina: string | null;
          curso_id: string | null;
          data_real_inicio: string | null;
          data_real_termino: string | null;
          disciplina_codigo: string | null;
          disciplina_id: string | null;
          nome_disciplina: string | null;
          nome_no_dsa: string | null;
          origem_periodo: Database["public"]["Enums"]["origem_periodo"] | null;
          previsao_inicio_efetiva: string | null;
          previsao_termino_efetiva: string | null;
          ta_atividade_executados: number | null;
          ta_aula_executados: number | null;
          ta_avaliacao_executados: number | null;
          ta_executados: number | null;
          ta_fora_do_dsa: number | null;
          ta_saldo: number | null;
          turma_codigo: string | null;
          turma_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      vw_instrutor_carga_anual: {
        Row: {
          ano: number | null;
          dep_divisao: string | null;
          faixa_semanal_max: number | null;
          faixa_semanal_min: number | null;
          instrutor_codigo: string | null;
          instrutor_id: string | null;
          nome_completo: string | null;
          nome_exibicao: string | null;
          om: string | null;
          ordem_antiguidade: number | null;
          posto_graduacao: string | null;
          qtd_disciplinas_habilitadas: number | null;
          regime_trabalho: Database["public"]["Enums"]["regime_trabalho_docente"] | null;
          status: Database["public"]["Enums"]["status_registro"] | null;
          ta_fiscalizado_ano: number | null;
          ta_ministrado_ano: number | null;
          ta_previsto_ano: number | null;
          tempo_setor_anos: number | null;
        };
        Relationships: [];
      };
      vw_instrutor_carga_prevista: {
        Row: {
          ano: number | null;
          atribuicao_id: string | null;
          curso_codigo: string | null;
          curso_id: string | null;
          disciplina_id: string | null;
          instrutor_id: string | null;
          instrutores_designados: number | null;
          media_semanal: number | null;
          modo: Database["public"]["Enums"]["modo_atribuicao"] | null;
          nome_disciplina: string | null;
          previsao_inicio: string | null;
          previsao_termino: string | null;
          semanas: number | null;
          tempos_previstos: number | null;
          turma_codigo: string | null;
          turma_disciplina_id: string | null;
          turma_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_instrutor_turma_disciplina_id_fkey";
            columns: ["turma_disciplina_id"];
            isOneToOne: false;
            referencedRelation: "turma_disciplina";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "turma_disciplina_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
        ];
      };
      vw_instrutor_dados_pessoais: {
        Row: {
          codigo: string | null;
          cpf: string | null;
          endereco_bairro: string | null;
          endereco_cep: string | null;
          endereco_cidade: string | null;
          endereco_complemento: string | null;
          endereco_estado: string | null;
          endereco_logradouro: string | null;
          endereco_numero: string | null;
          id: string | null;
          orgao_emissor: string | null;
          retelma: string | null;
          rg: string | null;
          telefone: string | null;
        };
        Insert: {
          codigo?: string | null;
          cpf?: string | null;
          endereco_bairro?: string | null;
          endereco_cep?: string | null;
          endereco_cidade?: string | null;
          endereco_complemento?: string | null;
          endereco_estado?: string | null;
          endereco_logradouro?: string | null;
          endereco_numero?: string | null;
          id?: string | null;
          orgao_emissor?: string | null;
          retelma?: string | null;
          rg?: string | null;
          telefone?: string | null;
        };
        Update: {
          codigo?: string | null;
          cpf?: string | null;
          endereco_bairro?: string | null;
          endereco_cep?: string | null;
          endereco_cidade?: string | null;
          endereco_complemento?: string | null;
          endereco_estado?: string | null;
          endereco_logradouro?: string | null;
          endereco_numero?: string | null;
          id?: string | null;
          orgao_emissor?: string | null;
          retelma?: string | null;
          rg?: string | null;
          telefone?: string | null;
        };
        Relationships: [];
      };
      vw_instrutor_disciplina_rotulada: {
        Row: {
          carga_horaria_tempos: number | null;
          cod_disciplina: string | null;
          curso_codigo: string | null;
          curso_id: string | null;
          disciplina_id: string | null;
          instrutor_id: string | null;
          instrutor_rotulo: string | null;
          modo_atribuicao_efetivo: Database["public"]["Enums"]["modo_atribuicao"] | null;
          nome_completo: string | null;
          nome_curso: string | null;
          nome_disciplina: string | null;
          nome_guerra: string | null;
          ordem_antiguidade: number | null;
          posto_graduacao: string | null;
          status: Database["public"]["Enums"]["status_registro"] | null;
          vinculo_codigo: string | null;
          vinculo_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disciplinas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_anual";
            referencedColumns: ["instrutor_id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_dados_pessoais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "instrutor_disciplina_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      vw_instrutores: {
        Row: {
          antiguidade_declarada: string | null;
          antiguidade_declarada_num: number | null;
          area_conhecimento: string | null;
          capacitacao_didatica: string | null;
          capacitacao_didatica_a_corrigir: string | null;
          capacitacoes_didaticas: Database["public"]["Enums"]["tipo_capacitacao_didatica"][] | null;
          categoria: string | null;
          classificacoes_vinculadas: string[] | null;
          codigo: string | null;
          criado_em: string | null;
          criado_por: string | null;
          cursos_vinculados: string[] | null;
          data_assuncao_setor: string | null;
          data_avaliacao_desempenho: string | null;
          data_inicio_docencia_ciaara: string | null;
          data_inicio_docencia_mb: string | null;
          data_nascimento: string | null;
          dep_divisao: string | null;
          disciplinas_ministradas_legado_v1: string | null;
          editado_em: string | null;
          editado_por: string | null;
          email: string | null;
          esp_hab_obs: string | null;
          formacao_principal_secundaria: string | null;
          habilitado: boolean | null;
          id: string | null;
          nip: string | null;
          nivel_escolaridade: string | null;
          nome_completo: string | null;
          nome_guerra: string | null;
          nome_normalizado: string | null;
          om: string | null;
          ordem_antiguidade: number | null;
          origem_migracao_v1: string | null;
          posto_graduacao: string | null;
          preferencia: string | null;
          regime_trabalho: Database["public"]["Enums"]["regime_trabalho_docente"] | null;
          selecionado: boolean | null;
          status: Database["public"]["Enums"]["status_registro"] | null;
          ultima_avaliacao_desempenho: string | null;
        };
        Relationships: [];
      };
      vw_ocupacao_do_dsa: {
        Row: {
          data: string | null;
          disciplina_id: string | null;
          fato_id: string | null;
          fiscal_id: string | null;
          herdado: boolean | null;
          instrutor_id: string | null;
          local: string | null;
          numero_sessao: number | null;
          origem: string | null;
          rascunho: boolean | null;
          rascunho_de: string | null;
          sessao_id: string | null;
          ta_final: number | null;
          ta_inicial: number | null;
          tempos_consumidos: number | null;
          turma_id: string | null;
        };
        Relationships: [];
      };
      vw_ocupacao_ta: {
        Row: {
          data: string | null;
          disciplina_id: string | null;
          fato_id: string | null;
          fiscal_id: string | null;
          herdado: boolean | null;
          instrutor_id: string | null;
          local: string | null;
          numero_sessao: number | null;
          origem: string | null;
          sessao_id: string | null;
          ta_final: number | null;
          ta_inicial: number | null;
          tempos_consumidos: number | null;
          turma_id: string | null;
        };
        Relationships: [];
      };
      vw_turmas_arquivadas: {
        Row: {
          arquivada_em: string | null;
          arquivada_por: string | null;
          observacao: string | null;
          turma_id: string | null;
        };
        Relationships: [];
      };
      vw_turmas_rotulo: {
        Row: {
          ano_letivo: number | null;
          curso_codigo: string | null;
          curso_id: string | null;
          data_inicio: string | null;
          data_termino: string | null;
          nome_completo_curso: string | null;
          nome_curso: string | null;
          rotulo_completo: string | null;
          status: Database["public"]["Enums"]["status_turma"] | null;
          turma: string | null;
          turma_codigo: string | null;
          turma_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "turmas_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
        ];
      };
      vw_unidades_ensino_execucao: {
        Row: {
          ch_prevista_tempos: number | null;
          curso_id: string | null;
          data_real_inicio: string | null;
          data_real_termino: string | null;
          disciplina_id: string | null;
          lancamentos: number | null;
          numero_ue: number | null;
          ta_executados: number | null;
          ta_saldo: number | null;
          topico: string | null;
          turma_id: string | null;
          unidade_codigo: string | null;
          unidade_ensino_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "turmas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_horaria_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_carga_presencial_turma";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_conformidade_tetos";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "registros_aula_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "vw_turmas_rotulo";
            referencedColumns: ["turma_id"];
          },
          {
            foreignKeyName: "ue_curso_coerente";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id", "curso_id"];
          },
          {
            foreignKeyName: "ue_curso_coerente";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "ue_curso_coerente";
            columns: ["disciplina_id", "curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id", "curso_id"];
          },
          {
            foreignKeyName: "unidades_ensino_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unidades_ensino_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "vw_cursos_regime_vigente";
            referencedColumns: ["curso_id"];
          },
          {
            foreignKeyName: "unidades_ensino_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "disciplinas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unidades_ensino_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_disciplinas_execucao";
            referencedColumns: ["disciplina_id"];
          },
          {
            foreignKeyName: "unidades_ensino_disciplina_id_fkey";
            columns: ["disciplina_id"];
            isOneToOne: false;
            referencedRelation: "vw_instrutor_carga_prevista";
            referencedColumns: ["disciplina_id"];
          },
        ];
      };
    };
    Functions: {
      arquivar_curriculo: {
        Args: { p_curriculo_id: string; p_hoje: string };
        Returns: undefined;
      };
      assinantes_do_dsa: {
        Args: { p_ano: number; p_semana: number; p_turma: string };
        Returns: {
          especialidade: string;
          nome: string;
          papel: string;
          perfil: string;
          posto: string;
        }[];
      };
      capacidades_do_banco: { Args: never; Returns: string[] };
      chd_da_turma_ate: {
        Args: { p_ate: string };
        Returns: {
          chd_executada: number;
          turma_id: string;
        }[];
      };
      chd_da_turma_na_etapa_ate: {
        Args: { p_ate: string };
        Returns: {
          chd_executada: number;
          turma_id: string;
        }[];
      };
      conflitos_da_semana: {
        Args: { p_ate: string; p_de: string; p_turma_id: string };
        Returns: {
          data: string;
          fiscal_id: string;
          instrutor_id: string;
          local: string;
          ta_final: number;
          ta_inicial: number;
        }[];
      };
      contagens_da_turma: { Args: { p_turma_id: string }; Returns: Json };
      corrigir_vigencia_regime: {
        Args: { p_sucessora: Json; p_vigencia_id: string };
        Returns: {
          codigo: string;
          configuracao_horario_id: string | null;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          fundamento_curricular: string | null;
          hora_inicio_manha: string | null;
          hora_inicio_tarde: string | null;
          id: string;
          intervalo_manha_min: number;
          intervalo_tarde_min: number;
          limite_diario_ead_horas: number | null;
          motivo: string | null;
          origem_migracao_v1: string | null;
          regime_tempos: number;
          status: Database["public"]["Enums"]["status_vigencia"];
          ta_duracao_min: number;
          tipo_regime: Database["public"]["Enums"]["tipo_regime"];
          vigente_ate: string | null;
          vigente_de: string;
        };
        SetofOptions: {
          from: "*";
          to: "curso_regime_historico";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      criar_curriculo: {
        Args: {
          p_curso_id: string;
          p_descricao: string;
          p_hoje: string;
          p_vigente_de: string;
        };
        Returns: string;
      };
      criar_curso_com_regime: {
        Args: { p_curso: Json; p_regime: Json };
        Returns: {
          classificacao: Database["public"]["Enums"]["escopo_curso"];
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_modelo: string;
          curriculo_pdf_em: string | null;
          custo_composicao: string | null;
          custo_total: number | null;
          duracao_dias: number;
          duracao_semanas: number | null;
          editado_em: string | null;
          editado_por: string | null;
          estrangeiros_observacao: string | null;
          id: string;
          limite_turmas_ano: number;
          modalidade: Database["public"]["Enums"]["modalidade_ensino"] | null;
          nome_curso: string;
          nome_normalizado: string | null;
          ofertavel_estrangeiros: boolean | null;
          origem_migracao_v1: string | null;
          prioridade_alocacao: Database["public"]["Enums"]["criterio_prioridade_alocacao"];
          proposito: string | null;
          status: Database["public"]["Enums"]["status_registro"];
        };
        SetofOptions: {
          from: "*";
          to: "cursos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      criar_disciplina: {
        Args: { p_disciplina: Json };
        Returns: {
          carga_horaria_tempos: number;
          ch_semanal: number | null;
          cod_disciplina: string;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          id_disciplina_legado: string | null;
          instrutores_atribuidos: string[];
          instrutores_atribuidos_legado_v1: string | null;
          linhagem_id: string;
          local_padrao: string | null;
          modo_atribuicao_padrao: Database["public"]["Enums"]["modo_atribuicao"];
          nome_disciplina: string;
          nome_no_dsa: string | null;
          nome_normalizado: string | null;
          ordem_sugerida: number | null;
          origem_migracao_v1: string | null;
          presencial: boolean;
          previsao_inicio: string | null;
          previsao_termino: string | null;
          prioridade_alocacao_peso: number | null;
          sem_unidades_ensino: boolean;
          semanas: number | null;
          status: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "disciplinas";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      curriculo_padrao_da_turma: {
        Args: {
          p_ano_letivo: number;
          p_curso_id: string;
          p_data_inicio: string;
        };
        Returns: string;
      };
      definir_instrutores_da_turma: {
        Args: {
          p_instrutores: Json;
          p_turma_disciplina_id: string;
          p_unidades?: Json;
        };
        Returns: {
          ch_prevista_tempos: number | null;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          instrutor_id: string;
          observacao: string | null;
          origem_migracao_v1: string | null;
          papel: string | null;
          status: Database["public"]["Enums"]["status_registro"];
          turma_disciplina_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "turma_disciplina_instrutor";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      definir_regime_do_dsa_desde: {
        Args: {
          p_ano: number;
          p_regime: string;
          p_semana: number;
          p_turma: string;
        };
        Returns: number;
      };
      definir_regime_do_dsa_so_nesta_semana: {
        Args: {
          p_ano: number;
          p_regime: string;
          p_semana: number;
          p_turma: string;
        };
        Returns: string;
      };
      dependentes_da_conta: {
        Args: { p_conta_id: string };
        Returns: {
          quantas: number;
          tabela: string;
        }[];
      };
      desarquivar_curriculo: {
        Args: { p_curriculo_id: string };
        Returns: undefined;
      };
      descartar_rascunho_do_dsa: {
        Args: {
          p_ano: number;
          p_ate: string;
          p_de: string;
          p_semana: number;
          p_turma: string;
        };
        Returns: number;
      };
      desfazer_licenca_de_todas: {
        Args: { p_codigo: string; p_destino: string };
        Returns: undefined;
      };
      dsa_travado_na_data: {
        Args: { p_data: string; p_turma: string };
        Returns: boolean;
      };
      excluir_conta: { Args: { p_conta_id: string }; Returns: string };
      excluir_disciplina: {
        Args: { p_codigo_confirmacao: string; p_disciplina_id: string };
        Returns: Json;
      };
      excluir_feriado: {
        Args: { p_codigo_confirmacao: string; p_feriado_id: string };
        Returns: Json;
      };
      excluir_instrutor: {
        Args: { p_codigo_confirmacao: string; p_instrutor_id: string };
        Returns: Json;
      };
      excluir_item_de_avaliacao_do_curriculo: {
        Args: { p_codigo_confirmacao: string; p_item_id: string };
        Returns: Json;
      };
      excluir_linha_do_calendario: {
        Args: { p_feriado_id: string };
        Returns: Json;
      };
      excluir_regime_de_horario: {
        Args: { p_codigo_confirmacao: string; p_regime_id: string };
        Returns: Json;
      };
      excluir_sala: {
        Args: { p_nome_confirmacao: string; p_sala_id: string };
        Returns: Json;
      };
      excluir_turma: {
        Args: { p_codigo_confirmacao: string; p_turma_id: string };
        Returns: Json;
      };
      excluir_turma_com_registros: {
        Args: { p_codigo_confirmacao: string; p_turma_id: string };
        Returns: Json;
      };
      excluir_unidade_ensino: {
        Args: { p_codigo_confirmacao: string; p_unidade_id: string };
        Returns: Json;
      };
      execucao_por_disciplina_ate: {
        Args: { p_ate: string; p_turma_id: string };
        Returns: {
          data_real_inicio: string;
          disciplina_id: string;
          ta_executados: number;
        }[];
      };
      gravar_dados_pessoais_instrutor: {
        Args: { p_dados: Json; p_instrutor_id: string };
        Returns: undefined;
      };
      gravar_lancamentos_em_transacao: {
        Args: { p_operacoes: Json };
        Returns: number;
      };
      gravar_permissoes: {
        Args: {
          p_mudancas: Json;
          p_perfil: Database["public"]["Enums"]["perfil_usuario"];
          p_vistas: string[];
        };
        Returns: number;
      };
      gravar_previsto_da_turma: {
        Args: { p_importacao?: string; p_linhas: Json; p_turma: string };
        Returns: Json;
      };
      gravar_rascunho_do_dsa: { Args: { p_operacoes: Json }; Returns: number };
      gravar_regime_da_semana_do_dsa: {
        Args: { p_ano: number; p_semana: number; p_turma: string };
        Returns: boolean;
      };
      habilitar_na_turma: {
        Args: { p_instrutor_id: string; p_turma_disciplina_id: string };
        Returns: number;
      };
      impacto_da_exclusao_do_feriado: {
        Args: { p_feriado_id: string };
        Returns: Json;
      };
      impedimentos_de_exclusao_da_disciplina: {
        Args: { p_disciplina_id: string };
        Returns: string[];
      };
      impedimentos_de_exclusao_da_turma: {
        Args: { p_turma_id: string };
        Returns: string[];
      };
      impedimentos_de_exclusao_da_unidade_ensino: {
        Args: { p_unidade_id: string };
        Returns: string[];
      };
      impedimentos_de_exclusao_das_salas: {
        Args: { p_salas: string[] };
        Returns: {
          impedimentos: string[];
          registro_id: string;
        }[];
      };
      impedimentos_de_exclusao_das_turmas: {
        Args: { p_turmas: string[] };
        Returns: {
          impedimentos: string[];
          registro_id: string;
        }[];
      };
      impedimentos_de_exclusao_das_unidades: {
        Args: { p_unidades: string[] };
        Returns: {
          impedimentos: string[];
          registro_id: string;
        }[];
      };
      impedimentos_de_exclusao_do_feriado: {
        Args: { p_feriado_id: string };
        Returns: string[];
      };
      impedimentos_de_exclusao_do_instrutor: {
        Args: { p_instrutor_id: string };
        Returns: string[];
      };
      impedimentos_de_exclusao_dos_feriados: {
        Args: { p_feriados: string[] };
        Returns: {
          impedimentos: string[];
          registro_id: string;
        }[];
      };
      impedimentos_de_exclusao_dos_itens: {
        Args: { p_itens: string[] };
        Returns: {
          impedimentos: string[];
          registro_id: string;
        }[];
      };
      impedimentos_de_exclusao_dos_regimes: {
        Args: { p_regimes: string[] };
        Returns: {
          impedimentos: string[];
          registro_id: string;
        }[];
      };
      iniciar_alteracao_do_dsa: {
        Args: { p_ano: number; p_semana: number; p_turma: string };
        Returns: string;
      };
      juntar_como_sessao: {
        Args: { p_avaliacao_id: string; p_prova_id: string };
        Returns: string;
      };
      ocupacao_de_salas_fora_do_alcance: {
        Args: { p_ano: number };
        Returns: {
          fim: string;
          inicio: string;
          sala_id: string;
        }[];
      };
      ocupacao_para_conflitos: {
        Args: { p_ate: string; p_de: string };
        Returns: {
          data: string;
          fato_id: string;
          fiscal_id: string;
          instrutor_id: string;
          local: string;
          origem: string;
          sessao_id: string;
          ta_final: number;
          ta_inicial: number;
          turma_id: string;
        }[];
      };
      permissoes_negadas_pelo_escopo: {
        Args: never;
        Returns: {
          acao: string;
          recurso: string;
        }[];
      };
      protecao_das_vigencias_por_atividade_global: {
        Args: { p_curso_id: string };
        Returns: {
          atividade: string;
          data_atividade: string;
          travada_por_lancamento_proprio: boolean;
          turmas: string[];
          vigencia: string;
          vigente_de: string;
        }[];
      };
      publicar_semana_do_dsa: {
        Args: {
          p_ano: number;
          p_ate: string;
          p_de: string;
          p_justificativa?: string;
          p_retrato: Json;
          p_semana: number;
          p_turma: string;
        };
        Returns: number;
      };
      quantos_rascunhos_na_semana: {
        Args: { p_ate: string; p_de: string; p_turma: string };
        Returns: number;
      };
      rascunhos_por_salvar_na_semana: {
        Args: {
          p_ano: number;
          p_ate: string;
          p_de: string;
          p_semana: number;
          p_turma: string;
        };
        Returns: number;
      };
      rastro_da_conta: {
        Args: { p_conta_alvo_id: string };
        Returns: {
          acao: string;
          autor_nome: string;
          conta_alvo_codigo: string;
          ocorrido_em: string;
        }[];
      };
      reativar_disciplina: {
        Args: { p_disciplina_id: string };
        Returns: {
          carga_horaria_tempos: number;
          ch_semanal: number | null;
          cod_disciplina: string;
          codigo: string;
          criado_em: string;
          criado_por: string | null;
          curriculo_id: string;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          id: string;
          id_disciplina_legado: string | null;
          instrutores_atribuidos: string[];
          instrutores_atribuidos_legado_v1: string | null;
          linhagem_id: string;
          local_padrao: string | null;
          modo_atribuicao_padrao: Database["public"]["Enums"]["modo_atribuicao"];
          nome_disciplina: string;
          nome_no_dsa: string | null;
          nome_normalizado: string | null;
          ordem_sugerida: number | null;
          origem_migracao_v1: string | null;
          presencial: boolean;
          previsao_inicio: string | null;
          previsao_termino: string | null;
          prioridade_alocacao_peso: number | null;
          sem_unidades_ensino: boolean;
          semanas: number | null;
          status: Database["public"]["Enums"]["status_registro"];
          tecnica_ensino_sugerida: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "disciplinas";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      regime_da_turma_travado: { Args: { p_turma: string }; Returns: boolean };
      regime_de_horario_em_uso: { Args: { p_regime: string }; Returns: boolean };
      registrar_acao_em_conta: {
        Args: {
          p_acao: string;
          p_conta_alvo_codigo?: string;
          p_conta_alvo_id: string;
        };
        Returns: undefined;
      };
      registrar_acesso: { Args: never; Returns: undefined };
      registrar_alteracao_do_dsa: {
        Args: {
          p_ano: number;
          p_ate: string;
          p_de: string;
          p_semana: number;
          p_turma: string;
        };
        Returns: number;
      };
      registrar_vigencia_regime: {
        Args: { p_curso_id: string; p_vigencia: Json };
        Returns: {
          codigo: string;
          configuracao_horario_id: string | null;
          criado_em: string;
          criado_por: string | null;
          curso_id: string;
          editado_em: string | null;
          editado_por: string | null;
          fundamento_curricular: string | null;
          hora_inicio_manha: string | null;
          hora_inicio_tarde: string | null;
          id: string;
          intervalo_manha_min: number;
          intervalo_tarde_min: number;
          limite_diario_ead_horas: number | null;
          motivo: string | null;
          origem_migracao_v1: string | null;
          regime_tempos: number;
          status: Database["public"]["Enums"]["status_vigencia"];
          ta_duracao_min: number;
          tipo_regime: Database["public"]["Enums"]["tipo_regime"];
          vigente_ate: string | null;
          vigente_de: string;
        };
        SetofOptions: {
          from: "*";
          to: "curso_regime_historico";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      salvar_semana_do_dsa: {
        Args: {
          p_ano: number;
          p_ate: string;
          p_de: string;
          p_semana: number;
          p_turma: string;
        };
        Returns: number;
      };
      sincronizar_habilitacoes: {
        Args: { p_disciplinas: string[]; p_instrutor_id: string };
        Returns: Json;
      };
      situacao_da_avaliacao: {
        Args: { p_avaliacao_id: string; p_hoje: string };
        Returns: string;
      };
      travas_da_matriz: {
        Args: never;
        Returns: {
          acao: string;
          motivo: string;
          perfil: Database["public"]["Enums"]["perfil_usuario"];
          recurso: string;
        }[];
      };
      trocar_situacao_da_turma: {
        Args: {
          p_codigo: string;
          p_observacao: string;
          p_status: Database["public"]["Enums"]["status_turma"];
        };
        Returns: undefined;
      };
      vigencias_do_curso: {
        Args: { p_curso_id: string };
        Returns: {
          codigo: string;
          fundamento_curricular: string;
          hora_inicio_manha: string;
          hora_inicio_tarde: string;
          id: string;
          intervalo_manha_min: number;
          intervalo_tarde_min: number;
          limite_diario_ead_horas: number;
          motivo: string;
          regime_tempos: number;
          status: Database["public"]["Enums"]["status_vigencia"];
          ta_duracao_min: number;
          tipo_regime: Database["public"]["Enums"]["tipo_regime"];
          trava_atividade: string;
          trava_data: string;
          trava_ponta_ausente: string;
          trava_tipo: string;
          trava_total: number;
          trava_turma: string;
          vigente_ate: string;
          vigente_de: string;
        }[];
      };
      vincular_apoinst_ao_evento: {
        Args: { p_atividade_id: string; p_evento_id: string };
        Returns: undefined;
      };
      vincular_credencial: { Args: never; Returns: boolean };
    };
    Enums: {
      acao_migracao:
        | "transportado"
        | "transformado"
        | "conciliado"
        | "arquivado"
        | "corrigido"
        | "adicionado"
        | "descartado";
      categoria_normativa: "AEC" | "TAD" | "TR" | "Estudo_Individual" | "Apoio_Individualizado";
      categoria_registro_aula: "aula" | "atividade_extraclasse";
      conciliacao_migracao: "par_exato" | "par_inferido" | "sem_execucao" | "execucao_orfa";
      criterio_prioridade_alocacao: "carga_restante_por_dia_util" | "ordem_sugerida" | "manual";
      escopo_atividade: "global" | "turma";
      escopo_curso:
        | "geral"
        | "regular"
        | "expedito"
        | "estagio_qualificacao"
        | "ead_semipresencial"
        | "aperfeicoamento_avancado"
        | "especial";
      impacto_feriado: "dia_inteiro" | "parcial" | "informativo";
      modalidade_ensino: "presencial" | "ead" | "semipresencial";
      modo_atribuicao: "herdar" | "dividido" | "simultaneo";
      modo_preenchimento_assinatura: "fixo" | "dinamico_usuario_logado";
      origem_linha_planejamento: "motor" | "motor_editado" | "manual";
      origem_periodo: "herdado_grade" | "manual" | "nao_informado";
      papel_assinatura:
        "elaborador" | "encarregado_divisao" | "encarregado_curso" | "chefe_departamento";
      perfil_usuario:
        | "admin"
        | "chefe_departamento_ensino"
        | "encarregado_administracao_academica"
        | "ajudante_administracao_academica"
        | "encarregado_orientacao_pedagogica"
        | "ajudante_orientacao_pedagogica"
        | "operador"
        | "encarregado_curso"
        | "visualizacao"
        | "encarregado_ensino_a_distancia"
        | "operador_ensino_a_distancia";
      periodo_dia: "manha" | "tarde";
      regime_trabalho_docente: "20h" | "40h" | "dedicacao_exclusiva";
      situacao_pendencia_cronograma: "aberta" | "resolvida" | "sem_objeto";
      status_avaliacao:
        | "pendente"
        | "em_andamento"
        | "concluida"
        | "atrasada"
        | "cancelada"
        | "substituida_pela_planilha";
      status_config_horario: "ativo" | "substituido";
      status_planejamento: "rascunho" | "salvo" | "arquivado";
      status_registro: "ativo" | "inativo";
      status_turma: "planejada" | "ativa" | "concluida" | "cancelada";
      status_vigencia: "ativo" | "cancelado";
      status_vista: "pendente" | "realizada" | "atrasada";
      tipo_capacitacao_didatica: "C-Esp-DID" | "C-Exp-TE" | "Licenciatura";
      tipo_importacao_cronograma: "cronos" | "proens";
      tipo_linha_cronograma:
        | "disciplina"
        | "subitem"
        | "lp"
        | "feriados"
        | "tr"
        | "administracao"
        | "extraclasse"
        | "semana_especial";
      tipo_linha_planejamento:
        "disciplina" | "evento_manual" | "reserva_proens" | "feriado" | "licenca_pagamento";
      tipo_regime: "padrao" | "excecao";
      tipo_reserva: "TAD" | "TR";
      tipo_tempo: "normal" | "excepcional";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      acao_migracao: [
        "transportado",
        "transformado",
        "conciliado",
        "arquivado",
        "corrigido",
        "adicionado",
        "descartado",
      ],
      categoria_normativa: ["AEC", "TAD", "TR", "Estudo_Individual", "Apoio_Individualizado"],
      categoria_registro_aula: ["aula", "atividade_extraclasse"],
      conciliacao_migracao: ["par_exato", "par_inferido", "sem_execucao", "execucao_orfa"],
      criterio_prioridade_alocacao: ["carga_restante_por_dia_util", "ordem_sugerida", "manual"],
      escopo_atividade: ["global", "turma"],
      escopo_curso: [
        "geral",
        "regular",
        "expedito",
        "estagio_qualificacao",
        "ead_semipresencial",
        "aperfeicoamento_avancado",
        "especial",
      ],
      impacto_feriado: ["dia_inteiro", "parcial", "informativo"],
      modalidade_ensino: ["presencial", "ead", "semipresencial"],
      modo_atribuicao: ["herdar", "dividido", "simultaneo"],
      modo_preenchimento_assinatura: ["fixo", "dinamico_usuario_logado"],
      origem_linha_planejamento: ["motor", "motor_editado", "manual"],
      origem_periodo: ["herdado_grade", "manual", "nao_informado"],
      papel_assinatura: [
        "elaborador",
        "encarregado_divisao",
        "encarregado_curso",
        "chefe_departamento",
      ],
      perfil_usuario: [
        "admin",
        "chefe_departamento_ensino",
        "encarregado_administracao_academica",
        "ajudante_administracao_academica",
        "encarregado_orientacao_pedagogica",
        "ajudante_orientacao_pedagogica",
        "operador",
        "encarregado_curso",
        "visualizacao",
        "encarregado_ensino_a_distancia",
        "operador_ensino_a_distancia",
      ],
      periodo_dia: ["manha", "tarde"],
      regime_trabalho_docente: ["20h", "40h", "dedicacao_exclusiva"],
      situacao_pendencia_cronograma: ["aberta", "resolvida", "sem_objeto"],
      status_avaliacao: [
        "pendente",
        "em_andamento",
        "concluida",
        "atrasada",
        "cancelada",
        "substituida_pela_planilha",
      ],
      status_config_horario: ["ativo", "substituido"],
      status_planejamento: ["rascunho", "salvo", "arquivado"],
      status_registro: ["ativo", "inativo"],
      status_turma: ["planejada", "ativa", "concluida", "cancelada"],
      status_vigencia: ["ativo", "cancelado"],
      status_vista: ["pendente", "realizada", "atrasada"],
      tipo_capacitacao_didatica: ["C-Esp-DID", "C-Exp-TE", "Licenciatura"],
      tipo_importacao_cronograma: ["cronos", "proens"],
      tipo_linha_cronograma: [
        "disciplina",
        "subitem",
        "lp",
        "feriados",
        "tr",
        "administracao",
        "extraclasse",
        "semana_especial",
      ],
      tipo_linha_planejamento: [
        "disciplina",
        "evento_manual",
        "reserva_proens",
        "feriado",
        "licenca_pagamento",
      ],
      tipo_regime: ["padrao", "excecao"],
      tipo_reserva: ["TAD", "TR"],
      tipo_tempo: ["normal", "excepcional"],
    },
  },
} as const;
