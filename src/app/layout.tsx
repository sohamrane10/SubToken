import type { Metadata } from "next";
import { EdgeNavigationGesture } from "@/components/edge-navigation";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "SubToken | LLM Cost Optimizer",
  description:
    "Analyze your LLM API spend across models, caching, batch pricing, and routing in seconds.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-blue-500/20 selection:text-blue-400">
        <EdgeNavigationGesture />
        {children}
      </body>
    </html>
  );
}
