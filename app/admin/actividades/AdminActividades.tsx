import {
  agregarHorasPorTecnico,
  etiquetaMes,
  formatoFecha,
  formatoHoras,
  ordenarActividades,
  type Actividad
} from "@/lib/actividades";
import ExportarHorasButton from "./ExportarHorasButton";

export default function AdminActividades({ actividades }: { actividades: Actividad[] }) {
  const resumen = agregarHorasPorTecnico(actividades);
  const lista = ordenarActividades(actividades);

  return (
    <div className="space-y-6">
      {/* ---------- HORAS POR TÉCNICO Y MES ---------- */}
      <div className="card overflow-x-auto">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-1">
          <h2 className="font-bold">Horas por técnico y mes</h2>
          {resumen.filas.length > 0 && (
            <ExportarHorasButton
              meses={resumen.meses}
              filas={resumen.filas}
              totalesMes={resumen.totalesMes}
              totalGeneral={resumen.totalGeneral}
            />
          )}
        </div>
        <p className="text-muted text-sm mb-4">
          Cada técnico suma las horas completas de cada parte en el que aparece.
        </p>

        {resumen.filas.length === 0 ? (
          <p className="text-muted text-sm">Todavía no hay partes enviados.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Técnico</th>
                {resumen.meses.map((m) => (
                  <th key={m} className="text-right whitespace-nowrap">
                    {etiquetaMes(m)}
                  </th>
                ))}
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {resumen.filas.map((f) => (
                <tr key={f.tecnico}>
                  <td className="whitespace-nowrap">{f.tecnico}</td>
                  {resumen.meses.map((m) => (
                    <td key={m} className="text-right">
                      {f.porMes[m] ? formatoHoras(f.porMes[m]) : <span className="text-muted">–</span>}
                    </td>
                  ))}
                  <td className="text-right font-bold">{formatoHoras(f.total)}</td>
                </tr>
              ))}
              <tr>
                <td className="font-bold">Total</td>
                {resumen.meses.map((m) => (
                  <td key={m} className="text-right font-bold">
                    {formatoHoras(resumen.totalesMes[m])}
                  </td>
                ))}
                <td className="text-right font-bold text-accent">{formatoHoras(resumen.totalGeneral)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* ---------- LISTA DE PARTES ---------- */}
      <div className="card overflow-x-auto">
        <h2 className="font-bold mb-4">Partes enviados ({actividades.length})</h2>

        {actividades.length === 0 ? (
          <p className="text-muted text-sm">Todavía no hay partes enviados.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Grupo</th>
                <th>Responsable</th>
                <th>Técnico(s)</th>
                <th className="text-right">Horas</th>
                <th>Asistentes</th>
                <th>Lugar</th>
                <th>Comentario</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((a) => (
                <tr key={a.id} className="align-top">
                  <td className="whitespace-nowrap">{formatoFecha(a.fecha)}</td>
                  <td>{a.grupo}</td>
                  <td>{a.responsable}</td>
                  <td>{a.tecnicos.join(", ")}</td>
                  <td className="text-right">{formatoHoras(a.horas)}</td>
                  <td>{a.asistentes}</td>
                  <td>{a.lugar}</td>
                  <td className="text-muted whitespace-pre-line">{a.comentario || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
