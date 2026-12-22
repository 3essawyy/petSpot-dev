import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border-2 border-black px-2.5 py-0.5 text-xs font-bold whitespace-nowrap shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-[#FF6B35] text-white",
        secondary: "bg-[#FDFF00] text-black",
        accent: "bg-[#00E5FF] text-black",
        pink: "bg-[#FF007A] text-white",
        teal: "bg-[#00F5D4] text-black",
        outline: "bg-white text-black dark:bg-neutral-900 dark:text-white dark:border-white dark:shadow-[2px_2px_0px_0px_rgba(255,255,255,1)]",
        destructive: "bg-[#FF007A] text-white",
        ghost: "border-transparent shadow-none bg-neutral-100 text-black",
        link: "border-none shadow-none text-black underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }

