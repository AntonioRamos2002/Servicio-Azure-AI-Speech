let mediaRecorder;
let audioChunks = [];
let transcripcionActual = "";

const recordBtn = document.getElementById("recordBtn");
const audioFileInput = document.getElementById("audioFile");
const statusText = document.getElementById("statusText");
const statusBadge = document.getElementById("statusBadge");
const transcriptionBox = document.getElementById("transcriptionBox");
const charCount = document.getElementById("charCount");
const fileName = document.getElementById("fileName");
const copyBtn = document.getElementById("copyBtn");
const pdfBtn = document.getElementById("pdfBtn");
const txtBtn = document.getElementById("txtBtn");
const toast = document.getElementById("toast");

const PLACEHOLDER = "Aquí aparecerá la transcripción del audio...";

recordBtn.onclick = async () => {

    if (!mediaRecorder || mediaRecorder.state === "inactive") {

        try {

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];
            mediaRecorder.start();

            actualizarEstado("recording", "Grabando... habla cerca del micrófono.");
            recordBtn.textContent = "Detener grabación";
            recordBtn.classList.add("recording");
            deshabilitarAcciones(true);

            mediaRecorder.ondataavailable = evento => {
                audioChunks.push(evento.data);
            };

            mediaRecorder.onstop = async () => {
                stream.getTracks().forEach(track => track.stop());
                recordBtn.classList.remove("recording");
                const blob = new Blob(audioChunks, { type: "audio/webm" });
                await enviarAudio(blob, "grabacion.webm");
            };

        } catch (error) {
            actualizarEstado("error", "No se pudo acceder al micrófono.");
            mostrarToast("Permite el acceso al micrófono para grabar.");
        }

    } else {

        mediaRecorder.stop();
        actualizarEstado("loading", "Procesando audio...");
        recordBtn.textContent = "Grabar audio";
        deshabilitarAcciones(true);

    }

};

audioFileInput.onchange = async (evento) => {

    const archivo = evento.target.files[0];

    if (!archivo) {
        return;
    }

    fileName.textContent = `Archivo: ${archivo.name}`;
    actualizarEstado("loading", "Enviando y transcribiendo archivo...");
    deshabilitarAcciones(true);

    await enviarAudio(archivo, archivo.name);

    evento.target.value = "";

};

copyBtn.onclick = async () => {

    if (!transcripcionActual) {
        return;
    }

    await navigator.clipboard.writeText(transcripcionActual);
    mostrarToast("Texto copiado al portapapeles.");

};

pdfBtn.onclick = () => descargar("pdf");
txtBtn.onclick = () => descargar("txt");

function actualizarEstado(tipo, mensaje) {

    statusText.textContent = mensaje;
    statusBadge.className = `badge badge-${tipo}`;

    const etiquetas = {
        idle: "Listo",
        loading: "Procesando",
        success: "Completado",
        error: "Error",
        recording: "Grabando",
    };

    statusBadge.textContent = etiquetas[tipo] || "Listo";

}

function actualizarTranscripcion(texto, exito) {

    transcripcionActual = exito ? texto : "";
    transcriptionBox.textContent = texto;
    transcriptionBox.classList.toggle("empty", !exito);

    const total = exito ? texto.length : 0;
    charCount.textContent = `${total} caracteres`;

    const habilitar = exito && texto.length > 0;
    copyBtn.disabled = !habilitar;
    pdfBtn.disabled = !habilitar;
    txtBtn.disabled = !habilitar;

}

function deshabilitarAcciones(estado) {

    recordBtn.disabled = estado && mediaRecorder?.state !== "recording";
    audioFileInput.disabled = estado;
    copyBtn.disabled = estado || !transcripcionActual;
    pdfBtn.disabled = estado || !transcripcionActual;
    txtBtn.disabled = estado || !transcripcionActual;

}

function mostrarToast(mensaje) {

    toast.textContent = mensaje;
    toast.hidden = false;

    clearTimeout(mostrarToast.timeoutId);

    mostrarToast.timeoutId = setTimeout(() => {
        toast.hidden = true;
    }, 2800);

}

async function descargar(formato) {

    if (!transcripcionActual) {
        mostrarToast("Primero genera una transcripción.");
        return;
    }

    const boton = formato === "pdf" ? pdfBtn : txtBtn;
    const textoOriginal = boton.textContent;

    boton.disabled = true;
    boton.textContent = "Generando...";

    try {

        const respuesta = await fetch(`/export/${formato}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ text: transcripcionActual }),
        });

        if (!respuesta.ok) {
            const datos = await respuesta.json();
            throw new Error(datos.text || "No se pudo generar el archivo.");
        }

        const blob = await respuesta.blob();
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement("a");
        const nombre = respuesta.headers.get("Content-Disposition")?.match(/filename="?([^"]+)"?/)?.[1]
            || `transcripcion.${formato}`;

        enlace.href = url;
        enlace.download = nombre;
        enlace.click();
        URL.revokeObjectURL(url);

        mostrarToast(`Descarga ${formato.toUpperCase()} iniciada.`);

    } catch (error) {

        actualizarEstado("error", error.message);
        mostrarToast(error.message);

    } finally {

        boton.textContent = textoOriginal;
        boton.disabled = !transcripcionActual;

    }

}

async function convertirAWav(blob) {

    const audioContext = new AudioContext();
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    await audioContext.close();

    return new Blob([audioBufferToWav(audioBuffer)], { type: "audio/wav" });

}

function audioBufferToWav(audioBuffer) {

    const numChannels = 1;
    const sampleRate = 16000;
    const source = audioBuffer.numberOfChannels === 1
        ? audioBuffer.getChannelData(0)
        : mezclarCanales(audioBuffer);

    const samples = resample(source, audioBuffer.sampleRate, sampleRate);
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    escribirTexto(view, 0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    escribirTexto(view, 8, "WAVE");
    escribirTexto(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, 16, true);
    escribirTexto(view, 36, "data");
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;

    for (let i = 0; i < samples.length; i++) {
        const sample = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
    }

    return buffer;

}

function mezclarCanales(audioBuffer) {

    const length = audioBuffer.length;
    const mezcla = new Float32Array(length);

    for (let canal = 0; canal < audioBuffer.numberOfChannels; canal++) {
        const datos = audioBuffer.getChannelData(canal);

        for (let i = 0; i < length; i++) {
            mezcla[i] += datos[i] / audioBuffer.numberOfChannels;
        }
    }

    return mezcla;

}

function resample(samples, sampleRate, targetRate) {

    if (sampleRate === targetRate) {
        return samples;
    }

    const ratio = sampleRate / targetRate;
    const newLength = Math.round(samples.length / ratio);
    const result = new Float32Array(newLength);

    for (let i = 0; i < newLength; i++) {
        result[i] = samples[Math.min(Math.floor(i * ratio), samples.length - 1)];
    }

    return result;

}

function escribirTexto(view, offset, text) {

    for (let i = 0; i < text.length; i++) {
        view.setUint8(offset + i, text.charCodeAt(i));
    }

}

async function enviarAudio(blob, nombreArchivo) {

    try {

        const wavBlob = await convertirAWav(blob);
        const formData = new FormData();

        formData.append("audio", wavBlob, "grabacion.wav");

        const respuesta = await fetch("/upload", {
            method: "POST",
            body: formData,
        });

        const datos = await respuesta.json();

        if (!respuesta.ok || !datos.success) {
            actualizarEstado("error", datos.text || "No se pudo procesar el audio.");
            actualizarTranscripcion(datos.text || PLACEHOLDER, false);
            mostrarToast(datos.text || "Error al procesar el audio.");
            return;
        }

        actualizarEstado("success", `Transcripción lista (${nombreArchivo}).`);
        actualizarTranscripcion(datos.text, true);
        mostrarToast("Transcripción generada correctamente.");

    } catch (error) {

        actualizarEstado("error", "Error al enviar el audio.");
        actualizarTranscripcion(`Error: ${error.message}`, false);
        mostrarToast("No se pudo conectar con el servidor.");

    } finally {

        deshabilitarAcciones(false);
        recordBtn.disabled = false;

    }

}
