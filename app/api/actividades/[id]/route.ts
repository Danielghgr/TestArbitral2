import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validarDatosActividad } from "@/lib/actividades";
import { obtenerResponsable } from "@/lib/actividades-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Modifica un parte. Puede hacerlo cualquier responsable del MISMO grupo que
// el parte (no solo quien lo creó). El responsable original y el grupo no se
// pueden cambiar; solo queda anotado quién lo modificó y cuándo.
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const quien = await obtenerResponsable();
  if (!quien.ok) return NextResponse.json({ error: quien.error }, { status: quien.status });
  const { responsable } = quien;

  if (!UUID.test(params.id)) {
    return NextResponse.json({ error: "Parte no encontrado." }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data: existente } = await admin
    .from("actividades")
    .select("id, grupo")
    .eq("id", params.id)
    .maybeSingle();

  if (!existente) return NextResponse.json({ error: "Parte no encontrado." }, { status: 404 });
  if (existente.grupo !== responsable.categoria) {
    return NextResponse.json({ error: "Ese parte es de otro grupo." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Datos no válidos." }, { status: 400 });
  }

  const validado = validarDatosActividad(body);
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });
  const { datos } = validado;

  const { data, error } = await admin
    .from("actividades")
    .update({
      tecnicos: datos.tecnicos, // texto libre, ya normalizado en mayúsculas
      horas: datos.horas,
      fecha: datos.fecha,
      asistentes: datos.asistentes,
      lugar: datos.lugar,
      comentario: datos.comentario,
      modificado_por: responsable.nick,
      modificado_en: new Date().toISOString()
    })
    .eq("id", params.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, actividad: data });
}

// Borra un parte. Igual que para modificarlo, puede hacerlo cualquier
// responsable del MISMO grupo que el parte. El borrado es definitivo.
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const quien = await obtenerResponsable();
  if (!quien.ok) return NextResponse.json({ error: quien.error }, { status: quien.status });
  const { responsable } = quien;

  if (!UUID.test(params.id)) {
    return NextResponse.json({ error: "Parte no encontrado." }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data: existente } = await admin
    .from("actividades")
    .select("id, grupo")
    .eq("id", params.id)
    .maybeSingle();

  if (!existente) return NextResponse.json({ error: "Parte no encontrado." }, { status: 404 });
  if (existente.grupo !== responsable.categoria) {
    return NextResponse.json({ error: "Ese parte es de otro grupo." }, { status: 403 });
  }

  const { error } = await admin.from("actividades").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
