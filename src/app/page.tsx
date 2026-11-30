import { PrismDemo } from "@/components/demo/prism-demo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PRISM meeting demo",
  description:
    "CDME student development: quad charts, SMART goals, and performance evaluations.",
};

export default function Home() {
  return <PrismDemo />;
}
