import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/shell";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <Studio />;
}
