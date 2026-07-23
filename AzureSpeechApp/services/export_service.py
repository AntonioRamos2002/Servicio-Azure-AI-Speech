import os
from datetime import datetime

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer


EXPORTS_FOLDER = os.path.join(os.path.dirname(os.path.dirname(__file__)), "exports")


def _nombre_archivo(extension):

    marca = datetime.now().strftime("%Y%m%d_%H%M%S")
    return f"transcripcion_{marca}.{extension}"


def export_to_txt(text):

    os.makedirs(EXPORTS_FOLDER, exist_ok=True)

    nombre = _nombre_archivo("txt")
    ruta = os.path.join(EXPORTS_FOLDER, nombre)

    with open(ruta, "w", encoding="utf-8") as archivo:
        archivo.write(text)

    return ruta, nombre


def export_to_pdf(text):

    os.makedirs(EXPORTS_FOLDER, exist_ok=True)

    nombre = _nombre_archivo("pdf")
    ruta = os.path.join(EXPORTS_FOLDER, nombre)

    documento = SimpleDocTemplate(
        ruta,
        pagesize=letter,
        rightMargin=inch,
        leftMargin=inch,
        topMargin=inch,
        bottomMargin=inch,
    )

    estilos = getSampleStyleSheet()
    titulo = ParagraphStyle(
        "Titulo",
        parent=estilos["Title"],
        fontSize=18,
        spaceAfter=16,
    )
    cuerpo = ParagraphStyle(
        "Cuerpo",
        parent=estilos["Normal"],
        fontSize=12,
        leading=18,
        spaceAfter=8,
    )

    contenido = [
        Paragraph("Transcripción de Audio", titulo),
        Spacer(1, 0.2 * inch),
    ]

    for linea in text.split("\n"):
        contenido.append(Paragraph(linea or "&nbsp;", cuerpo))

    documento.build(contenido)

    return ruta, nombre
