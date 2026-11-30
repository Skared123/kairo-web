import { createServer, type Server } from "node:http";
import { FAKE_ANTHROPIC_PORT } from "./env";

/** A request the fake server received: the Messages API body the test API sent. */
export interface FakeRequest {
  model: string;
  messages: { role: string; content: string }[];
}

type Reply =
  | { kind: "message"; text: string; stopReason: string; delayMs: number }
  | { kind: "status"; status: number };

/**
 * A stand-in for the Claude API, for end-to-end tests only (API decision 050): the test API's real code talks to it
 * through ANTHROPIC_BASE_URL, so no test ever calls Claude or spends anything. Each test says what it answers.
 */
export class FakeAnthropic {
  readonly requests: FakeRequest[] = [];
  private reply: Reply = { kind: "status", status: 500 };
  private server?: Server;

  async start(): Promise<void> {
    this.server = createServer((req, res) => {
      let raw = "";
      req.on("data", (chunk: Buffer) => (raw += chunk.toString()));
      req.on("end", () => {
        this.requests.push(JSON.parse(raw) as FakeRequest);
        const reply = this.reply;
        if (reply.kind === "status") {
          // No retries: the SDK's backoff would only slow the tests down.
          res.writeHead(reply.status, { "content-type": "application/json", "x-should-retry": "false" });
          res.end(JSON.stringify({ type: "error", error: { type: "api_error", message: "Fake failure" } }));
          return;
        }
        setTimeout(() => {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(
            JSON.stringify({
              id: `msg_fake_${this.requests.length}`,
              type: "message",
              role: "assistant",
              model: "claude-opus-5-5",
              content: [{ type: "text", text: reply.text }],
              stop_reason: reply.stopReason,
              stop_details:
                reply.stopReason === "refusal" ? { type: "refusal", category: null, explanation: null } : null,
              stop_sequence: null,
              usage: { input_tokens: 1200, output_tokens: 800 },
            }),
          );
        }, reply.delayMs);
      });
    });
    await new Promise<void>((resolve) => this.server!.listen(FAKE_ANTHROPIC_PORT, "127.0.0.1", resolve));
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server?.close((error) => (error ? reject(error) : resolve())));
  }

  /** Forgets the requests and goes back to failing, so each test sets its own answer. */
  reset(): void {
    this.requests.length = 0;
    this.reply = { kind: "status", status: 500 };
  }

  /** Answers with this analysis, as the model would write it, after `delayMs`. */
  answer(output: unknown, { stopReason = "end_turn", delayMs = 0 } = {}): void {
    this.reply = { kind: "message", text: JSON.stringify(output), stopReason, delayMs };
  }

  /** Fails with this HTTP status. */
  fail(status: number): void {
    this.reply = { kind: "status", status };
  }
}
