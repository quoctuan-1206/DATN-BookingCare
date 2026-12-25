# Open-Source Medical LLM Setup (12GB VRAM Target)

## Verified Model Compatibility Note
`medgemma1.5:4b` is **not** an official base-library tag in the Ollama registry. Verified deployable community Ollama tags and Hugging Face GGUF paths (checked 2026-12-24) are listed below.

| Model Candidate | Verified Ollama / GGUF Tag | Approx. Quantized Size / VRAM | Context Length | Vietnamese Quality & Notes |
|---|---|---|---|---|
| **MedGemma 1.5 4B IT (Q4_K_M)** | `dcarrascosa/medgemma-1.5-4b-it:Q4_K_M` | ~2.5 GB file / **~4–6 GB VRAM** | 8K+ (Gemma 3 base) | Best fast default for 12GB VRAM. Multimodal architecture (use text-only for chat). Strong medical reasoning in English; pair with Vietnamese prompts + RAG for best VI phrasing. Avoid older `q4_0` tags due to reported quality degradation. |
| **MedGemma 1.5 4B IT (Q8_0)** | `dcarrascosa/medgemma-1.5-4b-it:Q8_0` or `MedAIBase/MedGemma1.5:4b-it-q8_0` | ~4.2 GB file / **~6–8 GB VRAM** | 8K+ (Gemma 3 base) | Higher fidelity than Q4_K_M while fitting comfortably in 12GB VRAM with KV cache. |
| **II-Medical-8B-1706 (Q4_K_M)** | `hf.co/Intelligent-Internet/II-Medical-8B-1706-GGUF:Q4_K_M` | ~4.7–4.9 GB file / **~7–9 GB VRAM** | 16,384 trained (Ollama defaults to 2,048 — set `num_ctx 8192` in Modelfile) | Built on **Qwen3-8B**, giving stronger multilingual Vietnamese fluency than Gemma-based medical models while preserving strong medical reasoning. Fits 12GB VRAM at Q4_K_M / Q5_K_M (~5.4 GB). |

## Installation Commands (Ollama)
Ensure Ollama is running first:
```bash
ollama serve
```

### Option A — MedGemma 1.5 4B IT (recommended for low VRAM / fast latency)
```bash
ollama pull dcarrascosa/medgemma-1.5-4b-it:Q4_K_M
ollama run dcarrascosa/medgemma-1.5-4b-it:Q4_K_M
```
Or higher precision on 12GB VRAM:
```bash
ollama pull dcarrascosa/medgemma-1.5-4b-it:Q8_0
```

### Option B — II-Medical-8B-1706 (recommended for stronger Vietnamese fluency on 12GB VRAM)
```bash
ollama pull hf.co/Intelligent-Internet/II-Medical-8B-1706-GGUF:Q4_K_M
ollama run hf.co/Intelligent-Internet/II-Medical-8B-1706-GGUF:Q4_K_M
```
To expand context window safely for 12GB VRAM (e.g. `num_ctx 4096` or `8192`), download the `.gguf` and build a custom `Modelfile`:
```dockerfile
FROM ./II-Medical-8B-1706.Q4_K_M.gguf
PARAMETER num_ctx 8192
PARAMETER temperature 0.2
PARAMETER top_p 0.9
```
```bash
ollama create ii-medical-8b-vi -f ./Modelfile
```

## Switching Providers Without Code Changes
Set environment variables in `backend/.env`:

### Ollama
```env
LLM_PROVIDER=ollama
LLM_BASE_URL=http://localhost:11434/v1
LLM_API_KEY=
LLM_MODEL=dcarrascosa/medgemma-1.5-4b-it:Q4_K_M
```

### vLLM (OpenAI-compatible server)
```env
LLM_PROVIDER=vllm
LLM_BASE_URL=http://localhost:8000/v1
LLM_API_KEY=your-internal-token-if-configured
LLM_MODEL=google/medgemma-1.5-4b-it
```

### Generic OpenAI-compatible API
```env
LLM_PROVIDER=openai_compatible
LLM_BASE_URL=https://your-llm-host.example/v1
LLM_API_KEY=your-api-key
LLM_MODEL=your-medical-model
```

## 12GB VRAM Performance Recommendations
- Run **one** medical model at a time (do not load MedGemma and II-Medical-8B concurrently).
- Keep `MAX_TOKENS=1200`, `MEDICAL_MAX_HISTORY_MESSAGES=20`, and `LLM_TIMEOUT_SECONDS=60`.
- Keep `LLM_TEMPERATURE=0.2` and `LLM_TOP_P=0.9` for consistent, conservative medical wording.
- Deterministic code handles input validation, emergency detection, intent routing, symptom tracking, risk triage, and output validation — reducing unnecessary LLM latency and VRAM load.

## Optional Real-Ollama Integration Test
With Ollama running and the configured model pulled:
```bash
cd backend
RUN_OLLAMA_INTEGRATION_TEST=true node --test test/medical-ollama.integration.test.js
```
(PowerShell: `$env:RUN_OLLAMA_INTEGRATION_TEST="true"; node --test test/medical-ollama.integration.test.js`)
