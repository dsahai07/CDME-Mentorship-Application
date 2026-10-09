import { ReflectionPage } from "@/components/reflections/reflection-page";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string; periodId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const p = await params;
  return (
    <ReflectionPage
      {...p}
      commentPage={Math.max(1, Number((await searchParams).page) || 1)}
    />
  );
}
