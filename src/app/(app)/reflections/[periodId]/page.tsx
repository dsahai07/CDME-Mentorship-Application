import { ReflectionPage } from "@/components/reflections/reflection-page";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ periodId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { periodId } = await params;
  const { page } = await searchParams;
  return (
    <ReflectionPage
      periodId={periodId}
      commentPage={Math.max(1, Number(page) || 1)}
    />
  );
}
