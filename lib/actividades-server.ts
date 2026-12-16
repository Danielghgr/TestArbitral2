import { createClient } from "@/lib/supabase/server";

// Solo para usar desde código de servidor (rutas /api/**).

export type ResponsableActual = { id: string; nick: string; categoria: string };

// Comprueba que quien llama es un responsable activo y con grupo asignado.
export async function obtenerResponsable(): Promise<
  { ok: true; responsable: ResponsableActual } | { ok: false; error: string; status: number }
> {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "No autenticado", status: 401 };

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nick, rol, categoria, activo")
    .eq("id", user.id)
    .single();

  if (!perfil || perfil.rol !== "responsable" || !perfil.activo) {
    return { ok: false, error: "No autorizado", status: 403 };
  }
  if (!perfil.categoria) {
    return {
      ok: false,
      error: "Tu usuario no tiene un grupo (categoría) asignado. Pídele al administrador que te lo asigne.",
      status: 400
    };
  }
  return { ok: true, responsable: { id: user.id, nick: perfil.nick, categoria: perfil.categoria } };
}
