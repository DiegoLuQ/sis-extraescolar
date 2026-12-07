"use client";

import { useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Activity,
  AlertTriangle,
  BarChart2,
  CalendarCheck,
  ImageDown,
  Sigma,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { toJpeg } from "html-to-image";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
  LabelList,
  Legend,
} from "recharts";

interface SemanaData {
  semana_1: number;
  semana_2: number;
  semana_3: number;
  semana_4: number;
  semana_5: number;
  total: number;
}

interface FilaTallerFuncionario {
  id: string;
  nombre: string;
  orden: number;
  semanas_por_mes: Record<string, SemanaData>;
  totales_por_mes: Record<string, number>;
  total_anual: number;
}

interface MesItem {
  num: number;
  nombre: string;
}

interface Props {
  anio: string;
  filas: FilaTallerFuncionario[];
  mesesFiltrados: MesItem[];
  periodoTitulo: string;
  graficoModo: string;
  fechaInicio: string;
  fechaFin: string;
  isMacaya: boolean;
}

interface SessionPoint {
  key: string;
  fechaISO: string;
  fechaLabel: string;
  mesNum: number;
  mesNombre: string;
  semanaNum: number;
  asistencias: number;
  isOutlier?: boolean;
  outlierTipo?: "alto" | "bajo" | null;
}

function getThursdaysOfMonth(year: number, month1Based: number): string[] {
  const thursdays: string[] = [];
  const daysInMonth = new Date(year, month1Based, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month1Based - 1, d);
    if (dt.getDay() === 4) {
      const mm = String(month1Based).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      thursdays.push(`${year}-${mm}-${dd}`);
    }
  }
  return thursdays;
}

function getSessionDateISO(year: number, month1Based: number, weekIndex1Based: number): string {
  const thursdays = getThursdaysOfMonth(year, month1Based);
  if (weekIndex1Based <= thursdays.length) {
    return thursdays[weekIndex1Based - 1];
  }
  // Si el mes tuvo 4 jueves y se registró semana 5, usar el último día del mes
  const lastDay = new Date(year, month1Based, 0).getDate();
  const mm = String(month1Based).padStart(2, "0");
  const dd = String(lastDay).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function formatShortDate(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function calcMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return round1((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return round1(sorted[mid]);
}

function calcMean(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return round1(sum / values.length);
}

function calcPercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function calcIQRBounds(values: number[]) {
  if (values.length < 4) {
    return { hasBounds: false, q1: 0, q3: 0, iqr: 0, lower: 0, upper: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = round1(calcPercentile(sorted, 0.25));
  const q3 = round1(calcPercentile(sorted, 0.75));
  const iqr = round1(q3 - q1);
  const lower = round1(q1 - 1.5 * iqr);
  const upper = round1(q3 + 1.5 * iqr);
  return { hasBounds: true, q1, q3, iqr, lower, upper };
}

export default function AnalisisEstadisticoFuncionarios({
  anio,
  filas,
  mesesFiltrados,
  periodoTitulo,
  graficoModo,
  fechaInicio,
  fechaFin,
  isMacaya,
}: Props) {
  const [selectedTallerId, setSelectedTallerId] = useState<string>("todos");

  const chartCompRef = useRef<HTMLDivElement>(null);
  const chartSesionesRef = useRef<HTMLDivElement>(null);
  const chartMensualHabitualRef = useRef<HTMLDivElement>(null);

  const primaryBarColor = isMacaya ? "#16a34a" : "#2563eb";
  const secondaryBarColor = isMacaya ? "#86efac" : "#93c5fd";
  const refLineColor = isMacaya ? "#14532d" : "#1e3a8a";
  const outlierHighColor = "#e11d48";
  const outlierLowColor = "#f59e0b";

  const yearNum = parseInt(anio, 10) || new Date().getFullYear();

  // Asegurar que selectedTallerId sea válido si cambia la lista
  const activeTallerId = useMemo(() => {
    if (selectedTallerId === "todos") return "todos";
    return filas.some((f) => f.id === selectedTallerId) ? selectedTallerId : "todos";
  }, [filas, selectedTallerId]);

  const selectedTallerObj = useMemo(
    () => filas.find((f) => f.id === activeTallerId) || null,
    [filas, activeTallerId]
  );

  // Construir sesiones cronológicas según el filtro de taller y fechas
  const {
    sesionesRaw,
    medianaSesion,
    promedioSesion,
    totalAcumulado,
    numSesiones,
    iqrSesiones,
    atipicosSesionesCount,
    mensualHabitualData,
    medianaMensualHabitual,
    iqrMensual,
    comparativaTalleresData,
  } = useMemo(() => {
    const targetFilas =
      activeTallerId === "todos" ? filas : filas.filter((f) => f.id === activeTallerId);

    const sessions: SessionPoint[] = [];

    for (const m of mesesFiltrados) {
      const mKey = m.num.toString();
      for (let w = 1; w <= 5; w++) {
        const wKey = `semana_${w}` as keyof SemanaData;
        let sumWeek = 0;
        for (const f of targetFilas) {
          const sem = f.semanas_por_mes[mKey];
          if (sem && typeof sem[wKey] === "number" && sem[wKey] > 0) {
            sumWeek += sem[wKey];
          }
        }
        // Regla de integridad: no inventar ceros ni contar semanas sin actividad como sesión realizada
        if (sumWeek > 0) {
          const fechaISO = getSessionDateISO(yearNum, m.num, w);
          if (graficoModo === "rango") {
            if (fechaInicio && fechaISO < fechaInicio) continue;
            if (fechaFin && fechaISO > fechaFin) continue;
          }
          sessions.push({
            key: `${m.num}-${w}`,
            fechaISO,
            fechaLabel: formatShortDate(fechaISO),
            mesNum: m.num,
            mesNombre: m.nombre,
            semanaNum: w,
            asistencias: sumWeek,
          });
        }
      }
    }

    const sessionValues = sessions.map((s) => s.asistencias);
    const medSes = calcMedian(sessionValues);
    const promSes = calcMean(sessionValues);
    const totAcum = sessionValues.reduce((a, b) => a + b, 0);
    const nSes = sessions.length;
    const boundsSes = calcIQRBounds(sessionValues);

    let atipicosCount = 0;
    const sessionsMarked = sessions.map((s) => {
      let outlierTipo: "alto" | "bajo" | null = null;
      if (boundsSes.hasBounds) {
        if (s.asistencias > boundsSes.upper) outlierTipo = "alto";
        else if (s.asistencias < boundsSes.lower) outlierTipo = "bajo";
      }
      if (outlierTipo) atipicosCount += 1;
      return {
        ...s,
        isOutlier: outlierTipo !== null,
        outlierTipo,
      };
    });

    // Asistencia Mensual Habitual = Total del mes / Sesiones realizadas en el mes
    const mensualMap = new Map<number, { mesNombre: string; total: number; count: number }>();
    for (const s of sessionsMarked) {
      const cur = mensualMap.get(s.mesNum) || { mesNombre: s.mesNombre, total: 0, count: 0 };
      cur.total += s.asistencias;
      cur.count += 1;
      mensualMap.set(s.mesNum, cur);
    }

    const mensualBase = mesesFiltrados
      .filter((m) => mensualMap.has(m.num))
      .map((m) => {
        const entry = mensualMap.get(m.num)!;
        const promMes = entry.count > 0 ? round1(entry.total / entry.count) : 0;
        return {
          mesNum: m.num,
          mes: m.nombre,
          totalMes: entry.total,
          sesionesMes: entry.count,
          promedioPorSesion: promMes,
        };
      });

    const mensualValues = mensualBase.map((x) => x.promedioPorSesion);
    const medMensual = calcMedian(mensualValues);
    const boundsMensual = calcIQRBounds(mensualValues);

    const mensualMarked = mensualBase.map((m) => {
      let outlierTipo: "alto" | "bajo" | null = null;
      if (boundsMensual.hasBounds) {
        if (m.promedioPorSesion > boundsMensual.upper) outlierTipo = "alto";
        else if (m.promedioPorSesion < boundsMensual.lower) outlierTipo = "bajo";
      }
      return {
        ...m,
        isOutlier: outlierTipo !== null,
        outlierTipo,
      };
    });

    // Comparativa Habitual por Taller (Mediana vs Promedio por sesión, ordenado por Mediana desc)
    const compData = filas
      .map((f) => {
        const vals: number[] = [];
        for (const m of mesesFiltrados) {
          const mKey = m.num.toString();
          const sem = f.semanas_por_mes[mKey];
          if (!sem) continue;
          for (let w = 1; w <= 5; w++) {
            const wKey = `semana_${w}` as keyof SemanaData;
            const v = sem[wKey];
            if (typeof v === "number" && v > 0) {
              if (graficoModo === "rango") {
                const fISO = getSessionDateISO(yearNum, m.num, w);
                if (fechaInicio && fISO < fechaInicio) continue;
                if (fechaFin && fISO > fechaFin) continue;
              }
              vals.push(v);
            }
          }
        }
        return {
          id: f.id,
          nombre: f.nombre,
          mediana: calcMedian(vals),
          promedio: calcMean(vals),
          sesiones: vals.length,
          total: vals.reduce((a, b) => a + b, 0),
        };
      })
      .sort(
        (a, b) =>
          b.mediana - a.mediana ||
          b.promedio - a.promedio ||
          b.total - a.total ||
          a.nombre.localeCompare(b.nombre)
      );

    return {
      sesionesRaw: sessionsMarked,
      medianaSesion: medSes,
      promedioSesion: promSes,
      totalAcumulado: totAcum,
      numSesiones: nSes,
      iqrSesiones: boundsSes,
      atipicosSesionesCount: atipicosCount,
      mensualHabitualData: mensualMarked,
      medianaMensualHabitual: medMensual,
      iqrMensual: boundsMensual,
      comparativaTalleresData: compData,
    };
  }, [filas, activeTallerId, mesesFiltrados, yearNum, graficoModo, fechaInicio, fechaFin]);

  const handleDownloadJpg = async (ref: React.RefObject<HTMLDivElement>, filename: string) => {
    if (!ref.current) return;
    try {
      const dataUrl = await toJpeg(ref.current, {
        quality: 0.95,
        backgroundColor: "#ffffff",
        pixelRatio: 2,
      });
      const link = document.createElement("a");
      link.download = `${filename}.jpg`;
      link.href = dataUrl;
      link.click();
      toast.success("Gráfico descargado en JPG");
    } catch (error) {
      console.error("Error exporting JPG:", error);
      toast.error("No se pudo exportar el gráfico");
    }
  };

  if (!filas || filas.length === 0) return null;

  const scopeLabel = selectedTallerObj ? selectedTallerObj.nombre : "Todos los talleres";

  return (
    <div className="space-y-6 pt-4 border-t border-slate-200">
      {/* Encabezado del Módulo Estadístico + Selector de Taller */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Activity className="h-5 w-5 text-calipso-600" />
            Análisis Estadístico de Asistencia Habitual (Mediana / IQR)
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Evalúa la asistencia habitual por sesión (jueves) evitando distorsiones por eventos extraordinarios.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-600">Taller analizado:</span>
          <Select value={activeTallerId} onValueChange={setSelectedTallerId}>
            <SelectTrigger className="w-56 h-8 text-xs font-semibold bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los talleres</SelectItem>
              {filas.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 4 Tarjetas Estadísticas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm bg-white border-l-4 border-l-emerald-600">
          <CardContent className="p-4">
            <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
              <Activity className="h-3.5 w-3.5" /> Mediana por Sesión (Habitual)
            </p>
            <p className="text-2xl font-black text-gray-900 mt-1">{medianaSesion}</p>
            <p className="text-[11px] text-gray-400 mt-0.5 truncate">{scopeLabel}</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5 text-calipso-600" /> Promedio por Sesión
            </p>
            <p className="text-2xl font-black text-calipso-700 mt-1">{promedioSesion}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Asistentes / jueves realizado</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
              <Sigma className="h-3.5 w-3.5 text-slate-600" /> Total Acumulado
            </p>
            <p className="text-2xl font-black text-gray-800 mt-1">{totalAcumulado}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">{periodoTitulo}</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
              <CalendarCheck className="h-3.5 w-3.5 text-calipso-600" /> Sesiones Realizadas
            </p>
            <p className="text-2xl font-black text-gray-800 mt-1">{numSesiones}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {atipicosSesionesCount > 0
                ? `${atipicosSesionesCount} sesión(es) atípica(s) IQR`
                : "Sin valores atípicos IQR"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Gráfico 3: Asistencia Habitual por Taller (Mediana vs Promedio) */}
      <div ref={chartCompRef}>
        <Card className="border-0 shadow-md bg-white overflow-hidden">
          <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-calipso-600" />
                Asistencia Habitual por Taller (Mediana vs Promedio por Sesión)
              </CardTitle>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {periodoTitulo} · Ordenado de mayor a menor según su Mediana
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                handleDownloadJpg(chartCompRef, `funcionarios_habitual_talleres_${anio}`)
              }
              className="h-7 text-xs font-bold gap-1"
            >
              <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
              JPG
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            <div
              style={{ height: Math.max(280, comparativaTalleresData.length * 52 + 50) }}
              className="w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparativaTalleresData}
                  layout="vertical"
                  margin={{ top: 10, right: 44, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis
                    type="category"
                    dataKey="nombre"
                    width={150}
                    tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                  />
                  <Tooltip
                    formatter={(value: any, name: any) => [
                      `${value} asistentes/sesión`,
                      name === "mediana" ? "Mediana (Habitual)" : "Promedio",
                    ]}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="mediana"
                    name="Mediana (Habitual)"
                    fill={primaryBarColor}
                    radius={[0, 4, 4, 0]}
                    barSize={14}
                  >
                    <LabelList
                      dataKey="mediana"
                      position="right"
                      style={{ fontSize: 10, fontWeight: 700, fill: "#1e293b" }}
                    />
                  </Bar>
                  <Bar
                    dataKey="promedio"
                    name="Promedio"
                    fill={secondaryBarColor}
                    radius={[0, 4, 4, 0]}
                    barSize={14}
                  >
                    <LabelList
                      dataKey="promedio"
                      position="right"
                      style={{ fontSize: 10, fontWeight: 600, fill: "#64748b" }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Gráficos 4 y 5: Evolución por Sesión (Jueves) + Asistencia Mensual Habitual */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Gráfico 4: Evolución de Asistencia por Sesión */}
        <div ref={chartSesionesRef}>
          <Card className="border-0 shadow-md bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-calipso-600" />
                  Evolución de Asistencia por Sesión (Jueves)
                </CardTitle>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {scopeLabel} · Mediana: {medianaSesion}
                  {iqrSesiones.hasBounds && ` · Lím. sup. IQR: ${iqrSesiones.upper}`}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  handleDownloadJpg(chartSesionesRef, `funcionarios_evolucion_sesiones_${anio}`)
                }
                className="h-7 text-xs font-bold gap-1"
              >
                <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                JPG
              </Button>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {sesionesRaw.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                  No hay sesiones con registros en el período seleccionado.
                </div>
              ) : (
                <>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sesionesRaw}
                        margin={{ top: 18, right: 16, left: 0, bottom: 10 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="fechaLabel"
                          tick={{ fontSize: 10, fill: "#475569" }}
                          interval="preserveStartEnd"
                        />
                        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                        <Tooltip
                          formatter={(value: any, _name: any, props: any) => {
                            const tag =
                              props.payload.outlierTipo === "alto"
                                ? " (Atípico alto IQR)"
                                : props.payload.outlierTipo === "bajo"
                                ? " (Atípico bajo IQR)"
                                : "";
                            return [
                              `${value} asistentes${tag}`,
                              `${props.payload.mesNombre} S${props.payload.semanaNum} (${props.payload.fechaISO})`,
                            ];
                          }}
                          contentStyle={{ fontSize: 12, borderRadius: 8 }}
                        />
                        <ReferenceLine
                          y={medianaSesion}
                          stroke={refLineColor}
                          strokeDasharray="4 4"
                          label={{
                            value: `Mediana ${medianaSesion}`,
                            position: "insideTopRight",
                            fill: refLineColor,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        />
                        <Bar dataKey="asistencias" radius={[4, 4, 0, 0]} maxBarSize={28}>
                          {sesionesRaw.map((entry) => (
                            <Cell
                              key={entry.key}
                              fill={
                                entry.outlierTipo === "alto"
                                  ? outlierHighColor
                                  : entry.outlierTipo === "bajo"
                                  ? outlierLowColor
                                  : primaryBarColor
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Leyenda IQR */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm"
                          style={{ backgroundColor: primaryBarColor }}
                        />
                        Habitual
                      </span>
                      <span className="flex items-center gap-1">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm"
                          style={{ backgroundColor: outlierHighColor }}
                        />
                        Atípico alto (IQR)
                      </span>
                      <span className="flex items-center gap-1">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm"
                          style={{ backgroundColor: outlierLowColor }}
                        />
                        Atípico bajo (IQR)
                      </span>
                    </div>
                    {iqrSesiones.hasBounds && (
                      <span className="text-[10px] text-gray-400">
                        Q1: {iqrSesiones.q1} · Q3: {iqrSesiones.q3} · IQR: {iqrSesiones.iqr}
                      </span>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Gráfico 5: Asistencia Mensual Habitual (Promedio por sesión de cada mes) */}
        <div ref={chartMensualHabitualRef}>
          <Card className="border-0 shadow-md bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-calipso-600" />
                  Asistencia Mensual Habitual (Promedio / Sesión)
                </CardTitle>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Total mes ÷ sesiones del mes · Mediana mensual: {medianaMensualHabitual}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  handleDownloadJpg(
                    chartMensualHabitualRef,
                    `funcionarios_mensual_habitual_${anio}`
                  )
                }
                className="h-7 text-xs font-bold gap-1"
              >
                <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                JPG
              </Button>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {mensualHabitualData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                  No hay meses con actividad en el período seleccionado.
                </div>
              ) : (
                <>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={mensualHabitualData}
                        margin={{ top: 18, right: 16, left: 0, bottom: 10 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#475569" }} />
                        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                        <Tooltip
                          formatter={(value: any, _name: any, props: any) => [
                            `${value} prom./sesión (${props.payload.totalMes} ÷ ${props.payload.sesionesMes} ses.)${
                              props.payload.isOutlier ? " · Mes atípico IQR" : ""
                            }`,
                            "Promedio Mensual",
                          ]}
                          contentStyle={{ fontSize: 12, borderRadius: 8 }}
                        />
                        <ReferenceLine
                          y={medianaMensualHabitual}
                          stroke={refLineColor}
                          strokeDasharray="4 4"
                          label={{
                            value: `Mediana ${medianaMensualHabitual}`,
                            position: "insideTopRight",
                            fill: refLineColor,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        />
                        <Bar dataKey="promedioPorSesion" radius={[6, 6, 0, 0]} maxBarSize={42}>
                          {mensualHabitualData.map((entry) => (
                            <Cell
                              key={entry.mesNum}
                              fill={
                                entry.outlierTipo === "alto"
                                  ? outlierHighColor
                                  : entry.outlierTipo === "bajo"
                                  ? outlierLowColor
                                  : primaryBarColor
                              }
                            />
                          ))}
                          <LabelList
                            dataKey="promedioPorSesion"
                            position="top"
                            style={{ fontSize: 11, fontWeight: 700, fill: "#1e293b" }}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 pt-2 border-t border-slate-100">
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                      {mensualHabitualData.some((m) => m.isOutlier)
                        ? `Meses atípicos: ${mensualHabitualData
                            .filter((m) => m.isOutlier)
                            .map((m) => m.mes)
                            .join(", ")}`
                        : "Sin meses extraordinarios (IQR)"}
                    </span>
                    {iqrMensual.hasBounds && (
                      <span className="text-[10px] text-gray-400">
                        Lím. sup. IQR: {iqrMensual.upper}
                      </span>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
