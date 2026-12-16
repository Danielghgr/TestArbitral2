"use client";

import { useRef, useState } from "react";
import {
  OPCIONES_HORAS,
  formatoHoras,
  formatoFecha,
  formatoFechaHora,
  ordenarActividades,
  mayusculasSinTildes,
  normalizarNombreTecnico,
  MAX_LARGO_NOMBRE_TECNICO,
  type Actividad
} from "@/lib/actividades";

type Props = {
  nick: string;
  grupo: string;
  actividadesIniciales: Actividad[];
};

const ETIQUETA = "block text-xs font-semibold tracking-wide text-muted mb-1";

export default function ResponsableActividadesClient({
  nick,
  grupo,
  actividadesIniciales
}: Props) {
  const [actividades, setActividades] = useState<Actividad[]>(() => ordenarActividades(actividadesIniciales));
  const [editandoId, setEditandoId] = useState<string | null>(null);

  // Campos del formulario
  const [tecnicos, setTecnicos] = useState<string[]>([]);
  const [nickInput, setNickInput] = useState("");
  const [horas, setHoras] = useState("");
  const [fecha, setFecha] = useState("");
  const [asistentes, setAsistentes] = useState("");
  const [lugar, setLugar] = useState("");
  const [comentario, setComentario] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [borrandoId, setBorrandoId] = useState<string | null>(null);
  const [avisoLista, setAvisoLista] = useState<{ ok: boolean; texto: string } | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  function limpiarFormulario() {
    setEditandoId(null);
    setTecnicos([]);
    setNickInput("");
    setHoras("");
    setFecha("");
    setAsistentes("");
    setLugar("");
    setComentario("");
  }

  // "Añadir": el técnico es texto libre (no tiene que existir en la aplicación) y
  // se guarda siempre en mayúsculas y sin espacios de más.
  function anadirTecnico() {
    const nombre = normalizarNombreTecnico(nickInput);
    if (!nombre) return;
    setError(null);

    if (nombre.length > MAX_LARGO_NOMBRE_TECNICO) {
      setError(`El nombre es demasiado largo (máximo ${MAX_LARGO_NOMBRE_TECNICO} caracteres).`);
      return;
    }
    if (tecnicos.includes(nombre)) {
      setError(`«${nombre}» ya está añadido.`);
      return;
    }
    setTecnicos((prev) => [...prev, nombre]);
    setNickInput("");
  }

  function quitarTecnico(t: string) {
    setTecnicos((prev) => prev.filter((x) => x !== t));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMensaje(null);

    if (nickInput.trim()) {
      setError(`Has escrito «${nickInput.trim()}» pero no has pulsado «Añadir». Púlsalo o borra el texto.`);
      return;
    }
    if (tecnicos.length === 0) return setError("Añade al menos un técnico.");
    if (!horas) return setError("Elige el número de horas.");
    if (!fecha) return setError("Indica la fecha.");
    if (!asistentes.trim()) return setError("Indica el número de asistentes.");
    if (!lugar.trim()) return setError("Indica el lugar.");

    setEnviando(true);
    try {
      const res = await fetch(editandoId ? `/api/actividades/${editandoId}` : "/api/actividades", {
        method: editandoId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tecnicos, horas: Number(horas), fecha, asistentes, lugar, comentario })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar el parte.");

      const guardada: Actividad = data.actividad;
      setActividades((prev) =>
        ordenarActividades(editandoId ? prev.map((a) => (a.id === guardada.id ? guardada : a)) : [guardada, ...prev])
      );
      setMensaje(editandoId ? "Parte modificado correctamente." : "Parte enviado correctamente.");
      limpiarFormulario();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  }

  function editar(a: Actividad) {
    setEditandoId(a.id);
    setTecnicos(a.tecnicos);
    setNickInput("");
    setHoras(String(a.horas));
    setFecha(a.fecha);
    setAsistentes(a.asistentes);
    setLugar(a.lugar);
    setComentario(a.comentario ?? "");
    setError(null);
    setMensaje(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function borrar(a: Actividad) {
    const resumen = `${formatoFecha(a.fecha)} · ${a.tecnicos.join(", ")} · ${formatoHoras(a.horas)} h`;
    if (!window.confirm(`¿Borrar este parte?\n\n${resumen}\n\nEsta acción no se puede deshacer.`)) return;

    setAvisoLista(null);
    setBorrandoId(a.id);
    try {
      const res = await fetch(`/api/actividades/${a.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo borrar el parte.");
      setActividades((prev) => prev.filter((x) => x.id !== a.id));
      if (editandoId === a.id) limpiarFormulario(); // si lo estaba editando, se cancela la edición
      setAvisoLista({ ok: true, texto: "Parte borrado correctamente." });
    } catch (e: any) {
      setAvisoLista({ ok: false, texto: e.message });
    } finally {
      setBorrandoId(null);
    }
  }

  function cancelarEdicion() {
    limpiarFormulario();
    setError(null);
  }

  return (
    <div className="space-y-6">
      {/* ---------- FORMULARIO ---------- */}
      <div className="card" ref={formRef}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 className="font-bold">
            {editandoId ? "Modificar parte de actividad" : "Nuevo parte de actividad"}
          </h2>
          {editandoId && (
            <button type="button" className="btn-secondary !w-auto px-3 py-1 text-xs" onClick={cancelarEdicion}>
              Cancelar edición
            </button>
          )}
        </div>

        <form onSubmit={enviar} noValidate autoComplete="off" className="space-y-4">
          {/* RESPONSABLE y GRUPO: vienen dados, no se rellenan */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className={ETIQUETA}>RESPONSABLE</span>
              <div className="input !bg-panel2 text-muted">{nick}</div>
            </div>
            <div>
              <span className={ETIQUETA}>GRUPO</span>
              <div className="input !bg-panel2 text-muted">{grupo}</div>
            </div>
          </div>

          {/* TÉCNICO(S) */}
          <div>
            <label className={ETIQUETA} htmlFor="nick-tecnico">
              TÉCNICO(S)
            </label>
            <div className="flex gap-2">
              <input
                id="nick-tecnico"
                type="text"
                className="input"
                placeholder="Escribe el nombre (ej. ASPA) y pulsa «Añadir»"
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={MAX_LARGO_NOMBRE_TECNICO}
                value={nickInput}
                onChange={(e) => setNickInput(mayusculasSinTildes(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault(); // Enter añade el técnico, no envía el parte
                    anadirTecnico();
                  }
                }}
              />
              <button
                type="button"
                className="btn-secondary !w-auto px-4 whitespace-nowrap"
                onClick={anadirTecnico}
                disabled={!nickInput.trim()}
              >
                Añadir
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2 min-h-[2rem]">
              {tecnicos.length === 0 && (
                <span className="text-xs text-muted self-center">Aún no has añadido ningún técnico (mínimo uno).</span>
              )}
              {tecnicos.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-panel2 pl-3 pr-1.5 py-1 text-sm"
                >
                  {t}
                  <button
                    type="button"
                    aria-label={`Quitar a ${t}`}
                    className="w-5 h-5 rounded-full text-muted hover:text-white hover:bg-border leading-none"
                    onClick={() => quitarTecnico(t)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {/* Nº DE HORAS */}
            <div>
              <label className={ETIQUETA} htmlFor="horas">
                Nº DE HORAS
              </label>
              <select id="horas" className="input" value={horas} onChange={(e) => setHoras(e.target.value)}>
                <option value="">Elige...</option>
                {OPCIONES_HORAS.map((h) => (
                  <option key={h} value={String(h)}>
                    {formatoHoras(h)}
                  </option>
                ))}
              </select>
            </div>

            {/* FECHA */}
            <div>
              <label className={ETIQUETA} htmlFor="fecha">
                FECHA
              </label>
              <input
                id="fecha"
                type="date"
                className="input"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>

            {/* NÚMERO DE ASISTENTES */}
            <div>
              <label className={ETIQUETA} htmlFor="asistentes">
                NÚMERO DE ASISTENTES
              </label>
              <input
                id="asistentes"
                type="text"
                className="input"
                maxLength={100}
                value={asistentes}
                onChange={(e) => setAsistentes(e.target.value)}
              />
            </div>

            {/* LUGAR */}
            <div>
              <label className={ETIQUETA} htmlFor="lugar">
                LUGAR
              </label>
              <input
                id="lugar"
                type="text"
                className="input"
                maxLength={200}
                value={lugar}
                onChange={(e) => setLugar(e.target.value)}
              />
            </div>
          </div>

          {/* COMENTARIO / OBSERVACIONES */}
          <div>
            <label className={ETIQUETA} htmlFor="comentario">
              COMENTARIO / OBSERVACIONES <span className="font-normal normal-case">(opcional)</span>
            </label>
            <textarea
              id="comentario"
              className="input"
              rows={3}
              maxLength={2000}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
            />
          </div>

          {error && <p className="text-bad text-sm">{error}</p>}
          {mensaje && <p className="text-good text-sm">{mensaje}</p>}

          <button type="submit" className="btn-primary" disabled={enviando}>
            {enviando ? "Guardando..." : editandoId ? "Guardar cambios" : "Enviar parte"}
          </button>
        </form>
      </div>

      {/* ---------- PARTES DEL GRUPO ---------- */}
      <div>
        <h2 className="font-bold mb-1">Partes enviados del grupo «{grupo}» ({actividades.length})</h2>
        <p className="text-muted text-sm mb-4">
          Aquí aparecen los partes de todos los responsables de tu grupo. Puedes modificar cualquiera de ellos.
        </p>

        {avisoLista && (
          <p className={`text-sm mb-3 ${avisoLista.ok ? "text-good" : "text-bad"}`}>{avisoLista.texto}</p>
        )}

        {actividades.length === 0 && (
          <div className="card text-center text-muted">Todavía no se ha enviado ningún parte en este grupo.</div>
        )}

        <div className="space-y-3">
          {actividades.map((a) => (
            <div
              key={a.id}
              className={`card !p-4 ${editandoId === a.id ? "border-accent" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {formatoFecha(a.fecha)} · {formatoHoras(a.horas)} h
                  </p>
                  <p className="text-xs text-muted">Responsable: {a.responsable}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    className="btn-secondary !w-auto px-3 py-1 text-xs"
                    onClick={() => editar(a)}
                    disabled={editandoId === a.id || borrandoId === a.id}
                  >
                    {editandoId === a.id ? "Editando..." : "Modificar"}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !w-auto px-3 py-1 text-xs !text-bad"
                    onClick={() => borrar(a)}
                    disabled={borrandoId === a.id}
                  >
                    {borrandoId === a.id ? "Borrando..." : "Borrar"}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 mt-3">
                {a.tecnicos.map((t) => (
                  <span key={t} className="rounded-full border border-border bg-panel2 px-2.5 py-0.5 text-xs">
                    {t}
                  </span>
                ))}
              </div>

              <p className="text-sm mt-3">
                <span className="text-muted">Lugar:</span> {a.lugar}
                <span className="text-muted"> · Asistentes:</span> {a.asistentes}
              </p>
              {a.comentario && <p className="text-sm mt-1 text-muted whitespace-pre-line">{a.comentario}</p>}

              <p className="text-xs text-muted mt-3">
                Enviado el {formatoFechaHora(a.created_at)}
                {a.modificado_por && a.modificado_en
                  ? ` · Modificado por ${a.modificado_por} el ${formatoFechaHora(a.modificado_en)}`
                  : ""}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
