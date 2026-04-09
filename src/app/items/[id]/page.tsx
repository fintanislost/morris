"use client";

import { use } from "react";
import { ItemDetail } from "@/features/items/item-detail";

export default function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ItemDetail itemId={id} />;
}
