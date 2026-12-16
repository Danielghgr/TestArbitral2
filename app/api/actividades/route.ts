import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validarDatosActividad } from "@/lib/actividades";
import { obtenerResponsable } from "@/lib/actividades-server";

// Crea un parte. El RESPONSABLE y el GRUPO NO vienen del formulario: se sacan
// del usuario que lo envía, así nadie puede enviar un parte en nombre de otro
// responsable ni en otro grupo.
export async function POST(request: Request) {
  const quien = await obtenerResponsable();
  if (!quien.ok) return NextResponse.json({ error: quien.error }, { status: quien.status });
  const { responsable } = quien;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Datos no válidos." }, { status: 400 });
  }

  const validado = validarDatosActividad(body);
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });
  const { datos } = validado;

  // Se escribe con el cliente de administrador: la tabla no tiene políticas de
  // escritura para el navegador, solo se modifica a través de esta ruta.
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("actividades")
    .insert({
      responsable_id: responsable.id,
      responsable: responsable.nick,
      grupo: responsable.categoria,
      tecnicos: datos.tecnicos, // texto libre, ya normalizado en mayúsculas
      horas: datos.horas,
      fecha: datos.fecha,
      asistentes: datos.asistentes,
      lugar: datos.lugar,
      comentario: datos.comentario
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, actividad: data });
}
