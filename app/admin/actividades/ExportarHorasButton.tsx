"use client";

import { etiquetaMes } from "@/lib/actividades";

type Props = {
  meses: string[];
  filas: { tecnico: string; porMes: Record<string, number>; total: number }[];
  totalesMes: Record<string, number>;
  totalGeneral: number;
};

export default function ExportarHorasButton({ meses, filas, totalesMes, totalGeneral }: Props) {
  async function exportar() {
    const XLSX = await import("xlsx");
    const cabecera = ["Técnico", ...meses.map(etiquetaMes), "Total"];
    const cuerpo = filas.map((f) => [f.tecnico, ...meses.map((m) => f.porMes[m] ?? 0), f.total]);
    const total = ["Total", ...meses.map((m) => totalesMes[m] ?? 0), totalGeneral];
    const ws = XLSX.utils.aoa_to_sheet([cabecera, ...cuerpo, total]);
    ws["!cols"] = [{ wch: 30 }, ...meses.map(() => ({ wch: 11 })), { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Horas por técnico");
    const hoy = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `horas_tecnicos_${hoy}.xlsx`);
  }

  return (
    <button type="button" onClick={exportar} className="btn-secondary">
      Exportar a Excel
    </button>
  );
}
