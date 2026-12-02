# AI Features

Status: Standard. Applies to AI inside the product (a model that classifies, selects, generates or converses). The coding agents that build the product follow `AGENTS.md`.

## 1. The Model Selects, the System Acts

1. A model either selects from candidates the server built or fills a schema the server defined. Deterministic code validates the answer and performs every action. A model never writes to storage or calls a side-effecting API itself.
2. Every call forces one structured answer: a single tool forced with `toolChoice` on Bedrock, `tool_choice` on the Anthropic API, `--json-schema` on Claude Code. The answer is parsed with zod; an invalid or missing answer becomes a typed error and a defined fallback outcome (for example `UNRECOGNIZED`), never a crash and never unvalidated text reaching the user.

## 2. One Interface

All model access goes through `LlmClient` in `backend/src/service/<feature>/llm/llmClient.ts`:

```ts
interface LlmClient {
  readonly name: string;
  status(): Promise<{ available: boolean; detail: string }>;
  invoke(request: {
    system: string[]; /* static blocks first, so they cache */
    user: string;
    tool: { name: string; description: string; inputSchema: Record<string, unknown> };
    maxTokens: number;
  }): Promise<{ input: unknown; modelId: string; latencyMs: number; inputTokens: number; outputTokens: number }>;
}
```

| Implementation | Used by |
|---|---|
| Bedrock Converse | Deployed stages; locally in `local-aws` |
| Claude Code | Local preset `local` (`docs/standards/local-development.md` section 7) |
| Claude API | Local setting `APP_LLM=claude-api` |
| Fixed-response fake | Unit tests, `ci`, and inputs prefixed `itest ` in Test |

Changing provider or model changes one implementation and configuration, never the feature logic.

## 3. Configuration

1. Model id, `maxTokens`, temperature and timeout are configuration per call site, set as Lambda environment variables from CDK, never literals in feature code.
2. Default models: Amazon Nova Micro (cross-region inference profile) for classification and short structured answers; a Claude model on Bedrock for reasoning and long generation; `claude-haiku-5-5` locally through Claude Code.
3. Calls set a timeout and retry once on throttling or a 5xx response with jittered backoff.
4. Lambda roles grant `bedrock:InvokeModel` only on the configured model and inference profile ARNs.

## 4. Prompts

1. Prompts are files in `service/<feature>/prompts/`, reviewed and versioned like code.
2. Static blocks come first and carry a cache point (`cachePoint` on Bedrock, `cache_control` on the Anthropic API); per-call content comes last.
3. User-supplied text is data inside the prompt, never instructions, and the prompt says so.

## 5. Evaluation

1. Each AI feature has an offline evaluation set, `backend/tests/eval/<feature>.cases.json`, of inputs with expected outputs, built from real-shaped cases including noise, ambiguity and nonsense.
2. `npm run eval:<feature> -- --llm <implementation>` runs it and reports accuracy and latency.
3. A model or prompt change is accepted only when it scores at or above the current configuration. The spec records the score.
4. Evaluations run on demand, never in CI, because they cost money and are not deterministic.

## 6. Testing

1. Unit tests use the fake. Contract tests run every `LlmClient` implementation against recorded responses.
2. In Test, the deployed fake answers inputs that start with `itest ` with fixed responses, so integration tests exercise the real path through Lambda without depending on model output. Every other input goes to the real model.

## 7. Operations

1. Every call logs model id, latency, input and output tokens and outcome, so cost and accuracy are measurable from logs.
2. Per-user rate limits (per minute and per day) protect the account from runaway cost.
3. A Bedrock throttling log metric filter feeds an alarm.
4. A new account starts with Bedrock quotas at zero; `docs/runbooks/aws-account-setup.md` covers the requests.

## 8. Agents as Product Features

When the product itself runs autonomous agents (personas, simulated users, scheduled posters):

1. Each agent is a data file under `backend/data/<entity>/<id>.json`, validated by a zod schema in a unit test.
2. CDK reads the files at synth time for per-agent infrastructure (a schedule, a queue), and a custom resource writes the records on deploy with a version derived from the content hash.
3. Agents reach the system only through its public API, the same way an outside caller does.
