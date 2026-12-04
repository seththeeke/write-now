import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { prerenderToNodeStream } from "react-dom/static";
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
  type RouteObject,
} from "react-router";
import { headTags } from "../hooks/usePageMeta";
import { MARKETING_META, PRERENDERED_PATHS, type MarketingPath } from "../routes/pageMeta";
import { routes } from "../routes/routes";
import { createPendingServices } from "../services/pendingServices";
import { ServicesProvider } from "../services/ServicesContext";

export { PRERENDERED_PATHS };

async function streamToString(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk as Uint8Array));
  return Buffer.concat(chunks).toString("utf8");
}

/** The markup of one marketing page, rendered as the browser would at first paint. */
export async function renderPage(
  path: MarketingPath,
  routeTable: RouteObject[] = routes,
): Promise<string> {
  const handler = createStaticHandler(routeTable);
  const context = await handler.query(new Request(`https://writenow.social${path}`));
  if (context instanceof Response) throw new Error(`${path} redirected while prerendering.`);
  const router = createStaticRouter(handler.dataRoutes, context);
  const app: ReactNode = (
    <ServicesProvider services={createPendingServices()}>
      <QueryClientProvider client={new QueryClient()}>
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </QueryClientProvider>
    </ServicesProvider>
  );
  const { prelude } = await prerenderToNodeStream(app);
  return streamToString(prelude);
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The page document: the built shell with the page's title, head tags and markup. */
export function pageDocument(shell: string, path: MarketingPath, markup: string): string {
  const meta = MARKETING_META[path];
  const tags = headTags(meta)
    .map((tag) => `<meta ${tag.attribute}="${tag.key}" content="${escapeHtml(tag.content)}" />`)
    .join("\n    ");
  return shell
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(meta.title)}</title>\n    ${tags}`)
    .replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
}
