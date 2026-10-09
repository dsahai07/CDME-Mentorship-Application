import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "CDME Mentorship", template: "%s · CDME" },
  description:
    "A little reflection. A clearer path forward. Monthly mentorship at Ohio State’s Center for Design and Manufacturing Excellence.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
