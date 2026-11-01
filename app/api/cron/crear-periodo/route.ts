import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Este endpoint lo llama únicamente el workflow programado de GitHub Actions
// (no lo usa nadie desde la interfaz), por eso se protege con un secreto en
// vez de con una sesión de usuario.
//
// Asegura que existen los periodos del mes ACTUAL y del mes SIGUIENTE (del día
// 1 al día 15). Como el test oficial se abre por fechas (la app comprueba si
// hoy está entre el inicio y el fin), crear el periodo del mes siguiente con
// unos días de antelación no lo abre antes de tiempo: simplemente deja todo
// preparado para el día 1. Es idempotente: si ya hay algún periodo que
// empiece en ese mes (automático o creado a mano, con otras fechas), no crea
// otro, así que se puede ejecutar varias veces sin duplicar nada.

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function primeroDeMes(anio: number, mes0: number): string {
  // Date.UTC normaliza solo los desbordes (mes 12 -> enero del año siguiente)
  const d = new Date(Date.UTC(anio, mes0, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function datosPeriodo(anio: number, mes0: number) {
  const d = new Date(Date.UTC(anio, mes0, 1));
  const a = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const mm = String(m + 1).padStart(2, "0");
  return {
    nombre: `${MESES[m]} ${a}`,
    inicio: `${a}-${mm}-01`,
    fin: `${a}-${mm}-15`,
    primeroSiguiente: primeroDeMes(a, m + 1)
  };
}

export async function POST(request: Request) {
  const secret = request.headers.get("x-cron-secret");
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const hoy = new Date();
  const anio = hoy.getUTCFullYear();
  const mes0 = hoy.getUTCMonth();

  const adminClient = createAdminClient();
  const resultados: { periodo: string; creado: boolean }[] = [];

  // Mes actual (por si algún mes no llegó a crearse con antelación) y mes siguiente.
  for (const objetivo of [datosPeriodo(anio, mes0), datosPeriodo(anio, mes0 + 1)]) {
    // ¿Hay ya algún periodo que empiece en ese mes?
    const { data: existente, error: errorConsulta } = await adminClient
      .from("periodos")
      .select("id")
      .gte("fecha_inicio", objetivo.inicio)
      .lt("fecha_inicio", objetivo.primeroSiguiente)
      .limit(1);

    if (errorConsulta) {
      return NextResponse.json({ error: errorConsulta.message, resultados }, { status: 500 });
    }

    if (existente && existente.length > 0) {
      resultados.push({ periodo: objetivo.nombre, creado: false });
      continue;
    }

    const { error } = await adminClient.from("periodos").insert({
      nombre: objetivo.nombre,
      fecha_inicio: objetivo.inicio,
      fecha_fin: objetivo.fin,
      activo: true
    });

    if (error) {
      return NextResponse.json({ error: error.message, resultados }, { status: 500 });
    }
    resultados.push({ periodo: objetivo.nombre, creado: true });
  }

  return NextResponse.json({ ok: true, resultados });
}
