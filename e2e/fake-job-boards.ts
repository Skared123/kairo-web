import { createServer, type Server, type ServerResponse } from "node:http";
import { FAKE_BOARDS_PORT } from "./env";

type Provider = "greenhouse" | "lever" | "lever_eu" | "ashby";

/** What one board answers. */
type Reply = { kind: "json"; body: unknown } | { kind: "raw"; status: number; text: string };

/** The paths each provider serves its list on, under the provider's own prefix (see playwright.config.ts). */
const ROUTES: Record<Provider, RegExp> = {
  greenhouse: /^\/greenhouse\/v1\/boards\/([^/?]+)\/jobs(?:\?.*)?$/,
  lever: /^\/lever\/v0\/postings\/([^/?]+)(?:\?.*)?$/,
  lever_eu: /^\/lever-eu\/v0\/postings\/([^/?]+)(?:\?.*)?$/,
  ashby: /^\/ashby\/posting-api\/job-board\/([^/?]+)(?:\?.*)?$/,
};

/**
 * Stand-ins for the Greenhouse, Lever and Ashby job boards, for end-to-end tests only (API decision 062), like the
 * API's own `test/fake-job-boards.ts`: the test API reads them through RADAR_*_URL, so no test reaches a real board. A
 * board nobody set up answers 404, as the real ones do.
 */
export class FakeJobBoards {
  private readonly boards = new Map<string, Reply>();
  private server?: Server;

  async start(): Promise<void> {
    this.server = createServer((req, res) => this.send(res, this.find(req.url ?? "")));
    await new Promise<void>((resolve) => this.server!.listen(FAKE_BOARDS_PORT, "127.0.0.1", resolve));
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server?.close((error) => (error ? reject(error) : resolve())));
  }

  reset(): void {
    this.boards.clear();
  }

  /** The board answers this JSON body, as the provider would. */
  answer(provider: Provider, board: string, body: unknown): void {
    this.boards.set(`${provider}/${board}`, { kind: "json", body });
  }

  /** The board answers this status and raw text. */
  answerRaw(provider: Provider, board: string, status: number, text: string): void {
    this.boards.set(`${provider}/${board}`, { kind: "raw", status, text });
  }

  private send(res: ServerResponse, reply: Reply | undefined): void {
    if (!reply) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Not Found");
      return;
    }
    if (reply.kind === "raw") {
      res.writeHead(reply.status, { "content-type": "application/json" });
      res.end(reply.text);
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(reply.body));
  }

  private find(path: string): Reply | undefined {
    for (const [provider, route] of Object.entries(ROUTES)) {
      const match = route.exec(path);
      if (match) {
        return this.boards.get(`${provider}/${decodeURIComponent(match[1])}`);
      }
    }
    return undefined;
  }
}
