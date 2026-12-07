import React from "react";
import {
  FileText,
  Image as ImageIcon,
  Network,
  Video,
  Volume2,
} from "lucide-react";
import { AI_SERVICE_MAP, PROMPT_TYPE_MAP } from "@/lib/prompt-engine";
import type { PromptType, TargetServiceId } from "@/types/prompt";
import { Badge } from "@/components/ui/badge";

export function ServiceBadge({ serviceId }: { serviceId: TargetServiceId }) {
  const meta = AI_SERVICE_MAP[serviceId];
  if (!meta) {
    return <Badge variant="indigo">{serviceId}</Badge>;
  }
  const variant = meta.categories.includes("speech")
    ? "emerald"
    : meta.categories.includes("mindmap")
      ? "amber"
      : meta.categories.includes("image") || meta.categories.includes("video")
        ? "violet"
        : "indigo";

  return <Badge variant={variant}>{meta.name}</Badge>;
}

export function ServiceListBadges({
  services,
  max = 2,
}: {
  services: TargetServiceId[];
  max?: number;
}) {
  const unique = Array.from(new Set(services));
  const visible = unique.slice(0, max);
  const rest = unique.length - visible.length;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {visible.map((id) => (
        <ServiceBadge key={id} serviceId={id} />
      ))}
      {rest > 0 && (
        <Badge variant="default" className="text-[11px]">
          +{rest}
        </Badge>
      )}
    </div>
  );
}

export function PromptTypeBadge({ type }: { type: PromptType }) {
  const meta = PROMPT_TYPE_MAP[type];
  const Icon =
    type === "text"
      ? FileText
      : type === "image"
        ? ImageIcon
        : type === "video"
          ? Video
          : type === "mindmap"
            ? Network
            : Volume2;

  return (
    <Badge variant="default">
      <Icon className="h-3 w-3" />
      {meta?.shortLabel ?? type}
    </Badge>
  );
}

export function QualityMiniBadge({ score }: { score: number }) {
  const variant =
    score >= 90
      ? "emerald"
      : score >= 70
        ? "indigo"
        : score >= 40
          ? "amber"
          : "default";

  return (
    <Badge variant={variant} className="font-mono">
      {score}/100
    </Badge>
  );
}
