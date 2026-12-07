from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from core.database import get_db
from modules.auth.dependencies import get_current_tenant, TenantContext
from modules.reportes import crud, schemas
from typing import List

router = APIRouter(prefix="/api/reportes", tags=["reportes"])

@router.get("/asistencia-mensual", response_model=schemas.MonthlyReportResponse)
def get_monthly_report(
    mes: int = Query(..., ge=1, le=12),
    anio: int = Query(...),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    
    return crud.get_monthly_attendance_report(db, tenant.colegio_id, mes, anio)

@router.get("/asistencia-semanal", response_model=schemas.WeeklyReportResponse)
def get_weekly_report(
    mes: int = Query(..., ge=1, le=12),
    anio: int = Query(...),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    
    return crud.get_weekly_attendance_report(db, tenant.colegio_id, mes, anio)

@router.get("/asistencia-anual", response_model=schemas.AnnualReportResponse)
def get_annual_report(
    anio: int = Query(...),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    
    return crud.get_annual_attendance_report(db, tenant.colegio_id, anio)

@router.get("/metas", response_model=schemas.MetasReportResponse)
def get_metas_report(
    mes: int = Query(..., ge=1, le=12),
    anio: int = Query(...),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")

    return crud.get_metas_report(db, tenant.colegio_id, mes, anio)


@router.get("/resumen-semana", response_model=schemas.WeeklySummaryResponse)
def get_weekly_summary(
    semanas_atras: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    
    return crud.get_weekly_summary_report(db, tenant.colegio_id, semanas_atras)


@router.get("/exportar-detalle-excel")
def exportar_detalle_excel(
    mes: int = Query(1, ge=1, le=12),
    anio: int = Query(...),
    fecha_inicio: str = Query(None),
    fecha_fin: str = Query(None),
    taller_id: str = Query(None),
    dias_semana: str = Query(None),
    export_modo: str = Query("mes"),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para exportar reportes")
    
    return crud.generate_attendance_excel(
        db=db,
        colegio_id=tenant.colegio_id,
        mes=mes,
        anio=anio,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin,
        taller_id=taller_id,
        dias_semana_str=dias_semana,
        export_modo=export_modo
    )


@router.get("/ranking-alumnos")
def get_ranking_alumnos(
    mes: int = Query(None, ge=1, le=12),
    anio: int = Query(None),
    taller_id: str = Query(None),
    fecha_inicio: str = Query(None),
    fecha_fin: str = Query(None),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    return crud.get_ranking_alumnos(
        db=db,
        colegio_id=tenant.colegio_id,
        mes=mes,
        anio=anio,
        taller_id=taller_id,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin
    )


@router.get("/ranking-anual-taller")
def get_ranking_anual_taller(
    taller_id: str = Query(...),
    anio: int = Query(None),
    fecha_inicio: str = Query(None),
    fecha_fin: str = Query(None),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    return crud.get_ranking_anual_taller(
        db=db,
        colegio_id=tenant.colegio_id,
        taller_id=taller_id,
        anio=anio,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin
    )


@router.get("/alumno-detalle/{alumno_id}")
def get_alumno_detalle(
    alumno_id: str,
    mes: int = Query(None, ge=1, le=12),
    anio: int = Query(None),
    fecha_inicio: str = Query(None),
    fecha_fin: str = Query(None),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver el detalle de asistencia")
    res = crud.get_alumno_detalle_asistencia(
        db=db,
        alumno_id=alumno_id,
        colegio_id=tenant.colegio_id,
        mes=mes,
        anio=anio,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin
    )
    if res.get("status") == "not_found":
        raise HTTPException(status_code=404, detail="Alumno no encontrado")
    return res


@router.get("/graficos-asistencia")
def get_graficos_asistencia(
    anio: int = Query(...),
    modo: str = Query("mensual"),
    mes: int = Query(None, ge=1, le=12),
    fecha_inicio: str = Query(None),
    fecha_fin: str = Query(None),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    return crud.get_graficos_asistencia(
        db=db,
        colegio_id=tenant.colegio_id,
        anio=anio,
        modo=modo,
        mes=mes,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin
    )


@router.get("/talleres-funcionarios")
def get_talleres_funcionarios(
    anio: int = Query(...),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver talleres de funcionarios")
    return crud.get_talleres_funcionarios_report(db=db, colegio_id=tenant.colegio_id, anio=anio)


@router.post("/talleres-funcionarios")
def create_taller_funcionario(
    payload: schemas.TallerFuncionarioCreate,
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para administrar talleres de funcionarios")
    return crud.create_taller_funcionario(
        db=db,
        colegio_id=tenant.colegio_id,
        nombre=payload.nombre,
        anio=payload.anio,
        orden=payload.orden or 0
    )


@router.patch("/talleres-funcionarios/{taller_id}")
def update_taller_funcionario(
    taller_id: str,
    payload: schemas.TallerFuncionarioUpdate,
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para administrar talleres de funcionarios")
    res = crud.update_taller_funcionario(
        db=db,
        colegio_id=tenant.colegio_id,
        taller_id=taller_id,
        nombre=payload.nombre,
        orden=payload.orden
    )
    if not res:
        raise HTTPException(status_code=404, detail="Taller de funcionario no encontrado")
    return res


@router.delete("/talleres-funcionarios/{taller_id}")
def delete_taller_funcionario(
    taller_id: str,
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para administrar talleres de funcionarios")
    ok = crud.delete_taller_funcionario(db=db, colegio_id=tenant.colegio_id, taller_id=taller_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Taller de funcionario no encontrado")
    return {"status": "deleted"}


@router.put("/talleres-funcionarios/asistencias")
def save_asistencias_funcionarios_mes(
    payload: schemas.AsistenciaFuncionarioMesBulk,
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para registrar asistencias de funcionarios")
    return crud.upsert_asistencias_funcionarios_mes(
        db=db,
        colegio_id=tenant.colegio_id,
        anio=payload.anio,
        mes=payload.mes,
        items=[item.model_dump() for item in payload.items]
    )


@router.get("/estadistica-habitual-alumnos")
def get_estadistica_habitual_alumnos(
    anio: int = Query(...),
    modo: str = Query("mensual"),
    mes: int = Query(None, ge=1, le=12),
    fecha_inicio: str = Query(None),
    fecha_fin: str = Query(None),
    taller_id: str = Query(None),
    db: Session = Depends(get_db),
    tenant: TenantContext = Depends(get_current_tenant)
):
    if tenant.rol == "monitor":
        raise HTTPException(status_code=403, detail="No tienes permisos para ver reportes globales")
    return crud.get_estadistica_habitual_alumnos(
        db=db,
        colegio_id=tenant.colegio_id,
        anio=anio,
        modo=modo,
        mes=mes,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin,
        taller_id=taller_id
    )



