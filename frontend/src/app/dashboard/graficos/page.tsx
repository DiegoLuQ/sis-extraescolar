"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { reportesApi } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  BarChart2,
  Calendar,
  Filter,
  TrendingUp,
  CheckCircle2,
  Layers,
  Users,
  ImageDown,
  ChevronDown,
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
} from "recharts";
import TalleresFuncionariosTab from "./TalleresFuncionariosTab";
import AnalisisEstadisticoAlumnos from "./AnalisisEstadisticoAlumnos";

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
type MetricaGrafico = "porcentaje" | "cantidad";

interface TallerGraficoItem {
  taller_id: string;
  nombre_taller: string;
  asistencias: number;
  registros: number;
  porcentaje: number;
  meta: number;
  cumple: boolean;
  semanas_activas?: number;
  meses_activos?: number;
  promedio_semanal?: number;
  promedio_mensual?: number;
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

function PromedioTooltip({
  active,
  payload,
  promedioModo,
}: {
  active?: boolean;
  payload?: any[];
  promedioModo: "semanal" | "mensual";
}) {
  if (!active || !payload || !payload.length) return null;
  const item: TallerGraficoItem = payload[0].payload;
  const valor = promedioModo === "semanal" ? item.promedio_semanal ?? 0 : item.promedio_mensual ?? 0;
  const unidad =
    promedioModo === "semanal"
      ? `${item.semanas_activas ?? 0} sem. con actividad`
      : `${item.meses_activos ?? 0} mes(es) con actividad`;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-xs space-y-1 max-w-xs">
      <p className="font-bold text-gray-900">{item.nombre_taller}</p>
      <p className="text-gray-700">
        Promedio {promedioModo}: <span className="font-black text-calipso-700">{valor}</span> alumnos
      </p>
      <p className="text-gray-500">
        Total asistencias: {item.asistencias} ({unidad})
      </p>
      <p className="text-gray-400">Cumplimiento: {item.porcentaje}%</p>
    </div>
  );
}

export default function GraficosPage() {
  const { user } = useAuthStore();
  const isMacaya = (user?.nombre_colegio || "").toLowerCase().includes("macaya");
  const schoolBarColor = isMacaya ? "#16a34a" : "#2563eb";
  const schoolRefColor = isMacaya ? "#14532d" : "#1e3a8a";

  const currentYear = new Date().getFullYear();
  const [activeTab, setActiveTab] = useState<string>("alumnos");
  const [anio, setAnio] = useState<string>(currentYear.toString());
  const [modo, setModo] = useState<ModoPeriodo>("mensual");
  const [mes, setMes] = useState<string>((new Date().getMonth() + 1).toString());
  const [fechaInicio, setFechaInicio] = useState<string>("");
  const [fechaFin, setFechaFin] = useState<string>("");
  const [talleresPorGrafico, setTalleresPorGrafico] = useState<number>(15);
  const [metrica, setMetrica] = useState<MetricaGrafico>("porcentaje");
  const [ocultarSinActividad, setOcultarSinActividad] = useState<boolean>(true);
  const [mostrarMeta, setMostrarMeta] = useState<boolean>(true);

  // Filtro multi-check de talleres (IDs desmarcados)
  const [excludedTallerIds, setExcludedTallerIds] = useState<string[]>([]);
  const [tallerMenuOpen, setTallerMenuOpen] = useState<boolean>(false);
  const tallerMenuRef = useRef<HTMLDivElement>(null);

  const [data, setData] = useState<GraficosResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [statsRefreshKey, setStatsRefreshKey] = useState<number>(0);

  // Refs para descarga JPG
  const evolucionChartRef = useRef<HTMLDivElement>(null);
  const groupChartRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const promedioChartRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [promedioModo, setPromedioModo] = useState<"semanal" | "mensual">("semanal");

  const yearsOptions = useMemo(() => {
    const arr = [];
    for (let y = currentYear + 1; y >= currentYear - 3; y--) {
      arr.push(y.toString());
    }
    return arr;
  }, [currentYear]);

  // Cerrar menú de talleres al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (tallerMenuRef.current && !tallerMenuRef.current.contains(e.target as Node)) {
        setTallerMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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

  const todosTalleres = data?.talleres || [];
  const talleresActivosCount = todosTalleres.filter((t) => !excludedTallerIds.includes(t.taller_id)).length;

  const toggleTallerCheck = (tallerId: string) => {
    setExcludedTallerIds((prev) =>
      prev.includes(tallerId) ? prev.filter((id) => id !== tallerId) : [...prev, tallerId]
    );
  };

  const talleresFiltrados = useMemo(() => {
    let lista = (data?.talleres || []).filter((t) => !excludedTallerIds.includes(t.taller_id));
    if (ocultarSinActividad) {
      lista = lista.filter((t) => t.registros > 0);
    }
    return [...lista].sort((a, b) => {
      if (metrica === "cantidad") {
        return b.asistencias - a.asistencias || b.porcentaje - a.porcentaje || a.nombre_taller.localeCompare(b.nombre_taller);
      }
      return b.porcentaje - a.porcentaje || b.asistencias - a.asistencias || a.nombre_taller.localeCompare(b.nombre_taller);
    });
  }, [data, excludedTallerIds, ocultarSinActividad, metrica]);

  // Separar en grupos dinámicos de N talleres ordenados de mayor a menor
  const gruposTalleres = useMemo(() => {
    const grupos: TallerGraficoItem[][] = [];
    for (let i = 0; i < talleresFiltrados.length; i += talleresPorGrafico) {
      grupos.push(talleresFiltrados.slice(i, i + talleresPorGrafico));
    }
    return grupos;
  }, [talleresFiltrados, talleresPorGrafico]);

  const gruposPromedio = useMemo(() => {
    const ordenados = [...talleresFiltrados].sort((a, b) => {
      const va = promedioModo === "semanal" ? a.promedio_semanal ?? 0 : a.promedio_mensual ?? 0;
      const vb = promedioModo === "semanal" ? b.promedio_semanal ?? 0 : b.promedio_mensual ?? 0;
      return vb - va || b.asistencias - a.asistencias || a.nombre_taller.localeCompare(b.nombre_taller);
    });
    const grupos: TallerGraficoItem[][] = [];
    for (let i = 0; i < ordenados.length; i += talleresPorGrafico) {
      grupos.push(ordenados.slice(i, i + talleresPorGrafico));
    }
    return grupos;
  }, [talleresFiltrados, talleresPorGrafico, promedioModo]);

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
    return schoolBarColor;
  };

  const handleDownloadJpg = async (element: HTMLDivElement | null, filename: string) => {
    if (!element) return;
    try {
      const dataUrl = await toJpeg(element, {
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

  const metaColegio = data?.resumen?.meta_colegio ?? 85;
  const dataKeyTaller = metrica === "cantidad" ? "asistencias" : "porcentaje";
  const dataKeyEvolucion = metrica === "cantidad" ? "asistencias" : "porcentaje";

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
            Visualización de asistencia de alumnos y talleres de funcionarios por año.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-500">Año:</span>
          <Select value={anio} onValueChange={setAnio}>
            <SelectTrigger className="w-24 h-8 text-xs font-semibold bg-white">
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
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-white border p-1 rounded-xl mb-6 w-full sm:w-auto inline-flex gap-1">
          <TabsTrigger
            value="alumnos"
            className="rounded-lg data-[state=active]:bg-calipso-500 data-[state=active]:text-white flex items-center gap-1.5 text-xs font-bold"
          >
            <BarChart2 className="h-3.5 w-3.5" />
            Asistencia Alumnos
          </TabsTrigger>
          <TabsTrigger
            value="funcionarios"
            className="rounded-lg data-[state=active]:bg-calipso-500 data-[state=active]:text-white flex items-center gap-1.5 text-xs font-bold"
          >
            <Users className="h-3.5 w-3.5" />
            Talleres Funcionarios
          </TabsTrigger>
        </TabsList>

        {/* PESTAÑA 1: ASISTENCIA ALUMNOS */}
        <TabsContent value="alumnos" className="space-y-6">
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

                {/* Selectores de Mes, Métrica, Talleres/gráfico y Check de Talleres */}
                <div className="flex flex-wrap items-center gap-2">
                  {modo === "mensual" && (
                    <Select value={mes} onValueChange={setMes}>
                      <SelectTrigger className="w-32 h-8 text-xs font-medium">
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

                  {/* Select Cantidades vs Porcentaje */}
                  <Select value={metrica} onValueChange={(v) => setMetrica(v as MetricaGrafico)}>
                    <SelectTrigger className="w-40 h-8 text-xs font-semibold bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="porcentaje">Mostrar: Porcentaje (%)</SelectItem>
                      <SelectItem value="cantidad">Mostrar: Cantidades</SelectItem>
                    </SelectContent>
                  </Select>

                  {/* Selector de Talleres con Check */}
                  <div className="relative" ref={tallerMenuRef}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setTallerMenuOpen((prev) => !prev)}
                      className="h-8 text-xs font-semibold gap-1.5 bg-white"
                    >
                      <Filter className="h-3.5 w-3.5 text-calipso-600" />
                      Talleres ({talleresActivosCount}/{todosTalleres.length})
                      <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
                    </Button>

                    {tallerMenuOpen && (
                      <div className="absolute right-0 mt-1.5 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-3 space-y-2">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <span className="text-xs font-bold text-gray-700">Filtrar Talleres</span>
                          <div className="flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setExcludedTallerIds([])}
                              className="text-calipso-600 font-semibold hover:underline"
                            >
                              Todos
                            </button>
                            <span className="text-gray-300">|</span>
                            <button
                              type="button"
                              onClick={() =>
                                setExcludedTallerIds(todosTalleres.map((t) => t.taller_id))
                              }
                              className="text-rose-600 font-semibold hover:underline"
                            >
                              Ninguno
                            </button>
                          </div>
                        </div>
                        <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                          {todosTalleres.length === 0 ? (
                            <p className="text-xs text-gray-400 py-2 text-center">Sin talleres</p>
                          ) : (
                            todosTalleres.map((t) => {
                              const checked = !excludedTallerIds.includes(t.taller_id);
                              return (
                                <label
                                  key={t.taller_id}
                                  className="flex items-center gap-2 text-xs text-gray-700 hover:bg-slate-50 px-1.5 py-1 rounded cursor-pointer"
                                >
                                  <Checkbox
                                    checked={checked}
                                    onCheckedChange={() => toggleTallerCheck(t.taller_id)}
                                  />
                                  <span className="truncate flex-1">{t.nombre_taller}</span>
                                  <span className="text-[10px] text-gray-400 font-semibold">
                                    {metrica === "cantidad" ? t.asistencias : `${t.porcentaje}%`}
                                  </span>
                                </label>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Talleres por gráfico */}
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
                    onClick={() => {
                      fetchGraficos("rango", anio, mes, fechaInicio, fechaFin);
                      setStatsRefreshKey((k) => k + 1);
                    }}
                    className="h-8 text-xs font-bold bg-calipso-600 hover:bg-calipso-700 text-white ml-2"
                  >
                    <Filter className="h-3.5 w-3.5 mr-1" />
                    Aplicar Rango
                  </Button>
                </div>
              )}

              {/* Opciones secundarias */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-4">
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

                  {metrica === "porcentaje" && (
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="mostrar-meta"
                        checked={mostrarMeta}
                        onCheckedChange={(v) => setMostrarMeta(!!v)}
                      />
                      <label
                        htmlFor="mostrar-meta"
                        className="text-xs font-medium text-gray-600 cursor-pointer"
                      >
                        Mostrar línea de meta ({metaColegio}%)
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: schoolBarColor }}
                    />
                    {isMacaya ? "Colegio Macaya" : "Colegio Diego Portales"}
                  </span>
                  {mostrarMeta && metrica === "porcentaje" && (
                    <span className="text-gray-400">| Meta colegio: {metaColegio}%</span>
                  )}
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

              {/* Gráfico de Evolución Mensual */}
              {data?.evolucion_mensual && data.evolucion_mensual.length > 1 && (
                <div ref={evolucionChartRef}>
                  <Card className="border-0 shadow-md bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between">
                      <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-calipso-600" />
                        Evolución Mensual del Período — {periodoTitulo}
                      </CardTitle>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleDownloadJpg(evolucionChartRef.current, `evolucion_mensual_${anio}`)
                        }
                        className="h-7 text-xs font-bold gap-1"
                      >
                        <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                        JPG
                      </Button>
                    </CardHeader>
                    <CardContent className="p-4">
                      <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={data.evolucion_mensual}
                            margin={{ top: 18, right: 20, left: 0, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis dataKey="mes_label" tick={{ fontSize: 12, fill: "#475569" }} />
                            <YAxis
                              domain={metrica === "porcentaje" ? [0, 100] : [0, "auto"]}
                              tick={{ fontSize: 11, fill: "#64748b" }}
                              unit={metrica === "porcentaje" ? "%" : ""}
                            />
                            <Tooltip content={<EvolucionTooltip />} />
                            {mostrarMeta && metrica === "porcentaje" && (
                              <ReferenceLine
                                y={metaColegio}
                                stroke={schoolRefColor}
                                strokeDasharray="4 4"
                                label={{
                                  value: `Meta ${metaColegio}%`,
                                  position: "insideTopRight",
                                  fill: schoolRefColor,
                                  fontSize: 11,
                                  fontWeight: 700,
                                }}
                              />
                            )}
                            <Bar
                              dataKey={dataKeyEvolucion}
                              fill={schoolBarColor}
                              radius={[6, 6, 0, 0]}
                              maxBarSize={56}
                            >
                              <LabelList
                                dataKey={dataKeyEvolucion}
                                position="top"
                                formatter={(v: any) => (metrica === "porcentaje" ? `${v}%` : `${v}`)}
                                style={{ fontSize: 11, fontWeight: 700, fill: "#334155" }}
                              />
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </div>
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
                      <div
                        key={idx}
                        ref={(el) => {
                          groupChartRefs.current[idx] = el;
                        }}
                      >
                        <Card className="border-0 shadow-md bg-white overflow-hidden">
                          <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                            <div>
                              <CardTitle className="text-sm font-bold text-gray-800">
                                {gruposTalleres.length > 1
                                  ? `Talleres ${startRank} al ${endRank} (Mayor a Menor)`
                                  : `Ranking de Talleres (Mayor a Menor)`}
                              </CardTitle>
                              <p className="text-[11px] text-gray-500 mt-0.5">
                                {periodoTitulo} · {grupo.length} talleres ·{" "}
                                {metrica === "cantidad" ? "Cantidades" : "Porcentaje (%)"}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-calipso-50 text-calipso-700 border border-calipso-200">
                                Grupo {idx + 1} / {gruposTalleres.length}
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleDownloadJpg(
                                    groupChartRefs.current[idx],
                                    `graficos_talleres_grupo_${idx + 1}_${anio}`
                                  )
                                }
                                className="h-7 text-xs font-bold gap-1"
                              >
                                <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                                JPG
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="p-3 sm:p-4">
                            <div style={{ height: chartHeight }} className="w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                  data={grupo}
                                  layout="vertical"
                                  margin={{ top: 10, right: 48, left: 8, bottom: 5 }}
                                >
                                  <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke="#e2e8f0"
                                    horizontal={false}
                                  />
                                  <XAxis
                                    type="number"
                                    domain={metrica === "porcentaje" ? [0, 100] : [0, "auto"]}
                                    tick={{ fontSize: 11, fill: "#64748b" }}
                                    unit={metrica === "porcentaje" ? "%" : ""}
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
                                  {mostrarMeta && metrica === "porcentaje" && (
                                    <ReferenceLine
                                      x={metaColegio}
                                      stroke={schoolRefColor}
                                      strokeDasharray="4 4"
                                    />
                                  )}
                                  <Bar dataKey={dataKeyTaller} radius={[0, 6, 6, 0]} barSize={20}>
                                    {grupo.map((entry) => (
                                      <Cell key={entry.taller_id} fill={getBarColor(entry)} />
                                    ))}
                                    <LabelList
                                      dataKey={dataKeyTaller}
                                      position="right"
                                      formatter={(v: any) =>
                                        metrica === "porcentaje" ? `${v}%` : `${v}`
                                      }
                                      style={{ fontSize: 11, fontWeight: 700, fill: "#1e293b" }}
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

              {/* Sección: Asistencia Promedio por Taller (Semanal / Mensual) */}
              {gruposPromedio.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-calipso-600" />
                        Asistencia Promedio por Taller ({promedioModo === "semanal" ? "Por Semana" : "Por Mes"})
                      </h2>
                      <p className="text-xs text-gray-500">
                        {promedioModo === "semanal"
                          ? "Promedio de asistentes por cada semana con actividad en el período."
                          : "Promedio de asistentes por cada mes con actividad en el período."}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl w-fit">
                      <Button
                        type="button"
                        size="sm"
                        variant={promedioModo === "semanal" ? "default" : "ghost"}
                        onClick={() => setPromedioModo("semanal")}
                        className={`h-7 text-xs font-bold rounded-lg ${
                          promedioModo === "semanal"
                            ? "bg-calipso-600 hover:bg-calipso-700 text-white"
                            : "text-gray-600"
                        }`}
                      >
                        Promedio por Semana
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={promedioModo === "mensual" ? "default" : "ghost"}
                        onClick={() => setPromedioModo("mensual")}
                        className={`h-7 text-xs font-bold rounded-lg ${
                          promedioModo === "mensual"
                            ? "bg-calipso-600 hover:bg-calipso-700 text-white"
                            : "text-gray-600"
                        }`}
                      >
                        Promedio por Mes
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    {gruposPromedio.map((grupo, idx) => {
                      const startRank = idx * talleresPorGrafico + 1;
                      const endRank = startRank + grupo.length - 1;
                      const chartHeight = Math.max(260, grupo.length * 36 + 50);
                      const avgKey = promedioModo === "semanal" ? "promedio_semanal" : "promedio_mensual";

                      return (
                        <div
                          key={`avg-${promedioModo}-${idx}`}
                          ref={(el) => {
                            promedioChartRefs.current[idx] = el;
                          }}
                        >
                          <Card className="border-0 shadow-md bg-white overflow-hidden">
                            <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                              <div>
                                <CardTitle className="text-sm font-bold text-gray-800">
                                  {gruposPromedio.length > 1
                                    ? `Promedio ${promedioModo === "semanal" ? "Semanal" : "Mensual"} (${startRank} al ${endRank})`
                                    : `Promedio ${promedioModo === "semanal" ? "Semanal" : "Mensual"} por Taller`}
                                </CardTitle>
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                  {periodoTitulo} · {grupo.length} talleres · Alumnos promedio
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleDownloadJpg(
                                    promedioChartRefs.current[idx],
                                    `promedio_${promedioModo}_grupo_${idx + 1}_${anio}`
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
                                    margin={{ top: 10, right: 48, left: 8, bottom: 5 }}
                                  >
                                    <CartesianGrid
                                      strokeDasharray="3 3"
                                      stroke="#e2e8f0"
                                      horizontal={false}
                                    />
                                    <XAxis
                                      type="number"
                                      domain={[0, "auto"]}
                                      tick={{ fontSize: 11, fill: "#64748b" }}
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
                                    <Tooltip
                                      content={<PromedioTooltip promedioModo={promedioModo} />}
                                    />
                                    <Bar dataKey={avgKey} radius={[0, 6, 6, 0]} barSize={20}>
                                      {grupo.map((entry) => (
                                        <Cell key={entry.taller_id} fill={getBarColor(entry)} />
                                      ))}
                                      <LabelList
                                        dataKey={avgKey}
                                        position="right"
                                        style={{ fontSize: 11, fontWeight: 700, fill: "#1e293b" }}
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
                </div>
              )}

              {/* Análisis Estadístico de Asistencia Habitual (Mediana / IQR) */}
              <AnalisisEstadisticoAlumnos
                anio={anio}
                modo={modo}
                mes={mes}
                fechaInicio={fechaInicio}
                fechaFin={fechaFin}
                periodoTitulo={periodoTitulo}
                talleresPorGrafico={talleresPorGrafico}
                excludedTallerIds={excludedTallerIds}
                ocultarSinActividad={ocultarSinActividad}
                isMacaya={isMacaya}
                refreshKey={statsRefreshKey}
              />
            </>
          )}
        </TabsContent>

        {/* PESTAÑA 2: TALLERES FUNCIONARIOS */}
        <TabsContent value="funcionarios">
          <TalleresFuncionariosTab anio={anio} isMacaya={isMacaya} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
