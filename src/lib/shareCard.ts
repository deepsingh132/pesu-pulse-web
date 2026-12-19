export interface ShareMetric {
  label: string;
  value: string;
  detail?: string;
}

/**
 * Draws a WhatsApp-friendly summary card and shares it through the Web Share
 * API where files are supported, falling back to a PNG download.
 */
export async function shareSummaryCard({
  title,
  subtitle,
  metrics,
  note,
  filename = "pesu-pulse-summary.png",
}: {
  title: string;
  subtitle: string;
  metrics: ShareMetric[];
  note?: string;
  filename?: string;
}): Promise<"shared" | "downloaded" | "cancelled"> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available on this device.");

  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  gradient.addColorStop(0, "#0b0d11");
  gradient.addColorStop(1, "#151a21");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.fillStyle = "#c9f56d";
  ctx.fillRect(74, 78, 8, 72);
  ctx.fillStyle = "#c9f56d";
  ctx.font = "600 26px Inter, system-ui, sans-serif";
  ctx.fillText("PESU PULSE", 108, 118);

  ctx.fillStyle = "#e9ecf2";
  ctx.font = "700 64px Inter, system-ui, sans-serif";
  wrap(ctx, title, 108, 260, 860, 72);
  ctx.fillStyle = "#8b93a5";
  ctx.font = "400 28px Inter, system-ui, sans-serif";
  wrap(ctx, subtitle, 108, 344, 860, 40);

  let y = 470;
  metrics.forEach((metric) => {
    ctx.fillStyle = "#14171d";
    roundRect(ctx, 74, y, 932, 142, 28);
    ctx.fill();
    ctx.strokeStyle = "#22262f";
    ctx.lineWidth = 2;
    roundRect(ctx, 74, y, 932, 142, 28);
    ctx.stroke();

    ctx.fillStyle = "#8b93a5";
    ctx.font = "500 24px Inter, system-ui, sans-serif";
    ctx.fillText(metric.label, 112, y + 48);

    ctx.fillStyle = "#c9f56d";
    ctx.font = "700 46px Inter, system-ui, sans-serif";
    ctx.fillText(metric.value, 112, y + 106);

    if (metric.detail) {
      ctx.fillStyle = "#8b93a5";
      ctx.font = "400 22px Inter, system-ui, sans-serif";
      const width = ctx.measureText(metric.detail).width;
      ctx.fillText(metric.detail, 936 - Math.min(width, 420), y + 100);
    }
    y += 164;
  });

  ctx.fillStyle = "#5d6474";
  ctx.font = "400 21px Inter, system-ui, sans-serif";
  const footer = note || "Official PESU Academy data · PESU Pulse";
  wrap(ctx, footer, 112, 1250, 860, 30);
  ctx.fillStyle = "#8b93a5";
  ctx.font = "500 20px Inter, system-ui, sans-serif";
  ctx.fillText(
    typeof window !== "undefined"
      ? window.location.host
      : "pesupulse.vercel.app",
    112,
    1302,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png", 0.95),
  );
  if (!blob) throw new Error("Could not create the summary image.");

  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data: { files?: File[] }) => boolean;
    share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
  };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  const words = text.split(/\s+/);
  let line = "";
  let cursor = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
