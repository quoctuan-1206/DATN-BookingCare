import { OpenAICompatibleProvider } from "./openai-compatible.provider.js";

export class VllmProvider extends OpenAICompatibleProvider {
  constructor(options = {}) {
    super({
      ...options,
      name: "vllm",
      baseUrl: options.baseUrl || "http://localhost:8000/v1",
    });
  }
}
