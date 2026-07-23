from flask import Flask, render_template, request, jsonify, send_file
from services.speech_service import speech_to_text
from services.export_service import export_to_pdf, export_to_txt
import os

app = Flask(__name__)

BASE_DIR = os.path.dirname(__file__)
UPLOAD_FOLDER = os.path.join(BASE_DIR, "audio")
EXPORTS_FOLDER = os.path.join(BASE_DIR, "exports")

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(EXPORTS_FOLDER, exist_ok=True)

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
app.config["EXPORTS_FOLDER"] = EXPORTS_FOLDER


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/upload", methods=["POST"])
def upload():

    if "audio" not in request.files:
        return jsonify({
            "success": False,
            "text": "No se recibió ningún audio."
        })

    audio = request.files["audio"]

    ruta = os.path.join(
        app.config["UPLOAD_FOLDER"],
        "grabacion.wav"
    )

    audio.save(ruta)

    try:
        resultado = speech_to_text(ruta)
    except Exception as error:
        return jsonify({
            "success": False,
            "text": f"Error al procesar el audio: {error}"
        }), 500

    return jsonify(resultado)


@app.route("/export/<formato>", methods=["POST"])
def exportar(formato):

    datos = request.get_json(silent=True) or {}
    texto = (datos.get("text") or "").strip()

    if not texto:
        return jsonify({
            "success": False,
            "text": "No hay transcripción para exportar."
        }), 400

    if formato == "pdf":
        ruta, nombre = export_to_pdf(texto)
        mimetype = "application/pdf"
    elif formato == "txt":
        ruta, nombre = export_to_txt(texto)
        mimetype = "text/plain; charset=utf-8"
    else:
        return jsonify({
            "success": False,
            "text": "Formato no soportado."
        }), 400

    return send_file(
        ruta,
        as_attachment=True,
        download_name=nombre,
        mimetype=mimetype
    )


if __name__ == "__main__":
    app.run(debug=True)