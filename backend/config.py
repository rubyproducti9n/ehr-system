import os
from pathlib import Path
from dotenv import load_dotenv

# Load from backend/.env.backend — resolve relative to this file
load_dotenv(Path(__file__).parent / ".env.backend")

# Resolve model paths relative to project root (one level above backend/)
PROJECT_ROOT = Path(__file__).parent.parent

# Candidate locations for primary and fallback GGUF files
PRIMARY_CANDIDATES = [
    PROJECT_ROOT / os.getenv("MODEL_PRIMARY", "./model/Qwen2.5-3B-Instruct-Q4_K_M.gguf"),
    PROJECT_ROOT / "model" / "Qwen2.5-3B-Instruct-Q4_K_M.gguf",
    PROJECT_ROOT / "model" / "QWEN2.5-3B-INSTRUCT_Q4_K_M" / "qwen2.5-3b-instruct.Q4_K_M.gguf",
]

FALLBACK_CANDIDATES = [
    PROJECT_ROOT / os.getenv("MODEL_FALLBACK", "./model/Llama-3.2-3B-Instruct-Q4_K_M.gguf"),
    PROJECT_ROOT / "model" / "Llama-3.2-3B-Instruct-Q4_K_M.gguf",
    PROJECT_ROOT / "model" / "Llama-3.2-3b-instruct-q4_k_m" / "llama-3.2-3b-instruct-q4_k_m.gguf",
]

def _resolve_candidate_path(candidates: list[Path]) -> Path:
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return candidates[0]

MODEL_PATHS = {
    "primary": _resolve_candidate_path(PRIMARY_CANDIDATES),
    "fallback": _resolve_candidate_path(FALLBACK_CANDIDATES),
}

def discover_all_models() -> dict[str, dict]:
    """
    Dynamically scans the model directory for:
    1. GGUF format models (.gguf)
    2. HuggingFace Safetensors models (.safetensors directory or files)
    """
    import json
    models = {}
    models_dir = PROJECT_ROOT / "model"

    # Registered GGUF models
    primary_p = MODEL_PATHS["primary"]
    if primary_p.exists():
        models["primary"] = {
            "id": "primary",
            "name": "Qwen 2.5 3B Instruct (Q4_K_M)",
            "format": "gguf",
            "family": "qwen",
            "path": str(primary_p),
            "filename": primary_p.name,
            "size_mb": round(primary_p.stat().st_size / (1024 * 1024), 1),
            "context_window": INFERENCE_CONFIG["n_ctx"],
            "recommended": True,
            "description": "Primary clinical extraction model (GGUF). Fast GPU/CPU inference with llama.cpp.",
        }

    fallback_p = MODEL_PATHS["fallback"]
    if fallback_p.exists():
        models["fallback"] = {
            "id": "fallback",
            "name": "Llama 3.2 3B Instruct (Q4_K_M)",
            "format": "gguf",
            "family": "llama",
            "path": str(fallback_p),
            "filename": fallback_p.name,
            "size_mb": round(fallback_p.stat().st_size / (1024 * 1024), 1),
            "context_window": INFERENCE_CONFIG["n_ctx"],
            "recommended": False,
            "description": "Secondary instruction-tuned fallback model (GGUF). High linguistic robustness.",
        }

    # Discover additional GGUF files in model/
    if models_dir.exists():
        for gguf_file in models_dir.glob("**/*.gguf"):
            # skip already registered primary & fallback
            if gguf_file == primary_p or gguf_file == fallback_p:
                continue
            m_id = gguf_file.stem.lower().replace(" ", "-")
            models[m_id] = {
                "id": m_id,
                "name": f"{gguf_file.stem} (GGUF)",
                "format": "gguf",
                "family": "gguf",
                "path": str(gguf_file),
                "filename": gguf_file.name,
                "size_mb": round(gguf_file.stat().st_size / (1024 * 1024), 1),
                "context_window": INFERENCE_CONFIG["n_ctx"],
                "recommended": False,
                "description": f"Detected GGUF model: {gguf_file.name}",
            }

        # Discover HuggingFace / Safetensors models (directories containing .safetensors)
        for item in models_dir.iterdir():
            if item.is_dir():
                safetensors = list(item.glob("*.safetensors"))
                config_file = item / "config.json"
                if safetensors and config_file.exists():
                    try:
                        cfg = json.loads(config_file.read_text(encoding="utf-8"))
                        arch = (cfg.get("architectures") or ["Model"])[0]
                        model_type = cfg.get("model_type", item.name)
                        total_bytes = sum(f.stat().st_size for f in safetensors)
                        is_causal = any(k in arch.lower() for k in ["causal", "conditional", "generation", "lm"])
                        m_id = item.name.lower()

                        models[m_id] = {
                            "id": m_id,
                            "name": f"{item.name} ({arch})",
                            "format": "safetensors",
                            "family": model_type,
                            "path": str(item),
                            "filename": f"{len(safetensors)} safetensor shard(s)",
                            "size_mb": round(total_bytes / (1024 * 1024), 1),
                            "context_window": cfg.get("max_position_embeddings") or 4096,
                            "recommended": False,
                            "description": f"HuggingFace Safetensors model ({arch}). Loaded via PyTorch / Transformers.",
                            "is_causal_lm": is_causal,
                        }
                    except Exception:
                        pass

    return models

ACTIVE_MODEL_KEY = os.getenv("ACTIVE_MODEL", "primary")
PIPELINE_MODE = os.getenv("PIPELINE_MODE", "modular")  # "all_in_one" (rely on big model for everything) | "modular" (specialized chunks)

INFERENCE_CONFIG = {
    "n_gpu_layers": int(os.getenv("N_GPU_LAYERS", -1)),
    "n_ctx":        int(os.getenv("N_CTX", 2048)),
    "n_threads":    int(os.getenv("N_THREADS", 4)),
    "verbose":      False,   # suppress llama.cpp token spam in console
}

GENERATION_CONFIG = {
    "max_tokens":  int(os.getenv("MAX_TOKENS", 1024)),
    "temperature": float(os.getenv("TEMPERATURE", 0.1)),
    "top_p":       float(os.getenv("TOP_P", 0.9)),
    "stop":        ["</s>", "<|endoftext|>", "<|im_end|>"],
}

SERVER_HOST = os.getenv("HOST", "127.0.0.1")
SERVER_PORT = int(os.getenv("PORT", 8765))
DEFAULT_STORAGE_ROOT = (PROJECT_ROOT / "docs").resolve()

_raw_storage = os.getenv("STORAGE_ROOT", "").strip()
if _raw_storage:
    _storage_path = Path(_raw_storage)
    if not _storage_path.is_absolute():
        STORAGE_ROOT = str((PROJECT_ROOT / _storage_path).resolve())
    else:
        STORAGE_ROOT = str(_storage_path.resolve())
else:
    STORAGE_ROOT = str(DEFAULT_STORAGE_ROOT)


def get_active_model_path() -> Path:
    all_models = discover_all_models()
    if ACTIVE_MODEL_KEY in all_models:
        return Path(all_models[ACTIVE_MODEL_KEY]["path"])
    path = MODEL_PATHS.get(ACTIVE_MODEL_KEY, MODEL_PATHS["primary"])
    if not path.exists():
        raise FileNotFoundError(
            f"Model file not found: {path}\n"
            f"Ensure the GGUF file is placed at: {path.resolve()}"
        )
    return path


def get_model_info() -> dict:
    """Returns model metadata for the health check endpoint."""
    all_models = discover_all_models()
    primary_path = MODEL_PATHS.get("primary", Path())
    fallback_path = MODEL_PATHS.get("fallback", Path())
    primary_exists = primary_path.exists()
    fallback_exists = fallback_path.exists()
    primary_size_mb = round(primary_path.stat().st_size / (1024 * 1024), 1) if primary_exists else 0
    fallback_size_mb = round(fallback_path.stat().st_size / (1024 * 1024), 1) if fallback_exists else 0
    
    active_path_str = str(MODEL_PATHS.get(ACTIVE_MODEL_KEY, ""))
    if ACTIVE_MODEL_KEY in all_models:
        active_path_str = all_models[ACTIVE_MODEL_KEY]["path"]

    return {
        "active_model": ACTIVE_MODEL_KEY,
        "active_model_path": active_path_str,
        "primary_model_available": primary_exists,
        "fallback_model_available": fallback_exists,
        "primary_size_mb": primary_size_mb,
        "fallback_size_mb": fallback_size_mb,
        "n_gpu_layers": INFERENCE_CONFIG["n_gpu_layers"],
        "n_ctx": INFERENCE_CONFIG["n_ctx"],
        "n_threads": INFERENCE_CONFIG["n_threads"],
    }


OMI_MED_STT_MODEL_PATH = os.getenv(
    "OMI_MED_STT_MODEL_PATH",
    str(PROJECT_ROOT / "model" / "omi-med-stt-v1")
)
TRANSCRIPTION_HOST = os.getenv("TRANSCRIPTION_HOST", "127.0.0.1")
TRANSCRIPTION_PORT = int(os.getenv("TRANSCRIPTION_PORT", "8000"))
TRANSCRIPTION_CHUNK_SECONDS = float(os.getenv("TRANSCRIPTION_CHUNK_SECONDS", "2.0"))

EMBEDDING_MODEL_PATH = os.getenv(
    "EMBEDDING_MODEL_PATH",
    str(PROJECT_ROOT / "model" / "gemma-2-embedding")
)
CHROMA_DB_PATH = os.getenv(
    "CHROMA_DB_PATH",
    str(PROJECT_ROOT / "backend" / "chroma_db")
)
EMBEDDING_LAZY_LOAD = os.getenv("EMBEDDING_LAZY_LOAD", "true").lower() == "true"
SEARCH_TOP_K = int(os.getenv("SEARCH_TOP_K", "10"))
SEARCH_MIN_SCORE = float(os.getenv("SEARCH_MIN_SCORE", "0.35"))

GATORTRON_ONNX_PATH = os.getenv(
    "GATORTRON_ONNX_PATH",
    str(PROJECT_ROOT / "model" / "gatortron-onnx")
)
GATORTRON_IDLE_UNLOAD_SECONDS = int(os.getenv("GATORTRON_IDLE_UNLOAD_SECONDS", "600"))
NER_MIN_CONFIDENCE = float(os.getenv("NER_MIN_CONFIDENCE", "0.70"))



