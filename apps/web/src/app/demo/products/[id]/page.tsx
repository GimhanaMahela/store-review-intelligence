import { notFound } from "next/navigation";
import { ProductView } from "@/components/ProductView";
import { getProduct } from "@/lib/queries";
import { getDemoScope } from "@/lib/session";

export default async function DemoProduct({ params }: PageProps<"/demo/products/[id]">) {
  const scope = await getDemoScope();
  if (!scope) notFound();
  const data = await getProduct(scope.workspaceId, (await params).id);
  if (!data) notFound();
  return <ProductView scope={scope} data={data} />;
}
