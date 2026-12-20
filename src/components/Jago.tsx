import { JagoFullBody, type JagoBodyAnimation } from "./JagoFullBody";
import { cx } from "./ui";

export type JagoAnimation = "idle" | "wave" | "bounce" | "ear" | "trunk";

export function Jago({
  className = "size-[40px]",
  mood = "happy",
  animated = false,
  animation = "idle",
}: {
  className?: string;
  mood?: "happy" | "wave";
  animated?: boolean;
  animation?: JagoAnimation;
}) {
  const bodyAnimation: JagoBodyAnimation =
    mood === "wave" || animation === "wave"
      ? "wave"
      : animation === "bounce"
        ? "jump"
        : animation === "trunk"
          ? "trumpet"
          : animation === "ear"
            ? "look"
            : "idle";
  return (
    <span
      className={cx(
        "relative inline-flex shrink-0 items-center justify-center",
        className,
      )}
    >
      <JagoFullBody
        className="h-full w-auto"
        animated={animated}
        animation={bodyAnimation}
      />
    </span>
  );
}
