"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { apiClient } from "@/lib/api/client";
import type { ScheduleWindow } from "@/lib/schemas/routing";

export type Servico = {
  id: string;
  name: string;
  duration_minutes: number;
  default_price_cents: number | null;
  default_owner_user_id: string | null;
  is_active: boolean;
  category: string;
  location_kind: string;
  location_details: string | null;
  minimum_notice_minutes: number;
  reminder_enabled: boolean;
  reminder_minutes_before: number;
  reminder_extra_offsets_minutes: number[] | null;
  reminder_body: string | null;
  reminder_bodies: Record<string, string> | null;
  /** Os dias e horários em que ele é oferecido; `null` = o horário inteiro de quem atende. */
  horarios: ScheduleWindow[] | null;
};

export type Profissional = {
  user_id: string;
  nome: string | null;
  sem_acesso: boolean;
  fuso: string;
  horarios: ScheduleWindow[];
};

export type Bloqueio = {
  id: string;
  user_id: string;
  exception_date: string;
  is_unavailable: boolean;
  start_minute: number;
  end_minute: number;
  reason: string | null;
};

export function useServicos() {
  return useQuery({
    queryKey: ["agenda", "essencial", "servicos"],
    queryFn: async () => (await apiClient.get<{ data: Servico[] }>("/api/v1/agenda/tipos")).data,
  });
}

export function useProfissionais() {
  return useQuery({
    queryKey: ["agenda", "essencial", "profissionais"],
    queryFn: async () =>
      (await apiClient.get<{ data: Profissional[] }>("/api/v1/agenda/profissionais")).data,
  });
}

export function useBloqueios() {
  return useQuery({
    queryKey: ["agenda", "essencial", "bloqueios"],
    queryFn: async () =>
      (await apiClient.get<{ data: Bloqueio[] }>("/api/v1/agenda/excecoes")).data,
  });
}

/** O calendário acima usa os mesmos dados, parte deles vinda do servidor. */
export function useAtualizarAgenda() {
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["agenda"] });
    router.refresh();
  }, [qc, router]);
}

export const CAMPO =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20";
export const CARTAO = "rounded-2xl border border-border bg-card p-4";
