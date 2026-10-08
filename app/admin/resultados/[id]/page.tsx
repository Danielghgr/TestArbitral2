import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

type RespuestaGuardada = {
  preguntaId: string;
  seleccionada: number; // 1, 2 o 3; 0 significa que se dejó en blanco
  correcta: boolean;
};

export default async function DetalleIntentoPage({ params }: { params: { id: string } }) {
  const supabase = createClient();

  const { data: intento } = await supabase
    .from("intentos")
    .select("id, puntuacion, total_preguntas, fecha, usuario_id, periodo_id, respuestas")
    .eq("id", params.id)
    .maybeSingle();

  if (!intento) notFound();

  const [{ data: perfil }, { data: periodo }] = await Promise.all([
    supabase.from("profiles").select("nick, categoria").eq("id", intento.usuario_id).single(),
    supabase.from("periodos").select("nombre").eq("id", intento.periodo_id).single()
  ]);

  const respuestas = (intento.respuestas as RespuestaGuardada[]) || [];
  const idsPreguntas = respuestas.map((r) => r.preguntaId);

  const { data: preguntas } = await supabase
    .from("preguntas")
    .select("id, enunciado, opcion1, opcion2, opcion3, correcta, explicacion")
    .in("id", idsPreguntas.length > 0 ? idsPreguntas : ["00000000-0000-0000-0000-000000000000"]);

  const preguntaPorId = new Map((preguntas || []).map((p) => [p.id, p]));
  const pct = Math.round((intento.puntuacion / intento.total_preguntas) * 100);

  return (
    <div>
      <a href="/admin/resultados" className="text-sm text-muted hover:text-white">
        ← Volver a resultados
      </a>

      <div className="card text-center my-4">
        <p className="text-muted text-sm mb-1">
          {perfil?.nick} {perfil?.categoria ? `· ${perfil.categoria}` : ""}
        </p>
        <p className="text-muted text-sm mb-3">
          Periodo: {periodo?.nombre} · {new Date(intento.fecha).toLocaleString("es-ES")}
        </p>
        <div className="text-5xl font-extrabold bg-gradient-to-br from-accent to-accent2 bg-clip-text text-transparent mb-1">
          {pct}%
        </div>
        <p className="text-muted">
          {intento.puntuacion} de {intento.total_preguntas} correctas
        </p>
      </div>

      <div className="space-y-3">
        {respuestas.map((ua, i) => {
          const p = preguntaPorId.get(ua.preguntaId);
          if (!p) {
            return (
              <div key={i} className="card !p-4 border-l-4 border-l-border">
                <p className="text-sm text-muted">
                  {i + 1}. Esta pregunta ya no existe en el banco actual (pudo editarse o borrarse
                  después de este intento).
                </p>
              </div>
            );
          }
          const enBlanco = ua.seleccionada === 0;
          const opciones = [p.opcion1, p.opcion2, p.opcion3];
          return (
            <div
              key={i}
              className={`card !p-4 border-l-4 ${ua.correcta ? "border-l-good" : "border-l-bad"}`}
            >
              <p className="text-sm mb-2">
                {i + 1}. {p.enunciado}
              </p>
              <p className="text-xs text-muted">
                Respuesta de {perfil?.nick}:{" "}
                {enBlanco ? (
                  <span className="text-bad">en blanco</span>
                ) : (
                  <span className={ua.correcta ? "text-good" : "text-bad"}>
                    {opciones[ua.seleccionada - 1]}
                  </span>
                )}
              </p>
              {!ua.correcta && (
                <p className="text-xs text-good mt-1">Correcta: {opciones[p.correcta - 1]}</p>
              )}
              {p.explicacion && <p className="text-xs text-muted mt-2 italic">{p.explicacion}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
