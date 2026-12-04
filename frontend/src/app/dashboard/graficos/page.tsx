"use client";

import { useEffect, useMemo, useState } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Loader2,
  BarChart2,
  Calendar,
  Filter,
  TrendingUp,
  CheckCircle2,
  Layers,
  Users,
} from "lucide-react";
import { toast } from "sonner";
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
} from "recharts";

const MESES = [
  { value: "1", label: "Enero" },
  { value: "2", label: "Febrero" },
  { value: "3", label: "Marzo" },
  { value: "4", label: "Abril" },
  { value: "5", label: "Mayo" },
  { value: "6", label: "Junio" },
  { value: "7", label: "Julio" },
  { value: "8", label: "Agosto" },
  { value: "9", label: "Septiembre" },
  { value: "10", label: "Octubre" },
  { value: "11", label: "Noviembre" },
  { value: "12", label: "Diciembre" },
];

type ModoPeriodo = "mensual" | "semestre1" | "semestre2" | "anio" | "rango";

interface TallerGraficoItem {
  taller_id: string;
  nombre_taller: string;
  asistencias: number;
  registros: number;
  porcentaje: number;
  meta: number;
  cumple: boolean;
}

interface EvolucionMensualItem {
  mes_num: number;
  mes_label: string;
  asistencias: number;
  registros: number;
  porcentaje: number;
}

interface GraficosResponse {
  talleres: TallerGraficoItem[];
  evolucion_mensual: EvolucionMensualItem[];
  resumen: {
    total_talleres: number;
    talleres_con_actividad: number;
    talleres_cumplen: number;
    promedio_porcentaje: number;
    total_asistencias: number;
    total_registros: number;
    meta_colegio: number;
  };
}

function TallerTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item: TallerGraficoItem = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-xs space-y-1 max-w-xs">
      <p className="font-bold text-gray-900">{item.nombre_taller}</p>
      <p className="text-gray-700">
        Asistencia: <span className="font-black text-calipso-700">{item.porcentaje}%</span>{" "}
        <span className="text-gray-400">({item.asistencias} / {item.registros})</span>
      </p>
      <p className="text-gray-500">
        Meta del taller: <span className="font-semibold">{item.meta}%</span>{" "}
        <span className={item.cumple ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
          ({item.cumple ? "Cumple" : "Bajo meta"})
        </span>
      </p>
    </div>
  );
}

function EvolucionTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item: EvolucionMensualItem = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-xs space-y-1">
      <p className="font-bold text-gray-900">{item.mes_label}</p>
      <p className="text-gray-700">
        Asistencia: <span className="font-black text-calipso-700">{item.porcentaje}%</span>
      </p>
      <p className="text-gray-500">
        Registros: {item.asistencias} / {item.registros}
      </p>
    </div>
  );
}

export default function GraficosPage() {
  const currentYear = new Date().getFullYear();
  const [anio, setAnio] = useState<string>(currentYear.toString());
  const [modo, setModo] = useState<ModoPeriodo>("mensual");
  const [mes, setMes] = useState<string>((new Date().getMonth() + 1).toString());
  const [fechaInicio, setFechaInicio] = useState<string>("");
  const [fechaFin, setFechaFin] = useState<string>("");
  const [talleresPorGrafico, setTalleresPorGrafico] = useState<number>(15);
  const [ocultarSinActividad, setOcultarSinActividad] = useState<boolean>(true);

  const [data, setData] = useState<GraficosResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const yearsOptions = useMemo(() => {
    const arr = [];
    for (let y = currentYear + 1; y >= currentYear - 3; y--) {
      arr.push(y.toString());
    }
    return arr;
  }, [currentYear]);

  const fetchGraficos = async (
    modoParam: ModoPeriodo = modo,
    anioParam: string = anio,
    mesParam: string = mes,
    inicioParam: string = fechaInicio,
    finParam: string = fechaFin
  ) => {
    setLoading(true);
    try {
      const res = await reportesApi.getGraficosAsistencia({
        anio: parseInt(anioParam),
        modo: modoParam,
        ...(modoParam === "mensual" ? { mes: parseInt(mesParam) } : {}),
        ...(modoParam === "rango" && inicioParam ? { fecha_inicio: inicioParam } : {}),
        ...(modoParam === "rango" && finParam ? { fecha_fin: finParam } : {}),
      });
      setData(res);
    } catch (error) {
      console.error("Error fetching graficos:", error);
      toast.error("Error al cargar los gráficos de asistencia");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (modo !== "rango") {
      fetchGraficos(modo, anio, mes, fechaInicio, fechaFin);
    }
  }, [anio, modo, mes]);

  const talleresFiltrados = useMemo(() => {
    const lista = data?.talleres || [];
    if (ocultarSinActividad) {
      return lista.filter((t) => t.registros > 0);
    }
    return lista;
  }, [data, ocultarSinActividad]);

  // Separar en grupos dinámicos de N talleres (ej. 15, 20, etc.) ordenados de mayor a menor
  const gruposTalleres = useMemo(() => {
    const grupos: TallerGraficoItem[][] = [];
    for (let i = 0; i < talleresFiltrados.length; i += talleresPorGrafico) {
      grupos.push(talleresFiltrados.slice(i, i + talleresPorGrafico));
    }
    return grupos;
  }, [talleresFiltrados, talleresPorGrafico]);

  const periodoTitulo = useMemo(() => {
    if (modo === "mensual") {
      const mLabel = MESES.find((m) => m.value === mes)?.label || mes;
      return `${mLabel} ${anio}`;
    }
    if (modo === "semestre1") return `1º Semestre ${anio} (Enero - Junio)`;
    if (modo === "semestre2") return `2º Semestre ${anio} (Julio - Diciembre)`;
    if (modo === "anio") return `Año Completo ${anio}`;
    if (modo === "rango") {
      return `Rango: ${fechaInicio || "Inicio"} al ${fechaFin || "Fin"}`;
    }
    return anio;
  }, [modo, mes, anio, fechaInicio, fechaFin]);

  const getBarColor = (item: TallerGraficoItem) => {
    if (item.registros === 0) return "#cbd5e1";
    if (item.cumple) return "#10b981";
    if (item.porcentaje >= 70) return "#f59e0b";
    return "#ef4444";
  };

  const metaColegio = data?.resumen?.meta_colegio ?? 85;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BarChart2 className="h-6 w-6 text-calipso-600" />
            Gráficos de Asistencia
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Comparativa mensual y semestral de talleres ordenados de mayor a menor asistencia.
          </p>
        </div>
      </div>

      {/* Barra de Filtros */}
      <Card className="border-0 shadow-sm bg-white">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Selector de Período */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-gray-500 mr-1 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-calipso-600" /> Período:
              </span>
              {(
                [
                  { id: "mensual", label: "Mensual" },
                  { id: "semestre1", label: "1º Semestre (Ene - Jun)" },
                  { id: "semestre2", label: "2º Semestre (Jul - Dic)" },
                  { id: "anio", label: "Año Completo" },
                  { id: "rango", label: "Rango Fechas" },
                ] as { id: ModoPeriodo; label: string }[]
              ).map((op) => (
                <Button
                  key={op.id}
                  type="button"
                  size="sm"
                  variant={modo === op.id ? "default" : "outline"}
                  onClick={() => setModo(op.id)}
                  className={`h-8 text-xs font-bold rounded-lg ${
                    modo === op.id
                      ? "bg-calipso-600 hover:bg-calipso-700 text-white"
                      : "text-gray-700"
                  }`}
                >
                  {op.label}
                </Button>
              ))}
            </div>

            {/* Selectores de Año, Mes y Tamaño de Grupo */}
            <div className="flex flex-wrap items-center gap-2">
              {modo === "mensual" && (
                <Select value={mes} onValueChange={setMes}>
                  <SelectTrigger className="w-36 h-8 text-xs font-medium">
                    <SelectValue placeholder="Mes" />
                  </SelectTrigger>
                  <SelectContent>
                    {MESES.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Select value={anio} onValueChange={setAnio}>
                <SelectTrigger className="w-24 h-8 text-xs font-medium">
                  <SelectValue placeholder="Año" />
                </SelectTrigger>
                <SelectContent>
                  {yearsOptions.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 h-8">
                <Layers className="h-3.5 w-3.5 text-calipso-600" />
                <span className="text-xs text-gray-600 font-medium">Talleres/gráfico:</span>
                <select
                  value={talleresPorGrafico}
                  onChange={(e) => setTalleresPorGrafico(Number(e.target.value))}
                  aria-label="Cantidad de talleres por gráfico"
                  className="bg-transparent text-xs font-bold text-gray-800 focus:outline-none cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={20}>20</option>
                  <option value={25}>25</option>
                </select>
              </div>
            </div>
          </div>

          {/* Rango personalizado si está activo */}
          {modo === "rango" && (
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
              <span className="font-semibold text-gray-600">Desde:</span>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-calipso-500"
              />
              <span className="font-semibold text-gray-600 ml-2">Hasta:</span>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-calipso-500"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => fetchGraficos("rango", anio, mes, fechaInicio, fechaFin)}
                className="h-8 text-xs font-bold bg-calipso-600 hover:bg-calipso-700 text-white ml-2"
              >
                <Filter className="h-3.5 w-3.5 mr-1" />
                Aplicar Rango
              </Button>
            </div>
          )}

          {/* Opciones secundarias */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="ocultar-sin-actividad"
                checked={ocultarSinActividad}
                onCheckedChange={(v) => setOcultarSinActividad(!!v)}
              />
              <label
                htmlFor="ocultar-sin-actividad"
                className="text-xs font-medium text-gray-600 cursor-pointer"
              >
                Ocultar talleres sin registros en este período
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-gray-600">
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Cumple meta
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-500" />
                70% – Meta
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-sm bg-rose-500" />
                Bajo 70%
              </span>
              <span className="text-gray-400">| Meta colegio: {metaColegio}%</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center h-64 bg-white rounded-xl shadow-sm">
          <Loader2 className="h-8 w-8 animate-spin text-calipso-600" />
        </div>
      ) : (
        <>
          {/* Tarjetas Resumen */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-gray-500">Período Evaluado</p>
                <p className="text-sm font-bold text-gray-900 mt-1 truncate">{periodoTitulo}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {talleresFiltrados.length} talleres mostrados
                </p>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
                  <TrendingUp className="h-3.5 w-3.5 text-calipso-600" /> Promedio General
                </p>
                <p className="text-2xl font-black text-calipso-700 mt-1">
                  {data?.resumen?.promedio_porcentaje ?? 0}%
                </p>
                <p className="text-[11px] text-gray-400">Meta colegio: {metaColegio}%</p>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Cumplen Meta
                </p>
                <p className="text-2xl font-black text-emerald-600 mt-1">
                  {data?.resumen?.talleres_cumplen ?? 0}
                  <span className="text-sm font-normal text-gray-400">
                    {" "}
                    / {data?.resumen?.talleres_con_actividad ?? 0}
                  </span>
                </p>
                <p className="text-[11px] text-gray-400">Talleres con actividad</p>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-gray-500 flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-slate-600" /> Asistencias / Registros
                </p>
                <p className="text-2xl font-black text-gray-800 mt-1">
                  {data?.resumen?.total_asistencias ?? 0}
                </p>
                <p className="text-[11px] text-gray-400">
                  de {data?.resumen?.total_registros ?? 0} registros totales
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Gráfico de Evolución Mensual (cuando hay más de 1 mes, ej. Semestre o Año) */}
          {data?.evolucion_mensual && data.evolucion_mensual.length > 1 && (
            <Card className="border-0 shadow-md bg-white overflow-hidden">
              <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5">
                <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-calipso-600" />
                  Evolución Mensual del Período — {periodoTitulo}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.evolucion_mensual}
                      margin={{ top: 16, right: 20, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="mes_label" tick={{ fontSize: 12, fill: "#475569" }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} unit="%" />
                      <Tooltip content={<EvolucionTooltip />} />
                      <ReferenceLine
                        y={metaColegio}
                        stroke="#0f766e"
                        strokeDasharray="4 4"
                        label={{
                          value: `Meta ${metaColegio}%`,
                          position: "insideTopRight",
                          fill: "#0f766e",
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      />
                      <Bar dataKey="porcentaje" fill="#0891b2" radius={[6, 6, 0, 0]} maxBarSize={56}>
                        <LabelList
                          dataKey="porcentaje"
                          position="top"
                          formatter={(v: any) => `${v}%`}
                          style={{ fontSize: 11, fontWeight: 700, fill: "#334155" }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Gráficos por bloques dinámicos de talleres */}
          {gruposTalleres.length === 0 ? (
            <Card className="border-0 shadow-sm bg-white">
              <CardContent className="py-16 text-center text-gray-400">
                <BarChart2 className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium text-gray-600">
                  No hay datos de asistencia para mostrar en {periodoTitulo}.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {gruposTalleres.map((grupo, idx) => {
                const startRank = idx * talleresPorGrafico + 1;
                const endRank = startRank + grupo.length - 1;
                const chartHeight = Math.max(260, grupo.length * 36 + 50);

                return (
                  <Card key={idx} className="border-0 shadow-md bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-sm font-bold text-gray-800">
                          {gruposTalleres.length > 1
                            ? `Talleres ${startRank} al ${endRank} (Mayor a Menor)`
                            : `Ranking de Talleres (Mayor a Menor)`}
                        </CardTitle>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {periodoTitulo} · {grupo.length} talleres
                        </p>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-calipso-50 text-calipso-700 border border-calipso-200">
                        Grupo {idx + 1} / {gruposTalleres.length}
                      </span>
                    </CardHeader>
                    <CardContent className="p-3 sm:p-4">
                      <div style={{ height: chartHeight }} className="w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={grupo}
                            layout="vertical"
                            margin={{ top: 10, right: 42, left: 8, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                            <XAxis
                              type="number"
                              domain={[0, 100]}
                              tick={{ fontSize: 11, fill: "#64748b" }}
                              unit="%"
                            />
                            <YAxis
                              type="category"
                              dataKey="nombre_taller"
                              width={155}
                              tick={{ fontSize: 11, fill: "#334155", fontWeight: 500 }}
                              tickFormatter={(val: string) =>
                                val.length > 22 ? `${val.slice(0, 21)}…` : val
                              }
                            />
                            <Tooltip content={<TallerTooltip />} />
                            <ReferenceLine
                              x={metaColegio}
                              stroke="#0f766e"
                              strokeDasharray="4 4"
                            />
                            <Bar dataKey="porcentaje" radius={[0, 6, 6, 0]} barSize={20}>
                              {grupo.map((entry) => (
                                <Cell key={entry.taller_id} fill={getBarColor(entry)} />
                              ))}
                              <LabelList
                                dataKey="porcentaje"
                                position="right"
                                formatter={(v: any) => `${v}%`}
                                style={{ fontSize: 11, fontWeight: 700, fill: "#1e293b" }}
                              />
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
