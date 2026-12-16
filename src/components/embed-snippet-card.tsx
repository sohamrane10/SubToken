"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Code2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmbedSnippetCard() {
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://subtoken.vercel.app";

  const snippet = `<div id="subtoken-widget"></div>\n<script src="${origin}/embed.js" async></script>`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="mt-8 rounded-xl border border-border bg-card p-4 transition-colors hover:border-blue-500/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Code2 className="h-4 w-4 text-blue-500" />
          Embed SubToken in your blog post
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/embed"
            className="text-xs font-medium text-blue-500 hover:underline"
          >
            Preview widget
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-blue-500" />
                Copied snippet
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy &lt;script&gt;
              </>
            )}
          </Button>
        </div>
      </div>
      <pre className="mt-3 overflow-x-auto rounded-md border border-border bg-background p-3 font-mono text-xs text-muted-foreground">
        {snippet}
      </pre>
    </div>
  );
}
