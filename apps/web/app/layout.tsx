import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Syne, Plus_Jakarta_Sans } from "next/font/google";

import "./globals.css";

const syne = Syne({ subsets: ["latin"], variable: "--font-syne" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });

export const metadata: Metadata = {
  title: "telemetry-aio",
  description: "Track LLM usage across Claude Code, Codex, Gemini, and provider APIs.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={`${jakarta.variable} ${syne.variable} font-sans`}>{children}</body>
    </html>
  );
}
