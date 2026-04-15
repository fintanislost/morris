"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type LabelData = {
  id: string;
  name: string;
  labelCode: string | null;
  qrDataUrl: string;
  itemCount: number;
};

export function LabelSheet() {
  const [labels, setLabels] = useState<LabelData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/locations/labels")
      .then((r) => r.json())
      .then((data) => {
        setLabels(data.labels ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-clay">Generating labels...</p>;
  }

  return (
    <div>
      {/* Screen controls — hidden when printing */}
      <div className="flex items-center justify-between mb-6 print:hidden">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            Location Labels
          </h1>
          <p className="mt-1 text-sm text-clay">
            {labels.length} label{labels.length !== 1 ? "s" : ""} ready to print
          </p>
        </div>
        <div className="flex gap-2">
          <a href="/locations">
            <Button variant="outline">Back to Locations</Button>
          </a>
          <Button onClick={() => window.print()}>Print Labels</Button>
        </div>
      </div>

      {/* Label grid — optimized for print */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 print:grid-cols-3 print:gap-2">
        {labels.map((label) => (
          <div
            key={label.id}
            className="border border-rule rounded-xl p-4 flex flex-col items-center gap-2 print:border-gray-300 print:rounded-lg print:p-3 break-inside-avoid"
          >
            <img
              src={label.qrDataUrl}
              alt={`QR code for ${label.name}`}
              className="w-28 h-28 print:w-24 print:h-24"
            />
            <div className="text-center">
              <p className="font-serif text-sm font-semibold text-espresso print:text-black">
                {label.name}
              </p>
              {label.labelCode && (
                <p className="text-[10px] text-stone font-mono print:text-gray-500">
                  {label.labelCode}
                </p>
              )}
              <p className="text-[10px] text-clay print:text-gray-400">
                {label.itemCount} item{label.itemCount !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
