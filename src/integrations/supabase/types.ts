export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      atendentes: {
        Row: {
          atualizada_em: string
          nome: string | null
          papel: string
          status: string
          user_id: string
          veiculo_tipo: string | null
        }
        ComputedFields: never
        Insert: {
          atualizada_em?: string
          nome?: string | null
          papel: string
          status?: string
          user_id: string
          veiculo_tipo?: string | null
        }
        Update: {
          atualizada_em?: string
          nome?: string | null
          papel?: string
          status?: string
          user_id?: string
          veiculo_tipo?: string | null
        }
        Relationships: []
      }
      avisos: {
        Row: {
          alvo_papel: string | null
          alvo_tipo: string
          alvo_user_id: string | null
          ambiente: string
          autor_nome: string
          autor_user_id: string
          central: string
          criado_em: string
          id: string
          prioridade: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          alvo_papel?: string | null
          alvo_tipo: string
          alvo_user_id?: string | null
          ambiente?: string
          autor_nome: string
          autor_user_id: string
          central?: string
          criado_em?: string
          id?: string
          prioridade?: string
          texto: string
        }
        Update: {
          alvo_papel?: string | null
          alvo_tipo?: string
          alvo_user_id?: string | null
          ambiente?: string
          autor_nome?: string
          autor_user_id?: string
          central?: string
          criado_em?: string
          id?: string
          prioridade?: string
          texto?: string
        }
        Relationships: []
      }
      avisos_leituras: {
        Row: {
          aviso_id: string
          lido_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aviso_id: string
          lido_em?: string
          user_id: string
        }
        Update: {
          aviso_id?: string
          lido_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_leituras_aviso_id_fkey"
            columns: ["aviso_id"]
            isOneToOne: false
            referencedRelation: "avisos"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcasts: {
        Row: {
          ambiente: string
          criado_em: string
          criado_por: string | null
          expira_em: string | null
          id: string
          payload: NonNullable<Json>
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          criado_em?: string
          criado_por?: string | null
          expira_em?: string | null
          id?: string
          payload?: NonNullable<Json>
          tipo: string
        }
        Update: {
          ambiente?: string
          criado_em?: string
          criado_por?: string | null
          expira_em?: string | null
          id?: string
          payload?: NonNullable<Json>
          tipo?: string
        }
        Relationships: []
      }
      chamado_links: {
        Row: {
          atualizada_em: string
          criada_em: string
          criado_por: string | null
          expira_em: string
          id: string
          protocolo: string
          revogado_em: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          atualizada_em?: string
          criada_em?: string
          criado_por?: string | null
          expira_em: string
          id?: string
          protocolo: string
          revogado_em?: string | null
          token: string
        }
        Update: {
          atualizada_em?: string
          criada_em?: string
          criado_por?: string | null
          expira_em?: string
          id?: string
          protocolo?: string
          revogado_em?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamado_links_protocolo_fkey"
            columns: ["protocolo"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["protocolo"]
          },
        ]
      }
      configuracoes_central: {
        Row: {
          alerta_atendimento_min: number
          alerta_designado_min: number
          alerta_triagem_min: number
          atualizada_em: string
          atualizada_por: string | null
          central: string
          link_publico_min: number
        }
        ComputedFields: never
        Insert: {
          alerta_atendimento_min?: number
          alerta_designado_min?: number
          alerta_triagem_min?: number
          atualizada_em?: string
          atualizada_por?: string | null
          central: string
          link_publico_min?: number
        }
        Update: {
          alerta_atendimento_min?: number
          alerta_designado_min?: number
          alerta_triagem_min?: number
          atualizada_em?: string
          atualizada_por?: string | null
          central?: string
          link_publico_min?: number
        }
        Relationships: []
      }
      disponibilidade_regras: {
        Row: {
          ativa: boolean
          atualizada_em: string
          criada_em: string
          dias_semana: number[] | null
          escopo: string
          fim_em: string | null
          hora_fim: number | null
          hora_inicio: number | null
          id: string
          inicio_em: string | null
          mensagem: string
          prioridade: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          atualizada_em?: string
          criada_em?: string
          dias_semana?: number[] | null
          escopo: string
          fim_em?: string | null
          hora_fim?: number | null
          hora_inicio?: number | null
          id?: string
          inicio_em?: string | null
          mensagem: string
          prioridade?: number
          tipo: string
        }
        Update: {
          ativa?: boolean
          atualizada_em?: string
          criada_em?: string
          dias_semana?: number[] | null
          escopo?: string
          fim_em?: string | null
          hora_fim?: number | null
          hora_inicio?: number | null
          id?: string
          inicio_em?: string | null
          mensagem?: string
          prioridade?: number
          tipo?: string
        }
        Relationships: []
      }
      duvidas: {
        Row: {
          ambiente: string
          criado_em: string
          descricao: string
          email: string
          id: string
          nome: string
          respondida: boolean
          respondida_em: string | null
          respondida_por: string | null
          resposta: string | null
          secao: string
          telefone: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          criado_em?: string
          descricao: string
          email: string
          id?: string
          nome: string
          respondida?: boolean
          respondida_em?: string | null
          respondida_por?: string | null
          resposta?: string | null
          secao: string
          telefone: string
          tipo: string
        }
        Update: {
          ambiente?: string
          criado_em?: string
          descricao?: string
          email?: string
          id?: string
          nome?: string
          respondida?: boolean
          respondida_em?: string | null
          respondida_por?: string | null
          resposta?: string | null
          secao?: string
          telefone?: string
          tipo?: string
        }
        Relationships: []
      }
      homolog_sessions: {
        Row: {
          ativo: boolean
          atualizada_em: string
          papel_ativo: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizada_em?: string
          papel_ativo?: string | null
          user_id: string
        }
        Update: {
          ativo?: boolean
          atualizada_em?: string
          papel_ativo?: string | null
          user_id?: string
        }
        Relationships: []
      }
      locais_evento: {
        Row: {
          acessibilidade: string | null
          ativo: boolean
          atualizada_em: string
          criada_em: string
          geometria: NonNullable<Json>
          id: string
          latitude: number | null
          listar_em_transporte: boolean
          localizacao_texto: string | null
          longitude: number | null
          nome: string
          numero_mapa: string | null
          observacoes: string | null
          ponto_embarque_id: string | null
          referencia: string | null
          sigla: string | null
          slug_legado: string | null
        }
        ComputedFields: never
        Insert: {
          acessibilidade?: string | null
          ativo?: boolean
          atualizada_em?: string
          criada_em?: string
          geometria?: NonNullable<Json>
          id?: string
          latitude?: number | null
          listar_em_transporte?: boolean
          localizacao_texto?: string | null
          longitude?: number | null
          nome: string
          numero_mapa?: string | null
          observacoes?: string | null
          ponto_embarque_id?: string | null
          referencia?: string | null
          sigla?: string | null
          slug_legado?: string | null
        }
        Update: {
          acessibilidade?: string | null
          ativo?: boolean
          atualizada_em?: string
          criada_em?: string
          geometria?: NonNullable<Json>
          id?: string
          latitude?: number | null
          listar_em_transporte?: boolean
          localizacao_texto?: string | null
          longitude?: number | null
          nome?: string
          numero_mapa?: string | null
          observacoes?: string | null
          ponto_embarque_id?: string | null
          referencia?: string | null
          sigla?: string | null
          slug_legado?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "locais_evento_ponto_embarque_id_fkey"
            columns: ["ponto_embarque_id"]
            isOneToOne: false
            referencedRelation: "locais_evento"
            referencedColumns: ["id"]
          },
        ]
      }
      locais_evento_tipos: {
        Row: {
          local_id: string
          tipo_id: string
        }
        ComputedFields: never
        Insert: {
          local_id: string
          tipo_id: string
        }
        Update: {
          local_id?: string
          tipo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "locais_evento_tipos_local_id_fkey"
            columns: ["local_id"]
            isOneToOne: false
            referencedRelation: "locais_evento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locais_evento_tipos_tipo_id_fkey"
            columns: ["tipo_id"]
            isOneToOne: false
            referencedRelation: "tipos_local"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens: {
        Row: {
          autor_papel: string
          autor_user_id: string
          criada_em: string
          id: string
          protocolo: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          autor_papel: string
          autor_user_id: string
          criada_em?: string
          id?: string
          protocolo: string
          texto: string
        }
        Update: {
          autor_papel?: string
          autor_user_id?: string
          criada_em?: string
          id?: string
          protocolo?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_protocolo_fkey"
            columns: ["protocolo"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["protocolo"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          nome: string | null
          nome_completo: string | null
          telefone: string | null
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          nome?: string | null
          nome_completo?: string | null
          telefone?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string | null
          nome_completo?: string | null
          telefone?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          criada_em: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          criada_em?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          criada_em?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions_publicas: {
        Row: {
          auth: string
          criada_em: string
          endpoint: string
          id: string
          p256dh: string
          protocolo: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          criada_em?: string
          endpoint: string
          id?: string
          p256dh: string
          protocolo: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          criada_em?: string
          endpoint?: string
          id?: string
          p256dh?: string
          protocolo?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_publicas_protocolo_fkey"
            columns: ["protocolo"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["protocolo"]
          },
        ]
      }
      qr_pontos: {
        Row: {
          ativo: boolean
          atualizada_em: string
          criada_em: string
          descricao: string | null
          impresso_em: string | null
          lat: number | null
          lng: number | null
          local_id: string | null
          nome: string | null
          precisao_metros: number | null
          qrcodeid: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizada_em?: string
          criada_em?: string
          descricao?: string | null
          impresso_em?: string | null
          lat?: number | null
          lng?: number | null
          local_id?: string | null
          nome?: string | null
          precisao_metros?: number | null
          qrcodeid?: number
        }
        Update: {
          ativo?: boolean
          atualizada_em?: string
          criada_em?: string
          descricao?: string | null
          impresso_em?: string | null
          lat?: number | null
          lng?: number | null
          local_id?: string | null
          nome?: string | null
          precisao_metros?: number | null
          qrcodeid?: number
        }
        Relationships: []
      }
      solicitacoes: {
        Row: {
          aguardando_confirmacao: boolean
          ambiente: string
          atendente_user_id: string | null
          atualizada_em: string
          contato: string
          criada_em: string
          destino_descricao: string | null
          destino_local_id: string | null
          historico: NonNullable<Json>
          monitor_nome: string | null
          monitor_perfil: string | null
          necessidades: string[]
          nome_usuario: string | null
          numero_pessoas: number | null
          observacao_interna: string | null
          observacoes: string | null
          origem_descricao: string | null
          origem_lat: number | null
          origem_lng: number | null
          origem_local_id: string | null
          origem_marcada_lat: number | null
          origem_marcada_lng: number | null
          origem_tipo: string | null
          prioridade: string
          protocolo: string
          responsavel: string | null
          status: string
          tipo: string
          validada_em: string | null
          validada_por: string | null
          veiculo: string | null
        }
        ComputedFields: never
        Insert: {
          aguardando_confirmacao?: boolean
          ambiente?: string
          atendente_user_id?: string | null
          atualizada_em?: string
          contato: string
          criada_em?: string
          destino_descricao?: string | null
          destino_local_id?: string | null
          historico?: NonNullable<Json>
          monitor_nome?: string | null
          monitor_perfil?: string | null
          necessidades?: string[]
          nome_usuario?: string | null
          numero_pessoas?: number | null
          observacao_interna?: string | null
          observacoes?: string | null
          origem_descricao?: string | null
          origem_lat?: number | null
          origem_lng?: number | null
          origem_local_id?: string | null
          origem_marcada_lat?: number | null
          origem_marcada_lng?: number | null
          origem_tipo?: string | null
          prioridade?: string
          protocolo: string
          responsavel?: string | null
          status?: string
          tipo: string
          validada_em?: string | null
          validada_por?: string | null
          veiculo?: string | null
        }
        Update: {
          aguardando_confirmacao?: boolean
          ambiente?: string
          atendente_user_id?: string | null
          atualizada_em?: string
          contato?: string
          criada_em?: string
          destino_descricao?: string | null
          destino_local_id?: string | null
          historico?: NonNullable<Json>
          monitor_nome?: string | null
          monitor_perfil?: string | null
          necessidades?: string[]
          nome_usuario?: string | null
          numero_pessoas?: number | null
          observacao_interna?: string | null
          observacoes?: string | null
          origem_descricao?: string | null
          origem_lat?: number | null
          origem_lng?: number | null
          origem_local_id?: string | null
          origem_marcada_lat?: number | null
          origem_marcada_lng?: number | null
          origem_tipo?: string | null
          prioridade?: string
          protocolo?: string
          responsavel?: string | null
          status?: string
          tipo?: string
          validada_em?: string | null
          validada_por?: string | null
          veiculo?: string | null
        }
        Relationships: []
      }
      tipos_local: {
        Row: {
          atualizada_em: string
          cor: string | null
          criada_em: string
          icone: string | null
          id: string
          label: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          atualizada_em?: string
          cor?: string | null
          criada_em?: string
          icone?: string | null
          id?: string
          label: string
          slug: string
        }
        Update: {
          atualizada_em?: string
          cor?: string | null
          criada_em?: string
          icone?: string | null
          id?: string
          label?: string
          slug?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_emergencia_contatos: {
        Row: {
          ativo: boolean
          atualizada_em: string
          criado_em: string
          id: string
          nome: string
          numero: string
          papel: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizada_em?: string
          criado_em?: string
          id?: string
          nome: string
          numero: string
          papel?: string | null
        }
        Update: {
          ativo?: boolean
          atualizada_em?: string
          criado_em?: string
          id?: string
          nome?: string
          numero?: string
          papel?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cancelar_solicitacao_publica: {
        Args: { p_protocolo: string }
        Returns: undefined
      }
      confirmar_crianca_encontrada: {
        Args: { p_protocolo: string }
        Returns: undefined
      }
      current_ambiente: { Args: Record<PropertyKey, never>; Returns: string }
      expirar_broadcasts_protocolo: {
        Args: { p_protocolo: string }
        Returns: undefined
      }
      get_solicitacao_publica: {
        Args: { p_protocolo: string }
        Returns: {
          aguardando_confirmacao: boolean
          atualizada_em: string
          contato: string
          criada_em: string
          destino_descricao: string
          destino_local_id: string
          historico: Json
          monitor_nome: string
          monitor_perfil: string
          necessidades: string[]
          nome_usuario: string
          numero_pessoas: number
          observacoes: string
          origem_descricao: string
          origem_lat: number
          origem_lng: number
          origem_local_id: string
          origem_marcada_lat: number
          origem_marcada_lng: number
          origem_tipo: string
          prioridade: string
          protocolo: string
          responsavel: string
          status: string
          tipo: string
          veiculo: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_like: { Args: { _user_id: string }; Returns: boolean }
      is_atendente: { Args: { _user_id: string }; Returns: boolean }
      is_central_acessibilidade: {
        Args: { _user_id: string }
        Returns: boolean
      }
      is_central_emergencia: { Args: { _user_id: string }; Returns: boolean }
      is_central_staff: { Args: { _user_id: string }; Returns: boolean }
      is_homologador_ativo: { Args: { _user_id: string }; Returns: boolean }
      marcar_crianca_encontrada: {
        Args: { p_protocolo: string }
        Returns: undefined
      }
      next_protocolo: { Args: Record<PropertyKey, never>; Returns: string }
      next_protocolo_homolog: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reabrir_crianca_perdida: {
        Args: { p_protocolo: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "super"
        | "admin"
        | "coordenador"
        | "monitor"
        | "monitor_acessibilidade"
        | "equipe_medica"
        | "motorista"
        | "operador_central"
        | "coordenador_central"
        | "operador_acessibilidade"
        | "coordenador_acessibilidade"
        | "operador_emergencia"
        | "coordenador_emergencia"
        | "super_central"
        | "qrcode_operador"
        | "equipe_app"
        | "monitor_libras"
        | "monitor_cuidador"
        | "homologador"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "super",
        "admin",
        "coordenador",
        "monitor",
        "monitor_acessibilidade",
        "equipe_medica",
        "motorista",
        "operador_central",
        "coordenador_central",
        "operador_acessibilidade",
        "coordenador_acessibilidade",
        "operador_emergencia",
        "coordenador_emergencia",
        "super_central",
        "qrcode_operador",
        "equipe_app",
        "monitor_libras",
        "monitor_cuidador",
        "homologador",
      ],
    },
  },
} as const
