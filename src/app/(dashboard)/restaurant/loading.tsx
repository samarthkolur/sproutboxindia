import { PageSkeleton } from "@/components/ui/skeleton";

// Each portal has its own layout, so the (dashboard) loading screen never shows
// when moving between pages inside it. This one does.
export default function Loading() {
  return <PageSkeleton />;
}
