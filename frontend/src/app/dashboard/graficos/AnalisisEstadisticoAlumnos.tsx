"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { reportesApi } from "@/lib/api";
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
  Loader2,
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

interface TallerComparativaItem {
  taller_id: string;
  nombre_taller: string;
  mediana: number;
  promedio: number;
  sesiones: number;
  total: number;
}

interface SesionEvolucionItem {
  fecha_iso: string;
  fecha_label: string;
  mes_num: number;
  asistencias: number;
  sesiones_dia: number;
  outlier_tipo: "alto" | "bajo" | null;
  is_outlier: boolean;
}

interface MensualHabitualItem {
  mes_num: number;
  mes: string;
  total_mes: number;
  sesiones_mes: number;
  promedio_por_sesion: number;
  outlier_tipo: "alto" | "bajo" | null;
  is_outlier: boolean;
}

interface IQRBounds {
  has_bounds: boolean;
  q1: number;
  q3: number;
  iqr: number;
  lower: number;
  upper: number;
}

interface EstadisticaAlumnosResponse {
  resumen: {
    mediana_sesion: number;
    promedio_sesion: number;
    total_acumulado: number;
    num_sesiones: number;
    atipicos_count: number;
  };
  iqr_sesiones: IQRBounds;
  iqr_mensual: IQRBounds;
  mediana_mensual: number;
  comparativa_talleres: TallerComparativaItem[];
  evolucion_sesiones: SesionEvolucionItem[];
  mensual_habitual: MensualHabitualItem[];
}

interface Props {
  anio: string;
  modo: string;
  mes: string;
  fechaInicio: string;
  fechaFin: string;
  periodoTitulo: string;
  talleresPorGrafico: number;
  excludedTallerIds: string[];
  ocultarSinActividad: boolean;
  isMacaya: boolean;
  refreshKey: number;
}

export default function AnalisisEstadisticoAlumnos({
  anio,
  modo,
  mes,
  fechaInicio,
  fechaFin,
  periodoTitulo,
  talleresPorGrafico,
  excludedTallerIds,
  ocultarSinActividad,
  isMacaya,
  refreshKey,
}: Props) {
  const [selectedTallerId, setSelectedTallerId] = useState<string>("todos");
  const [data, setData] = useState<EstadisticaAlumnosResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const compChartRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const chartSesionesRef = useRef<HTMLDivElement>(null);
  const chartMensualRef = useRef<HTMLDivElement>(null);

  const primaryBarColor = isMacaya ? "#16a34a" : "#2563eb";
  const secondaryBarColor = isMacaya ? "#86efac" : "#93c5fd";
  const refLineColor = isMacaya ? "#14532d" : "#1e3a8a";
  const outlierHighColor = "#e11d48";
  const outlierLowColor = "#f59e0b";

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      try {
        const res = await reportesApi.getEstadisticaHabitualAlumnos({
          anio: parseInt(anio, 10),
          modo,
          ...(modo === "mensual" ? { mes: parseInt(mes, 10) } : {}),
          ...(modo === "rango" && fechaInicio ? { fecha_inicio: fechaInicio } : {}),
          ...(modo === "rango" && fechaFin ? { fecha_fin: fechaFin } : {}),
          ...(selectedTallerId !== "todos" ? { taller_id: selectedTallerId } : {}),
        });
        setData(res);
      } catch (error) {
        console.error("Error fetching estadistica habitual alumnos:", error);
        toast.error("Error al cargar análisis estadístico de alumnos");
      } finally {
        setLoading(false);
      }
    };

    if (modo !== "rango" || (fechaInicio && fechaFin) || refreshKey > 0) {
      fetchStats();
    }
  }, [anio, modo, mes, selectedTallerId, refreshKey]);

  const comparativaFiltrada = useMemo(() => {
    let lista = (data?.comparativa_talleres || []).filter(
      (t) => !excludedTallerIds.includes(t.taller_id)
    );
    if (ocultarSinActividad) {
      lista = lista.filter((t) => t.sesiones > 0);
    }
    return lista;
  }, [data, excludedTallerIds, ocultarSinActividad]);

  const gruposComparativa = useMemo(() => {
    const grupos: TallerComparativaItem[][] = [];
    for (let i = 0; i < comparativaFiltrada.length; i += talleresPorGrafico) {
      grupos.push(comparativaFiltrada.slice(i, i + talleresPorGrafico));
    }
    return grupos;
  }, [comparativaFiltrada, talleresPorGrafico]);

  const talleresOptions = data?.comparativa_talleres || [];
  const selectedTallerObj = talleresOptions.find((t) => t.taller_id === selectedTallerId);
  const scopeLabel = selectedTallerObj ? selectedTallerObj.nombre_taller : "Todos los talleres";

  const handleDownloadJpg = async (el: HTMLDivElement | null, filename: string) => {
    if (!el) return;
    try {
      const dataUrl = await toJpeg(el, {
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

  return (
    <div className="space-y-6 pt-4 border-t border-slate-200">
      {/* Encabezado + Selector de Taller */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Activity className="h-5 w-5 text-calipso-600" />
            Análisis Estadístico de Asistencia Habitual (Mediana / IQR)
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Asistencia habitual por sesión real evitando distorsiones por eventos extraordinarios.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-600">Taller analizado:</span>
          <Select value={selectedTallerId} onValueChange={setSelectedTallerId}>
            <SelectTrigger className="w-60 h-8 text-xs font-semibold bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los talleres</SelectItem>
              {talleresOptions.map((t) => (
                <SelectItem key={t.taller_id} value={t.taller_id}>
                  {t.nombre_taller}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 bg-white rounded-xl shadow-sm">
          <Loader2 className="h-7 w-7 animate-spin text-calipso-600" />
        </div>
      ) : data ? (
        <>
          {/* 4 Tarjetas Estadísticas */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-0 shadow-sm bg-white border-l-4 border-l-emerald-600">
              <CardContent className="p-4">
                <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  <Activity className="h-3.5 w-3.5" /> Mediana por Sesión (Habitual)
                </p>
                <p className="text-2xl font-black text-gray-900 mt-1">
                  {data.resumen.mediana_sesion}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5 truncate">{scopeLabel}</p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
                  <TrendingUp className="h-3.5 w-3.5 text-calipso-600" /> Promedio por Sesión
                </p>
                <p className="text-2xl font-black text-calipso-700 mt-1">
                  {data.resumen.promedio_sesion}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">Asistentes / sesión realizada</p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
                  <Sigma className="h-3.5 w-3.5 text-slate-600" /> Total Acumulado
                </p>
                <p className="text-2xl font-black text-gray-800 mt-1">
                  {data.resumen.total_acumulado}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">{periodoTitulo}</p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
                  <CalendarCheck className="h-3.5 w-3.5 text-calipso-600" /> Sesiones Realizadas
                </p>
                <p className="text-2xl font-black text-gray-800 mt-1">
                  {data.resumen.num_sesiones}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {data.resumen.atipicos_count > 0
                    ? `${data.resumen.atipicos_count} sesión(es) atípica(s) IQR`
                    : "Sin valores atípicos IQR"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Gráfico: Asistencia Habitual por Taller (Mediana vs Promedio) con chunks dinámicos */}
          {gruposComparativa.length > 0 && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {gruposComparativa.map((grupo, idx) => {
                const startRank = idx * talleresPorGrafico + 1;
                const endRank = startRank + grupo.length - 1;
                const chartHeight = Math.max(280, grupo.length * 46 + 55);

                return (
                  <div
                    key={`hab-alu-${idx}`}
                    ref={(el) => {
                      compChartRefs.current[idx] = el;
                    }}
                  >
                    <Card className="border-0 shadow-md bg-white overflow-hidden">
                      <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                            <BarChart2 className="h-4 w-4 text-calipso-600" />
                            {gruposComparativa.length > 1
                              ? `Asistencia Habitual (${startRank} al ${endRank}) — Mediana vs Promedio`
                              : `Asistencia Habitual por Taller (Mediana vs Promedio)`}
                          </CardTitle>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            {periodoTitulo} · Ordenado de mayor a menor según Mediana
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleDownloadJpg(
                              compChartRefs.current[idx],
                              `alumnos_habitual_grupo_${idx + 1}_${anio}`
                            )
                          }
                          className="h-7 text-xs font-bold gap-1"
                        >
                          <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                          JPG
                        </Button>
                      </CardHeader>
                      <CardContent className="p-3 sm:p-4">
                        <div style={{ height: chartHeight }} className="w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={grupo}
                              layout="vertical"
                              margin={{ top: 10, right: 44, left: 8, bottom: 5 }}
                            >
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="#e2e8f0"
                                horizontal={false}
                              />
                              <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                              <YAxis
                                type="category"
                                dataKey="nombre_taller"
                                width={150}
                                tick={{ fontSize: 11, fill: "#334155", fontWeight: 500 }}
                                tickFormatter={(val: string) =>
                                  val.length > 22 ? `${val.slice(0, 21)}…` : val
                                }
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
                                barSize={13}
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
                                barSize={13}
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
                );
              })}
            </div>
          )}

          {/* Gráficos: Evolución por Sesión (fechas reales) + Asistencia Mensual Habitual */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Evolución por Sesión */}
            <div ref={chartSesionesRef}>
              <Card className="border-0 shadow-md bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                      <Activity className="h-4 w-4 text-calipso-600" />
                      Evolución de Asistencia por Sesión
                    </CardTitle>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {scopeLabel} · Mediana: {data.resumen.mediana_sesion}
                      {data.iqr_sesiones.has_bounds &&
                        ` · Lím. sup. IQR: ${data.iqr_sesiones.upper}`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadJpg(
                        chartSesionesRef.current,
                        `alumnos_evolucion_sesiones_${anio}`
                      )
                    }
                    className="h-7 text-xs font-bold gap-1"
                  >
                    <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                    JPG
                  </Button>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {data.evolucion_sesiones.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                      No hay sesiones con registros en el período seleccionado.
                    </div>
                  ) : (
                    <>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={data.evolucion_sesiones}
                            margin={{ top: 18, right: 16, left: 0, bottom: 10 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e2e8f0"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="fecha_label"
                              tick={{ fontSize: 10, fill: "#475569" }}
                              interval="preserveStartEnd"
                            />
                            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                            <Tooltip
                              formatter={(value: any, _name: any, props: any) => {
                                const tag =
                                  props.payload.outlier_tipo === "alto"
                                    ? " (Atípico alto IQR)"
                                    : props.payload.outlier_tipo === "bajo"
                                    ? " (Atípico bajo IQR)"
                                    : "";
                                return [
                                  `${value} asistentes${tag}`,
                                  `Fecha ${props.payload.fecha_iso}`,
                                ];
                              }}
                              contentStyle={{ fontSize: 12, borderRadius: 8 }}
                            />
                            <ReferenceLine
                              y={data.resumen.mediana_sesion}
                              stroke={refLineColor}
                              strokeDasharray="4 4"
                              label={{
                                value: `Mediana ${data.resumen.mediana_sesion}`,
                                position: "insideTopRight",
                                fill: refLineColor,
                                fontSize: 11,
                                fontWeight: 700,
                              }}
                            />
                            <Bar dataKey="asistencias" radius={[4, 4, 0, 0]} maxBarSize={26}>
                              {data.evolucion_sesiones.map((entry) => (
                                <Cell
                                  key={entry.fecha_iso}
                                  fill={
                                    entry.outlier_tipo === "alto"
                                      ? outlierHighColor
                                      : entry.outlier_tipo === "bajo"
                                      ? outlierLowColor
                                      : primaryBarColor
                                  }
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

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
                        {data.iqr_sesiones.has_bounds && (
                          <span className="text-[10px] text-gray-400">
                            Q1: {data.iqr_sesiones.q1} · Q3: {data.iqr_sesiones.q3} · IQR:{" "}
                            {data.iqr_sesiones.iqr}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Asistencia Mensual Habitual */}
            <div ref={chartMensualRef}>
              <Card className="border-0 shadow-md bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-calipso-600" />
                      Asistencia Mensual Habitual (Promedio / Sesión)
                    </CardTitle>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Total mes ÷ sesiones del mes · Mediana mensual: {data.mediana_mensual}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadJpg(
                        chartMensualRef.current,
                        `alumnos_mensual_habitual_${anio}`
                      )
                    }
                    className="h-7 text-xs font-bold gap-1"
                  >
                    <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                    JPG
                  </Button>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {data.mensual_habitual.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                      No hay meses con actividad en el período seleccionado.
                    </div>
                  ) : (
                    <>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={data.mensual_habitual}
                            margin={{ top: 18, right: 16, left: 0, bottom: 10 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e2e8f0"
                              vertical={false}
                            />
                            <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#475569" }} />
                            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                            <Tooltip
                              formatter={(value: any, _name: any, props: any) => [
                                `${value} prom./sesión (${props.payload.total_mes} ÷ ${props.payload.sesiones_mes} ses.)${
                                  props.payload.is_outlier ? " · Mes atípico IQR" : ""
                                }`,
                                "Promedio Mensual",
                              ]}
                              contentStyle={{ fontSize: 12, borderRadius: 8 }}
                            />
                            <ReferenceLine
                              y={data.mediana_mensual}
                              stroke={refLineColor}
                              strokeDasharray="4 4"
                              label={{
                                value: `Mediana ${data.mediana_mensual}`,
                                position: "insideTopRight",
                                fill: refLineColor,
                                fontSize: 11,
                                fontWeight: 700,
                              }}
                            />
                            <Bar dataKey="promedio_por_sesion" radius={[6, 6, 0, 0]} maxBarSize={42}>
                              {data.mensual_habitual.map((entry) => (
                                <Cell
                                  key={entry.mes_num}
                                  fill={
                                    entry.outlier_tipo === "alto"
                                      ? outlierHighColor
                                      : entry.outlier_tipo === "bajo"
                                      ? outlierLowColor
                                      : primaryBarColor
                                  }
                                />
                              ))}
                              <LabelList
                                dataKey="promedio_por_sesion"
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
                          {data.mensual_habitual.some((m) => m.is_outlier)
                            ? `Meses atípicos: ${data.mensual_habitual
                                .filter((m) => m.is_outlier)
                                .map((m) => m.mes)
                                .join(", ")}`
                            : "Sin meses extraordinarios (IQR)"}
                        </span>
                        {data.iqr_mensual.has_bounds && (
                          <span className="text-[10px] text-gray-400">
                            Lím. sup. IQR: {data.iqr_mensual.upper}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
