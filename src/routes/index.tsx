import { createFileRoute } from "@tanstack/react-router";
import { VaniRxApp } from "@/components/VaniRxApp";

const TITLE = "VaniRx — Voice & Vision Medicine Guide";
const DESCRIPTION =
  "Snap a medicine strip or prescription, or ask a question aloud, and hear the dosage, timing and safety tips explained in your own language.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <VaniRxApp />;
}
