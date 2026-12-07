import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/workshop-file/$fileId")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { serveWorkshopFile } = await import("@/lib/workshop-file.server");
        return serveWorkshopFile(request, params.fileId);
      },
    },
  },
});
