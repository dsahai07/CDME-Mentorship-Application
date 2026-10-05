import type { Metadata } from "next";
import "@fontsource/lato/latin-700.css";
import "@fontsource/lato/latin-900.css";
import "@fontsource/open-sans/latin-400.css";
import "@fontsource/open-sans/latin-600.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "CDME Quad Chart",
  description: "Monthly reflection and mentorship at CDME",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
