"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { reportesApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  Plus,
  Save,
  Trash2,
  Pencil,
  Check,
  X,
  ImageDown,
  BarChart2,
  TrendingUp,
  Users,
  Calendar,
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
  LabelList,
  Cell,
} from "recharts";
import AnalisisEstadisticoFuncionarios from "./AnalisisEstadisticoFuncionarios";

const MESES_ESCOLARES = [
  { num: 3, nombre: "Marzo" },
  { num: 4, nombre: "Abril" },
  { num: 5, nombre: "Mayo" },
  { num: 6, nombre: "Junio" },
  { num: 7, nombre: "Julio" },
  { num: 8, nombre: "Agosto" },
  { num: 9, nombre: "Septiembre" },
  { num: 10, nombre: "Octubre" },
  { num: 11, nombre: "Noviembre" },
  { num: 12, nombre: "Diciembre" },
];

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

interface TalleresFuncionariosResponse {
  anio: number;
  meses: number[];
  filas: FilaTallerFuncionario[];
  totales_mensuales: Record<string, number>;
  total_general: number;
}

interface Props {
  anio: string;
  isMacaya?: boolean;
}

export default function TalleresFuncionariosTab({ anio, isMacaya = false }: Props) {
  const barColor = isMacaya ? "#16a34a" : "#2563eb";
  const currentMonth = new Date().getMonth() + 1;
  const defaultMes = currentMonth >= 3 && currentMonth <= 12 ? currentMonth.toString() : "3";

  const [mesActivo, setMesActivo] = useState<string>(defaultMes);
  const [data, setData] = useState<TalleresFuncionariosResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingMes, setSavingMes] = useState<boolean>(false);

  // Gestión de talleres
  const [nuevoNombre, setNuevoNombre] = useState<string>("");
  const [addingTaller, setAddingTaller] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNombre, setEditingNombre] = useState<string>("");

  // Estado editable de las 5 semanas del mes seleccionado
  const [draftSemanas, setDraftSemanas] = useState<
    Record<string, { semana_1: number; semana_2: number; semana_3: number; semana_4: number; semana_5: number }>
  >({});

  // Filtros de gráficos (Anual, 1er Semestre, 2do Semestre, Mensual, Rango de fechas)
  const [graficoModo, setGraficoModo] = useState<"anual" | "semestre1" | "semestre2" | "mensual" | "rango">("anual");
  const [graficoMes, setGraficoMes] = useState<string>(defaultMes);
  const [graficoFechaInicio, setGraficoFechaInicio] = useState<string>("");
  const [graficoFechaFin, setGraficoFechaFin] = useState<string>("");

  const chartTalleresRef = useRef<HTMLDivElement>(null);
  const chartMensualRef = useRef<HTMLDivElement>(null);
  const chartPromedioSemanalRef = useRef<HTMLDivElement>(null);
  const chartPromedioMensualRef = useRef<HTMLDivElement>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await reportesApi.getTalleresFuncionarios(parseInt(anio));
      setData(res);
    } catch (error) {
      console.error("Error fetching talleres funcionarios:", error);
      toast.error("Error al cargar talleres de funcionarios");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [anio]);

  // Sincronizar draftSemanas cuando cambia data o mesActivo
  useEffect(() => {
    if (!data) return;
    const nextDraft: Record<
      string,
      { semana_1: number; semana_2: number; semana_3: number; semana_4: number; semana_5: number }
    > = {};
    for (const f of data.filas) {
      const sem = f.semanas_por_mes[mesActivo] || {
        semana_1: 0,
        semana_2: 0,
        semana_3: 0,
        semana_4: 0,
        semana_5: 0,
      };
      nextDraft[f.id] = {
        semana_1: sem.semana_1 || 0,
        semana_2: sem.semana_2 || 0,
        semana_3: sem.semana_3 || 0,
        semana_4: sem.semana_4 || 0,
        semana_5: sem.semana_5 || 0,
      };
    }
    setDraftSemanas(nextDraft);
  }, [data, mesActivo]);

  const handleAddTaller = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombre = nuevoNombre.trim();
    if (!nombre) return;
    setAddingTaller(true);
    try {
      await reportesApi.createTallerFuncionario({
        nombre,
        anio: parseInt(anio),
        orden: (data?.filas?.length || 0) + 1,
      });
      setNuevoNombre("");
      toast.success("Taller de funcionarios agregado");
      await fetchData();
    } catch (error) {
      console.error("Error creating taller funcionario:", error);
      toast.error("Error al agregar taller");
    } finally {
      setAddingTaller(false);
    }
  };

  const handleSaveRename = async (id: string) => {
    const nombre = editingNombre.trim();
    if (!nombre) return;
    try {
      await reportesApi.updateTallerFuncionario(id, { nombre });
      setEditingId(null);
      toast.success("Nombre actualizado");
      await fetchData();
    } catch (error) {
      console.error("Error updating taller funcionario:", error);
      toast.error("Error al actualizar nombre");
    }
  };

  const handleDeleteTaller = async (id: string, nombre: string) => {
    if (!confirm(`¿Eliminar el taller "${nombre}" y sus registros de ${anio}?`)) return;
    try {
      await reportesApi.deleteTallerFuncionario(id);
      toast.success("Taller eliminado");
      await fetchData();
    } catch (error) {
      console.error("Error deleting taller funcionario:", error);
      toast.error("Error al eliminar taller");
    }
  };

  const handleWeekChange = (
    tallerId: string,
    field: "semana_1" | "semana_2" | "semana_3" | "semana_4" | "semana_5",
    val: string
  ) => {
    const num = Math.max(0, parseInt(val || "0", 10) || 0);
    setDraftSemanas((prev) => ({
      ...prev,
      [tallerId]: {
        ...(prev[tallerId] || { semana_1: 0, semana_2: 0, semana_3: 0, semana_4: 0, semana_5: 0 }),
        [field]: num,
      },
    }));
  };

  const handleSaveMes = async () => {
    if (!data) return;
    setSavingMes(true);
    try {
      const items = data.filas.map((f) => ({
        taller_funcionario_id: f.id,
        ...(draftSemanas[f.id] || {
          semana_1: 0,
          semana_2: 0,
          semana_3: 0,
          semana_4: 0,
          semana_5: 0,
        }),
      }));
      await reportesApi.saveAsistenciasFuncionariosMes({
        anio: parseInt(anio),
        mes: parseInt(mesActivo),
        items,
      });
      const mesNombre = MESES_ESCOLARES.find((m) => m.num.toString() === mesActivo)?.nombre || mesActivo;
      toast.success(`Asistencia de ${mesNombre} ${anio} guardada`);
      await fetchData();
    } catch (error) {
      console.error("Error saving asistencias funcionarios:", error);
      toast.error("Error al guardar las asistencias del mes");
    } finally {
      setSavingMes(false);
    }
  };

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

  const mesesFiltradosGrafico = useMemo(() => {
    if (graficoModo === "semestre1") {
      return MESES_ESCOLARES.filter((m) => m.num >= 3 && m.num <= 6);
    }
    if (graficoModo === "semestre2") {
      return MESES_ESCOLARES.filter((m) => m.num >= 7 && m.num <= 12);
    }
    if (graficoModo === "mensual") {
      const mNum = parseInt(graficoMes, 10);
      return MESES_ESCOLARES.filter((m) => m.num === mNum);
    }
    if (graficoModo === "rango") {
      const startM = graficoFechaInicio ? parseInt(graficoFechaInicio.split("-")[1], 10) : 3;
      const endM = graficoFechaFin ? parseInt(graficoFechaFin.split("-")[1], 10) : 12;
      const minM = Math.min(startM, endM);
      const maxM = Math.max(startM, endM);
      return MESES_ESCOLARES.filter((m) => m.num >= minM && m.num <= maxM);
    }
    return MESES_ESCOLARES;
  }, [graficoModo, graficoMes, graficoFechaInicio, graficoFechaFin]);

  const graficoPeriodoTitulo = useMemo(() => {
    if (graficoModo === "semestre1") return `1º Semestre ${anio} (Mar - Jun)`;
    if (graficoModo === "semestre2") return `2º Semestre ${anio} (Jul - Dic)`;
    if (graficoModo === "mensual") {
      const mNom = MESES_ESCOLARES.find((m) => m.num.toString() === graficoMes)?.nombre || graficoMes;
      return `${mNom} ${anio}`;
    }
    if (graficoModo === "rango") {
      if (graficoFechaInicio || graficoFechaFin) {
        return `Rango: ${graficoFechaInicio || "Inicio"} al ${graficoFechaFin || "Fin"}`;
      }
      return `Rango de Fechas ${anio}`;
    }
    return `Año Completo ${anio} (Mar - Dic)`;
  }, [graficoModo, graficoMes, graficoFechaInicio, graficoFechaFin, anio]);

  const chartTalleresData = useMemo(() => {
    if (!data) return [];
    return data.filas
      .map((f) => {
        const total = mesesFiltradosGrafico.reduce(
          (acc, m) => acc + (f.totales_por_mes[m.num.toString()] || 0),
          0
        );
        return {
          id: f.id,
          nombre: f.nombre,
          asistencias: total,
        };
      })
      .sort((a, b) => b.asistencias - a.asistencias || a.nombre.localeCompare(b.nombre));
  }, [data, mesesFiltradosGrafico]);

  const chartMensualData = useMemo(() => {
    if (!data) return [];
    return mesesFiltradosGrafico.map((m) => ({
      mes: m.nombre,
      total: data.totales_mensuales[m.num.toString()] || 0,
    }));
  }, [data, mesesFiltradosGrafico]);

  const { chartPromedioSemanalData, chartPromedioMensualData } = useMemo(() => {
    if (!data) return { chartPromedioSemanalData: [], chartPromedioMensualData: [] };
    const base = data.filas.map((f) => {
      let totalAsistencias = 0;
      let semanasActivas = 0;
      let mesesActivos = 0;

      for (const m of mesesFiltradosGrafico) {
        const mKey = m.num.toString();
        const sem = f.semanas_por_mes[mKey];
        if (sem) {
          const vals = [sem.semana_1, sem.semana_2, sem.semana_3, sem.semana_4, sem.semana_5];
          for (const v of vals) {
            if (v > 0) {
              totalAsistencias += v;
              semanasActivas += 1;
            }
          }
        }
        if ((f.totales_por_mes[mKey] || 0) > 0) {
          mesesActivos += 1;
        }
      }

      const promedioSemanal =
        semanasActivas > 0 ? Math.round((totalAsistencias / semanasActivas) * 10) / 10 : 0;
      const promedioMensual =
        mesesActivos > 0 ? Math.round((totalAsistencias / mesesActivos) * 10) / 10 : 0;

      return {
        id: f.id,
        nombre: f.nombre,
        totalAsistencias,
        semanasActivas,
        mesesActivos,
        promedioSemanal,
        promedioMensual,
      };
    });

    const semanal = [...base].sort(
      (a, b) =>
        b.promedioSemanal - a.promedioSemanal ||
        b.totalAsistencias - a.totalAsistencias ||
        a.nombre.localeCompare(b.nombre)
    );
    const mensual = [...base].sort(
      (a, b) =>
        b.promedioMensual - a.promedioMensual ||
        b.totalAsistencias - a.totalAsistencias ||
        a.nombre.localeCompare(b.nombre)
    );

    return { chartPromedioSemanalData: semanal, chartPromedioMensualData: mensual };
  }, [data, mesesFiltradosGrafico]);

  const mesActivoNombre =
    MESES_ESCOLARES.find((m) => m.num.toString() === mesActivo)?.nombre || mesActivo;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 bg-white rounded-xl shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-calipso-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Administración de Talleres de Funcionarios + Registro Semanal del Mes */}
      <Card className="border-0 shadow-md bg-white overflow-hidden">
        <CardHeader className="bg-slate-50/60 border-b border-slate-100 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base font-bold text-gray-800 flex items-center gap-2">
                <Users className="h-5 w-5 text-calipso-600" />
                Registro Semanal de Talleres Funcionarios ({anio})
              </CardTitle>
              <p className="text-xs text-gray-500 mt-1">
                Administra los talleres de funcionarios y registra las asistencias por cada una de las 5 semanas del mes.
              </p>
            </div>

            <form onSubmit={handleAddTaller} className="flex items-center gap-2">
              <Input
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                placeholder="Nuevo taller (ej. Yoga, Fútbol...)"
                className="h-8 text-xs w-56 bg-white"
              />
              <Button
                type="submit"
                size="sm"
                disabled={addingTaller || !nuevoNombre.trim()}
                className="h-8 text-xs font-bold bg-calipso-600 hover:bg-calipso-700 text-white"
              >
                {addingTaller ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Plus className="h-3.5 w-3.5 mr-1" />}
                Agregar
              </Button>
            </form>
          </div>

          {/* Selector de Mes y Guardar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-600">Mes a registrar:</span>
              <Select value={mesActivo} onValueChange={setMesActivo}>
                <SelectTrigger className="w-40 h-8 text-xs font-semibold bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MESES_ESCOLARES.map((m) => (
                    <SelectItem key={m.num} value={m.num.toString()}>
                      {m.nombre} {anio}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {data && data.filas.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={handleSaveMes}
                disabled={savingMes}
                className="h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {savingMes ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
                Guardar {mesActivoNombre}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {!data || data.filas.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium text-gray-600">
                No hay talleres de funcionarios registrados para {anio}.
              </p>
              <p className="text-xs mt-1">Usa el campo &quot;Nuevo taller&quot; arriba para agregar los talleres del colegio.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50/80">
                    <TableHead className="font-bold text-gray-700 min-w-[200px]">Taller Funcionario</TableHead>
                    <TableHead className="text-center font-bold text-gray-700 w-24">Semana 1</TableHead>
                    <TableHead className="text-center font-bold text-gray-700 w-24">Semana 2</TableHead>
                    <TableHead className="text-center font-bold text-gray-700 w-24">Semana 3</TableHead>
                    <TableHead className="text-center font-bold text-gray-700 w-24">Semana 4</TableHead>
                    <TableHead className="text-center font-bold text-gray-700 w-24">Semana 5</TableHead>
                    <TableHead className="text-center font-bold text-calipso-700 w-28">Total {mesActivoNombre}</TableHead>
                    <TableHead className="text-right font-bold text-gray-700 w-24 pr-4">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.filas.map((f) => {
                    const draft = draftSemanas[f.id] || {
                      semana_1: 0,
                      semana_2: 0,
                      semana_3: 0,
                      semana_4: 0,
                      semana_5: 0,
                    };
                    const totalDraft =
                      draft.semana_1 + draft.semana_2 + draft.semana_3 + draft.semana_4 + draft.semana_5;

                    return (
                      <TableRow key={f.id} className="hover:bg-slate-50/50">
                        <TableCell className="font-semibold text-sm text-gray-800">
                          {editingId === f.id ? (
                            <div className="flex items-center gap-1">
                              <Input
                                value={editingNombre}
                                onChange={(e) => setEditingNombre(e.target.value)}
                                className="h-7 text-xs w-44"
                              />
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() => handleSaveRename(f.id)}
                                className="h-7 w-7 text-emerald-600"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() => setEditingId(null)}
                                className="h-7 w-7 text-gray-400"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            f.nombre
                          )}
                        </TableCell>
                        {(["semana_1", "semana_2", "semana_3", "semana_4", "semana_5"] as const).map((semKey) => (
                          <TableCell key={semKey} className="text-center p-2">
                            <input
                              type="number"
                              min={0}
                              value={draft[semKey]}
                              onChange={(e) => handleWeekChange(f.id, semKey, e.target.value)}
                              className="w-16 h-8 text-center text-xs font-semibold border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-calipso-500"
                            />
                          </TableCell>
                        ))}
                        <TableCell className="text-center font-black text-sm text-calipso-700 bg-calipso-50/40">
                          {totalDraft}
                        </TableCell>
                        <TableCell className="text-right pr-4">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                setEditingId(f.id);
                                setEditingNombre(f.nombre);
                              }}
                              className="h-7 w-7 text-gray-500 hover:text-calipso-600"
                              title="Renombrar taller"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => handleDeleteTaller(f.id, f.nombre)}
                              className="h-7 w-7 text-gray-400 hover:text-rose-600"
                              title="Eliminar taller"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Tabla Consolidada Anual (Marzo a Diciembre) */}
      {data && data.filas.length > 0 && (
        <Card className="border-0 shadow-md bg-white overflow-hidden">
          <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5">
            <CardTitle className="text-sm font-bold text-gray-800">
              Consolidado Anual Talleres Funcionarios — Marzo a Diciembre {anio}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-100/80">
                  <TableHead className="font-bold text-gray-800 min-w-[180px] border-r">Taller</TableHead>
                  {MESES_ESCOLARES.map((m) => (
                    <TableHead key={m.num} className="text-center font-bold text-gray-700 text-xs">
                      {m.nombre}
                    </TableHead>
                  ))}
                  <TableHead className="text-center font-black text-calipso-800 bg-calipso-50 border-l text-xs">
                    Total Año
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.filas.map((f) => (
                  <TableRow key={f.id} className="hover:bg-slate-50/60">
                    <TableCell className="font-semibold text-xs text-gray-800 border-r">{f.nombre}</TableCell>
                    {MESES_ESCOLARES.map((m) => (
                      <TableCell key={m.num} className="text-center text-xs text-gray-700">
                        {f.totales_por_mes[m.num.toString()] ?? 0}
                      </TableCell>
                    ))}
                    <TableCell className="text-center text-xs font-black text-calipso-700 bg-calipso-50/50 border-l">
                      {f.total_anual}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-slate-100 font-black border-t-2 border-slate-300">
                  <TableCell className="text-xs font-black text-gray-900 border-r">TOTAL MENSUAL</TableCell>
                  {MESES_ESCOLARES.map((m) => (
                    <TableCell key={m.num} className="text-center text-xs font-black text-gray-900">
                      {data.totales_mensuales[m.num.toString()] ?? 0}
                    </TableCell>
                  ))}
                  <TableCell className="text-center text-xs font-black text-calipso-800 bg-calipso-100 border-l">
                    {data.total_general}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* 3. Gráficos de Talleres Funcionarios */}
      {data && data.filas.length > 0 && (
        <div className="space-y-4">
          {/* Barra de filtros para gráficos de funcionarios */}
          <Card className="border-0 shadow-sm bg-white">
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-gray-500 mr-1 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-calipso-600" /> Filtrar Gráficos:
                  </span>
                  {(
                    [
                      { id: "anual", label: "Año Completo" },
                      { id: "semestre1", label: "1º Semestre (Mar - Jun)" },
                      { id: "semestre2", label: "2º Semestre (Jul - Dic)" },
                      { id: "mensual", label: "Mensual" },
                      { id: "rango", label: "Rango Fechas" },
                    ] as const
                  ).map((op) => (
                    <Button
                      key={op.id}
                      type="button"
                      size="sm"
                      variant={graficoModo === op.id ? "default" : "outline"}
                      onClick={() => setGraficoModo(op.id)}
                      className={`h-8 text-xs font-bold rounded-lg ${
                        graficoModo === op.id
                          ? "bg-calipso-600 hover:bg-calipso-700 text-white"
                          : "text-gray-700"
                      }`}
                    >
                      {op.label}
                    </Button>
                  ))}
                </div>

                {graficoModo === "mensual" && (
                  <Select value={graficoMes} onValueChange={setGraficoMes}>
                    <SelectTrigger className="w-36 h-8 text-xs font-semibold bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MESES_ESCOLARES.map((m) => (
                        <SelectItem key={m.num} value={m.num.toString()}>
                          {m.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {graficoModo === "rango" && (
                <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                  <span className="font-semibold text-gray-600">Desde:</span>
                  <input
                    type="date"
                    value={graficoFechaInicio}
                    onChange={(e) => setGraficoFechaInicio(e.target.value)}
                    className="h-8 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-calipso-500"
                  />
                  <span className="font-semibold text-gray-600 ml-2">Hasta:</span>
                  <input
                    type="date"
                    value={graficoFechaFin}
                    onChange={(e) => setGraficoFechaFin(e.target.value)}
                    className="h-8 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-calipso-500"
                  />
                  <span className="text-[11px] text-gray-500 ml-2">
                    (Filtra los meses incluidos en el rango seleccionado)
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Gráfico por Taller */}
          <div ref={chartTalleresRef}>
            <Card className="border-0 shadow-md bg-white overflow-hidden">
              <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                    <BarChart2 className="h-4 w-4 text-calipso-600" />
                    Asistencia por Taller Funcionario
                  </CardTitle>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {graficoPeriodoTitulo} · Ordenado de mayor a menor
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    handleDownloadJpg(chartTalleresRef, `talleres_funcionarios_${graficoModo}_${anio}`)
                  }
                  className="h-7 text-xs font-bold gap-1"
                >
                  <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                  JPG
                </Button>
              </CardHeader>
              <CardContent className="p-4">
                <div style={{ height: Math.max(260, chartTalleresData.length * 42 + 40) }} className="w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartTalleresData}
                      layout="vertical"
                      margin={{ top: 10, right: 40, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis
                        type="category"
                        dataKey="nombre"
                        width={140}
                        tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                      />
                      <Tooltip
                        formatter={(value: any) => [`${value} asistencias`, "Total"]}
                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                      />
                      <Bar dataKey="asistencias" radius={[0, 6, 6, 0]} barSize={22}>
                        {chartTalleresData.map((item) => (
                          <Cell key={item.id} fill={item.asistencias > 0 ? barColor : "#cbd5e1"} />
                        ))}
                        <LabelList
                          dataKey="asistencias"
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

          {/* Gráfico Evolución Mensual Marzo-Diciembre */}
          <div ref={chartMensualRef}>
            <Card className="border-0 shadow-md bg-white overflow-hidden">
              <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-600" />
                    Asistencia Mensual Total Funcionarios ({anio})
                  </CardTitle>
                  <p className="text-[11px] text-gray-500 mt-0.5">{graficoPeriodoTitulo}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleDownloadJpg(chartMensualRef, `funcionarios_mensual_${graficoModo}_${anio}`)}
                  className="h-7 text-xs font-bold gap-1"
                >
                  <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                  JPG
                </Button>
              </CardHeader>
              <CardContent className="p-4">
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartMensualData}
                      margin={{ top: 18, right: 16, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#475569" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip
                        formatter={(value: any) => [`${value} asistencias`, "Total Mes"]}
                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                      />
                      <Bar dataKey="total" fill={barColor} radius={[6, 6, 0, 0]} maxBarSize={44}>
                        <LabelList
                          dataKey="total"
                          position="top"
                          style={{ fontSize: 11, fontWeight: 700, fill: "#1e293b" }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
          </div>

          {/* Gráficos de Asistencia Promedio (Semanal y Mensual) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Promedio Semanal por Taller */}
            <div ref={chartPromedioSemanalRef}>
              <Card className="border-0 shadow-md bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                      <BarChart2 className="h-4 w-4 text-calipso-600" />
                      Asistencia Promedio Semanal por Taller
                    </CardTitle>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {graficoPeriodoTitulo} · Promedio por semana con actividad
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadJpg(
                        chartPromedioSemanalRef,
                        `funcionarios_promedio_semanal_${graficoModo}_${anio}`
                      )
                    }
                    className="h-7 text-xs font-bold gap-1"
                  >
                    <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                    JPG
                  </Button>
                </CardHeader>
                <CardContent className="p-4">
                  <div
                    style={{ height: Math.max(260, chartPromedioSemanalData.length * 42 + 40) }}
                    className="w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartPromedioSemanalData}
                        layout="vertical"
                        margin={{ top: 10, right: 44, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                        <YAxis
                          type="category"
                          dataKey="nombre"
                          width={140}
                          tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                        />
                        <Tooltip
                          formatter={(value: any, _name: any, props: any) => [
                            `${value} prom./sem (${props.payload.totalAsistencias} en ${props.payload.semanasActivas} sem.)`,
                            "Promedio Semanal",
                          ]}
                          contentStyle={{ fontSize: 12, borderRadius: 8 }}
                        />
                        <Bar dataKey="promedioSemanal" radius={[0, 6, 6, 0]} barSize={22}>
                          {chartPromedioSemanalData.map((item) => (
                            <Cell
                              key={item.id}
                              fill={item.promedioSemanal > 0 ? barColor : "#cbd5e1"}
                            />
                          ))}
                          <LabelList
                            dataKey="promedioSemanal"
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

            {/* Promedio Mensual por Taller */}
            <div ref={chartPromedioMensualRef}>
              <Card className="border-0 shadow-md bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/60 border-b border-slate-100 py-3 px-5 flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-gray-800 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-calipso-600" />
                      Asistencia Promedio Mensual por Taller
                    </CardTitle>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {graficoPeriodoTitulo} · Promedio por mes con actividad
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadJpg(
                        chartPromedioMensualRef,
                        `funcionarios_promedio_mensual_${graficoModo}_${anio}`
                      )
                    }
                    className="h-7 text-xs font-bold gap-1"
                  >
                    <ImageDown className="h-3.5 w-3.5 text-calipso-600" />
                    JPG
                  </Button>
                </CardHeader>
                <CardContent className="p-4">
                  <div
                    style={{ height: Math.max(260, chartPromedioMensualData.length * 42 + 40) }}
                    className="w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartPromedioMensualData}
                        layout="vertical"
                        margin={{ top: 10, right: 44, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                        <YAxis
                          type="category"
                          dataKey="nombre"
                          width={140}
                          tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                        />
                        <Tooltip
                          formatter={(value: any, _name: any, props: any) => [
                            `${value} prom./mes (${props.payload.totalAsistencias} en ${props.payload.mesesActivos} mes(es))`,
                            "Promedio Mensual",
                          ]}
                          contentStyle={{ fontSize: 12, borderRadius: 8 }}
                        />
                        <Bar dataKey="promedioMensual" radius={[0, 6, 6, 0]} barSize={22}>
                          {chartPromedioMensualData.map((item) => (
                            <Cell
                              key={item.id}
                              fill={item.promedioMensual > 0 ? barColor : "#cbd5e1"}
                            />
                          ))}
                          <LabelList
                            dataKey="promedioMensual"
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
          </div>

          {/* 4. Análisis Estadístico de Asistencia Habitual (Mediana / IQR) */}
          <AnalisisEstadisticoFuncionarios
            anio={anio}
            filas={data.filas}
            mesesFiltrados={mesesFiltradosGrafico}
            periodoTitulo={graficoPeriodoTitulo}
            graficoModo={graficoModo}
            fechaInicio={graficoFechaInicio}
            fechaFin={graficoFechaFin}
            isMacaya={isMacaya}
          />
        </div>
      )}
    </div>
  );
}
