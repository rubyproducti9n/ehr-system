"""
EHR Platform — Local LLM Inference Server
Runs on 127.0.0.1:8765 (localhost only — never expose to network)
Start with: python backend/server.py
"""

import time
import logging
import base64
import signal
import sys
import os
import shutil
import uuid
import io
import ctypes
from datetime import datetime
from pathlib import Path
from contextlib import asynccontextmanager
from typing import Any, List

# Fix for PaddleOCR with protobuf >= 4 / 6
os.environ["PROTOCOL_BUFFERS_PYTHON_IMPLEMENTATION"] = "python"

# ---------------------------------------------------------------------------
# Windows DLL directory bootstrap for llama_cpp + CUDA runtime
# ---------------------------------------------------------------------------
if sys.platform == "win32":
    _site_pkgs = Path(__file__).resolve().parent / "venv" / "Lib" / "site-packages"
    _dll_dirs = [
        _site_pkgs / "llama_cpp" / "lib",
        _site_pkgs / "nvidia" / "cuda_runtime" / "bin",
        _site_pkgs / "nvidia" / "cublas" / "bin",
        _site_pkgs / "nvidia" / "cuda_nvrtc" / "bin",
    ]
    for _d in _dll_dirs:
        if _d.exists():
            try:
                os.add_dll_directory(str(_d))
            except Exception:
                pass
            os.environ["PATH"] = f"{_d};" + os.environ.get("PATH", "")

    # Pre-load CUDA dependencies in order so Win32 dlopen resolves cublasLt & cublas cleanly
    _preload_dlls = [
        _site_pkgs / "nvidia" / "cuda_runtime" / "bin" / "cudart64_12.dll",
        _site_pkgs / "nvidia" / "cublas" / "bin" / "cublasLt64_12.dll",
        _site_pkgs / "nvidia" / "cublas" / "bin" / "cublas64_12.dll",
    ]
    for _dll in _preload_dlls:
        if _dll.exists():
            try:
                ctypes.windll.kernel32.LoadLibraryW(str(_dll))
            except Exception:
                pass

from fastapi import FastAPI, HTTPException, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from llama_cpp import Llama
from PIL import Image

import config
from config import (
    get_active_model_path,
    get_model_info,
    INFERENCE_CONFIG,
    GENERATION_CONFIG,
    SERVER_HOST,
    SERVER_PORT,
    STORAGE_ROOT,
)
from prompts import SYSTEM_PROMPT, classify_prompt, PROMPT_ROUTER
from validator import parse_and_validate, null_undefined_fields
from ocr_engine import run_ocr
from ocr_gemini import run_gemini_extraction, get_api_key, DEFAULT_GEMINI_MODEL, SUPPORTED_GEMINI_MODELS

# ---------------------------------------------------------------------------
# Logging — minimal, no patient data in logs
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("ehr-llm")


def handle_sigterm(signum, frame):
    log.info("Received shutdown signal — stopping server gracefully")
    sys.exit(0)


signal.signal(signal.SIGTERM, handle_sigterm)

# ---------------------------------------------------------------------------
# Global model instance & dynamic runtime model loader (GGUF & Safetensors)
# ---------------------------------------------------------------------------
llm: Any = None
loaded_model_key: str | None = None
loaded_model_format: str = "gguf"  # "gguf" or "safetensors"
hf_tokenizer: Any = None


def get_model(requested_key: str | None = None) -> Any:
    """
    Returns the loaded model (either Llama instance for GGUF or HF model for Safetensors).
    If requested_key is provided or defaults to ACTIVE_MODEL_KEY, switches model dynamically.
    """
    global llm, loaded_model_key, loaded_model_format, hf_tokenizer
    all_models = config.discover_all_models()

    target_key = requested_key or config.ACTIVE_MODEL_KEY
    if target_key not in all_models:
        # Fallback check
        target_key = "primary" if "primary" in all_models else list(all_models.keys())[0]

    model_meta = all_models[target_key]
    model_format = model_meta.get("format", "gguf")
    target_path = Path(model_meta["path"])

    if llm is None or loaded_model_key != target_key:
        if llm is not None:
            log.info(f"Unloading previous model '{loaded_model_key}' to free memory...")
            try:
                del llm
                if hf_tokenizer is not None:
                    del hf_tokenizer
                    hf_tokenizer = None
            except Exception:
                pass
            import gc
            gc.collect()

        start = time.time()
        if model_format == "safetensors":
            log.info(f"Loading HuggingFace Safetensors model ({target_key}) from: {target_path}")
            import torch
            from transformers import AutoTokenizer, AutoModelForCausalLM

            hf_tokenizer = AutoTokenizer.from_pretrained(str(target_path))
            llm = AutoModelForCausalLM.from_pretrained(
                str(target_path),
                dtype=torch.bfloat16,
                low_cpu_mem_usage=True,
            )
            loaded_model_format = "safetensors"
            loaded_model_key = target_key
            log.info(f"Safetensors model ({target_key}) loaded in {time.time() - start:.1f}s")
        else:
            log.info(f"Loading local GGUF LLM ({target_key}): {target_path.name}")
            log.info(f"GPU layers: {INFERENCE_CONFIG['n_gpu_layers']} | "
                     f"Context: {INFERENCE_CONFIG['n_ctx']} | "
                     f"Threads: {INFERENCE_CONFIG['n_threads']}")
            llm = Llama(
                model_path=str(target_path),
                n_gpu_layers=INFERENCE_CONFIG["n_gpu_layers"],
                n_ctx=INFERENCE_CONFIG["n_ctx"],
                n_threads=INFERENCE_CONFIG["n_threads"],
                verbose=INFERENCE_CONFIG["verbose"],
            )
            loaded_model_format = "gguf"
            loaded_model_key = target_key
            log.info(f"GGUF Model ({target_key}) loaded in {time.time() - start:.1f}s")

    return llm


def generate_chat_response(messages: list[dict], max_tokens: int = 1024, temperature: float = 0.05, top_p: float = 0.9, stop: list[str] | None = None) -> tuple[str, dict]:
    """
    Unified chat generation adapter that transparently works across:
    - llama_cpp.Llama (GGUF)
    - transformers.AutoModelForCausalLM (Safetensors)
    Returns: (output_text, usage_dict)
    """
    global llm, loaded_model_format, hf_tokenizer
    if stop is None:
        stop = GENERATION_CONFIG["stop"]

    if loaded_model_format == "safetensors":
        import torch
        prompt_text = ""
        try:
            prompt_text = hf_tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        except Exception:
            # Fallback text representation if chat template not supported
            for m in messages:
                prompt_text += f"\n<|{m['role']}|>\n{m['content']}"
            prompt_text += "\n<|assistant|>\n"

        inputs = hf_tokenizer(prompt_text, return_tensors="pt")
        prompt_token_count = inputs["input_ids"].shape[1]
        
        # When running on CPU in bfloat16, cap max_new_tokens to avoid memory pressure and long hangs
        effective_max_tokens = min(max_tokens, 150)
        with torch.no_grad():
            outputs = llm.generate(
                **inputs,
                max_new_tokens=effective_max_tokens,
                temperature=max(temperature, 0.01),
                top_p=top_p,
                do_sample=temperature > 0.05,
            )
        output_token_count = outputs[0].shape[0] - prompt_token_count
        raw_output = hf_tokenizer.decode(outputs[0][prompt_token_count:], skip_special_tokens=True).strip()
        usage = {
            "prompt_tokens": prompt_token_count,
            "completion_tokens": output_token_count,
            "total_tokens": prompt_token_count + output_token_count,
        }
        return raw_output, usage
    else:
        # GGUF / Llama.cpp inference
        res = llm.create_chat_completion(
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            stop=stop,
        )
        raw_output = res["choices"][0]["message"]["content"]
        usage = res.get("usage", {})
        return raw_output, usage


@asynccontextmanager
async def lifespan(app: FastAPI):
    import config
    docs_path = Path(config.STORAGE_ROOT)
    docs_path.mkdir(parents=True, exist_ok=True)
    log.info(f"Docs folder ready: {docs_path}")

    # Preload embedding model on startup to avoid cold-load timeout on first search
    try:
        from embedding_engine import load_embedding_model
        log.info("Preloading Gemma 2 embedding model...")
        load_embedding_model()
        log.info("Embedding model ready")
    except Exception as e:
        log.warning(f"Embedding model preload failed (will load on first search): {e}")

    log.info("Server ready — model will load on first extraction request")
    yield
    global llm
    llm = None
    log.info("Server stopped")


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(
    title="EHR Local LLM Server",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow only the Next.js dev server and production domain
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ],
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type", "x-user-email"],
)

# Static file serving for patient documents
Path(STORAGE_ROOT).mkdir(parents=True, exist_ok=True)
try:
    app.mount("/patient-docs", StaticFiles(directory=STORAGE_ROOT), name="patient-docs")
    log.info(f"Serving patient docs from: {STORAGE_ROOT}")
except Exception as e:
    log.warning(f"StaticFiles mount warning: {e}")


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------
class ExtractRequest(BaseModel):
    text: str                    # OCR-extracted text from the document
    document_type: str = "auto"  # "auto" triggers classification first
    model: str | None = None     # optional model override ("primary", "fallback", "qwen2.5-3b", "llama-3.2-3b")


class ExtractResponse(BaseModel):
    model_config = {"protected_namespaces": ()}
    success: bool
    document_type: str
    data: dict[str, Any] | None
    raw_response: str | None     # included for dev debugging only
    inference_time_ms: int
    model_used: str
    error: str | None = None


class OcrRequest(BaseModel):
    image_base64: str      # base64-encoded image bytes
    filename: str          # original filename for logging only — never stored


class OcrResponse(BaseModel):
    success: bool
    text: str
    lines: list[dict]
    avg_confidence: float
    low_confidence_warning: bool
    quality: dict | None = None               # ← new, optional
    preprocessing_applied: list[str] | None = None   # ← new, optional
    ner_entities: list | None = None
    ner_summary: dict | None = None
    error: str | None = None



# ---------------------------------------------------------------------------
# Health check endpoint
# ---------------------------------------------------------------------------
@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": llm is not None,
        "model": get_model_info(),
        "ocr_available": True,
    }


# ---------------------------------------------------------------------------
# Core extraction endpoint
# ---------------------------------------------------------------------------
@app.post("/extract", response_model=ExtractResponse)
def extract(req: ExtractRequest):
    if not req.text or len(req.text.strip()) < 10:
        raise HTTPException(status_code=400, detail="Text too short to extract from")

    target_key = None
    if req.model:
        m = req.model.lower()
        if "llama" in m or m == "fallback":
            target_key = "fallback"
        elif "qwen" in m or m == "primary":
            target_key = "primary"

    model = get_model(target_key)

    # Cap input to avoid exceeding context window
    # Reserve 2048 tokens for prompt template + response
    MAX_INPUT_CHARS = (INFERENCE_CONFIG["n_ctx"] - 2048) * 3  # ~3 chars per token estimate
    input_text = req.text[:MAX_INPUT_CHARS]

    model_info = get_model_info()
    start = time.time()

    try:
        # Step 1: Classify if document_type is "auto"
        doc_type = req.document_type
        if doc_type == "auto":
            log.info("Classifying document type...")
            classify_raw, _ = generate_chat_response(
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": classify_prompt(input_text)},
                ],
                max_tokens=64,           # classification needs very few tokens
                temperature=0.05,        # near-deterministic for classification
                top_p=GENERATION_CONFIG["top_p"],
                stop=GENERATION_CONFIG["stop"],
            )
            classify_data = parse_and_validate(classify_raw)
            doc_type = classify_data.get("document_type", "other")
            log.info(f"Classified as: {doc_type} "
                     f"(confidence: {classify_data.get('confidence', 'unknown')})")

        # Step 2: Route to the correct extraction prompt
        prompt_fn = PROMPT_ROUTER.get(doc_type, PROMPT_ROUTER["other"])
        extraction_prompt = prompt_fn(input_text)

        # Step 3: Run extraction
        log.info(f"Running extraction for document type: {doc_type}")
        raw_output, _ = generate_chat_response(
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": extraction_prompt},
            ],
            max_tokens=GENERATION_CONFIG["max_tokens"],
            temperature=GENERATION_CONFIG["temperature"],
            top_p=GENERATION_CONFIG["top_p"],
            stop=GENERATION_CONFIG["stop"],
        )

        # Step 4: Parse and normalize
        parsed = parse_and_validate(raw_output)
        normalized = null_undefined_fields(parsed)

        elapsed_ms = int((time.time() - start) * 1000)
        log.info(f"Extraction complete in {elapsed_ms}ms")

        return ExtractResponse(
            success=True,
            document_type=doc_type,
            data=normalized,
            raw_response=raw_output,  # remove in production promotion
            inference_time_ms=elapsed_ms,
            model_used=model_info["active_model_path"],
        )

    except ValueError as e:
        elapsed_ms = int((time.time() - start) * 1000)
        log.warning(f"Validation error: {e}")
        return ExtractResponse(
            success=False,
            document_type=doc_type,
            data=None,
            raw_response=None,
            inference_time_ms=elapsed_ms,
            model_used=model_info["active_model_path"],
            error=str(e),
        )

    except Exception as e:
        elapsed_ms = int((time.time() - start) * 1000)
        error_msg = str(e)
        # Client disconnected mid-inference — log and continue, don't crash
        if "disconnect" in error_msg.lower() or "connection" in error_msg.lower():
            log.warning(f"Client disconnected during inference after {elapsed_ms}ms — server continuing")
            return ExtractResponse(
                success=False,
                document_type=doc_type,
                data=None,
                raw_response=None,
                inference_time_ms=elapsed_ms,
                model_used=model_info["active_model_path"],
                error="Client disconnected before inference completed",
            )
        log.error(f"Inference error: {e}")
        raise HTTPException(status_code=500, detail=f"Inference failed: {error_msg}")


# ---------------------------------------------------------------------------
# OCR endpoint
# ---------------------------------------------------------------------------
@app.post("/ocr", response_model=OcrResponse)
def ocr_endpoint(req: OcrRequest):
    """
    Accepts a base64-encoded image, runs PaddleOCR, returns extracted text.
    Image bytes are processed in memory and immediately discarded — not saved to disk.
    """
    try:
        # Decode base64 — strip data URI prefix if present
        b64 = req.image_base64
        if "," in b64:
            b64 = b64.split(",", 1)[1]

        image_bytes = base64.b64decode(b64)
        log.info(f"OCR request received — {len(image_bytes) / 1024:.1f} KB image")

        result = run_ocr(image_bytes)

        return OcrResponse(
            success=True,
            text=result["text"],
            lines=result["lines"],
            avg_confidence=result["avg_confidence"],
            low_confidence_warning=result["low_confidence_warning"],
            quality=result.get("quality"),
            preprocessing_applied=result.get("preprocessing_applied"),
            ner_entities=result.get("ner_entities"),
            ner_summary=result.get("ner_summary"),
        )

    except ValueError as e:
        log.warning(f"OCR decode error: {e}")
        return OcrResponse(
            success=False,
            text="",
            lines=[],
            avg_confidence=0.0,
            low_confidence_warning=True,
            error=str(e),
        )

    except Exception as e:
        log.error(f"OCR error: {e}")
        raise HTTPException(status_code=500, detail=f"OCR failed: {str(e)}")


# ---------------------------------------------------------------------------
# Model management & selection endpoints — dynamic live switching
# ---------------------------------------------------------------------------
@app.get("/models")
def list_models():
    """
    Returns available local models, metadata, format (GGUF / Safetensors),
    and currently active model.
    """
    global loaded_model_key, loaded_model_format
    all_discovered = config.discover_all_models()
    
    models = []
    for m_id, m_data in all_discovered.items():
        is_active = config.ACTIVE_MODEL_KEY == m_id
        is_loaded = loaded_model_key == m_id
        models.append({
            "id": m_id,
            "name": m_data.get("name", m_id),
            "format": m_data.get("format", "gguf"),
            "family": m_data.get("family", "llm"),
            "filename": m_data.get("filename", Path(m_data["path"]).name),
            "path": m_data.get("path"),
            "available": True,
            "size_mb": m_data.get("size_mb", 0),
            "context_window": m_data.get("context_window", config.INFERENCE_CONFIG["n_ctx"]),
            "is_active": is_active,
            "is_loaded": is_loaded,
            "recommended": m_data.get("recommended", False),
            "description": m_data.get("description", f"Local {m_data.get('format', 'GGUF').upper()} model."),
            "is_causal_lm": m_data.get("is_causal_lm", True),
        })

    # Additional engines available for testing/benchmarking
    ocr_engines = [
        {
            "id": "paddle",
            "name": "PaddleOCR (Local Engine)",
            "type": "local",
            "available": True,
            "speed": "Fast (GPU/CPU)",
            "description": "On-device OCR with adaptive deskew, contrast binarization, and local bounding box extraction.",
        },
        {
            "id": "direct_llm",
            "name": "Direct LLM Extraction (All-In-One)",
            "type": "local",
            "available": True,
            "speed": "End-to-End LLM",
            "description": "Bypasses standalone OCR; directly feeds clinical transcript / document text to the unified model for end-to-end extraction.",
        },
        {
            "id": "gemini",
            "name": "Gemini 2.5/3.8 Flash (Cloud Vision)",
            "type": "cloud",
            "available": bool(os.getenv("GEMINI_API_KEY", "")),
            "speed": "Cloud Latency (~1-3s)",
            "description": "Multimodal cloud extraction directly from high-resolution imagery.",
        },
    ]

    ner_engines = [
        {
            "id": "rules",
            "name": "Clinical Pattern Matching (Local Rules)",
            "type": "local",
            "available": True,
            "speed": "Instant (<5ms)",
            "description": "Regex & pharmacological taxonomy matching for Indian medications, dosages, and frequencies.",
        },
        {
            "id": "direct_llm",
            "name": "Native LLM Reasoning (All-In-One)",
            "type": "local",
            "available": True,
            "speed": "Zero Additional Latency",
            "description": "Relies entirely on the LLM's clinical weights for entity extraction, dosage parsing, and diagnosis categorization.",
        },
        {
            "id": "gatortron",
            "name": "GatorTron ONNX (Clinical BERT)",
            "type": "local",
            "available": Path(config.GATORTRON_ONNX_PATH).exists(),
            "speed": "Moderate (~50-150ms)",
            "description": "Deep transformer NER trained on clinical notes and discharge summaries.",
        },
    ]

    return {
        "status": "ok",
        "active_model": config.ACTIVE_MODEL_KEY,
        "currently_loaded": loaded_model_key,
        "loaded_format": loaded_model_format,
        "models": models,
        "ocr_engines": ocr_engines,
        "ner_engines": ner_engines,
        "hardware_offload": "GPU" if config.INFERENCE_CONFIG["n_gpu_layers"] == -1 else "CPU",
        "pipeline_mode": getattr(config, "PIPELINE_MODE", "modular"),
    }


@app.post("/models/select")
def select_model(body: dict):
    """
    Dynamically switches the active local LLM (GGUF or Safetensors) at runtime
    without needing a server restart, and also persists the selection to .env.backend.
    Usage: POST /models/select {"model": "primary" | "fallback" | "gemma-3-4b-it"}
    """
    global loaded_model_key, loaded_model_format
    target_raw = body.get("model", "").strip()
    all_discovered = config.discover_all_models()

    target = None
    target_lower = target_raw.lower()
    for m_id in all_discovered:
        if m_id.lower() == target_lower or target_lower in m_id.lower():
            target = m_id
            break

    if not target:
        if "llama" in target_lower or target_lower == "fallback":
            target = "fallback"
        elif "qwen" in target_lower or target_lower == "primary":
            target = "primary"
        else:
            raise HTTPException(
                status_code=400,
                detail=f"Unknown model '{target_raw}'. Available: {list(all_discovered.keys())}"
            )

    # 1. Update runtime configuration
    config.ACTIVE_MODEL_KEY = target

    # 2. Persist to .env.backend
    try:
        env_path = Path(__file__).parent / ".env.backend"
        if env_path.exists():
            lines = env_path.read_text(encoding="utf-8").splitlines()
            updated = []
            for line in lines:
                if line.startswith("ACTIVE_MODEL="):
                    updated.append(f"ACTIVE_MODEL={target}")
                else:
                    updated.append(line)
            env_path.write_text("\n".join(updated), encoding="utf-8")
    except Exception as e:
        log.warning(f"Could not persist ACTIVE_MODEL to .env.backend: {e}")

    # 3. Load or switch model into memory immediately
    start_time = time.time()
    get_model(target)
    switch_time_ms = int((time.time() - start_time) * 1000)

    # 4. Optional pipeline mode update
    if "pipeline_mode" in body:
        new_mode = body["pipeline_mode"]
        if new_mode in ["all_in_one", "modular"]:
            config.PIPELINE_MODE = new_mode

    return {
        "success": True,
        "active_model": target,
        "loaded_model": loaded_model_key,
        "loaded_format": loaded_model_format,
        "switch_time_ms": switch_time_ms,
        "pipeline_mode": getattr(config, "PIPELINE_MODE", "modular"),
        "message": f"Successfully switched active local model to '{target}' ({loaded_model_format.upper()}).",
    }


@app.post("/pipeline-mode")
def set_pipeline_mode(body: dict):
    """
    Toggles the extraction pipeline architecture:
    - 'all_in_one': Large LLM (>=4B) handles OCR text extraction, clinical categorization, and NER directly
    - 'modular': Multi-engine pipeline using dedicated specialized micro-models (PaddleOCR + Regex/GatorTron NER + LLM)
    """
    mode = body.get("mode", "modular")
    if mode not in ["all_in_one", "modular"]:
        raise HTTPException(status_code=400, detail="mode must be 'all_in_one' or 'modular'")
    config.PIPELINE_MODE = mode
    try:
        env_path = Path(__file__).parent / ".env.backend"
        if env_path.exists():
            lines = env_path.read_text(encoding="utf-8").splitlines()
            updated = []
            found = False
            for line in lines:
                if line.startswith("PIPELINE_MODE="):
                    updated.append(f"PIPELINE_MODE={mode}")
                    found = True
                else:
                    updated.append(line)
            if not found:
                updated.append(f"PIPELINE_MODE={mode}")
            env_path.write_text("\n".join(updated), encoding="utf-8")
    except Exception as e:
        log.warning(f"Could not persist PIPELINE_MODE to .env.backend: {e}")
    return {
        "success": True,
        "pipeline_mode": mode,
        "message": f"Pipeline mode set to '{mode}'.",
    }


@app.post("/switch-model")
def switch_model(body: dict):
    """Legacy endpoint backward compatibility."""
    return select_model(body)


# ---------------------------------------------------------------------------
# Dev Benchmark & Comparison Playground Endpoint
# ---------------------------------------------------------------------------
class BenchmarkRequest(BaseModel):
    text: str | None = None
    image_base64: str | None = None
    llm_model: str = "primary"             # "primary" (Qwen) | "fallback" (Llama)
    ocr_engine: str = "paddle"             # "paddle" | "gemini"
    ner_engine: str = "rules"              # "rules" | "gatortron" | "none"


@app.post("/dev/benchmark")
def run_benchmark(req: BenchmarkRequest):
    """
    Executes a structured benchmark across selected components:
    - Measures OCR processing time & character extraction
    - Measures LLM inference latency & token speed
    - Measures NER latency & entity count
    - Returns side-by-side metrics and extraction output
    """
    timings = {}
    total_start = time.time()
    text = (req.text or "").strip()
    ocr_result = None

    # Step 1: Run OCR if image provided or requested
    if req.image_base64:
        ocr_start = time.time()
        b64 = req.image_base64
        if "," in b64:
            b64 = b64.split(",", 1)[1]
        try:
            image_bytes = base64.b64decode(b64)
            if req.ocr_engine == "gemini":
                from ocr_gemini import extract_clinical_data_gemini
                gemini_res = extract_clinical_data_gemini(image_bytes, mime_type="image/jpeg")
                ocr_time_ms = int((time.time() - ocr_start) * 1000)
                timings["ocr_ms"] = ocr_time_ms
                timings["total_ms"] = int((time.time() - total_start) * 1000)
                return {
                    "success": True,
                    "engine_pipeline": {
                        "ocr": "gemini",
                        "llm": req.llm_model,
                        "ner": req.ner_engine,
                    },
                    "timings": timings,
                    "ocr_summary": {
                        "lines_count": 0,
                        "char_count": len(str(gemini_res.get("data", ""))),
                        "confidence": 0.95,
                    },
                    "extracted_data": gemini_res.get("data"),
                    "raw_response": gemini_res.get("raw_response"),
                    "ner_entities": [],
                }
            else:
                ocr_data = run_ocr(image_bytes)
                timings["ocr_ms"] = int((time.time() - ocr_start) * 1000)
                text = ocr_data.get("text", "")
                ocr_result = {
                    "lines_count": len(ocr_data.get("lines", [])),
                    "char_count": len(text),
                    "confidence": ocr_data.get("avg_confidence", 0.0),
                    "preprocessing": ocr_data.get("preprocessing_applied", []),
                }
        except Exception as e:
            log.error(f"Benchmark OCR error: {e}")
            return {
                "success": False,
                "error": f"OCR failed: {str(e)}",
                "timings": {"ocr_ms": int((time.time() - ocr_start) * 1000)},
            }

    if not text:
        return {
            "success": False,
            "error": "No clinical text provided or extracted to run inference on.",
        }

    # Step 2: Run NER
    ner_entities = []
    if req.ner_engine and req.ner_engine not in ["none", "direct_llm"]:
        ner_start = time.time()
        try:
            from ner_engine import run_ner as do_ner
            ner_entities = do_ner(text)
        except Exception as e:
            log.warning(f"Benchmark NER error: {e}")
        timings["ner_ms"] = int((time.time() - ner_start) * 1000)
    else:
        timings["ner_ms"] = 0

    # Step 3: Run LLM Inference (Supports GGUF & Safetensors)
    all_discovered = config.discover_all_models()
    llm_key = req.llm_model or config.ACTIVE_MODEL_KEY
    if llm_key not in all_discovered:
        for k in all_discovered:
            if k.lower() in llm_key.lower() or llm_key.lower() in k.lower():
                llm_key = k
                break
        else:
            llm_key = "primary" if "primary" in all_discovered else list(all_discovered.keys())[0]

    llm_start = time.time()
    try:
        model = get_model(llm_key)
        MAX_INPUT_CHARS = (INFERENCE_CONFIG["n_ctx"] - 2048) * 3
        input_text = text[:MAX_INPUT_CHARS]

        # Classification
        classify_raw, _ = generate_chat_response(
            messages=[
                {"role": "user", "content": "Classify this clinical text into: prescription, lab_report, discharge_summary, opd_case_paper, or other.\nReturn JSON: {\"document_type\": \"...\"}\nText:\n" + input_text[:500]},
            ],
            max_tokens=48,
            temperature=0.05,
            top_p=GENERATION_CONFIG["top_p"],
            stop=GENERATION_CONFIG["stop"],
        )
        classify_data = parse_and_validate(classify_raw)
        doc_type = classify_data.get("document_type", "prescription")

        # Extraction with focused prompt for fast benchmarking
        benchmark_prompt = (
            f"You are a clinical document extractor. Extract patient, vitals, medications, and diagnosis from the medical text.\n"
            f"Document text:\n{input_text}\n\n"
            f"Return ONLY a valid JSON object matching this schema:\n"
            f"{{\n"
            f'  "document_type": "{doc_type}",\n'
            f'  "patient_name": {{"value": null, "confidence": "high"}},\n'
            f'  "doctor_name": {{"value": null, "confidence": "high"}},\n'
            f'  "date": {{"value": null, "confidence": "high"}},\n'
            f'  "diagnosis": {{"value": null, "confidence": "high"}},\n'
            f'  "medications": [\n'
            f'    {{"name": null, "dosage": null, "frequency": null, "duration": null}}\n'
            f'  ]\n'
            f"}}"
        )
        raw_output, usage = generate_chat_response(
            messages=[
                {"role": "user", "content": benchmark_prompt},
            ],
            max_tokens=GENERATION_CONFIG["max_tokens"],
            temperature=GENERATION_CONFIG["temperature"],
            top_p=GENERATION_CONFIG["top_p"],
            stop=GENERATION_CONFIG["stop"],
        )
        parsed = parse_and_validate(raw_output)
        normalized = null_undefined_fields(parsed)
        timings["llm_ms"] = int((time.time() - llm_start) * 1000)
    except Exception as e:
        log.error(f"Benchmark LLM error: {e}")
        return {
            "success": False,
            "error": f"LLM inference error: {str(e)}",
            "timings": timings,
        }

    timings["total_ms"] = int((time.time() - total_start) * 1000)

    # Calculate token generation metrics
    prompt_tokens = usage.get("prompt_tokens", 0)
    completion_tokens = usage.get("completion_tokens", 0)
    tok_per_sec = round(completion_tokens / (timings["llm_ms"] / 1000.0), 1) if timings["llm_ms"] > 0 else 0

    return {
        "success": True,
        "engine_pipeline": {
            "llm": {
                "id": llm_key,
                "name": all_discovered.get(llm_key, {}).get("name", llm_key),
                "format": loaded_model_format.upper(),
                "tokens_prompt": prompt_tokens,
                "tokens_completion": completion_tokens,
                "tokens_per_sec": tok_per_sec,
            },
            "ocr": req.ocr_engine,
            "ner": req.ner_engine,
        },
        "document_type": doc_type,
        "timings": timings,
        "ocr_summary": ocr_result,
        "ner_summary": {
            "count": len(ner_entities),
            "drugs_found": [e["text"] for e in ner_entities if e.get("type") == "DRUG"],
            "dosages_found": [e["text"] for e in ner_entities if e.get("type") == "DOSAGE"],
            "diagnoses_found": [e["text"] for e in ner_entities if e.get("type") == "DIAGNOSIS"],
        },
        "ner_entities": ner_entities,
        "extracted_data": normalized,
        "raw_response": raw_output,
    }


# ---------------------------------------------------------------------------
# System info endpoint — detects platform, default paths, and hardware specs
# ---------------------------------------------------------------------------
@app.get("/system-info")
def system_info():
    try:
        home = Path.home()
        docs = home / "Documents"
        project_docs = str(Path(__file__).parent.parent / "docs")
        username = os.environ.get("USERNAME") or os.environ.get("USER") or home.name

        # Hardware spec detection
        import psutil
        mem = psutil.virtual_memory()
        total_ram_gb = round(mem.total / (1024**3), 1)
        avail_ram_gb = round(mem.available / (1024**3), 1)
        cpu_cores = psutil.cpu_count() or 1

        # CPU Name detection
        cpu_name = "Unknown CPU"
        try:
            import winreg
            key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0")
            cpu_val, _ = winreg.QueryValueEx(key, "ProcessorNameString")
            cpu_name = cpu_val.strip()
        except Exception:
            import platform
            cpu_name = platform.processor() or "Unknown CPU"

        # GPU & VRAM detection via nvidia-smi / torch
        gpu_detected = False
        gpu_name = None
        gpu_vram_gb = 0.0
        try:
            import subprocess
            out = subprocess.check_output(
                "nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits",
                shell=True,
                text=True,
                stderr=subprocess.DEVNULL
            ).strip()
            if out:
                first_gpu = out.splitlines()[0]
                parts = first_gpu.split(",")
                gpu_name = parts[0].strip()
                gpu_vram_mb = float(parts[1].strip())
                gpu_vram_gb = round(gpu_vram_mb / 1024, 1)
                gpu_detected = True
        except Exception:
            try:
                import torch
                if torch.cuda.is_available():
                    gpu_detected = True
                    gpu_name = torch.cuda.get_device_name(0)
                    props = torch.cuda.get_device_properties(0)
                    gpu_vram_gb = round(props.total_memory / (1024**3), 1)
            except Exception:
                pass

        model_info = get_model_info()
        has_local_model = bool(model_info.get("primary_model_available") or model_info.get("fallback_model_available"))

        # Requirements:
        # Minimum configuration requirement to enable local LLM: 16 GB RAM and 6 GB VRAM detected
        # 1. CPU: Modern multi-core CPU (Core i5/i7/i9, Core Ultra, Core 5/7/9, Ryzen 5/7/9, Apple Silicon, or >= 6 cores)
        name_lower = cpu_name.lower()
        is_cpu_supported = any(x in name_lower for x in ["ryzen 5", "ryzen 7", "ryzen 9", "threadripper", "i5", "i7", "i9", "core 5", "core 7", "core 9", "xeon", "ultra 5", "ultra 7", "ultra 9", "m1", "m2", "m3", "m4"]) or (cpu_cores >= 6)

        # 2. RAM: >= 16 GB (threshold >= 15.0)
        is_ram_supported = total_ram_gb >= 15.0

        # 3. VRAM: >= 6 GB (threshold >= 5.5)
        is_vram_supported = gpu_vram_gb >= 5.5

        is_hardware_supported = is_cpu_supported and is_ram_supported and is_vram_supported
        is_ready = is_hardware_supported and has_local_model

        missing_requirements = []
        if not is_cpu_supported:
            missing_requirements.append(f"Compatible multi-core CPU ({cpu_name})")
        if not is_ram_supported:
            missing_requirements.append(f"16 GB RAM ({total_ram_gb} GB detected)")
        if not is_vram_supported:
            missing_requirements.append(f"6 GB VRAM ({gpu_vram_gb} GB detected)" if gpu_detected else "6 GB Dedicated GPU VRAM")

        if not is_hardware_supported:
            recommendation_reason = f"Device does not meet minimum specs: requires 16 GB RAM and 6 GB VRAM. (Missing: {', '.join(missing_requirements)})."
        elif not has_local_model:
            recommendation_reason = "Hardware compatible, but local model weights (.gguf) are not found in model directory."
        else:
            recommendation_reason = f"Hardware compatible ({cpu_name}, {total_ram_gb} GB RAM, {gpu_vram_gb} GB VRAM)."

        return {
            "default_documents_path": str(docs),
            "project_docs_path": project_docs,
            "username": username,
            "platform": "windows",
            "hardware": {
                "cpu_name": cpu_name,
                "cpu_cores": cpu_cores,
                "is_cpu_supported": is_cpu_supported,
                "total_ram_gb": total_ram_gb,
                "avail_ram_gb": avail_ram_gb,
                "is_ram_supported": is_ram_supported,
                "gpu_detected": gpu_detected,
                "gpu_name": gpu_name,
                "gpu_vram_gb": gpu_vram_gb,
                "is_vram_supported": is_vram_supported,
                "has_local_model": has_local_model,
                "is_supported": is_hardware_supported,
                "is_ready": is_ready,
                "missing_requirements": missing_requirements,
                "recommendation_reason": recommendation_reason,
            }
        }
    except Exception as e:
        log.error(f"system-info error: {e}")
        return {
            "default_documents_path": "C:\\Users\\User\\Documents",
            "project_docs_path": str(Path(__file__).parent.parent / "docs"),
            "username": "unknown",
            "platform": "windows",
            "hardware": {
                "cpu_name": "Unknown",
                "cpu_cores": 1,
                "is_cpu_supported": False,
                "total_ram_gb": 0,
                "avail_ram_gb": 0,
                "is_ram_supported": False,
                "gpu_detected": False,
                "gpu_name": None,
                "gpu_vram_gb": 0,
                "is_vram_supported": False,
                "has_local_model": False,
                "is_supported": False,
                "is_ready": False,
                "missing_requirements": ["System hardware unverified"],
                "recommendation_reason": "Could not inspect system hardware.",
            }
        }


# ---------------------------------------------------------------------------
# Image compression helper
# ---------------------------------------------------------------------------
def compress_image(content: bytes, ext: str) -> bytes:
    img = Image.open(io.BytesIO(content))
    if img.mode in ('RGBA', 'P'):
        img = img.convert('RGB')
    original_size = len(content)
    MAX_SIZE_KB = 800
    if original_size <= MAX_SIZE_KB * 1024:
        return content

    output = io.BytesIO()
    quality = 85
    while quality >= 40:
        output.seek(0)
        output.truncate()
        img.save(output, format='JPEG', quality=quality, optimize=True)
        if output.tell() <= MAX_SIZE_KB * 1024:
            break
        quality -= 10

    MAX_DIMENSION = 2000
    w, h = img.size
    if w > MAX_DIMENSION or h > MAX_DIMENSION:
        ratio = MAX_DIMENSION / max(w, h)
        img = img.resize((int(w * ratio), int(h * ratio)), Image.LANCZOS)
        output = io.BytesIO()
        img.save(output, format='JPEG', quality=quality, optimize=True)

    log.info(f"Compressed image: {round(original_size/1024)}KB → {round(output.tell()/1024)}KB")
    return output.getvalue()


# ---------------------------------------------------------------------------
# File upload endpoint
# ---------------------------------------------------------------------------
@app.post("/upload")
async def upload_files(
    patientId: str = Form(...),
    files: List[UploadFile] = File(...),
):
    import config
    env_storage = os.getenv("STORAGE_ROOT", "").strip()
    storage_root = env_storage or config.STORAGE_ROOT or str(config.DEFAULT_STORAGE_ROOT)
    storage_path = Path(storage_root)
    if not storage_path.is_absolute():
        storage_path = (config.PROJECT_ROOT / storage_path).resolve()

    patient_folder = storage_path / patientId
    patient_folder.mkdir(parents=True, exist_ok=True)
    saved = []

    for file in files:
        ext = Path(file.filename or "file").suffix.lower()
        if ext not in ['.jpg', '.jpeg', '.png', '.pdf']:
            continue
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        unique = uuid.uuid4().hex[:6]
        safe_name = f"{timestamp}_{unique}{ext}"
        dest = patient_folder / safe_name
        content = await file.read()
        if ext in ['.jpg', '.jpeg', '.png']:
            content = compress_image(content, ext)
        with open(dest, 'wb') as f:
            f.write(content)
        saved.append({
            "originalName": file.filename,
            "savedName": safe_name,
            "path": str(dest),
            "sizeKb": round(len(content) / 1024, 1),
            "type": "image" if ext != '.pdf' else "pdf",
        })

    if not saved:
        raise HTTPException(
            status_code=400,
            detail="No valid files uploaded. Supported: JPG, PNG, PDF."
        )

    return {"success": True, "files": saved, "patientId": patientId}


# ---------------------------------------------------------------------------
# Configure storage endpoint — syncs storage location from Firebase to backend
# ---------------------------------------------------------------------------
@app.post("/configure-storage")
def configure_storage(body: dict):
    path = body.get("path", "").strip().rstrip("\\").rstrip("/")
    if not path:
        raise HTTPException(status_code=400, detail="Path is required")

    resolved = Path(path)
    try:
        resolved.mkdir(parents=True, exist_ok=True)
    except PermissionError:
        raise HTTPException(
            status_code=403,
            detail=f"Permission denied creating '{path}'. Try a path inside your Documents or Desktop folder."
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Cannot create directory: {str(e)}")

    env_path = Path(__file__).parent / ".env.backend"
    lines = env_path.read_text().splitlines()
    updated = []
    found = False
    for line in lines:
        if line.startswith("STORAGE_ROOT="):
            updated.append(f"STORAGE_ROOT={path}")
            found = True
        else:
            updated.append(line)
    if not found:
        updated.append(f"STORAGE_ROOT={path}")
    env_path.write_text("\n".join(updated))

    os.environ["STORAGE_ROOT"] = path
    import config
    config.STORAGE_ROOT = path

    try:
        app.mount("/patient-docs", StaticFiles(directory=path), name="patient-docs")
    except Exception as e:
        log.warning(f"StaticFiles mount update: {e}")

    log.info(f"Storage configured: {path}")
    return {"success": True, "path": path}


# ---------------------------------------------------------------------------
# Gemini extraction models and endpoints
# ---------------------------------------------------------------------------
class GeminiExtractRequest(BaseModel):
    image_base64: str
    mime_type: str = "image/jpeg"
    filename: str = "document"
    model: str = DEFAULT_GEMINI_MODEL


class GeminiExtractResponse(BaseModel):
    model_config = {"protected_namespaces": ()}
    success: bool
    data: dict | None = None
    document_type: str | None = None
    raw_response: str | None = None
    token_usage: dict | None = None
    model_used: str | None = None
    error: str | None = None


@app.post("/gemini/extract", response_model=GeminiExtractResponse)
def gemini_extract(req: GeminiExtractRequest):
    try:
        if "," in req.image_base64:
            b64 = req.image_base64.split(",", 1)[1]
        else:
            b64 = req.image_base64
        image_bytes = base64.b64decode(b64)
        log.info(f"Gemini extraction request — {len(image_bytes) / 1024:.1f} KB image (model: {req.model})")
        result = run_gemini_extraction(image_bytes, req.mime_type, req.model)
        return GeminiExtractResponse(**result)
    except ValueError as e:
        return GeminiExtractResponse(success=False, error=str(e))
    except Exception as e:
        log.error(f"Gemini extraction failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/gemini/status")
def gemini_status():
    key = get_api_key()
    return {
        "configured": bool(key),
        "key_preview": f"{key[:8]}...{key[-4:]}" if len(key) > 12 else "too short" if key else None,
        "model": DEFAULT_GEMINI_MODEL,
        "supported_models": SUPPORTED_GEMINI_MODELS,
    }


@app.post("/gemini/configure-key")
def gemini_configure_key(body: dict):
    key = body.get("api_key", "").strip()
    if len(key) < 20:
        raise HTTPException(status_code=400, detail="API key too short. Please check your key from Google AI Studio.")

    env_path = Path(__file__).parent / ".env.backend"
    lines = env_path.read_text().splitlines()
    found = False
    updated = []
    for line in lines:
        if line.startswith("GEMINI_API_KEY="):
            updated.append(f"GEMINI_API_KEY={key}")
            found = True
        else:
            updated.append(line)
    if not found:
        updated.append(f"GEMINI_API_KEY={key}")
    env_path.write_text("\n".join(updated))

    import ocr_gemini
    ocr_gemini.GEMINI_API_KEY = key
    os.environ["GEMINI_API_KEY"] = key
    log.info(f"Gemini API key configured: {key[:8]}...")
    return {"success": True, "message": "Gemini API key saved"}


@app.post("/gemini/clear-key")
def gemini_clear_key():
    env_path = Path(__file__).parent / ".env.backend"
    lines = env_path.read_text().splitlines()
    updated = [f"GEMINI_API_KEY=" if l.startswith("GEMINI_API_KEY=") else l for l in lines]
    env_path.write_text("\n".join(updated))
    os.environ["GEMINI_API_KEY"] = ""
    import ocr_gemini
    ocr_gemini.GEMINI_API_KEY = ""
    log.info("Gemini API key cleared")
    return {"success": True}


# ---------------------------------------------------------------------------
# omi-med-stt Transcription status check endpoint
# ---------------------------------------------------------------------------
from transcription_engine import get_model_info as get_transcription_info

@app.get("/transcription/status")
def transcription_status():
    import socket
    host = config.TRANSCRIPTION_HOST
    port = config.TRANSCRIPTION_PORT
    try:
        sock = socket.create_connection((host, port), timeout=2)
        sock.close()
        reachable = True
    except (socket.timeout, ConnectionRefusedError, OSError):
        reachable = False

    return {
        "status": "online" if reachable else "offline",
        "host": host,
        "port": port,
        "model": get_transcription_info(),
    }


# ---------------------------------------------------------------------------
# Semantic Search endpoints (Gemma 2 embedding + ChromaDB)
# ---------------------------------------------------------------------------
from search_engine import search_hospital
from embedding_engine import get_model_info as get_embedding_info, is_model_loaded as is_embedding_loaded

class SearchRequest(BaseModel):
    query: str
    hospital_id: str

class SearchResult(BaseModel):
    id: str
    type: str
    label: str
    sublabel: str
    href: str
    score: float

class SearchResponse(BaseModel):
    results: List[SearchResult]
    query: str
    total: int
    embedding_model: str = "gemma-2-embedding"
    search_time_ms: int

@app.post("/search", response_model=SearchResponse)
def semantic_search(req: SearchRequest):
    if not req.query or len(req.query.strip()) < 2:
        return SearchResponse(
            results=[],
            query=req.query,
            total=0,
            search_time_ms=0,
        )

    if not req.hospital_id:
        raise HTTPException(status_code=400, detail="hospital_id is required")

    import time
    start = time.time()

    try:
        results = search_hospital(req.hospital_id, req.query)
        elapsed_ms = int((time.time() - start) * 1000)
        return SearchResponse(
            results=[SearchResult(**r) for r in results],
            query=req.query,
            total=len(results),
            search_time_ms=elapsed_ms,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        log.error(f"Search error: {e}")
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")

@app.get("/search/status")
def search_status():
    return {
        "embedding_model": get_embedding_info(),
        "status": "ready" if is_embedding_loaded() else "not_loaded",
        "note": "Model loads on first search request",
    }


# ---------------------------------------------------------------------------
# GatorTron Clinical NER endpoints
# ---------------------------------------------------------------------------
from ner_engine import (
    tag_text_with_entities,
    get_model_info as get_ner_info,
    is_model_loaded as is_ner_loaded,
)

class NerRequest(BaseModel):
    text: str

class NerResponse(BaseModel):
    original_text: str
    annotated_text: str
    entities: list
    summary: dict
    model: str = "UFNLP/gatortron-base-2k"

@app.post("/ner", response_model=NerResponse)
def run_ner_endpoint(req: NerRequest):
    if not req.text or len(req.text.strip()) < 3:
        raise HTTPException(status_code=400, detail="Text too short for NER")
    try:
        result = tag_text_with_entities(req.text)
        return NerResponse(**result)
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        log.error(f"NER error: {e}")
        raise HTTPException(status_code=500, detail=f"NER failed: {str(e)}")

@app.get("/ner/status")
def ner_status():
    return {
        "status": "loaded" if is_ner_loaded() else "not_loaded",
        "model": get_ner_info(),
        "note": "Model loads on first /ner request and auto-unloads after idle",
    }




@app.post("/auth/check-imported-provider")
async def check_imported_provider(body: dict):
    """
    Checks if an email belongs to an imported but unprovisioned provider in a hospital.
    Called during login before Auth account exists — no user auth token available.
    Returns provider name if found, null if not.
    Uses Firebase Admin SDK so bypasses client-side rules.
    """
    hospital_id = body.get("hospital_id", "").strip()
    email = body.get("email", "").strip().lower()

    if not hospital_id or not email:
        raise HTTPException(status_code=400, detail="hospital_id and email required")

    try:
        from hospital_data_fetcher import get_firebase_db
        db = get_firebase_db()
        providers_ref = db.reference(f"hospitals/{hospital_id}/providers")
        providers = providers_ref.get() or {}

        for pid, provider in providers.items():
            if not isinstance(provider, dict):
                continue
            if (
                provider.get("email", "").lower() == email and
                provider.get("isImported") is True and
                provider.get("authProvisioned") is not True
            ):
                return {
                    "found": True,
                    "providerName": provider.get("name", ""),
                    "providerId": pid,
                    "isActive": provider.get("isActive", True),
                }

        return {"found": False}
    except Exception as e:
        log.error(f"check-imported-provider error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn
    from pathlib import Path

    log.info("=" * 50)
    log.info("EHR Local LLM Server — Dev Sandbox Only")
    log.info("Never expose this server outside localhost")
    log.info("=" * 50)

    uvicorn.run(
        "server:app",
        host=SERVER_HOST,
        port=SERVER_PORT,
        reload=False,   # reload=True breaks the global llm instance
        workers=1,      # single worker — model is not thread-safe without a pool
    )
