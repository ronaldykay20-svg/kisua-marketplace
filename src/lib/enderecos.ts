import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// Endereços de entrega guardados. Ficam na tabela `user_addresses`; enquanto
// uma base não a tiver, ficam guardados neste telemóvel para não se perderem.

export interface Endereco {
  id: string;
  label: string;
  name: string;
  phone: string;
  province_id: string | null;
  province_name: string | null;
  municipality_code: string | null;
  municipality_name: string | null;
  street: string;
  is_default: boolean;
}

const chaveLocal = (uid: string) => `zg_enderecos:${uid}`;
const lerLocal = (uid: string): Endereco[] => {
  try { return JSON.parse(localStorage.getItem(chaveLocal(uid)) || "[]"); } catch { return []; }
};
const gravarLocal = (uid: string, lista: Endereco[]) => {
  try { localStorage.setItem(chaveLocal(uid), JSON.stringify(lista)); } catch { /* sem espaço: fica só em memória */ }
};
const semTabela = (e: any) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /user_addresses/.test(e.message || ""));
const ordenar = (l: Endereco[]) => [...l].sort((a, b) => Number(b.is_default) - Number(a.is_default));

export const useEnderecos = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const chave = ["enderecos", user?.id];
  const tabela = () => (supabase as any).from("user_addresses");

  const consulta = useQuery({
    queryKey: chave,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await tabela().select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
      if (semTabela(error)) return { local: true, lista: ordenar(lerLocal(user!.id)) };
      if (error) throw error;
      return { local: false, lista: ordenar((data || []) as Endereco[]) };
    },
  });
  const lista = consulta.data?.lista || [];
  const local = consulta.data?.local || false;
  const refrescar = () => qc.invalidateQueries({ queryKey: chave });

  const guardar = useMutation({
    mutationFn: async (e: Omit<Endereco, "id" | "is_default"> & { id?: string }) => {
      const uid = user!.id;
      const { id, ...dados } = e;
      if (local) {
        const novo = id
          ? lista.map((x) => (x.id === id ? { ...x, ...dados } : x))
          : [...lista, { ...dados, id: String(Date.now()), is_default: lista.length === 0 }];
        gravarLocal(uid, novo);
        return;
      }
      const { error } = id
        ? await tabela().update(dados).eq("id", id)
        : await tabela().insert({ ...dados, user_id: uid, is_default: lista.length === 0 });
      if (error) throw error;
    },
    onSuccess: refrescar,
  });

  const apagar = useMutation({
    mutationFn: async (id: string) => {
      if (local) {
        const resto = lista.filter((x) => x.id !== id);
        if (resto.length && !resto.some((x) => x.is_default)) resto[0] = { ...resto[0], is_default: true };
        gravarLocal(user!.id, resto);
        return;
      }
      const { error } = await tabela().delete().eq("id", id);
      if (error) throw error;
      const resto = lista.filter((x) => x.id !== id);
      if (resto.length && !resto.some((x) => x.is_default)) await tabela().update({ is_default: true }).eq("id", resto[0].id);
    },
    onSuccess: refrescar,
  });

  const tornarPrincipal = useMutation({
    mutationFn: async (id: string) => {
      if (local) { gravarLocal(user!.id, lista.map((x) => ({ ...x, is_default: x.id === id }))); return; }
      const a = await tabela().update({ is_default: false }).eq("user_id", user!.id).neq("id", id);
      if (a.error) throw a.error;
      const b = await tabela().update({ is_default: true }).eq("id", id);
      if (b.error) throw b.error;
    },
    onSuccess: refrescar,
  });

  return { lista, carregar: consulta.isLoading, guardar, apagar, tornarPrincipal };
};
