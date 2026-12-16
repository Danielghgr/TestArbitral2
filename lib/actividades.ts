// Lógica compartida del "Registro de actividades". No usa nada de servidor ni
// de navegador, así que la pueden importar tanto las pantallas como las API.

export type Actividad = {
  id: string;
  responsable: string; // NICK del responsable que envió el parte
  grupo: string; // categoría del responsable al enviarlo
  tecnicos: string[]; // nombres en texto libre, siempre en mayúsculas
  horas: number;
  fecha: string; // YYYY-MM-DD
  asistentes: string;
  lugar: string;
  comentario: string | null;
  created_at: string;
  modificado_por: string | null;
  modificado_en: string | null;
};

export const MAX_LARGO_NOMBRE_TECNICO = 60;

// Los técnicos son texto libre, siempre en mayúsculas y sin espacios de más:
// Mayúsculas y sin tildes (se conserva la Ñ): "josé" -> "JOSE", "muñoz" -> "MUÑOZ"
export function mayusculasSinTildes(texto: string): string {
  return texto
    .toUpperCase()
    .replace(/Ñ/g, "\u0001")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0001/g, "Ñ");
}

// "  pedro   lópez " -> "PEDRO LOPEZ". Así "Aspa", "aspa" y "ASPA" cuentan como
// la misma persona en la tabla de horas.
export function normalizarNombreTecnico(texto: string): string {
  return mayusculasSinTildes(texto.replace(/\s+/g, " ").trim());
}

// Más reciente primero: por fecha del parte y, a igualdad, por momento de envío
export function ordenarActividades(lista: Actividad[]): Actividad[] {
  return [...lista].sort((a, b) => {
    if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
    return a.created_at < b.created_at ? 1 : -1;
  });
}

// 0,5 · 1 · 1,5 · … · 12 (de media en media hora)
export const OPCIONES_HORAS: number[] = Array.from({ length: 24 }, (_, i) => (i + 1) / 2);

// 1.5 -> "1,5" · 12 -> "12". (No depende de la configuración regional del
// servidor o del navegador, así que sale igual en los dos sitios.)
export function formatoHoras(n: number): string {
  return String(n).replace(".", ",");
}

// "2026-11-03" -> "03/11/2026" (sin pasar por Date, para evitar desfases de zona horaria)
export function formatoFecha(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

// Marca de tiempo -> "03/11/2026, 10:30" siempre en hora de Madrid
export function formatoFechaHora(iso: string): string {
  return new Date(iso).toLocaleString("es-ES", {
    timeZone: "Europe/Madrid",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

// "2026-11" -> "Nov 2026"
export function etiquetaMes(clave: string): string {
  const [a, m] = clave.split("-");
  return `${MESES_CORTOS[Number(m) - 1]} ${a}`;
}

// ---------------------------------------------------------------
// Validación de los datos que envía el formulario
// ---------------------------------------------------------------
export type DatosActividad = {
  tecnicos: string[];
  horas: number;
  fecha: string;
  asistentes: string;
  lugar: string;
  comentario: string | null;
};

export function validarDatosActividad(
  body: unknown
): { ok: true; datos: DatosActividad } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Datos no válidos." };
  const b = body as Record<string, unknown>;

  // Técnicos: texto libre (no tienen por qué ser árbitros de la aplicación).
  // Se guardan en mayúsculas, sin espacios de más y sin repetidos. Al menos uno.
  if (!Array.isArray(b.tecnicos)) return { ok: false, error: "Añade al menos un técnico." };
  const tecnicos: string[] = [];
  for (const t of b.tecnicos) {
    const nombre = normalizarNombreTecnico(String(t ?? ""));
    if (nombre.length > MAX_LARGO_NOMBRE_TECNICO) {
      return { ok: false, error: `Un nombre de técnico es demasiado largo (máximo ${MAX_LARGO_NOMBRE_TECNICO} caracteres).` };
    }
    if (nombre && !tecnicos.includes(nombre)) tecnicos.push(nombre);
  }
  if (tecnicos.length === 0) return { ok: false, error: "Añade al menos un técnico." };
  if (tecnicos.length > 50) return { ok: false, error: "Demasiados técnicos en un mismo parte (máximo 50)." };

  // Horas: de 0,5 a 12, de media en media hora
  const horas = Number(b.horas);
  if (!OPCIONES_HORAS.includes(horas)) {
    return { ok: false, error: "Elige un número de horas válido (de 0,5 a 12, de media en media hora)." };
  }

  // Fecha: AAAA-MM-DD y que exista de verdad (no 2026-02-31)
  const fecha = typeof b.fecha === "string" ? b.fecha : "";
  const d = new Date(`${fecha}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== fecha) {
    return { ok: false, error: "Indica una fecha válida." };
  }

  const asistentes = typeof b.asistentes === "string" ? b.asistentes.trim() : "";
  if (!asistentes) return { ok: false, error: "Indica el número de asistentes." };
  if (asistentes.length > 100) return { ok: false, error: "El campo de asistentes es demasiado largo (máximo 100 caracteres)." };

  const lugar = typeof b.lugar === "string" ? b.lugar.trim() : "";
  if (!lugar) return { ok: false, error: "Indica el lugar." };
  if (lugar.length > 200) return { ok: false, error: "El lugar es demasiado largo (máximo 200 caracteres)." };

  let comentario: string | null = null;
  if (typeof b.comentario === "string" && b.comentario.trim()) {
    comentario = b.comentario.trim();
    if (comentario.length > 2000) return { ok: false, error: "El comentario es demasiado largo (máximo 2000 caracteres)." };
  }

  return { ok: true, datos: { tecnicos, horas, fecha, asistentes, lugar, comentario } };
}

// ---------------------------------------------------------------
// Horas por técnico y mes (para la tabla del administrador)
// ---------------------------------------------------------------
export type ResumenHoras = {
  meses: string[]; // "2026-09", "2026-10"… continuos, del primero al último con datos
  filas: { tecnico: string; porMes: Record<string, number>; total: number }[];
  totalesMes: Record<string, number>;
  totalGeneral: number;
};

export function agregarHorasPorTecnico(actividades: Actividad[]): ResumenHoras {
  const porTecnico = new Map<string, Record<string, number>>();
  const clavesMes = new Set<string>();

  for (const a of actividades) {
    const mes = a.fecha.slice(0, 7);
    clavesMes.add(mes);
    // Cada técnico del parte suma las horas completas del parte. Se agrupa por el
    // nombre normalizado, así que partes antiguos con otra capitalización se juntan.
    for (const tecnico of new Set(a.tecnicos.map(normalizarNombreTecnico))) {
      const fila = porTecnico.get(tecnico) ?? {};
      fila[mes] = (fila[mes] ?? 0) + a.horas;
      porTecnico.set(tecnico, fila);
    }
  }

  // Meses continuos entre el primero y el último, para que no "desaparezcan" los vacíos
  const meses: string[] = [];
  if (clavesMes.size > 0) {
    const ordenados = Array.from(clavesMes).sort();
    let [anio, mes] = ordenados[0].split("-").map(Number);
    const [anioFin, mesFin] = ordenados[ordenados.length - 1].split("-").map(Number);
    while (anio < anioFin || (anio === anioFin && mes <= mesFin)) {
      meses.push(`${anio}-${String(mes).padStart(2, "0")}`);
      mes++;
      if (mes > 12) {
        mes = 1;
        anio++;
      }
    }
  }

  const filas = Array.from(porTecnico.entries())
    .map(([tecnico, porMes]) => ({
      tecnico,
      porMes,
      total: Object.values(porMes).reduce((x, y) => x + y, 0)
    }))
    .sort((x, y) => x.tecnico.localeCompare(y.tecnico, "es", { sensitivity: "base" }));

  const totalesMes: Record<string, number> = {};
  for (const m of meses) totalesMes[m] = filas.reduce((acc, f) => acc + (f.porMes[m] ?? 0), 0);
  const totalGeneral = filas.reduce((acc, f) => acc + f.total, 0);

  return { meses, filas, totalesMes, totalGeneral };
}
