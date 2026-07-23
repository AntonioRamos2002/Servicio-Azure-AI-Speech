import azure.cognitiveservices.speech as speechsdk
from config import SPEECH_KEY, SPEECH_REGION, LANGUAGE


def speech_to_text(audio_path):

    speech_config = speechsdk.SpeechConfig(
        subscription=SPEECH_KEY,
        region=SPEECH_REGION
    )

    speech_config.speech_recognition_language = LANGUAGE

    audio_config = speechsdk.audio.AudioConfig(
        filename=audio_path
    )

    speech_recognizer = speechsdk.SpeechRecognizer(
        speech_config=speech_config,
        audio_config=audio_config
    )

    result = speech_recognizer.recognize_once()

    if result.reason == speechsdk.ResultReason.RecognizedSpeech:

        return {
            "success": True,
            "text": result.text
        }

    elif result.reason == speechsdk.ResultReason.NoMatch:

        return {
            "success": False,
            "text": "No se reconoció ninguna voz."
        }

    elif result.reason == speechsdk.ResultReason.Canceled:

        cancellation = result.cancellation_details

        return {
            "success": False,
            "text": (
                f"Error: {cancellation.reason} - "
                f"{cancellation.error_details}"
            )
        }