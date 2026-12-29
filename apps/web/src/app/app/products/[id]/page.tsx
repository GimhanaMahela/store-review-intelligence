import { notFound } from "next/navigation";
import { ProductView } from "@/components/ProductView";
import { getProduct } from "@/lib/queries";
import { requireOwnerScope } from "@/lib/session";

export default async function OwnerProduct({ params }: PageProps<"/app/products/[id]">) {
  const scope = await requireOwnerScope();
  const data = await getProduct(scope.workspaceId, (await params).id);
  if (!data) notFound();
  return <ProductView scope={scope} data={data} />;
}
