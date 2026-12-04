import uuid
from sqlalchemy import Column, String, Boolean, ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import relationship
from core.database import Base


class TallerFuncionario(Base):
    __tablename__ = "talleres_funcionarios"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    colegio_id = Column(String(36), ForeignKey("colegios.id"), nullable=False, index=True)
    anio = Column(Integer, nullable=False, index=True)
    nombre = Column(String(255), nullable=False)
    orden = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, default=True)

    asistencias = relationship(
        "AsistenciaTallerFuncionario",
        backref="taller_funcionario",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class AsistenciaTallerFuncionario(Base):
    __tablename__ = "asistencias_talleres_funcionarios"
    __table_args__ = (
        UniqueConstraint("taller_funcionario_id", "anio", "mes", name="uq_taller_func_anio_mes"),
    )

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    taller_funcionario_id = Column(
        String(36),
        ForeignKey("talleres_funcionarios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    colegio_id = Column(String(36), ForeignKey("colegios.id"), nullable=False, index=True)
    anio = Column(Integer, nullable=False, index=True)
    mes = Column(Integer, nullable=False)
    semana_1 = Column(Integer, nullable=False, default=0)
    semana_2 = Column(Integer, nullable=False, default=0)
    semana_3 = Column(Integer, nullable=False, default=0)
    semana_4 = Column(Integer, nullable=False, default=0)
    semana_5 = Column(Integer, nullable=False, default=0)
