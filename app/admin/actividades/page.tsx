import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { Actividad } from "@/lib/actividades";
import AdminActividades from "./AdminActividades";
import ResponsableActividadesClient from "./ResponsableActividadesClient";

export default async function RegistroActividadesPage() {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nick, rol, categoria")
    .eq("id", user.id)
    .single();

  // ADMIN: ve todos los partes y la tabla de horas por técnico y mes.
  if (perfil?.rol === "admin") {
    const { data } = await supabase
      .from("actividades")
      .select("*")
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false });
    return <AdminActividades actividades={(data || []) as Actividad[]} />;
  }

  // RESPONSABLE: formulario para enviar partes + los partes de su grupo.
  if (perfil?.rol === "responsable") {
    if (!perfil.categoria) {
      return (
        <div className="card text-center">
          <h2 className="font-bold mb-2">Tu usuario no tiene grupo asignado</h2>
          <p className="text-muted text-sm">
            Para enviar partes de actividad necesitas tener un grupo (categoría). Pídele al administrador que te
            lo asigne y vuelve a entrar.
          </p>
        </div>
      );
    }

    const { data: actividades } = await supabase
      .from("actividades")
      .select("*")
      .eq("grupo", perfil.categoria)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false });

    return (
      <ResponsableActividadesClient
        nick={perfil.nick}
        grupo={perfil.categoria}
        actividadesIniciales={(actividades || []) as Actividad[]}
      />
    );
  }

  redirect("/test");
}
