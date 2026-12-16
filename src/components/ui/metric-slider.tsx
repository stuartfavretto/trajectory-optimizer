import * as React from "react"
import { Slider as SliderPrimitive } from "radix-ui"
import { cn } from "cn"

interface MetricSliderProps extends Omit<
  React.ComponentProps<typeof SliderPrimitive.Root>,
  "value" | "defaultValue" | "onValueChange" | "min" | "max" | "step"
> {
  /** Current shot position, 0-100. */
  marker: number
  /** Start of the optimal window, 0-100. */
  bandStart: number
  /** End of the optimal window, 0-100. */
  bandEnd: number
  inRange: boolean
}

/**
 * Read-only extension of the shadcn Slider used for optimizer rows. It keeps
 * the Radix slider structure and thumb, but paints the range as an arbitrary
 * optimal-window band instead of a fill from the minimum.
 */
function MetricSlider({
  marker,
  bandStart,
  bandEnd,
  inRange,
  className,
  ...props
}: MetricSliderProps) {
  const width = Math.max(bandEnd - bandStart, 1.5)

  return (
    <SliderPrimitive.Root
      data-slot="metric-slider"
      value={[marker]}
      min={0}
      max={100}
      step={0.01}
      disabled
      aria-hidden="true"
      tabIndex={-1}
      className={cn(
        "relative flex w-full touch-none items-center select-none data-disabled:opacity-100",
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="relative h-1 w-full grow rounded-full bg-track"
      >
        <span
          data-slot="metric-band"
          data-in-range={inRange}
          style={{ left: `${bandStart}%`, width: `${width}%` }}
          className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-primary transition-[left,width,background-color] duration-300 data-[in-range=false]:bg-band-muted motion-reduce:transition-none"
        />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        data-slot="slider-thumb"
        className="pointer-events-none relative z-10 block size-4 shrink-0 rounded-full border-2 border-background bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] outline-hidden select-none"
      />
    </SliderPrimitive.Root>
  )
}

export { MetricSlider }
