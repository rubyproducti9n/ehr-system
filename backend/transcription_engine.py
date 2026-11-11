"""
EHR Platform — omi-med-stt Transcription Engine
Wraps omi-med-stt runtime for chunk-based audio transcription.
Model is preloaded on import — stays resident.
"""

import logging
import time
import io
import wave
from pathlib import Path
import numpy as np

from config import OMI_MED_STT_MODEL_PATH, PROJECT_ROOT

log = logging.getLogger("ehr-transcription")

_pipeline = None
_model_load_time = None


class MedSTTPipelineWrapper:
    """Wrapper that abstracts omi_stt cpp C-API or MedSTTPipeline."""

    def __init__(self, model_file: Path, threads: int = 4):
        from omi_stt.cpp_runtime import _ParakeetCAPI, _find_parakeet_lib, _render_unknown_tokens
        self._find_parakeet_lib = _find_parakeet_lib
        self._render_unknown_tokens = _render_unknown_tokens
        lib_path = _find_parakeet_lib(auto_install=True, backend="cpu")
        log.info(f"Using parakeet runtime library at: {lib_path}")
        self._capi = _ParakeetCAPI(
            lib_path=lib_path,
            model_path=model_file,
            decoder="tdt",
            backend="cpu",
            threads=threads,
        )

    def transcribe(self, wav_or_samples) -> dict:
        if isinstance(wav_or_samples, (io.BytesIO, bytes)):
            if isinstance(wav_or_samples, bytes):
                data = io.BytesIO(wav_or_samples)
            else:
                data = wav_or_samples
            data.seek(0)
            with wave.open(data, "rb") as wf:
                raw_pcm = wf.readframes(wf.getnframes())
            samples = np.frombuffer(raw_pcm, dtype=np.int16).astype(np.float32) / 32768.0
        elif isinstance(wav_or_samples, np.ndarray):
            samples = wav_or_samples
        else:
            raise ValueError(f"Unsupported audio input type: {type(wav_or_samples)}")

        if len(samples) == 0:
            return {"text": "", "confidence": 0.0}

        try:
            raw_text = self._capi.transcribe_pcm(samples)
            clean_text = self._render_unknown_tokens(raw_text).strip()
            return {"text": clean_text, "confidence": 1.0}
        except Exception as e:
            err_msg = str(e)
            if "empty transcript" in err_msg.lower():
                return {"text": "", "confidence": 0.0}
            log.warning(f"CAPI transcription warning: {e}")
            return {"text": "", "confidence": 0.0}


def get_model_path() -> Path:
    path = Path(OMI_MED_STT_MODEL_PATH)
    if not path.is_absolute():
        path = PROJECT_ROOT / path.relative_to(".")
    return path


def resolve_model_file(model_dir_or_file: Path) -> Path:
    """Find the GGUF model file within directory or return path directly."""
    if model_dir_or_file.is_file():
        return model_dir_or_file

    candidates = [
        model_dir_or_file / "omi-med-stt-v1-q8_0.gguf",
        model_dir_or_file / "omi-healthomi-med-stt-v1" / "omi-med-stt-v1-q8_0.gguf",
    ]
    for c in candidates:
        if c.is_file():
            return c

    # Search recursively for any .gguf file
    gguf_files = list(model_dir_or_file.glob("**/*.gguf"))
    if gguf_files:
        return gguf_files[0]

    # If still not found, check HF cache or resolve via omi_stt
    from omi_stt.cpp_runtime import DEFAULT_GGUF_FILE, DEFAULT_GGUF_REPO, DEFAULT_GGUF_REVISION, _download_or_resolve_gguf
    return _download_or_resolve_gguf(DEFAULT_GGUF_REPO, DEFAULT_GGUF_FILE, DEFAULT_GGUF_REVISION, False)


def load_model():
    """
    Load omi-med-stt pipeline.
    Called once on server startup — model stays resident.
    """
    global _pipeline, _model_load_time
    if _pipeline is not None:
        return _pipeline

    model_path = get_model_path()
    if not model_path.exists():
        raise FileNotFoundError(
            f"omi-med-stt model not found at: {model_path}\n"
            f"Ensure the model folder exists at: {model_path.resolve()}\n"
            f"Download from: https://huggingface.co/omi-health/omi-med-stt-v1"
        )

    log.info(f"Loading omi-med-stt from: {model_path}")
    start = time.time()

    try:
        model_file = resolve_model_file(model_path)
        log.info(f"Resolved STT model file: {model_file}")
        _pipeline = MedSTTPipelineWrapper(model_file=model_file)
        _model_load_time = time.time() - start
        log.info(f"omi-med-stt loaded in {_model_load_time:.1f}s — transcription ready")
    except ImportError as e:
        log.error(f"omi-med-stt import failed: {e}")
        log.error("Run: pip install omi-med-stt")
        raise
    except Exception as e:
        log.error(f"Failed to load omi-med-stt: {e}")
        raise

    return _pipeline


def transcribe_chunk(pcm_bytes: bytes, sample_rate: int = 16000) -> dict:
    """
    Transcribe a single audio chunk.
    Input: raw 16-bit PCM bytes at 16kHz mono.
    Output: { text, confidence, duration_seconds }
    """
    pipeline = load_model()

    if len(pcm_bytes) < 512:
        return {"text": "", "confidence": 0.0, "duration_seconds": 0.0}

    # Convert PCM bytes to float32 numpy array
    samples = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
    duration = len(samples) / sample_rate

    # Write to in-memory WAV — omi-med-stt accepts file path or BytesIO
    wav_buffer = io.BytesIO()
    with wave.open(wav_buffer, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)       # 16-bit
        wf.setframerate(sample_rate)
        wf.writeframes(pcm_bytes)
    wav_buffer.seek(0)

    result = pipeline.transcribe(wav_buffer)

    text = ""
    confidence = 0.0
    if isinstance(result, dict):
        text = result.get("text", "").strip()
        confidence = result.get("confidence", 1.0)
    elif isinstance(result, str):
        text = result.strip()
        confidence = 1.0

    log.debug(f"Transcribed {duration:.1f}s chunk: '{text}'")
    return {
        "text": text,
        "confidence": round(confidence, 3),
        "duration_seconds": round(duration, 2),
    }


def is_model_loaded() -> bool:
    return _pipeline is not None


def get_model_info() -> dict:
    return {
        "model": "omi-health/omi-med-stt-v1",
        "runtime": "cpp",
        "loaded": is_model_loaded(),
        "load_time_seconds": round(_model_load_time, 1) if _model_load_time else None,
        "model_path": str(get_model_path()),
    }
